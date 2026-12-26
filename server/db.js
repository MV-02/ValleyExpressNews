import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const databasePath = path.resolve(__dirname, process.env.DATABASE_PATH || "news.db");
fs.mkdirSync(path.dirname(databasePath), { recursive: true });
const db = new Database(databasePath);

db.pragma("journal_mode = WAL");

db.exec(`
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  slug TEXT UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS journalists (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  auth_version INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS articles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  summary TEXT NOT NULL,
  content TEXT NOT NULL,
  category_id INTEGER NOT NULL,
  author TEXT NOT NULL,
  image_url TEXT,
  media_type TEXT NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video')),
  expires_at TEXT,
  is_breaking INTEGER NOT NULL DEFAULT 0,
  is_featured INTEGER NOT NULL DEFAULT 0,
  published_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  journalist_id INTEGER REFERENCES journalists(id),
  FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  auth_version INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY,
  account_type TEXT NOT NULL CHECK (account_type IN ('admin', 'journalist')),
  account_id INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
);
`);

for (const [table, column] of [
  ["journalists", "auth_version"],
  ["admins", "auth_version"]
]) {
  if (!db.pragma(`table_info(${table})`).some((item) => item.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} INTEGER NOT NULL DEFAULT 0`);
  }
}

const articleColumns = db.pragma("table_info(articles)");
if (!articleColumns.some((column) => column.name === "journalist_id")) {
  db.exec("ALTER TABLE articles ADD COLUMN journalist_id INTEGER REFERENCES journalists(id)");
}
if (!articleColumns.some((column) => column.name === "media_type")) {
  db.exec("ALTER TABLE articles ADD COLUMN media_type TEXT NOT NULL DEFAULT 'image'");
}
if (!articleColumns.some((column) => column.name === "expires_at")) {
  db.exec("ALTER TABLE articles ADD COLUMN expires_at TEXT");
}

db.exec("CREATE INDEX IF NOT EXISTS articles_journalist_id_idx ON articles(journalist_id)");
db.exec("CREATE INDEX IF NOT EXISTS articles_expires_at_idx ON articles(expires_at)");
db.exec("CREATE INDEX IF NOT EXISTS password_resets_account_idx ON password_resets(account_type, account_id)");

export default db;
