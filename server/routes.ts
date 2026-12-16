import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import multer from 'multer';
import {
  type AuthenticatedRequest,
  getSetupStatus,
  hashPassword,
  optionalAuth,
  requireAdmin,
  requireAuth,
  signSessionToken,
  verifyPassword,
} from './auth.ts';
import { ADMIN_PASSCODE, STORAGE_DIR, resolveSafePdfPath } from './config.ts';
import { db } from './db.ts';

const ALLOWED_DOC_TYPES = new Set([
  'Skripsi',
  'Tesis',
  'Disertasi',
  'Jurnal',
  'Artikel Ilmiah',
  'Laporan Penelitian',
  'Dokumen Akademik',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, STORAGE_DIR);
  },
  filename: (_req, _file, cb) => {
    cb(null, `${crypto.randomUUID()}.pdf`);
  },
});

const uploadPdf = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB max
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (file.mimetype === 'application/pdf' || ext === '.pdf') {
      cb(null, true);
    } else {
      cb(new Error('Hanya berkas PDF (.pdf) yang diperbolehkan.'));
    }
  },
});

function verifyPdfMagicBytes(filePath: string): boolean {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(5);
    const bytesRead = fs.readSync(fd, buf, 0, 5, 0);
    fs.closeSync(fd);
    return bytesRead === 5 && buf.toString('ascii') === '%PDF-';
  } catch {
    return false;
  }
}

function removeFileQuietly(filename: string | null | undefined): void {
  if (!filename) return;
  const safePath = resolveSafePdfPath(filename);
  if (safePath && fs.existsSync(safePath)) {
    try {
      fs.unlinkSync(safePath);
    } catch {
      // Ignore cleanup failure
    }
  }
}

function sanitizeDownloadFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'dokumen.pdf';
}

interface CollectionRow {
  id: string;
  dc_title: string;
  dc_description: string;
  dc_type: string;
  dc_date: number;
  dc_date_full: string;
  dc_publisher: string;
  dc_identifier: string;
  dc_language: string;
  dc_rights: string;
  dc_format: string;
  dc_source: string;
  dc_coverage: string;
  dc_relation: string;
  keywords: string;
  status: string;
  verification_note: string;
  pdf_filename: string;
  pdf_original_name: string;
  pdf_size: number;
  downloads_count: number;
  views_count: number;
  submitted_by: string | null;
  verified_by: string | null;
  created_at: string;
  updated_at: string;
}

function hydrateCollections(rows: CollectionRow[], userId?: string) {
  if (rows.length === 0) return [];

  const getAuthors = db.prepare(`
    SELECT a.id, a.name, a.email, a.affiliation, a.orcid, a.bio
    FROM authors a
    JOIN collection_authors ca ON ca.author_id = a.id
    WHERE ca.collection_id = ?
    ORDER BY ca.author_order ASC
  `);

  const getSubjects = db.prepare(`
    SELECT s.id, s.name, s.code, s.description
    FROM subjects s
    JOIN collection_subjects cs ON cs.subject_id = s.id
    WHERE cs.collection_id = ?
    ORDER BY s.name ASC
  `);

  const checkFav = userId
    ? db.prepare('SELECT 1 FROM favorites WHERE user_id = ? AND collection_id = ?')
    : null;

  return rows.map((row) => {
    const authors = getAuthors.all(row.id);
    const subjects = getSubjects.all(row.id);
    const isFavorite = checkFav ? Boolean(checkFav.get(userId, row.id)) : false;

    return {
      ...row,
      authors,
      subjects,
      is_favorite: isFavorite,
      pdf_url: `/api/collections/${encodeURIComponent(row.id)}/pdf`,
    };
  });
}

function generateCollectionId(year: number): string {
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  const countRow = db.prepare('SELECT COUNT(*) AS count FROM collections').get() as {
    count: number;
  };
  const seq = String(countRow.count + 1).padStart(3, '0');
  return `FL-${year}-${seq}-${rand}`;
}

