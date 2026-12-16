import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = process.cwd();

export const PORT = Number(process.env.PORT) || 3000;
export const DB_PATH = path.resolve(ROOT_DIR, process.env.DB_PATH || './storage/fiklib.db');
export const STORAGE_DIR = path.resolve(ROOT_DIR, process.env.STORAGE_DIR || './storage/pdfs');
export const ADMIN_PASSCODE = (process.env.ADMIN_PASSCODE || '').trim();

// Session signing key from environment with an ephemeral in-memory fallback
export const SESSION_SECRET =
  (process.env.SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');

export function ensureStorageDirectories(): void {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  fs.mkdirSync(STORAGE_DIR, { recursive: true });
}

export function resolveSafePdfPath(filename: string): string | null {
  if (!filename || typeof filename !== 'string') return null;
  const cleanName = path.basename(filename);
  if (cleanName !== filename || !cleanName.endsWith('.pdf')) return null;
  const resolved = path.resolve(STORAGE_DIR, cleanName);
  if (!resolved.startsWith(STORAGE_DIR + path.sep)) {
    return null;
  }
  return resolved;
}
