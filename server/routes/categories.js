import { Router } from "express";
import db from "../db.js";
import slugify from "slugify";
import { requireAuth, requireAdmin } from "./auth.js";

const router = Router();

function getCategoryInput(value) {
  if (typeof value !== "string") return null;
  const name = value.trim();
  const slug = slugify(name, { lower: true, strict: true });
  if (!name || name.length > 60 || !slug) return null;
  return { name, slug };
}

router.get("/", (req, res) => {
  const rows = db.prepare("SELECT * FROM categories ORDER BY name").all();
  res.json(rows);
});

router.post("/", requireAuth, requireAdmin, (req, res) => {
  const category = getCategoryInput(req.body?.name);
  if (!category) {
    return res.status(400).json({ error: "Enter a category name of 1 to 60 characters." });
  }

  try {
    const result = db.prepare("INSERT INTO categories (name, slug) VALUES (?, ?)").run(category.name, category.slug);
    res.status(201).json({ id: result.lastInsertRowid, ...category });
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
      return res.status(409).json({ error: "That category name or URL slug is already in use." });
    }
    throw error;
  }
});

router.put("/:id", requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ error: "Invalid category id." });
  }

  const existing = db.prepare("SELECT id FROM categories WHERE id = ?").get(id);
  if (!existing) return res.status(404).json({ error: "Category not found." });

  const category = getCategoryInput(req.body?.name);
  if (!category) {
    return res.status(400).json({ error: "Enter a category name of 1 to 60 characters." });
  }

  try {
    db.prepare("UPDATE categories SET name = ?, slug = ? WHERE id = ?").run(category.name, category.slug, id);
    res.json({ id, ...category });
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
      return res.status(409).json({ error: "That category name or URL slug is already in use." });
    }
    throw error;
  }
});

router.delete("/:id", requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ error: "Invalid category id." });
  }

  const result = db.transaction(() => {
    const category = db.prepare("SELECT id FROM categories WHERE id = ?").get(id);
    if (!category) return "missing";

    const assigned = db.prepare("SELECT COUNT(*) AS count FROM articles WHERE category_id = ?").get(id).count;
    if (assigned > 0) return "in_use";

    db.prepare("DELETE FROM categories WHERE id = ?").run(id);
    return "deleted";
  }).immediate();

  if (result === "missing") return res.status(404).json({ error: "Category not found." });
  if (result === "in_use") {
    return res.status(409).json({ error: "This category has articles. Move or delete those articles before removing the category." });
  }
  res.json({ ok: true });
});

export default router;
