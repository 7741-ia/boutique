import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { seedData } from "../data/seed.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.resolve(__dirname, "../data/db.json");
const EXPORTS_DIR = path.resolve(__dirname, "../data/exports");
const BACKUPS_DIR = path.resolve(__dirname, "../data/backups");

function ensureDirectories() {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  fs.mkdirSync(EXPORTS_DIR, { recursive: true });
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
}

function ensureDb() {
  ensureDirectories();
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(seedData, null, 2), "utf-8");
  }
}

export function readDb() {
  ensureDb();
  return JSON.parse(fs.readFileSync(DB_PATH, "utf-8"));
}

export function writeDb(data) {
  ensureDb();
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), "utf-8");
  createBackup(data);
  return data;
}

export function createBackup(data) {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupPath = path.join(BACKUPS_DIR, `backup-${stamp}.json`);
  fs.writeFileSync(backupPath, JSON.stringify(data, null, 2), "utf-8");
}

export function generateId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function getExportsDir() {
  ensureDirectories();
  return EXPORTS_DIR;
}

export function getPublicFileUrl(fileName) {
  return `/exports/${fileName}`;
}
