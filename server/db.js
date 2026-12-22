import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export const DATA_DIR = path.resolve(process.env.DATA_DIR || './data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export const db = new DatabaseSync(path.join(DATA_DIR, 'unistack.db'));
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, pass TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student', branch TEXT DEFAULT '', pro_until TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS sessions(
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS projects(
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, category TEXT NOT NULL, subcategory TEXT DEFAULT '',
  difficulty TEXT NOT NULL DEFAULT 'Intermediate', domain TEXT DEFAULT '', stack TEXT DEFAULT '',
  overview TEXT NOT NULL, architecture TEXT DEFAULT '', outcomes TEXT DEFAULT '', monetization TEXT DEFAULT '',
  link TEXT DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS subjects(
  id INTEGER PRIMARY KEY, branch TEXT NOT NULL, regulation TEXT NOT NULL, semester INTEGER NOT NULL,
  name TEXT NOT NULL, code TEXT DEFAULT '', UNIQUE(branch, regulation, semester, name));
CREATE TABLE IF NOT EXISTS resources(
  id INTEGER PRIMARY KEY, subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  title TEXT NOT NULL, type TEXT NOT NULL, url TEXT DEFAULT '', file TEXT DEFAULT '', filename TEXT DEFAULT '',
  downloads INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS products(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, brand TEXT DEFAULT '', category TEXT NOT NULL,
  description TEXT DEFAULT '', price REAL NOT NULL DEFAULT 0, mrp REAL, url TEXT NOT NULL, image TEXT DEFAULT '',
  featured INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, clicks INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS opportunities(
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, org TEXT NOT NULL, type TEXT NOT NULL,
  location TEXT DEFAULT '', deadline TEXT DEFAULT '', url TEXT NOT NULL, description TEXT DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS user_data(
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, key TEXT NOT NULL, value TEXT NOT NULL,
  PRIMARY KEY(user_id, key));
CREATE TABLE IF NOT EXISTS payments(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan TEXT NOT NULL, amount INTEGER NOT NULL, method TEXT NOT NULL, order_id TEXT, ref TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
`);

export const all = (sql, ...p) => db.prepare(sql).all(...p);
export const get = (sql, ...p) => db.prepare(sql).get(...p);
export const run = (sql, ...p) => db.prepare(sql).run(...p);

export const DEFAULT_SETTINGS = {
  announcement: '', affiliate_tag: '', upi_id: '', upi_name: 'UniStack',
  price_semester: '149', price_year: '249', contact_email: ''
};
export function settings() {
  const s = { ...DEFAULT_SETTINGS };
  for (const r of all('SELECT key,value FROM settings')) s[r.key] = r.value;
  return s;
}
