import { Router } from "express";
import db from "../db.js";

const router = Router();

function escapeXml(value) {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/[<>&'"]/g, (character) => ({
      "<": "&lt;",
      ">": "&gt;",
      "&": "&amp;",
      "'": "&apos;",
      "\"": "&quot;"
    })[character]);
}

function asCdata(value) {
  const content = String(value ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
  return `<![CDATA[${content.replace(/\]\]>/g, "]]]]><![CDATA[>")}]]>`;
}

function getPublicUrl(value, fallback) {
  const url = new URL(value || fallback);
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("RSS public URLs must use HTTP or HTTPS.");
  }
  return url.origin;
}

function getMediaUrl(mediaUrl, apiOrigin) {
  if (!mediaUrl) return null;
  try {
    const url = new URL(mediaUrl, apiOrigin);
    return ["http:", "https:"].includes(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}

function formatPublishedDate(value) {
  const normalized = value.includes("T") ? value : value.replace(" ", "T");
  const date = new Date(/(?:Z|[+-]\d{2}:\d{2})$/i.test(normalized) ? normalized : `${normalized}Z`);
  return date.toUTCString();
}

router.get("/", (req, res) => {
  const siteOrigin = getPublicUrl(
    process.env.APP_URL || process.env.RENDER_EXTERNAL_URL,
    "http://localhost:5173"
  );
  const apiOrigin = getPublicUrl(
    process.env.PUBLIC_API_URL || process.env.RENDER_EXTERNAL_URL,
    `http://localhost:${process.env.PORT || 4000}`
  );
  const articles = db.prepare(`
    SELECT articles.title, articles.slug, articles.summary, articles.content, articles.author,
           articles.image_url, articles.media_type, articles.published_at,
           categories.name AS category
    FROM articles
    JOIN categories ON categories.id = articles.category_id
    WHERE articles.expires_at IS NULL OR articles.expires_at > datetime('now')
    ORDER BY articles.published_at DESC
    LIMIT 50
  `).all();

  const items = articles.map((article) => {
    const articleUrl = new URL(`/article/${encodeURIComponent(article.slug)}`, siteOrigin).toString();
    const mediaUrl = getMediaUrl(article.image_url, apiOrigin);
    const media = mediaUrl
      ? `<media:content url="${escapeXml(mediaUrl)}" medium="${article.media_type === "video" ? "video" : "image"}" />`
      : "";

    return `
      <item>
        <title>${escapeXml(article.title)}</title>
        <link>${escapeXml(articleUrl)}</link>
        <guid isPermaLink="true">${escapeXml(articleUrl)}</guid>
        <description>${asCdata(article.summary)}</description>
        <content:encoded>${asCdata(article.content)}</content:encoded>
        <dc:creator>${asCdata(article.author)}</dc:creator>
        <category>${escapeXml(article.category)}</category>
        <pubDate>${escapeXml(formatPublishedDate(article.published_at))}</pubDate>
        ${media}
      </item>`;
  }).join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0"
      xmlns:content="http://purl.org/rss/1.0/modules/content/"
      xmlns:dc="http://purl.org/dc/elements/1.1/"
      xmlns:media="http://search.yahoo.com/mrss/">
      <channel>
        <title>Valley Express News</title>
        <link>${escapeXml(siteOrigin)}</link>
        <description>Latest public news from Valley Express News.</description>
        <language>en-us</language>
        <lastBuildDate>${escapeXml(new Date().toUTCString())}</lastBuildDate>
        <ttl>10</ttl>
        ${items}
      </channel>
    </rss>`;

  res.set("Cache-Control", "public, max-age=600");
  res.set("Content-Type", "application/rss+xml; charset=utf-8").send(xml);
});

export default router;
