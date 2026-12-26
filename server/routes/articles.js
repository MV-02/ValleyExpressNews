import { Router } from "express";
import db from "../db.js";
import slugify from "slugify";
import { requireAuth, requireAdmin } from "./auth.js";
import {
  isValidMediaFile,
  mediaTypeForMime,
  mediaUrlForFile,
  parseArticleMedia,
  removeStoredMedia,
  removeUploadedFile
} from "../media.js";

const router = Router();
const DEFAULT_EXPIRY_DAYS = 7;
const MANAGEMENT_PAGE_SIZE = 25;

function toSqlDateTime(date) {
  return date.toISOString().slice(0, 19).replace("T", " ");
}

function parseExpiresAt(value) {
  if (typeof value !== "string" || !/(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return { value: toSqlDateTime(date), timestamp: date.getTime() };
}

function getDefaultExpiresAt() {
  const timestamp = Date.now() + DEFAULT_EXPIRY_DAYS * 24 * 60 * 60 * 1000;
  return { value: toSqlDateTime(new Date(timestamp)), timestamp };
}

function isEnabled(value) {
  return value === true || value === 1 || value === "true" || value === "1";
}

function safelyRemoveStoredMedia(mediaUrl) {
  try {
    removeStoredMedia(mediaUrl);
  } catch (error) {
    if (error.code !== "ENOENT") console.error("Could not remove article media file.", error);
  }
}

function requireArticleAccess(req, res, next) {
  const existing = db.prepare("SELECT * FROM articles WHERE id = ?").get(req.params.id);
  if (!existing) return res.status(404).json({ error: "Article not found" });
  if (req.user.role === "journalist" && existing.journalist_id !== req.user.id) {
    return res.status(403).json({ error: "You can only edit your own articles." });
  }
  req.article = existing;
  next();
}

const baseSelect = `
  SELECT articles.id, articles.title, articles.slug, articles.summary, articles.content,
         articles.author, articles.image_url, articles.media_type, articles.expires_at,
         articles.is_breaking, articles.is_featured,
         articles.published_at, articles.updated_at,
         categories.name AS category, categories.slug AS category_slug
  FROM articles
  JOIN categories ON categories.id = articles.category_id
`;

// GET /api/articles?category=slug&search=term&limit=20
router.get("/", (req, res) => {
  const { category, search, breaking, featured, limit } = req.query;
  let query = baseSelect;
  const clauses = [];
  const params = {};

  if (category) {
    clauses.push("categories.slug = @category");
    params.category = category;
  }
  if (search) {
    clauses.push("(articles.title LIKE @search OR articles.summary LIKE @search)");
    params.search = `%${search}%`;
  }
  if (breaking) {
    clauses.push("articles.is_breaking = 1");
  }
  if (featured) {
    clauses.push("articles.is_featured = 1");
  }
  clauses.push("(articles.expires_at IS NULL OR articles.expires_at > datetime('now'))");
  if (clauses.length) query += " WHERE " + clauses.join(" AND ");
  query += " ORDER BY articles.published_at DESC";
  if (limit) query += ` LIMIT ${parseInt(limit, 10) || 20}`;

  const rows = db.prepare(query).all(params);
  res.json(rows);
});

router.get("/mine", requireAuth, (req, res) => {
  const query = req.user.role === "admin"
    ? baseSelect + " ORDER BY articles.published_at DESC"
    : baseSelect + " WHERE articles.journalist_id = @journalist_id ORDER BY articles.published_at DESC";
  const params = req.user.role === "admin" ? {} : { journalist_id: req.user.id };
  res.json(db.prepare(query).all(params));
});

router.get("/manage", requireAuth, requireAdmin, (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const category = typeof req.query.category === "string" ? req.query.category : "";
  const status = typeof req.query.status === "string" ? req.query.status : "all";
  const page = req.query.page === undefined ? 1 : Number(req.query.page);
  if (search.length > 120) {
    return res.status(400).json({ error: "Search text must be 120 characters or fewer." });
  }
  if (!["all", "active", "expired", "no-expiry"].includes(status)) {
    return res.status(400).json({ error: "Invalid article status filter." });
  }
  if (!Number.isSafeInteger(page) || page < 1) {
    return res.status(400).json({ error: "Page must be a positive integer." });
  }

  const clauses = [];
  const params = {};
  if (search) {
    clauses.push("(articles.title LIKE @search OR articles.summary LIKE @search OR articles.author LIKE @search)");
    params.search = `%${search}%`;
  }
  if (category) {
    clauses.push("categories.slug = @category");
    params.category = category;
  }
  if (status === "active") {
    clauses.push("(articles.expires_at IS NULL OR articles.expires_at > datetime('now'))");
  } else if (status === "expired") {
    clauses.push("articles.expires_at IS NOT NULL AND articles.expires_at <= datetime('now')");
  } else if (status === "no-expiry") {
    clauses.push("articles.expires_at IS NULL");
  }

  const whereClause = clauses.length ? ` WHERE ${clauses.join(" AND ")}` : "";
  const total = db.prepare(
    `SELECT COUNT(*) AS total FROM articles
     JOIN categories ON categories.id = articles.category_id${whereClause}`
  ).get(params).total;
  const articles = db.prepare(
    `${baseSelect}${whereClause}
     ORDER BY articles.published_at DESC
     LIMIT @limit OFFSET @offset`
  ).all({
    ...params,
    limit: MANAGEMENT_PAGE_SIZE,
    offset: (page - 1) * MANAGEMENT_PAGE_SIZE
  });

  res.json({
    articles,
    total,
    page,
    pageSize: MANAGEMENT_PAGE_SIZE,
    totalPages: Math.ceil(total / MANAGEMENT_PAGE_SIZE)
  });
});

router.get("/manage/:id", requireAuth, requireArticleAccess, (req, res) => {
  const article = db.prepare(baseSelect + " WHERE articles.id = ?").get(req.params.id);
  res.json(article);
});

// GET /api/articles/:slug
router.get("/:slug", (req, res) => {
  const row = db.prepare(
    baseSelect + " WHERE articles.slug = @slug AND (articles.expires_at IS NULL OR articles.expires_at > datetime('now'))"
  ).get({ slug: req.params.slug });
  if (!row) return res.status(404).json({ error: "Article not found" });
  res.json(row);
});

// POST /api/articles
router.post("/", requireAuth, parseArticleMedia, (req, res) => {
  const { title, summary, content, category_id, author, image_url, media_type, is_breaking, is_featured } = req.body;
  const expiresAt = req.body?.expires_at === undefined || req.body?.expires_at === null || req.body.expires_at === ""
    ? getDefaultExpiresAt()
    : parseExpiresAt(req.body.expires_at);
  if (!title || !summary || !content || !category_id || (req.user.role === "admin" && !author)) {
    removeUploadedFile(req.file);
    return res.status(400).json({ error: "Missing required fields" });
  }
  if (!expiresAt || expiresAt.timestamp <= Date.now()) {
    removeUploadedFile(req.file);
    return res.status(400).json({ error: "Enter an expiration time in the future." });
  }
  if (req.file && !isValidMediaFile(req.file)) {
    removeUploadedFile(req.file);
    return res.status(400).json({ error: "The uploaded file content does not match its media type." });
  }
  const slug = slugify(title, { lower: true, strict: true });
  const articleMediaUrl = req.file ? mediaUrlForFile(req.file) : (image_url || null);
  const articleMediaType = req.file
    ? mediaTypeForMime(req.file.mimetype)
    : (articleMediaUrl && media_type === "video" ? "video" : "image");
  const journalist = req.user.role === "journalist"
    ? db.prepare("SELECT name FROM journalists WHERE id = ?").get(req.user.id)
    : null;
  try {
    const info = db
      .prepare(
        `INSERT INTO articles
          (title, slug, summary, content, category_id, author, image_url, media_type, expires_at,
           is_breaking, is_featured, journalist_id)
         VALUES
          (@title, @slug, @summary, @content, @category_id, @author, @image_url, @media_type, @expires_at,
           @is_breaking, @is_featured, @journalist_id)`
      )
      .run({
        title,
        slug,
        summary,
        content,
        category_id,
        author: journalist ? journalist.name : author,
        image_url: articleMediaUrl,
        media_type: articleMediaType,
        expires_at: expiresAt.value,
        is_breaking: req.user.role === "admin" && isEnabled(is_breaking) ? 1 : 0,
        is_featured: req.user.role === "admin" && isEnabled(is_featured) ? 1 : 0,
        journalist_id: journalist ? req.user.id : null
      });
    res.status(201).json({ id: info.lastInsertRowid, slug });
  } catch (e) {
    removeUploadedFile(req.file);
    if (e.code === "SQLITE_CONSTRAINT_UNIQUE") {
      return res.status(400).json({ error: "Could not create article (slug may already exist)" });
    }
    throw e;
  }
});

// PUT /api/articles/:id
router.put("/:id", requireAuth, requireArticleAccess, parseArticleMedia, (req, res) => {
  const { title, summary, content, category_id, author, image_url, media_type, is_breaking, is_featured } = req.body;
  const existing = req.article;
  const expiresAt = req.body?.expires_at === undefined
    ? { valid: true, value: existing.expires_at }
    : req.body.expires_at === null || req.body.expires_at === ""
      ? { valid: true, value: null }
      : (() => {
          const parsed = parseExpiresAt(req.body.expires_at);
          return parsed ? { valid: true, value: parsed.value } : { valid: false, value: null };
        })();
  if (!expiresAt.valid) {
    removeUploadedFile(req.file);
    return res.status(400).json({ error: "Enter a valid expiration date and time." });
  }
  if (req.file && !isValidMediaFile(req.file)) {
    removeUploadedFile(req.file);
    return res.status(400).json({ error: "The uploaded file content does not match its media type." });
  }

  const slug = title ? slugify(title, { lower: true, strict: true }) : existing.slug;
  const nextImageUrl = req.file
    ? mediaUrlForFile(req.file)
    : (image_url !== undefined ? image_url : existing.image_url);
  const nextMediaType = req.file
    ? mediaTypeForMime(req.file.mimetype)
    : (!nextImageUrl ? "image" : (media_type === "video" ? "video" : (media_type === "image" ? "image" : existing.media_type)));
  const journalist = req.user.role === "journalist"
    ? db.prepare("SELECT name FROM journalists WHERE id = ?").get(req.user.id)
    : null;

  try {
    db.prepare(
      `UPDATE articles SET
        title = @title, slug = @slug, summary = @summary, content = @content,
        category_id = @category_id, author = @author, image_url = @image_url, media_type = @media_type,
        expires_at = @expires_at, is_breaking = @is_breaking,
        is_featured = @is_featured, updated_at = datetime('now')
       WHERE id = @id`
    ).run({
      id: req.params.id,
      title: title ?? existing.title,
      slug,
      summary: summary ?? existing.summary,
      content: content ?? existing.content,
      category_id: category_id ?? existing.category_id,
      author: journalist ? journalist.name : (author ?? existing.author),
      image_url: nextImageUrl,
      media_type: nextMediaType,
      expires_at: expiresAt.value,
      is_breaking: req.user.role === "admin"
        ? (is_breaking !== undefined ? (isEnabled(is_breaking) ? 1 : 0) : existing.is_breaking)
        : existing.is_breaking,
      is_featured: req.user.role === "admin"
        ? (is_featured !== undefined ? (isEnabled(is_featured) ? 1 : 0) : existing.is_featured)
        : existing.is_featured
    });
  } catch (e) {
    removeUploadedFile(req.file);
    if (e.code === "SQLITE_CONSTRAINT_UNIQUE") {
      return res.status(400).json({ error: "Could not update article (slug may already exist)" });
    }
    throw e;
  }

  if (existing.image_url !== nextImageUrl) safelyRemoveStoredMedia(existing.image_url);
  res.json({ ok: true, slug });
});

// DELETE /api/articles/:id
router.delete("/:id", requireAuth, (req, res) => {
  const article = db.prepare("SELECT journalist_id, image_url FROM articles WHERE id = ?").get(req.params.id);
  if (!article) return res.status(404).json({ error: "Article not found" });
  if (req.user.role === "journalist") {
    if (article.journalist_id !== req.user.id) {
      return res.status(403).json({ error: "You can only delete your own articles." });
    }
  }
  db.prepare("DELETE FROM articles WHERE id = ?").run(req.params.id);
  safelyRemoveStoredMedia(article.image_url);
  res.json({ ok: true });
});

export default router;