function parseIdArray(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((v) => String(v).trim()).filter(Boolean);
        }
      } catch {
        return [];
      }
    }
    return trimmed
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function constantTimeMatch(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function registerApiRoutes(app: express.Application): void {
  const router = express.Router();

  router.get('/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'fiklib-repository' });
  });

  // ─────────────────────────────────────────────────────────────
  // AUTHENTICATION & ACCOUNT ROUTES
  // ─────────────────────────────────────────────────────────────
  router.get('/auth/setup-status', (_req: Request, res: Response) => {
    res.json(getSetupStatus());
  });

  router.post('/auth/claim-admin', (req: Request, res: Response) => {
    const { name, email, password, passcode } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Nama administrator minimal 2 karakter.' });
      return;
    }
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Alamat email tidak valid.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 8) {
      res.status(400).json({ error: 'Kata sandi minimal 8 karakter.' });
      return;
    }

    if (ADMIN_PASSCODE) {
      if (typeof passcode !== 'string' || !constantTimeMatch(passcode.trim(), ADMIN_PASSCODE)) {
        res.status(403).json({ error: 'Passcode administrator tidak sesuai.' });
        return;
      }
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    const userId = `usr-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);

    const claimTx = db.transaction(() => {
      const adminCount = (
        db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'").get() as {
          count: number;
        }
      ).count;

      if (adminCount > 0 && !ADMIN_PASSCODE) {
        throw new Error('ADMIN_ALREADY_CLAIMED');
      }

      const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
      if (existing) {
        throw new Error('EMAIL_EXISTS');
      }

      db.prepare(
        `INSERT INTO users (id, name, email, password_hash, role, affiliation, department, status, created_at)
         VALUES (?, ?, ?, ?, 'admin', 'UPT Perpustakaan Universitas FikLib', 'Kurator & Manajemen Repository', 'active', ?)`
      ).run(userId, cleanName, cleanEmail, passwordHash, now);
    });

    try {
      claimTx();
      const user = db
        .prepare(
          'SELECT id, name, email, role, affiliation, department, status, created_at FROM users WHERE id = ?'
        )
        .get(userId);
      const token = signSessionToken(userId);
      res.status(201).json({ token, user });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'ADMIN_ALREADY_CLAIMED') {
        res.status(409).json({
          error: 'Akun Administrator utama sudah diaktifkan. Silakan masuk dengan akun Anda.',
        });
        return;
      }
      if (msg === 'EMAIL_EXISTS') {
        res.status(409).json({ error: 'Email sudah terdaftar.' });
        return;
      }
      res.status(500).json({ error: 'Gagal mengaktifkan akun administrator.' });
    }
  });

  router.post('/auth/register', (req: Request, res: Response) => {
    const { name, email, password, affiliation, department } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Nama lengkap minimal 2 karakter.' });
      return;
    }
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Format email tidak valid.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 8) {
      res.status(400).json({ error: 'Kata sandi minimal 8 karakter.' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (existing) {
      res.status(409).json({ error: 'Alamat email sudah terdaftar.' });
      return;
    }

    const userId = `usr-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);

    db.prepare(
      `INSERT INTO users (id, name, email, password_hash, role, affiliation, department, status, created_at)
       VALUES (?, ?, ?, ?, 'user', ?, ?, 'active', ?)`
    ).run(
      userId,
      name.trim(),
      cleanEmail,
      passwordHash,
      typeof affiliation === 'string' && affiliation.trim()
        ? affiliation.trim().slice(0, 120)
        : 'Universitas FikLib',
      typeof department === 'string' ? department.trim().slice(0, 120) : '',
      now
    );

    const user = db
      .prepare(
        'SELECT id, name, email, role, affiliation, department, status, created_at FROM users WHERE id = ?'
      )
      .get(userId);
    const token = signSessionToken(userId);
    res.status(201).json({ token, user });
  });

  router.post('/auth/login', (req: Request, res: Response) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const row = db
      .prepare(
        'SELECT id, name, email, password_hash, role, affiliation, department, status, created_at FROM users WHERE email = ?'
      )
      .get(cleanEmail) as (Record<string, unknown> & { password_hash: string; status: string; id: string }) | undefined;

    if (!row || !verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'Email atau kata sandi salah.' });
      return;
    }
    if (row.status !== 'active') {
      res.status(403).json({ error: 'Akun Anda sedang dinonaktifkan oleh administrator.' });
      return;
    }

    const { password_hash: _removed, ...user } = row;
    const token = signSessionToken(row.id);
    res.json({ token, user });
  });

  router.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.user });
  });

  router.patch('/auth/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const { name, affiliation, department, currentPassword, newPassword } = req.body ?? {};
    const userId = req.user!.id;

    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Nama minimal 2 karakter.' });
      return;
    }

    if (newPassword) {
      if (typeof newPassword !== 'string' || newPassword.length < 8) {
        res.status(400).json({ error: 'Kata sandi baru minimal 8 karakter.' });
        return;
      }
      const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId) as {
        password_hash: string;
      };
      if (typeof currentPassword !== 'string' || !verifyPassword(currentPassword, row.password_hash)) {
        res.status(400).json({ error: 'Kata sandi saat ini tidak sesuai.' });
        return;
      }
      const nextHash = hashPassword(newPassword);
      db.prepare(
        'UPDATE users SET name = ?, affiliation = ?, department = ?, password_hash = ? WHERE id = ?'
      ).run(
        name.trim().slice(0, 120),
        typeof affiliation === 'string' ? affiliation.trim().slice(0, 120) : '',
        typeof department === 'string' ? department.trim().slice(0, 120) : '',
        nextHash,
        userId
      );
    } else {
      db.prepare('UPDATE users SET name = ?, affiliation = ?, department = ? WHERE id = ?').run(
        name.trim().slice(0, 120),
        typeof affiliation === 'string' ? affiliation.trim().slice(0, 120) : '',
        typeof department === 'string' ? department.trim().slice(0, 120) : '',
        userId
      );
    }

    const updated = db
      .prepare(
        'SELECT id, name, email, role, affiliation, department, status, created_at FROM users WHERE id = ?'
      )
      .get(userId);
    res.json({ user: updated });
  });

  // ─────────────────────────────────────────────────────────────
  // PUBLIC REPOSITORY STATS & CATALOG
  // ─────────────────────────────────────────────────────────────
  router.get('/stats', (_req: Request, res: Response) => {
    const totalCollections = (
      db.prepare("SELECT COUNT(*) AS count FROM collections WHERE status = 'published'").get() as {
        count: number;
      }
    ).count;
    const totalAuthors = (db.prepare('SELECT COUNT(*) AS count FROM authors').get() as { count: number }).count;
    const totalDownloads = (
      db
        .prepare("SELECT COALESCE(SUM(downloads_count), 0) AS total FROM collections WHERE status = 'published'")
        .get() as { total: number }
    ).total;
    const totalSubjects = (db.prepare('SELECT COUNT(*) AS count FROM subjects').get() as { count: number }).count;

    const byType = db
      .prepare(
        "SELECT dc_type AS type, COUNT(*) AS count FROM collections WHERE status = 'published' GROUP BY dc_type"
      )
      .all();

    const years = db
      .prepare(
        "SELECT DISTINCT dc_date AS year FROM collections WHERE status = 'published' ORDER BY dc_date DESC"
      )
      .all() as { year: number }[];

    res.json({
      totalCollections,
      totalAuthors,
      totalDownloads,
      totalSubjects,
      byType,
      years: years.map((y) => y.year),
    });
  });

  router.get('/collections', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const type = typeof req.query.type === 'string' ? req.query.type.trim() : '';
    const year = typeof req.query.year === 'string' ? Number(req.query.year) : 0;
    const subject = typeof req.query.subject === 'string' ? req.query.subject.trim() : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'latest';
    const limitParam = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);

    const conditions: string[] = ["c.status = 'published'"];
    const params: unknown[] = [];

    if (type && ALLOWED_DOC_TYPES.has(type)) {
      conditions.push('c.dc_type = ?');
      params.push(type);
    }

    if (year > 1900 && year < 2100) {
      conditions.push('c.dc_date = ?');
      params.push(year);
    }

    if (subject) {
      conditions.push(
        'EXISTS (SELECT 1 FROM collection_subjects cs JOIN subjects s ON s.id = cs.subject_id WHERE cs.collection_id = c.id AND (s.id = ? OR LOWER(s.name) = LOWER(?)))'
      );
      params.push(subject, subject);
    }

    if (q) {
      const pattern = `%${q}%`;
      conditions.push(`(
        c.dc_title LIKE ? OR
        c.dc_description LIKE ? OR
        c.keywords LIKE ? OR
        c.dc_identifier LIKE ? OR
        CAST(c.dc_date AS TEXT) LIKE ? OR
        EXISTS (
          SELECT 1 FROM collection_authors ca
          JOIN authors a ON a.id = ca.author_id
          WHERE ca.collection_id = c.id AND a.name LIKE ?
        ) OR
        EXISTS (
          SELECT 1 FROM collection_subjects cs
          JOIN subjects s ON s.id = cs.subject_id
          WHERE cs.collection_id = c.id AND s.name LIKE ?
        )
      )`);
      params.push(pattern, pattern, pattern, pattern, pattern, pattern, pattern);
    }

    let orderClause = 'c.dc_date DESC, c.created_at DESC';
    if (sort === 'popular') {
      orderClause = 'c.downloads_count DESC, c.views_count DESC';
    } else if (sort === 'title') {
      orderClause = 'c.dc_title ASC';
    }

    const sql = `
      SELECT c.* FROM collections c
      WHERE ${conditions.join(' AND ')}
      ORDER BY ${orderClause}
      LIMIT ?
    `;
    params.push(limitParam);

    const rows = db.prepare(sql).all(...params) as CollectionRow[];
    res.json({ collections: hydrateCollections(rows, req.user?.id) });
  });

  router.get('/collections/:id', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
    const id = req.params.id;
    const row = db.prepare('SELECT * FROM collections WHERE id = ?').get(id) as
      | CollectionRow
      | undefined;

    if (!row) {
      res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
      return;
    }

    const isOwnerOrAdmin =
      req.user && (req.user.role === 'admin' || req.user.id === row.submitted_by);
    if (row.status !== 'published' && !isOwnerOrAdmin) {
      res.status(404).json({ error: 'Dokumen belum diterbitkan atau tidak tersedia.' });
      return;
    }

    if (row.status === 'published') {
      db.prepare('UPDATE collections SET views_count = views_count + 1 WHERE id = ?').run(row.id);
      row.views_count += 1;
    }

    const [hydrated] = hydrateCollections([row], req.user?.id);
    res.json({ collection: hydrated });
  });

  router.get('/collections/:id/pdf', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
    const id = req.params.id;
    const isDownload = req.query.download === '1';

    const row = db.prepare('SELECT * FROM collections WHERE id = ?').get(id) as
      | CollectionRow
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Berkas tidak ditemukan.' });
      return;
    }

    const isOwnerOrAdmin =
      req.user && (req.user.role === 'admin' || req.user.id === row.submitted_by);
    if (row.status !== 'published' && !isOwnerOrAdmin) {
      res.status(403).json({ error: 'Dokumen belum dipublikasikan.' });
      return;
    }

    const safePath = resolveSafePdfPath(row.pdf_filename);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Berkas PDF tidak tersedia di storage server.' });
      return;
    }

    if (isDownload) {
      db.prepare('UPDATE collections SET downloads_count = downloads_count + 1 WHERE id = ?').run(
        row.id
      );
      if (req.user) {
        db.prepare(
          'INSERT INTO download_history (id, user_id, collection_id, downloaded_at) VALUES (?, ?, ?, ?)'
        ).run(`dl-${crypto.randomUUID()}`, req.user.id, row.id, new Date().toISOString());
      }
    }

    const safeName = sanitizeDownloadFilename(row.pdf_original_name || `${row.id}.pdf`);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `${isDownload ? 'attachment' : 'inline'}; filename="${safeName}"`
    );
    res.sendFile(safePath);
  });

  router.get('/authors', (_req: Request, res: Response) => {
    const authors = db
      .prepare(
        `SELECT a.*, COUNT(DISTINCT c.id) AS collection_count
         FROM authors a
         LEFT JOIN collection_authors ca ON ca.author_id = a.id
         LEFT JOIN collections c ON c.id = ca.collection_id AND c.status = 'published'
         GROUP BY a.id
         ORDER BY a.name ASC`
      )
      .all();
    res.json({ authors });
  });

  router.get('/subjects', (_req: Request, res: Response) => {
    const subjects = db
      .prepare(
        `SELECT s.*, COUNT(DISTINCT c.id) AS collection_count
         FROM subjects s
         LEFT JOIN collection_subjects cs ON cs.subject_id = s.id
         LEFT JOIN collections c ON c.id = cs.collection_id AND c.status = 'published'
         GROUP BY s.id
         ORDER BY s.name ASC`
      )
      .all();
    res.json({ subjects });
  });

  // ─────────────────────────────────────────────────────────────
  // USER WORKSPACE ROUTES (Favorites, Downloads, Self-Submission)
  // ─────────────────────────────────────────────────────────────
  router.get('/user/favorites', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT c.* FROM collections c
         JOIN favorites f ON f.collection_id = c.id
         WHERE f.user_id = ? AND c.status = 'published'
         ORDER BY f.created_at DESC`
      )
      .all(req.user!.id) as CollectionRow[];
    res.json({ favorites: hydrateCollections(rows, req.user!.id) });
  });

  router.post(
    '/user/favorites/:collectionId',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const { collectionId } = req.params;
      const col = db
        .prepare("SELECT id FROM collections WHERE id = ? AND status = 'published'")
        .get(collectionId);
      if (!col) {
        res.status(404).json({ error: 'Koleksi tidak ditemukan.' });
        return;
      }
      db.prepare(
        'INSERT OR IGNORE INTO favorites (id, user_id, collection_id, created_at) VALUES (?, ?, ?, ?)'
      ).run(`fav-${crypto.randomUUID()}`, req.user!.id, collectionId, new Date().toISOString());
      res.json({ ok: true, is_favorite: true });
    }
  );

  router.delete(
    '/user/favorites/:collectionId',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      db.prepare('DELETE FROM favorites WHERE user_id = ? AND collection_id = ?').run(
        req.user!.id,
        req.params.collectionId
      );
      res.json({ ok: true, is_favorite: false });
    }
  );

  router.get('/user/downloads', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const downloads = db
      .prepare(
        `SELECT dh.id AS history_id, dh.downloaded_at, c.id, c.dc_title, c.dc_type, c.dc_date, c.dc_identifier, c.pdf_original_name, c.pdf_size
         FROM download_history dh
         JOIN collections c ON c.id = dh.collection_id
         WHERE dh.user_id = ?
         ORDER BY dh.downloaded_at DESC
         LIMIT 50`
      )
      .all(req.user!.id);
    res.json({ downloads });
  });

  router.get('/user/submissions', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM collections WHERE submitted_by = ? ORDER BY created_at DESC')
      .all(req.user!.id) as CollectionRow[];
    res.json({ submissions: hydrateCollections(rows, req.user!.id) });
  });

  router.post(
    '/collections/submit',
    requireAuth,
    uploadPdf.single('pdf'),
    (req: AuthenticatedRequest, res: Response) => {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Berkas PDF wajib diunggah.' });
        return;
      }

      const uploadedSafePath = resolveSafePdfPath(file.filename);
      if (!uploadedSafePath || !verifyPdfMagicBytes(uploadedSafePath)) {
        removeFileQuietly(file.filename);
        res.status(400).json({ error: 'Berkas bukan dokumen PDF yang valid.' });
        return;
      }

      const body = req.body ?? {};
      const title = typeof body.dc_title === 'string' ? body.dc_title.trim() : '';
      const description = typeof body.dc_description === 'string' ? body.dc_description.trim() : '';
      const docType = typeof body.dc_type === 'string' ? body.dc_type.trim() : '';
      const year = Number(body.dc_date) || new Date().getFullYear();

      if (title.length < 5 || description.length < 10 || !ALLOWED_DOC_TYPES.has(docType)) {
        removeFileQuietly(file.filename);
        res.status(400).json({
          error: 'Judul, abstrak, dan jenis dokumen yang valid wajib diisi.',
        });
        return;
      }

      const id = generateCollectionId(year);
      const now = new Date().toISOString();
      const authorIds = parseIdArray(body.authorIds);
      const subjectIds = parseIdArray(body.subjectIds);
      const customAuthorName =
        typeof body.authorName === 'string' && body.authorName.trim()
          ? body.authorName.trim()
          : req.user!.name;

      const insertTx = db.transaction(() => {
        db.prepare(
          `INSERT INTO collections (
            id, dc_title, dc_description, dc_type, dc_date, dc_date_full,
            dc_publisher, dc_identifier, dc_language, dc_rights, dc_format,
            dc_source, dc_coverage, dc_relation, keywords, status,
            verification_note, pdf_filename, pdf_original_name, pdf_size,
            downloads_count, views_count, submitted_by, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'application/pdf', ?, ?, ?, ?, 'pending', '', ?, ?, ?, 0, 0, ?, ?, ?)`
        ).run(
          id,
          title.slice(0, 300),
          description.slice(0, 4000),
          docType,
          year,
          typeof body.dc_date_full === 'string' && body.dc_date_full.trim()
            ? body.dc_date_full.trim()
            : now.slice(0, 10),
          typeof body.dc_publisher === 'string' && body.dc_publisher.trim()
            ? body.dc_publisher.trim()
            : 'Universitas FikLib',
          `oai:fiklib.ac.id:${id}`,
          body.dc_language === 'en' ? 'en' : 'id',
          typeof body.dc_rights === 'string' && body.dc_rights.trim()
            ? body.dc_rights.trim()
            : 'Open Access (CC BY-NC-SA 4.0)',
          typeof body.dc_source === 'string' ? body.dc_source.trim() : req.user!.department || '',
          typeof body.dc_coverage === 'string' && body.dc_coverage.trim()
            ? body.dc_coverage.trim()
            : 'Indonesia',
          typeof body.dc_relation === 'string' ? body.dc_relation.trim() : '',
          typeof body.keywords === 'string' ? body.keywords.trim() : '',
          file.filename,
          file.originalname.slice(0, 180),
          file.size,
          req.user!.id,
          now,
          now
        );

        if (authorIds.length > 0) {
          const linkA = db.prepare(
            'INSERT OR IGNORE INTO collection_authors (collection_id, author_id, author_order) VALUES (?, ?, ?)'
          );
          authorIds.forEach((aid, idx) => linkA.run(id, aid, idx));
        } else {
          // Ensure an author record exists for the submitting researcher
          let existingAuthor = db
            .prepare('SELECT id FROM authors WHERE LOWER(name) = LOWER(?)')
            .get(customAuthorName) as { id: string } | undefined;
          if (!existingAuthor) {
            const newAuthId = `auth-${crypto.randomUUID()}`;
            db.prepare(
              'INSERT INTO authors (id, name, email, affiliation, orcid, bio, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
            ).run(
              newAuthId,
              customAuthorName,
              req.user!.email,
              req.user!.affiliation || 'Universitas FikLib',
              '',
              '',
              now
            );
            existingAuthor = { id: newAuthId };
          }
          db.prepare(
            'INSERT INTO collection_authors (collection_id, author_id, author_order) VALUES (?, ?, 0)'
          ).run(id, existingAuthor.id);
        }

        const linkS = db.prepare(
          'INSERT OR IGNORE INTO collection_subjects (collection_id, subject_id) VALUES (?, ?)'
        );
        subjectIds.forEach((sid) => linkS.run(id, sid));
      });

      insertTx();
      const created = db.prepare('SELECT * FROM collections WHERE id = ?').get(id) as CollectionRow;
      res.status(201).json({ collection: hydrateCollections([created], req.user!.id)[0] });
    }
  );

  // ─────────────────────────────────────────────────────────────
  // ADMIN DASHBOARD & MANAGEMENT ROUTES
  // ─────────────────────────────────────────────────────────────
  router.get('/admin/overview', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const totals = db
      .prepare(
        `SELECT
          COUNT(*) AS totalCollections,
          SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS publishedCollections,
          SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pendingCollections,
          SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejectedCollections,
          COALESCE(SUM(downloads_count), 0) AS totalDownloads,
          COALESCE(SUM(views_count), 0) AS totalViews
         FROM collections`
      )
      .get();

    const totalUsers = (db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number })
      .count;
    const totalAuthors = (db.prepare('SELECT COUNT(*) AS count FROM authors').get() as { count: number })
      .count;
    const totalSubjects = (
      db.prepare('SELECT COUNT(*) AS count FROM subjects').get() as { count: number }
    ).count;

    const byType = db
      .prepare(
        `SELECT dc_type AS type, COUNT(*) AS count, COALESCE(SUM(downloads_count), 0) AS downloads
         FROM collections
         GROUP BY dc_type
         ORDER BY count DESC`
      )
      .all();

    const topDownloaded = db
      .prepare(
        `SELECT id, dc_title, dc_type, dc_date, downloads_count, views_count, status
         FROM collections
         ORDER BY downloads_count DESC
         LIMIT 5`
      )
      .all();

    res.json({
      totals,
      totalUsers,
      totalAuthors,
      totalSubjects,
      byType,
      topDownloaded,
    });
  });

  router.get('/admin/collections', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    const conditions: string[] = ['1=1'];
    const params: unknown[] = [];

    if (status && ['pending', 'published', 'rejected'].includes(status)) {
      conditions.push('c.status = ?');
      params.push(status);
    }

    if (q) {
      const pattern = `%${q}%`;
      conditions.push(
        '(c.dc_title LIKE ? OR c.dc_identifier LIKE ? OR c.keywords LIKE ? OR c.dc_type LIKE ?)'
      );
      params.push(pattern, pattern, pattern, pattern);
    }

    const rows = db
      .prepare(
        `SELECT c.* FROM collections c WHERE ${conditions.join(' AND ')} ORDER BY c.created_at DESC`
      )
      .all(...params) as CollectionRow[];

    res.json({ collections: hydrateCollections(rows, req.user!.id) });
  });

  router.post(
    '/admin/collections',
    requireAdmin,
    uploadPdf.single('pdf'),
    (req: AuthenticatedRequest, res: Response) => {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Dokumen PDF wajib diunggah.' });
        return;
      }

      const uploadedSafePath = resolveSafePdfPath(file.filename);
      if (!uploadedSafePath || !verifyPdfMagicBytes(uploadedSafePath)) {
        removeFileQuietly(file.filename);
        res.status(400).json({ error: 'Berkas yang diunggah bukan PDF yang valid.' });
        return;
      }

      const body = req.body ?? {};
      const title = typeof body.dc_title === 'string' ? body.dc_title.trim() : '';
      const description = typeof body.dc_description === 'string' ? body.dc_description.trim() : '';
      const docType = typeof body.dc_type === 'string' ? body.dc_type.trim() : '';
      const year = Number(body.dc_date) || new Date().getFullYear();
      const status =
        body.status === 'pending' || body.status === 'published' ? body.status : 'published';

      if (title.length < 3 || description.length < 5 || !ALLOWED_DOC_TYPES.has(docType)) {
        removeFileQuietly(file.filename);
        res.status(400).json({ error: 'Judul, abstrak, dan jenis dokumen wajib diisi dengan benar.' });
        return;
      }

      const id = generateCollectionId(year);
      const now = new Date().toISOString();
      const authorIds = parseIdArray(body.authorIds);
      const subjectIds = parseIdArray(body.subjectIds);

      const createTx = db.transaction(() => {
        db.prepare(
          `INSERT INTO collections (
            id, dc_title, dc_description, dc_type, dc_date, dc_date_full,
            dc_publisher, dc_identifier, dc_language, dc_rights, dc_format,
            dc_source, dc_coverage, dc_relation, keywords, status,
            verification_note, pdf_filename, pdf_original_name, pdf_size,
            downloads_count, views_count, submitted_by, verified_by, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'application/pdf', ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?)`
        ).run(
          id,
          title.slice(0, 300),
          description.slice(0, 5000),
          docType,
          year,
          typeof body.dc_date_full === 'string' && body.dc_date_full.trim()
            ? body.dc_date_full.trim()
            : now.slice(0, 10),
          typeof body.dc_publisher === 'string' && body.dc_publisher.trim()
            ? body.dc_publisher.trim()
            : 'Fikri Library Press',
          typeof body.dc_identifier === 'string' && body.dc_identifier.trim()
            ? body.dc_identifier.trim()
            : `oai:fiklib.ac.id:${id}`,
          body.dc_language === 'en' ? 'en' : 'id',
          typeof body.dc_rights === 'string' && body.dc_rights.trim()
            ? body.dc_rights.trim()
            : 'Open Access (CC BY-NC-SA 4.0)',
          typeof body.dc_source === 'string' ? body.dc_source.trim() : '',
          typeof body.dc_coverage === 'string' && body.dc_coverage.trim()
            ? body.dc_coverage.trim()
            : 'Indonesia',
          typeof body.dc_relation === 'string' ? body.dc_relation.trim() : '',
          typeof body.keywords === 'string' ? body.keywords.trim() : '',
          status,
          status === 'published' ? 'Diterbitkan langsung oleh Administrator' : '',
          file.filename,
          file.originalname.slice(0, 180),
          file.size,
          req.user!.id,
          status === 'published' ? req.user!.id : null,
          now,
          now
        );

        const linkA = db.prepare(
          'INSERT OR IGNORE INTO collection_authors (collection_id, author_id, author_order) VALUES (?, ?, ?)'
        );
        authorIds.forEach((aid, idx) => linkA.run(id, aid, idx));

        const linkS = db.prepare(
          'INSERT OR IGNORE INTO collection_subjects (collection_id, subject_id) VALUES (?, ?)'
        );
        subjectIds.forEach((sid) => linkS.run(id, sid));
      });

      createTx();
      const created = db.prepare('SELECT * FROM collections WHERE id = ?').get(id) as CollectionRow;
      res.status(201).json({ collection: hydrateCollections([created], req.user!.id)[0] });
    }
  );

  router.put(
    '/admin/collections/:id',
    requireAdmin,
    uploadPdf.single('pdf'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = req.params.id;
      const existing = db.prepare('SELECT * FROM collections WHERE id = ?').get(id) as
        | CollectionRow
        | undefined;
      if (!existing) {
        if (req.file) removeFileQuietly(req.file.filename);
        res.status(404).json({ error: 'Koleksi tidak ditemukan.' });
        return;
      }

      const file = req.file;
      if (file) {
        const safePath = resolveSafePdfPath(file.filename);
        if (!safePath || !verifyPdfMagicBytes(safePath)) {
          removeFileQuietly(file.filename);
          res.status(400).json({ error: 'Berkas pengganti bukan PDF yang valid.' });
          return;
        }
      }

      const body = req.body ?? {};
      const title =
        typeof body.dc_title === 'string' && body.dc_title.trim()
          ? body.dc_title.trim()
          : existing.dc_title;
      const description =
        typeof body.dc_description === 'string' && body.dc_description.trim()
          ? body.dc_description.trim()
          : existing.dc_description;
      const docType =
        typeof body.dc_type === 'string' && ALLOWED_DOC_TYPES.has(body.dc_type.trim())
          ? body.dc_type.trim()
          : existing.dc_type;
      const year = Number(body.dc_date) || existing.dc_date;
      const status =
        typeof body.status === 'string' && ['pending', 'published', 'rejected'].includes(body.status)
          ? body.status
          : existing.status;

      const authorIds = body.authorIds !== undefined ? parseIdArray(body.authorIds) : null;
      const subjectIds = body.subjectIds !== undefined ? parseIdArray(body.subjectIds) : null;
      const now = new Date().toISOString();

      const updateTx = db.transaction(() => {
        db.prepare(
          `UPDATE collections SET
            dc_title = ?, dc_description = ?, dc_type = ?, dc_date = ?, dc_date_full = ?,
            dc_publisher = ?, dc_identifier = ?, dc_language = ?, dc_rights = ?,
            dc_source = ?, dc_coverage = ?, dc_relation = ?, keywords = ?,
            status = ?, pdf_filename = ?, pdf_original_name = ?, pdf_size = ?, updated_at = ?
           WHERE id = ?`
        ).run(
          title.slice(0, 300),
          description.slice(0, 5000),
          docType,
          year,
          typeof body.dc_date_full === 'string' && body.dc_date_full.trim()
            ? body.dc_date_full.trim()
            : existing.dc_date_full,
          typeof body.dc_publisher === 'string'
            ? body.dc_publisher.trim()
            : existing.dc_publisher,
          typeof body.dc_identifier === 'string' && body.dc_identifier.trim()
            ? body.dc_identifier.trim()
            : existing.dc_identifier,
          body.dc_language === 'en' ? 'en' : body.dc_language === 'id' ? 'id' : existing.dc_language,
          typeof body.dc_rights === 'string' ? body.dc_rights.trim() : existing.dc_rights,
          typeof body.dc_source === 'string' ? body.dc_source.trim() : existing.dc_source,
          typeof body.dc_coverage === 'string' ? body.dc_coverage.trim() : existing.dc_coverage,
          typeof body.dc_relation === 'string' ? body.dc_relation.trim() : existing.dc_relation,
          typeof body.keywords === 'string' ? body.keywords.trim() : existing.keywords,
          status,
          file ? file.filename : existing.pdf_filename,
          file ? file.originalname.slice(0, 180) : existing.pdf_original_name,
          file ? file.size : existing.pdf_size,
          now,
          id
        );

        if (authorIds !== null) {
          db.prepare('DELETE FROM collection_authors WHERE collection_id = ?').run(id);
          const linkA = db.prepare(
            'INSERT OR IGNORE INTO collection_authors (collection_id, author_id, author_order) VALUES (?, ?, ?)'
          );
          authorIds.forEach((aid, idx) => linkA.run(id, aid, idx));
        }

        if (subjectIds !== null) {
          db.prepare('DELETE FROM collection_subjects WHERE collection_id = ?').run(id);
          const linkS = db.prepare(
            'INSERT OR IGNORE INTO collection_subjects (collection_id, subject_id) VALUES (?, ?)'
          );
          subjectIds.forEach((sid) => linkS.run(id, sid));
        }
      });

      updateTx();
      if (file && existing.pdf_filename !== file.filename) {
        removeFileQuietly(existing.pdf_filename);
      }

      const updated = db.prepare('SELECT * FROM collections WHERE id = ?').get(id) as CollectionRow;
      res.json({ collection: hydrateCollections([updated], req.user!.id)[0] });
    }
  );

  router.patch(
    '/admin/collections/:id/verify',
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const id = req.params.id;
      const { status, verification_note } = req.body ?? {};
      if (status !== 'published' && status !== 'rejected' && status !== 'pending') {
        res.status(400).json({ error: 'Status verifikasi tidak valid.' });
        return;
      }

      const existing = db.prepare('SELECT id FROM collections WHERE id = ?').get(id);
      if (!existing) {
        res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
        return;
      }

      const now = new Date().toISOString();
      db.prepare(
        'UPDATE collections SET status = ?, verification_note = ?, verified_by = ?, updated_at = ? WHERE id = ?'
      ).run(
        status,
        typeof verification_note === 'string' ? verification_note.trim().slice(0, 500) : '',
        req.user!.id,
        now,
        id
      );

      const updated = db.prepare('SELECT * FROM collections WHERE id = ?').get(id) as CollectionRow;
      res.json({ collection: hydrateCollections([updated], req.user!.id)[0] });
    }
  );

  router.delete(
    '/admin/collections/:id',
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const id = req.params.id;
      const existing = db.prepare('SELECT pdf_filename FROM collections WHERE id = ?').get(id) as
        | { pdf_filename: string }
        | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Koleksi tidak ditemukan.' });
        return;
      }

      db.prepare('DELETE FROM collections WHERE id = ?').run(id);
      removeFileQuietly(existing.pdf_filename);
      res.json({ ok: true });
    }
  );

  // Admin Authors CRUD
  router.post('/admin/authors', requireAdmin, (req: Request, res: Response) => {
    const { name, email, affiliation, orcid, bio } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Nama penulis minimal 2 karakter.' });
      return;
    }
    const id = `auth-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    db.prepare(
      'INSERT INTO authors (id, name, email, affiliation, orcid, bio, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(
      id,
      name.trim().slice(0, 120),
      typeof email === 'string' ? email.trim().slice(0, 120) : '',
      typeof affiliation === 'string' && affiliation.trim()
        ? affiliation.trim().slice(0, 160)
        : 'Universitas FikLib',
      typeof orcid === 'string' ? orcid.trim().slice(0, 40) : '',
      typeof bio === 'string' ? bio.trim().slice(0, 600) : '',
      now
    );
    const author = db.prepare('SELECT * FROM authors WHERE id = ?').get(id);
    res.status(201).json({ author });
  });

  router.put('/admin/authors/:id', requireAdmin, (req: Request, res: Response) => {
    const { name, email, affiliation, orcid, bio } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Nama penulis minimal 2 karakter.' });
      return;
    }
    const info = db
      .prepare('UPDATE authors SET name = ?, email = ?, affiliation = ?, orcid = ?, bio = ? WHERE id = ?')
      .run(
        name.trim().slice(0, 120),
        typeof email === 'string' ? email.trim().slice(0, 120) : '',
        typeof affiliation === 'string' ? affiliation.trim().slice(0, 160) : '',
        typeof orcid === 'string' ? orcid.trim().slice(0, 40) : '',
        typeof bio === 'string' ? bio.trim().slice(0, 600) : '',
        req.params.id
      );
    if (info.changes === 0) {
      res.status(404).json({ error: 'Penulis tidak ditemukan.' });
      return;
    }
    res.json({ author: db.prepare('SELECT * FROM authors WHERE id = ?').get(req.params.id) });
  });

  router.delete('/admin/authors/:id', requireAdmin, (req: Request, res: Response) => {
    const info = db.prepare('DELETE FROM authors WHERE id = ?').run(req.params.id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Penulis tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  });

  // Admin Subjects CRUD
  router.post('/admin/subjects', requireAdmin, (req: Request, res: Response) => {
    const { name, code, description } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Nama subjek minimal 2 karakter.' });
      return;
    }
    const existing = db
      .prepare('SELECT id FROM subjects WHERE LOWER(name) = LOWER(?)')
      .get(name.trim());
    if (existing) {
      res.status(409).json({ error: 'Nama subjek sudah ada.' });
      return;
    }
    const id = `sub-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    db.prepare(
      'INSERT INTO subjects (id, name, code, description, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(
      id,
      name.trim().slice(0, 120),
      typeof code === 'string' ? code.trim().slice(0, 30) : '',
      typeof description === 'string' ? description.trim().slice(0, 400) : '',
      now
    );
    res.status(201).json({ subject: db.prepare('SELECT * FROM subjects WHERE id = ?').get(id) });
  });

  router.put('/admin/subjects/:id', requireAdmin, (req: Request, res: Response) => {
    const { name, code, description } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Nama subjek minimal 2 karakter.' });
      return;
    }
    const info = db
      .prepare('UPDATE subjects SET name = ?, code = ?, description = ? WHERE id = ?')
      .run(
        name.trim().slice(0, 120),
        typeof code === 'string' ? code.trim().slice(0, 30) : '',
        typeof description === 'string' ? description.trim().slice(0, 400) : '',
        req.params.id
      );
    if (info.changes === 0) {
      res.status(404).json({ error: 'Subjek tidak ditemukan.' });
      return;
    }
    res.json({ subject: db.prepare('SELECT * FROM subjects WHERE id = ?').get(req.params.id) });
  });

  router.delete('/admin/subjects/:id', requireAdmin, (req: Request, res: Response) => {
    const info = db.prepare('DELETE FROM subjects WHERE id = ?').run(req.params.id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Subjek tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  });

  // Admin Users Management
  router.get('/admin/users', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const users = db
      .prepare(
        `SELECT u.id, u.name, u.email, u.role, u.affiliation, u.department, u.status, u.created_at,
          (SELECT COUNT(*) FROM download_history dh WHERE dh.user_id = u.id) AS download_count,
          (SELECT COUNT(*) FROM favorites f WHERE f.user_id = u.id) AS favorite_count
         FROM users u
         ORDER BY u.created_at DESC`
      )
      .all();
    res.json({ users });
  });

  router.patch('/admin/users/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const targetId = req.params.id;
    const { role, status } = req.body ?? {};

    if (targetId === req.user!.id) {
      if (role && role !== 'admin') {
        res.status(400).json({ error: 'Anda tidak dapat menurunkan hak akses akun Anda sendiri.' });
        return;
      }
      if (status && status !== 'active') {
        res.status(400).json({ error: 'Anda tidak dapat menonaktifkan akun Anda sendiri.' });
        return;
      }
    }

    const existing = db.prepare('SELECT role, status FROM users WHERE id = ?').get(targetId) as
      | { role: string; status: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }

    const nextRole = role === 'admin' || role === 'user' ? role : existing.role;
    const nextStatus = status === 'active' || status === 'suspended' ? status : existing.status;

    db.prepare('UPDATE users SET role = ?, status = ? WHERE id = ?').run(
      nextRole,
      nextStatus,
      targetId
    );
    const updated = db
      .prepare(
        'SELECT id, name, email, role, affiliation, department, status, created_at FROM users WHERE id = ?'
      )
      .get(targetId);
    res.json({ user: updated });
  });

  // Admin Reports & CSV Export
  router.get('/admin/reports', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const year = Number(req.query.year) || 0;
    const type = typeof req.query.type === 'string' ? req.query.type.trim() : '';

    const conditions: string[] = ['1=1'];
    const params: unknown[] = [];

    if (year > 1900 && year < 2100) {
      conditions.push('dc_date = ?');
      params.push(year);
    }
    if (type && ALLOWED_DOC_TYPES.has(type)) {
      conditions.push('dc_type = ?');
      params.push(type);
    }

    const byType = db
      .prepare(
        `SELECT dc_type AS type, COUNT(*) AS total_docs,
          SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published_docs,
          COALESCE(SUM(downloads_count), 0) AS total_downloads,
          COALESCE(SUM(views_count), 0) AS total_views
         FROM collections
         WHERE ${conditions.join(' AND ')}
         GROUP BY dc_type
         ORDER BY total_downloads DESC`
      )
      .all(...params);

    const byYear = db
      .prepare(
        `SELECT dc_date AS year, COUNT(*) AS total_docs,
          COALESCE(SUM(downloads_count), 0) AS total_downloads,
          COALESCE(SUM(views_count), 0) AS total_views
         FROM collections
         WHERE ${conditions.join(' AND ')}
         GROUP BY dc_date
         ORDER BY dc_date DESC`
      )
      .all(...params);

    const items = db
      .prepare(
        `SELECT id, dc_title, dc_type, dc_date, dc_identifier, status, downloads_count, views_count, pdf_size
         FROM collections
         WHERE ${conditions.join(' AND ')}
         ORDER BY downloads_count DESC, dc_date DESC`
      )
      .all(...params);

    res.json({ byType, byYear, items });
  });

  router.get('/admin/reports/export', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT id, dc_identifier, dc_title, dc_type, dc_date, dc_publisher, status, downloads_count, views_count, created_at
         FROM collections
         ORDER BY dc_date DESC, downloads_count DESC`
      )
      .all() as Array<Record<string, unknown>>;

    const escapeCsv = (val: unknown) => {
      const str = String(val ?? '').replace(/"/g, '""');
      return `"${str}"`;
    };

    const headers = [
      'ID',
      'Identifier',
      'Judul',
      'Jenis Dokumen',
      'Tahun',
      'Penerbit',
      'Status',
      'Jumlah Unduhan',
      'Jumlah Kunjungan',
      'Tanggal Dibuat',
    ];

    const csvLines = [
      headers.map(escapeCsv).join(','),
      ...rows.map((r) =>
        [
          r.id,
          r.dc_identifier,
          r.dc_title,
          r.dc_type,
          r.dc_date,
          r.dc_publisher,
          r.status,
          r.downloads_count,
          r.views_count,
          r.created_at,
        ]
          .map(escapeCsv)
          .join(',')
      ),
    ];

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="laporan-koleksi-fiklib.csv"');
    res.send('\uFEFF' + csvLines.join('\n'));
  });

  app.use('/api', router);
}
