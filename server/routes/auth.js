import { Router } from "express";
import "dotenv/config";
import db from "../db.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import nodemailer from "nodemailer";
import { createHash, randomBytes } from "crypto";

const configuredJwtSecret = (process.env.JWT_SECRET || "").trim();
if (process.env.NODE_ENV === "production" && !configuredJwtSecret) {
  throw new Error("JWT_SECRET must be set in production.");
}
if (configuredJwtSecret && Buffer.byteLength(configuredJwtSecret, "utf8") < 32) {
  throw new Error("JWT_SECRET must be at least 32 bytes.");
}
const JWT_SECRET = configuredJwtSecret || randomBytes(32).toString("hex");
if (!configuredJwtSecret) {
  console.warn("JWT_SECRET is unset; using a temporary development secret that changes on restart.");
}
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const APP_URL = (
  process.env.APP_URL ||
  process.env.RENDER_EXTERNAL_URL ||
  "http://localhost:5173"
).replace(/\/+$/, "");
const smtpPort = Number(process.env.SMTP_PORT || 587);
const mailer = process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    })
  : null;
const mailFrom = process.env.SMTP_FROM || process.env.SMTP_USER;

const router = Router();

router.post("/login", (req, res) => {
  const { username, email, password } = req.body;
  const loginName = (email || username || "").trim();
  const admin = db.prepare("SELECT * FROM admins WHERE username = ?").get(loginName);
  if (!admin || !bcrypt.compareSync(password || "", admin.password_hash)) {
    const journalist = db.prepare("SELECT * FROM journalists WHERE email = ?").get(loginName);
    if (!journalist || !bcrypt.compareSync(password || "", journalist.password_hash)) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    if (journalist.status !== "approved") {
      return res.status(403).json({
        error: journalist.status === "pending"
          ? "Your journalist application is awaiting admin approval."
          : "Your journalist application was not approved."
      });
    }
    const token = jwt.sign(
      { sub: journalist.id, role: "journalist", email: journalist.email, ver: journalist.auth_version },
      JWT_SECRET,
      { expiresIn: "12h" }
    );
    return res.json({ token, role: "journalist", name: journalist.name });
  }
  const token = jwt.sign(
    { sub: admin.id, role: "admin", username: admin.username, ver: admin.auth_version },
    JWT_SECRET,
    { expiresIn: "12h" }
  );
  res.json({ token, role: "admin", name: admin.username });
});

