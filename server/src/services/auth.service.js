const crypto = require("node:crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { getDb } = require("../db/connection");
const { AppError } = require("../utils/AppError");

const SALT_ROUNDS = 10;

function toPublicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    createdAt: row.created_at,
  };
}

function parseDurationMs(duration = "7d") {
  const match = String(duration)
    .trim()
    .match(/^(\d+)([smhd])$/i);
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * multipliers[unit];
}

function signAuthToken(user, env) {
  return jwt.sign({ sub: user.id, role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

function verifyAuthToken(token, env) {
  return jwt.verify(token, env.JWT_SECRET);
}

function getCookieOptions(env) {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
    maxAge: parseDurationMs(env.JWT_EXPIRES_IN),
  };
}

function findUserById(id) {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT id, name, email, role, created_at FROM users WHERE id = ?"
    )
    .get(id);
  return toPublicUser(row);
}

async function registerUser({ name, email, password }) {
  const db = getDb();
  const normalizedEmail = email.trim().toLowerCase();

  const existing = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(normalizedEmail);
  if (existing) {
    throw new AppError(
      409,
      "EMAIL_IN_USE",
      "An account with this email already exists"
    );
  }

  const id = crypto.randomUUID();
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'user', ?, ?)`
  ).run(id, name.trim(), normalizedEmail, passwordHash, now, now);

  return {
    id,
    name: name.trim(),
    email: normalizedEmail,
    role: "user",
    createdAt: now,
  };
}

async function authenticateUser({ email, password }) {
  const db = getDb();
  const normalizedEmail = email.trim().toLowerCase();

  const row = db
    .prepare(
      `SELECT id, name, email, password_hash, role, created_at
       FROM users WHERE email = ?`
    )
    .get(normalizedEmail);

  if (!row) {
    throw new AppError(
      401,
      "INVALID_CREDENTIALS",
      "Invalid email or password"
    );
  }

  const isMatch = await bcrypt.compare(password, row.password_hash);
  if (!isMatch) {
    throw new AppError(
      401,
      "INVALID_CREDENTIALS",
      "Invalid email or password"
    );
  }

  return toPublicUser(row);
}

module.exports = {
  toPublicUser,
  parseDurationMs,
  signAuthToken,
  verifyAuthToken,
  getCookieOptions,
  findUserById,
  registerUser,
  authenticateUser,
};
