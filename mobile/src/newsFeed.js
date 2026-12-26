import { XMLParser } from "fast-xml-parser";

const RSS_URL = process.env.EXPO_PUBLIC_RSS_URL || "https://valleyexpressnews.in/api/rss.xml";
const parser = new XMLParser({ ignoreAttributes: false, parseTagValue: false });
let cachedArticles = [];

function readText(value) {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (value && typeof value === "object" && "#text" in value) return String(value["#text"]);
  return "";
}

function normalizeMedia(value) {
  const media = Array.isArray(value) ? value[0] : value;
  const url = media && typeof media === "object" ? media["@_url"] : "";
  const medium = media && typeof media === "object" ? media["@_medium"] : "";
  if (typeof url !== "string" || !/^https?:\/\//i.test(url)) return null;
  return { url, type: medium === "video" ? "video" : "image" };
}

function getArticleSlug(link) {
  const match = link.match(/\/article\/([^/?#]+)/);
  if (!match) return "";
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return "";
  }
}

function parseFeed(xml) {
  const channel = parser.parse(xml)?.rss?.channel;
  if (!channel) throw new Error("The RSS response is not a valid Valley Express News feed.");
  const rawItems = channel.item ? (Array.isArray(channel.item) ? channel.item : [channel.item]) : [];
  return rawItems.map((item, index) => {
    const category = Array.isArray(item.category) ? item.category[0] : item.category;
    const media = normalizeMedia(item["media:content"]);
    const link = readText(item.link);
    return {
      id: readText(item.guid) || link || `article-${index}`,
      slug: getArticleSlug(link),
      title: readText(item.title),
      summary: readText(item.description),
      content: readText(item["content:encoded"]) || readText(item.description),
      author: readText(item["dc:creator"]),
      link,
      category: readText(category),
      publishedAt: readText(item.pubDate),
      mediaUrl: media?.url || "",
      mediaType: media?.type || "image"
    };
  }).filter((item) => item.title && item.link && item.slug);
}

export async function fetchNewsFeed() {
  const response = await fetch(RSS_URL, {
    headers: { Accept: "application/rss+xml, application/xml, text/xml" }
  });
  if (!response.ok) throw new Error(`Feed request failed (${response.status}).`);
  cachedArticles = parseFeed(await response.text());
  return cachedArticles;
}

export function findCachedArticle(slug) {
  return cachedArticles.find((article) => article.slug === slug) || null;
}

export function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString();
}
