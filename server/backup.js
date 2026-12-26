import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import db from "./db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backupDirectory = path.resolve(__dirname, process.env.BACKUP_DIR || "backups");
fs.mkdirSync(backupDirectory, { recursive: true });

const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupPath = path.join(backupDirectory, `news-${timestamp}.db`);

try {
  await db.backup(backupPath);
  console.log(`Database backup created: ${backupPath}`);
} finally {
  db.close();
}