router.post("/journalist-applications", (req, res) => {
  const name = (req.body.name || "").trim();
  const email = (req.body.email || "").trim().toLowerCase();
  const password = req.body.password || "";
  if (!name || !email || !password) {
    return res.status(400).json({ error: "Name, email, and password are required." });
  }
  if (email === ADMIN_EMAIL) {
    return res.status(409).json({ error: "An account with that email already exists." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Enter a valid email address." });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: "Password must be at least 8 characters." });
  }
  try {
    db.prepare(
      "INSERT INTO journalists (name, email, password_hash) VALUES (?, ?, ?)"
    ).run(name, email, bcrypt.hashSync(password, 10));
    res.status(201).json({ message: "Application submitted for admin approval." });
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
      return res.status(409).json({ error: "An account with that email already exists." });
    }
    throw error;
  }
});

router.post("/forgot-password", async (req, res) => {
  if (!mailer || !mailFrom) {
    return res.status(503).json({ error: "Password reset email is not configured. Contact the site owner." });
  }
  const email = (req.body.email || "").trim().toLowerCase();
  if (!email) return res.status(400).json({ error: "Email is required." });

  const admin = email === ADMIN_EMAIL
    ? db.prepare("SELECT id FROM admins ORDER BY id LIMIT 1").get()
    : null;
  const journalist = admin ? null : db.prepare("SELECT id FROM journalists WHERE email = ?").get(email);
  const account = admin
    ? { id: admin.id, type: "admin" }
    : journalist
      ? { id: journalist.id, type: "journalist" }
      : null;

  if (account) {
    const token = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const now = Date.now();
    const expiresAt = now + 60 * 60 * 1000;
    const shouldSend = db.transaction(() => {
      db.prepare("DELETE FROM password_resets WHERE expires_at <= ?").run(Date.now());
      const recentRequest = db.prepare(
        "SELECT token_hash FROM password_resets WHERE account_type = ? AND account_id = ? AND created_at > ?"
      ).get(account.type, account.id, now - 60 * 1000);
      if (recentRequest) return false;
      db.prepare("DELETE FROM password_resets WHERE account_type = ? AND account_id = ?")
        .run(account.type, account.id);
      db.prepare(
        "INSERT INTO password_resets (token_hash, account_type, account_id, expires_at) VALUES (?, ?, ?, ?)"
      ).run(tokenHash, account.type, account.id, expiresAt);
      return true;
    }).immediate();

    if (shouldSend) {
      const resetLink = `${APP_URL}/reset-password?token=${token}`;
      try {
        await mailer.sendMail({
          from: mailFrom,
          to: email,
          subject: "Reset your Valley Express News password",
          text: `Use this link to reset your password. It expires in one hour:\n\n${resetLink}\n\nIf you did not request this, you can ignore this email.`,
          html: `<p>Use this link to reset your password. It expires in one hour:</p><p><a href="${resetLink}">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`
        });
      } catch (error) {
        db.prepare("DELETE FROM password_resets WHERE token_hash = ?").run(tokenHash);
        console.error("Password reset email delivery failed.", {
          code: error.code || "UNKNOWN",
          responseCode: error.responseCode || null
        });
        return res.status(503).json({ error: "Unable to send a reset email right now. Please try again later." });
      }
    }
  }

  res.json({ message: "If an account exists for that email, a password reset link will be sent." });
});

router.post("/reset-password", (req, res) => {
  const { token, password } = req.body;
  if (typeof token !== "string" || !token || typeof password !== "string") {
    return res.status(400).json({ error: "A reset token and new password are required." });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: "Password must be at least 8 characters." });
  }
  if (Buffer.byteLength(password, "utf8") > 72) {
    return res.status(400).json({ error: "Password must be 72 bytes or fewer." });
  }

  const tokenHash = createHash("sha256").update(token).digest("hex");
  const reset = db.prepare(
    "SELECT account_type, account_id FROM password_resets WHERE token_hash = ? AND expires_at > ?"
  ).get(tokenHash, Date.now());
  if (!reset) return res.status(400).json({ error: "This password reset link is invalid or has expired." });

  const passwordHash = bcrypt.hashSync(password, 10);
  const resetPassword = db.transaction(() => {
    const currentReset = db.prepare(
      "SELECT account_type, account_id FROM password_resets WHERE token_hash = ? AND expires_at > ?"
    ).get(tokenHash, Date.now());
    if (!currentReset) return false;

    const table = currentReset.account_type === "admin" ? "admins" : "journalists";
    const updated = db.prepare(
      `UPDATE ${table} SET password_hash = ?, auth_version = auth_version + 1 WHERE id = ?`
    )
      .run(passwordHash, currentReset.account_id);
    db.prepare("DELETE FROM password_resets WHERE token_hash = ?").run(tokenHash);
    return updated.changes === 1;
  }).immediate();

  if (!resetPassword) {
    return res.status(400).json({ error: "This password reset link is invalid or has expired." });
  }
  res.json({ message: "Password updated. You can now sign in." });
});

router.get("/journalist-applications", requireAuth, requireAdmin, (_req, res) => {
  const applications = db.prepare(
    "SELECT id, name, email, created_at FROM journalists WHERE status = 'pending' ORDER BY created_at ASC"
  ).all();
  res.json(applications);
});

router.patch("/journalist-applications/:id", requireAuth, requireAdmin, (req, res) => {
  const { status } = req.body;
  if (!["approved", "rejected"].includes(status)) {
    return res.status(400).json({ error: "Status must be approved or rejected." });
  }
  const result = db.prepare(
    "UPDATE journalists SET status = ? WHERE id = ? AND status = 'pending'"
  ).run(status, req.params.id);
  if (result.changes === 0) {
    return res.status(404).json({ error: "Pending journalist application not found." });
  }
  res.json({ ok: true });
});

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Missing auth token" });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const role = payload.role || "admin";
    if (role === "admin") {
      const admin = db.prepare("SELECT id, username, auth_version FROM admins WHERE id = ?").get(payload.sub);
      if (!admin || (payload.ver ?? 0) !== admin.auth_version) {
        return res.status(401).json({ error: "Invalid or expired token" });
      }
      req.user = { id: admin.id, role: "admin", name: admin.username };
      return next();
    }
    if (role === "journalist") {
      const journalist = db.prepare(
        "SELECT id, name, status, auth_version FROM journalists WHERE id = ?"
      ).get(payload.sub);
      if (!journalist || (payload.ver ?? 0) !== journalist.auth_version) {
        return res.status(401).json({ error: "Invalid or expired token" });
      }
      if (journalist.status !== "approved") {
        return res.status(403).json({ error: "Journalist account is not approved." });
      }
      req.user = { id: journalist.id, role: "journalist", name: journalist.name };
      return next();
    }
    return res.status(401).json({ error: "Invalid or expired token" });
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ error: "Admin access required." });
  }
  next();
}

export default router;
