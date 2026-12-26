import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import multer from "multer";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const mediaDirectory = path.resolve(__dirname, process.env.MEDIA_DIR || "uploads");
export const MEDIA_MAX_BYTES = 100 * 1024 * 1024;

fs.mkdirSync(mediaDirectory, { recursive: true });

const supportedTypes = {
  "image/jpeg": { extension: ".jpg", type: "image" },
  "image/png": { extension: ".png", type: "image" },
  "image/gif": { extension: ".gif", type: "image" },
  "image/webp": { extension: ".webp", type: "image" },
  "video/mp4": { extension: ".mp4", type: "video" },
  "video/webm": { extension: ".webm", type: "video" }
};

const storage = multer.diskStorage({
  destination: mediaDirectory,
  filename: (req, file, callback) => {
    callback(null, `${cryptoRandomName()}${supportedTypes[file.mimetype].extension}`);
  }
});

export const mediaUpload = multer({
  storage,
  limits: { fileSize: MEDIA_MAX_BYTES, files: 1 },
  fileFilter: (req, file, callback) => {
    if (!supportedTypes[file.mimetype]) {
      return callback(new Error("Unsupported media type. Use JPEG, PNG, GIF, WebP, MP4, or WebM."));
    }
    callback(null, true);
  }
});

function cryptoRandomName() {
  return crypto.randomBytes(16).toString("hex");
}

function matchesSignature(file) {
  let descriptor;
  try {
    descriptor = fs.openSync(file.path, "r");
    const header = Buffer.alloc(12);
    const bytesRead = fs.readSync(descriptor, header, 0, header.length, 0);

    switch (file.mimetype) {
      case "image/jpeg":
        return bytesRead >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
      case "image/png":
        return bytesRead >= 8 && header.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
      case "image/gif":
        return bytesRead >= 6 && ["GIF87a", "GIF89a"].includes(header.toString("ascii", 0, 6));
      case "image/webp":
        return bytesRead >= 12 && header.toString("ascii", 0, 4) === "RIFF" && header.toString("ascii", 8, 12) === "WEBP";
      case "video/mp4":
        return bytesRead >= 12 && header.toString("ascii", 4, 8) === "ftyp";
      case "video/webm":
        return bytesRead >= 4 && header.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
      default:
        return false;
    }
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  } finally {
    if (descriptor !== undefined) fs.closeSync(descriptor);
  }
}

export function isValidMediaFile(file) {
  return Boolean(file && supportedTypes[file.mimetype] && matchesSignature(file));
}

export function mediaTypeForMime(mimeType) {
  return supportedTypes[mimeType]?.type;
}

export function mediaUrlForFile(file) {
  return `/api/media/${path.basename(file.filename)}`;
}

export function removeUploadedFile(file) {
  if (!file?.path) return;
  try {
    fs.unlinkSync(file.path);
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Could not remove uploaded media file.", error);
    }
  }
}

export function removeStoredMedia(mediaUrl) {
  const prefix = "/api/media/";
  if (typeof mediaUrl !== "string" || !mediaUrl.startsWith(prefix)) return;

  const filename = mediaUrl.slice(prefix.length);
  if (!/^[a-f0-9]{32}\.(jpg|png|gif|webp|mp4|webm)$/.test(filename)) return;
  fs.unlinkSync(path.join(mediaDirectory, filename));
}

export function parseArticleMedia(req, res, next) {
  mediaUpload.single("media")(req, res, (error) => {
    if (!error) return next();
    removeUploadedFile(req.file);

    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ error: "Media files must be 100 MB or smaller." });
    }
    if (error instanceof multer.MulterError) {
      return res.status(400).json({ error: "Upload one supported media file at a time." });
    }
    return res.status(400).json({ error: error.message });
  });
}
