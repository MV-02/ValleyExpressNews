import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import articlesRouter from "./routes/articles.js";
import categoriesRouter from "./routes/categories.js";
import authRouter from "./routes/auth.js";
import rssRouter from "./routes/rss.js";
import { rateLimit } from "express-rate-limit";
import { mediaDirectory } from "./media.js";

const app = express();
const PORT = process.env.PORT || 4000;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientBuildDirectory = path.resolve(__dirname, "../client/dist");
const allowedOrigins = (process.env.CORS_ORIGINS || (
  process.env.NODE_ENV === "production" ? "" : "http://localhost:5173"
)).split(",").map((origin) => origin.trim()).filter(Boolean);
const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS || 0);

if (!Number.isSafeInteger(trustProxyHops) || trustProxyHops < 0) {
  throw new Error("TRUST_PROXY_HOPS must be a non-negative integer.");
}

app.set("trust proxy", trustProxyHops);
app.use(cors({ origin: allowedOrigins }));
app.use(express.json());
app.use("/api/media", express.static(mediaDirectory, {
  dotfiles: "deny",
  index: false,
  maxAge: "1d"
}));

const createLimiter = (limit, message) => rateLimit({
  windowMs: 15 * 60 * 1000,
  limit,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: message }
});

app.post("/api/auth/login", createLimiter(10, "Too many sign-in attempts. Try again later."));
app.post("/api/auth/journalist-applications", createLimiter(5, "Too many applications. Try again later."));
app.post("/api/auth/forgot-password", createLimiter(5, "Too many reset requests. Try again later."));
app.post("/api/auth/reset-password", createLimiter(10, "Too many password reset attempts. Try again later."));

app.use("/api/articles", articlesRouter);
app.use("/api/rss.xml", rssRouter);
app.use("/api/categories", categoriesRouter);
app.use("/api/auth", authRouter);

app.get("/api/health", (req, res) => res.json({ ok: true }));
app.use("/api", (req, res) => res.status(404).json({ error: "API route not found." }));
app.use(express.static(clientBuildDirectory, { index: false }));
app.get("*", (req, res, next) => {
  res.sendFile(path.join(clientBuildDirectory, "index.html"), (error) => {
    if (error) next(error);
  });
});

app.listen(PORT, () => {
  console.log(`News API running on http://localhost:${PORT}`);
});
