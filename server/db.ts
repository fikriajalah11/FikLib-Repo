import Database from 'better-sqlite3';
import path from 'node:path';
import { DB_PATH, STORAGE_DIR, ensureStorageDirectories } from './config.ts';
import { writeSamplePdfFile } from './pdfGenerator.ts';

ensureStorageDirectories();

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'user')) DEFAULT 'user',
      affiliation TEXT DEFAULT 'Universitas FikLib',
      department TEXT DEFAULT '',
      status TEXT NOT NULL CHECK(status IN ('active', 'suspended')) DEFAULT 'active',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS authors (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT DEFAULT '',
      affiliation TEXT NOT NULL DEFAULT 'Universitas FikLib',
      orcid TEXT DEFAULT '',
      bio TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      code TEXT NOT NULL DEFAULT '',
      description TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS collections (
      id TEXT PRIMARY KEY,
      dc_title TEXT NOT NULL,
      dc_description TEXT NOT NULL,
      dc_type TEXT NOT NULL CHECK(dc_type IN (
        'Skripsi', 'Tesis', 'Disertasi', 'Jurnal',
        'Artikel Ilmiah', 'Laporan Penelitian', 'Dokumen Akademik'
      )),
      dc_date INTEGER NOT NULL,
      dc_date_full TEXT NOT NULL,
      dc_publisher TEXT NOT NULL DEFAULT 'Fikri Library Press',
      dc_identifier TEXT NOT NULL,
      dc_language TEXT NOT NULL DEFAULT 'id',
      dc_rights TEXT NOT NULL DEFAULT 'Open Access (CC BY-NC-SA 4.0)',
      dc_format TEXT NOT NULL DEFAULT 'application/pdf',
      dc_source TEXT DEFAULT '',
      dc_coverage TEXT DEFAULT 'Indonesia',
      dc_relation TEXT DEFAULT '',
      keywords TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL CHECK(status IN ('pending', 'published', 'rejected')) DEFAULT 'pending',
      verification_note TEXT DEFAULT '',
      pdf_filename TEXT NOT NULL,
      pdf_original_name TEXT NOT NULL,
      pdf_size INTEGER NOT NULL DEFAULT 0,
      downloads_count INTEGER NOT NULL DEFAULT 0,
      views_count INTEGER NOT NULL DEFAULT 0,
      submitted_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      verified_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS collection_authors (
      collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
      author_id TEXT NOT NULL REFERENCES authors(id) ON DELETE CASCADE,
      author_order INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (collection_id, author_id)
    );

    CREATE TABLE IF NOT EXISTS collection_subjects (
      collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
      subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      PRIMARY KEY (collection_id, subject_id)
    );

    CREATE TABLE IF NOT EXISTS favorites (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      UNIQUE (user_id, collection_id)
    );

    CREATE TABLE IF NOT EXISTS download_history (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
      downloaded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_collections_status_date ON collections(status, dc_date DESC);
    CREATE INDEX IF NOT EXISTS idx_collections_type ON collections(dc_type);
    CREATE INDEX IF NOT EXISTS idx_collections_downloads ON collections(downloads_count DESC);
    CREATE INDEX IF NOT EXISTS idx_download_history_user ON download_history(user_id, downloaded_at DESC);
  `);

  seedInitialDemonstrationData();
}

function seedInitialDemonstrationData(): void {
  const existingCount = (
    db.prepare('SELECT COUNT(*) AS count FROM collections').get() as { count: number }
  ).count;

  if (existingCount > 0) return;

  const now = new Date().toISOString();

  const subjects = [
    {
      id: 'sub-ti',
      name: 'Teknik Informatika & Kecerdasan Buatan',
      code: 'DDC-004',
      description: 'Algoritma, pembelajaran mesin, sistem terdistribusi, dan keamanan siber.',
    },
    {
      id: 'sub-si',
      name: 'Sistem Informasi & Arsip Digital',
      code: 'DDC-025',
      description: 'Manajemen pengetahuan, preservasi digital, dan metadata institusional.',
    },
    {
      id: 'sub-ek',
      name: 'Ekonomi Pembangunan & Keuangan Syariah',
      code: 'DDC-330',
      description: 'Kebijakan fiskal, ekonomi digital, dan keuangan berkelanjutan.',
    },
    {
      id: 'sub-hk',
      name: 'Hukum Tata Negara & Kebijakan Publik',
      code: 'DDC-342',
      description: 'Regulasi digital, tata kelola pemerintahan, dan hukum konstitusi.',
    },
    {
      id: 'sub-ar',
      name: 'Arsitektur & Perencanaan Wilayah',
      code: 'DDC-720',
      description: 'Desain bangunan hijau, urbanisme berkelanjutan, dan arsitektur tropis.',
    },
    {
      id: 'sub-kd',
      name: 'Kesehatan Masyarakat & Epidemiologi',
      code: 'DDC-614',
      description: 'Informatika kesehatan, ketahanan pangan, dan studi epidemiologi.',
    },
  ];

  const insertSubject = db.prepare(
    'INSERT INTO subjects (id, name, code, description, created_at) VALUES (?, ?, ?, ?, ?)'
  );
  for (const s of subjects) {
    insertSubject.run(s.id, s.name, s.code, s.description, now);
  }

  const authors = [
    {
      id: 'auth-1',
      name: 'Dr. Ahmad Fikri Pratama, M.Kom.',
      email: 'ahmad.fikri@fiklib.ac.id',
      affiliation: 'Fakultas Ilmu Komputer, Universitas FikLib',
      orcid: '0000-0002-1825-0097',
      bio: 'Peneliti utama di bidang pemrosesan bahasa alami dan preservasi arsip digital.',
    },
    {
      id: 'auth-2',
      name: 'Nadia Kusuma Wardani, S.T., M.Sc.',
      email: 'nadia.wardani@fiklib.ac.id',
      affiliation: 'Departemen Teknik Elektro & Informatika',
      orcid: '0000-0003-4412-8831',
      bio: 'Fokus riset pada jaringan sensor nirkabel dan komputasi tepi hemat energi.',
    },
    {
      id: 'auth-3',
      name: 'Prof. Dr. Hendra Wijaya, M.E.',
      email: 'hendra.wijaya@fiklib.ac.id',
      affiliation: 'Fakultas Ekonomi dan Bisnis',
      orcid: '0000-0001-7645-2219',
      bio: 'Guru besar ekonomi makro dan transformasi keuangan digital UMKM.',
    },
    {
      id: 'auth-4',
      name: 'Rizky Maulana Hidayat',
      email: 'rizky.maulana@student.fiklib.ac.id',
      affiliation: 'Program Studi Teknik Informatika',
      orcid: '',
      bio: 'Mahasiswa tingkat akhir dengan fokus penelitian visi komputer medis.',
    },
    {
      id: 'auth-5',
      name: 'Siti Rahmawati Putri, M.Ars.',
      email: 'siti.rahmawati@fiklib.ac.id',
      affiliation: 'Fakultas Teknik Sipil dan Perencanaan',
      orcid: '0000-0002-9104-5520',
      bio: 'Arsitek dan peneliti desain pasif bangunan kampus ramah iklim tropis.',
    },
    {
      id: 'auth-6',
      name: 'Dr. Bagus Santoso, S.H., M.H.',
      email: 'bagus.santoso@fiklib.ac.id',
      affiliation: 'Fakultas Hukum',
      orcid: '0000-0004-1102-3391',
      bio: 'Peneliti tata kelola perlindungan data pribadi dan kedaulatan digital.',
    },
    {
      id: 'auth-7',
      name: 'Alya Nabila Salsabila',
      email: 'alya.salsabila@student.fiklib.ac.id',
      affiliation: 'Program Studi Kesehatan Masyarakat',
      orcid: '',
      bio: 'Peneliti muda sistem surveilans penyakit berbasis geospasial.',
    },
  ];

  const insertAuthor = db.prepare(
    'INSERT INTO authors (id, name, email, affiliation, orcid, bio, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  for (const a of authors) {
    insertAuthor.run(a.id, a.name, a.email, a.affiliation, a.orcid, a.bio, now);
  }

  const demoCollections = [
    {
      id: 'FL-2026-001',
      dc_title:
        'Arsitektur Pencarian Semantik Berbasis Transformer untuk Repository Karya Ilmiah Perguruan Tinggi',
      dc_description:
        'Penelitian ini merancang mesin temu balik informasi akademik berbahasa Indonesia menggunakan model embedding multibahasa dan pengindeksan hibrida BM25-vektor. Evaluasi pada 12.400 korpus abstrak skripsi dan tesis menunjukkan peningkatan Mean Reciprocal Rank sebesar 28,4% dibanding pencarian kata kunci konvensional.',
      dc_type: 'Disertasi',
      dc_date: 2026,
      dc_date_full: '2026-10-14',
      dc_publisher: 'Pascasarjana Universitas FikLib',
      dc_identifier: 'oai:fiklib.ac.id:FL-2026-001',
      dc_language: 'id',
      dc_rights: 'Open Access (CC BY-NC-SA 4.0)',
      dc_source: 'Program Doktor Ilmu Komputer',
      dc_coverage: 'Indonesia',
      dc_relation: 'ISBN 978-623-8801-14-2',
      keywords: 'pencarian semantik, institutional repository, NLP Indonesia, Dublin Core',
      status: 'published',
      downloads_count: 428,
      views_count: 1340,
      authorIds: ['auth-1'],
      subjectIds: ['sub-ti', 'sub-si'],
      created_at: '2026-10-14T08:00:00.000Z',
    },
    {
      id: 'FL-2026-002',
      dc_title:
        'Deteksi Dini Retinopati Diabetik Menggunakan Vision Transformer Ringan pada Citra Fundus Portabel',
      dc_description:
        'Skripsi ini mengoptimalkan arsitektur MobileViT untuk klasifikasi lima tingkat keparahan retinopati diabetik pada perangkat klinis berdaya rendah. Dengan teknik kuantisasi pasca-pelatihan, ukuran model menyusut 62% dengan akurasi validasi silang 94,2%.',
      dc_type: 'Skripsi',
      dc_date: 2026,
      dc_date_full: '2026-09-21',
      dc_publisher: 'Fakultas Ilmu Komputer Universitas FikLib',
      dc_identifier: 'oai:fiklib.ac.id:FL-2026-002',
      dc_language: 'id',
      dc_rights: 'Open Access (CC BY 4.0)',
      dc_source: 'Program Sarjana Teknik Informatika',
      dc_coverage: 'Nasional',
      dc_relation: 'Lab Visi Komputer FikLib',
      keywords: 'vision transformer, retinopati diabetik, deep learning, citra medis',
      status: 'published',
      downloads_count: 386,
      views_count: 1105,
      authorIds: ['auth-4', 'auth-1'],
      subjectIds: ['sub-ti', 'sub-kd'],
      created_at: '2026-09-21T09:30:00.000Z',
    },
    {
      id: 'FL-2025-003',
      dc_title:
        'Transformasi Digital Pembiayaan Mikro Syariah dan Ketahanan Likuiditas UMKM Pasca-Pandemi',
      dc_description:
        'Artikel jurnal ini menganalisis data panel 340 koperasi dan lembaga keuangan mikro syariah selama periode 2021–2025. Hasil regresi menunjukkan integrasi pembukuan digital meningkatkan rasio kelancaran pembiayaan secara signifikan pada sektor pangan dan kerajinan.',
      dc_type: 'Jurnal',
      dc_date: 2025,
      dc_date_full: '2025-11-08',
      dc_publisher: 'Jurnal Ekonomi & Kebijakan FikLib, Vol. 14 No. 2',
      dc_identifier: 'doi:10.5281/fiklib.2025.003',
      dc_language: 'id',
      dc_rights: 'Open Access (CC BY 4.0)',
      dc_source: 'Jurnal Ekonomi & Kebijakan FikLib',
      dc_coverage: 'Jawa dan Sumatera',
      dc_relation: 'ISSN 2541-9920',
      keywords: 'keuangan syariah, UMKM, digitalisasi, pembiayaan mikro',
      status: 'published',
      downloads_count: 512,
      views_count: 1680,
      authorIds: ['auth-3'],
      subjectIds: ['sub-ek'],
      created_at: '2025-11-08T10:15:00.000Z',
    },
    {
      id: 'FL-2025-004',
      dc_title:
        'Evaluasi Kinerja Termal Fasad Kisi Kayu dan Ventilasi Silang pada Gedung Perpustakaan Tropis Lembap',
      dc_description:
        'Tesis ini mengevaluasi simulasi dinamika fluida komputasional (CFD) dan pengukuran lapangan suhu operatif di tiga gedung perpustakaan universitas di iklim tropis lembap. Penggunaan kisi berpori sudut 35 derajat menurunkan beban pendinginan mekanis hingga 24%.',
      dc_type: 'Tesis',
      dc_date: 2025,
      dc_date_full: '2025-08-19',
      dc_publisher: 'Magister Arsitektur Universitas FikLib',
      dc_identifier: 'oai:fiklib.ac.id:FL-2025-004',
      dc_language: 'id',
      dc_rights: 'Open Access (CC BY-NC 4.0)',
      dc_source: 'Program Magister Arsitektur',
      dc_coverage: 'Iklim Tropis Lembap',
      dc_relation: 'Laboratorium Sains Bangunan',
      keywords: 'arsitektur tropis, efisiensi energi, ventilasi silang, gedung perpustakaan',
      status: 'published',
      downloads_count: 274,
      views_count: 890,
      authorIds: ['auth-5'],
      subjectIds: ['sub-ar'],
      created_at: '2025-08-19T07:45:00.000Z',
    },
    {
      id: 'FL-2026-005',
      dc_title:
        'Perlindungan Data Pribadi Akademik dan Kepatuhan OAI-PMH dalam Ekosistem Open Science Nasional',
      dc_description:
        'Laporan penelitian hukum dan tata kelola informasi yang memetakan celah regulasi antara keterbukaan akses karya ilmiah dengan anonimisasi data responden penelitian medis dan sosial di perguruan tinggi Indonesia.',
      dc_type: 'Laporan Penelitian',
      dc_date: 2026,
      dc_date_full: '2026-06-12',
      dc_publisher: 'Lembaga Penelitian & Pengabdian FikLib',
      dc_identifier: 'oai:fiklib.ac.id:FL-2026-005',
      dc_language: 'id',
      dc_rights: 'Open Access (CC BY 4.0)',
      dc_source: 'Hibah Riset Fundamental LPPM',
      dc_coverage: 'Indonesia',
      dc_relation: 'UU PDP No. 27 Tahun 2022',
      keywords: 'perlindungan data pribadi, open science, OAI-PMH, tata kelola repository',
      status: 'published',
      downloads_count: 319,
      views_count: 950,
      authorIds: ['auth-6', 'auth-1'],
      subjectIds: ['sub-hk', 'sub-si'],
      created_at: '2026-06-12T11:00:00.000Z',
    },
    {
      id: 'FL-2024-006',
      dc_title:
        'Pedoman Standar Metadata Dublin Core dan Preservasi Digital Berjangka Panjang FikLib',
      dc_description:
        'Dokumen akademik resmi yang memuat kebijakan kurasi koleksi, skema 15 elemen Dublin Core wajib, konvensi penamaan berkas PDF/A, serta prosedur verifikasi orisinalitas sebelum publikasi daring di Fikri Library Repository.',
      dc_type: 'Dokumen Akademik',
      dc_date: 2024,
      dc_date_full: '2024-03-04',
      dc_publisher: 'UPT Perpustakaan Pusat Universitas FikLib',
      dc_identifier: 'oai:fiklib.ac.id:FL-2024-006',
      dc_language: 'id',
      dc_rights: 'Public Domain / Institutional Policy',
      dc_source: 'SK Rektor No. 118/UN-FL/2024',
      dc_coverage: 'Universitas FikLib',
      dc_relation: 'ISO 15836-1:2017',
      keywords: 'kebijakan repository, Dublin Core, PDF/A, pedoman perpustakaan',
      status: 'published',
      downloads_count: 465,
      views_count: 1520,
      authorIds: ['auth-1', 'auth-2'],
      subjectIds: ['sub-si'],
      created_at: '2024-03-04T09:00:00.000Z',
    },
    {
      id: 'FL-2026-007',
      dc_title:
        'Optimasi Penjadwalan Komputasi Tepi untuk Pemantauan Kualitas Udara Kampus Secara Real-Time',
      dc_description:
        'Artikel ilmiah yang mengusulkan algoritma penjadwalan tugas adaptif pada node sensor LoRaWAN untuk mendeteksi konsentrasi PM2.5 dan CO2 di lingkungan kampus dengan penghematan daya baterai 31%.',
      dc_type: 'Artikel Ilmiah',
      dc_date: 2026,
      dc_date_full: '2026-11-28',
      dc_publisher: 'Prosiding Seminar Nasional Teknologi Terapan',
      dc_identifier: 'oai:fiklib.ac.id:FL-2026-007',
      dc_language: 'id',
      dc_rights: 'Open Access (CC BY 4.0)',
      dc_source: 'Departemen Teknik Elektro & Informatika',
      dc_coverage: 'Kampus Terpadu',
      dc_relation: 'ISSN 2715-4402',
      keywords: 'edge computing, LoRaWAN, kualitas udara, IoT kampus',
      status: 'pending',
      downloads_count: 0,
      views_count: 12,
      authorIds: ['auth-2'],
      subjectIds: ['sub-ti'],
      created_at: '2026-11-28T14:20:00.000Z',
    },
    {
      id: 'FL-2026-008',
      dc_title:
        'Pemetaan Spasial Klaster Demam Berdarah Dengue Menggunakan Kernel Density Estimation Berbasis Kelurahan',
      dc_description:
        'Skripsi ini memetakan distribusi insiden DBD selama tiga tahun terakhir untuk membantu dinas kesehatan menentukan prioritas fogging dan edukasi berbasis bukti.',
      dc_type: 'Skripsi',
      dc_date: 2026,
      dc_date_full: '2026-12-05',
      dc_publisher: 'Fakultas Ilmu Kesehatan Universitas FikLib',
      dc_identifier: 'oai:fiklib.ac.id:FL-2026-008',
      dc_language: 'id',
      dc_rights: 'Open Access (CC BY-NC 4.0)',
      dc_source: 'Program Sarjana Kesehatan Masyarakat',
      dc_coverage: 'Kota Bandung',
      dc_relation: 'Dinas Kesehatan Kota',
      keywords: 'epidemiologi spasial, DBD, SIG, kesehatan masyarakat',
      status: 'pending',
      downloads_count: 0,
      views_count: 8,
      authorIds: ['auth-7'],
      subjectIds: ['sub-kd'],
      created_at: '2026-12-05T10:40:00.000Z',
    },
  ];

  const insertCollection = db.prepare(`
    INSERT INTO collections (
      id, dc_title, dc_description, dc_type, dc_date, dc_date_full,
      dc_publisher, dc_identifier, dc_language, dc_rights, dc_format,
      dc_source, dc_coverage, dc_relation, keywords, status,
      verification_note, pdf_filename, pdf_original_name, pdf_size,
      downloads_count, views_count, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const linkAuthor = db.prepare(
    'INSERT INTO collection_authors (collection_id, author_id, author_order) VALUES (?, ?, ?)'
  );
  const linkSubject = db.prepare(
    'INSERT INTO collection_subjects (collection_id, subject_id) VALUES (?, ?)'
  );

  for (const item of demoCollections) {
    const filename = `${item.id.toLowerCase()}.pdf`;
    const filePath = path.join(STORAGE_DIR, filename);
    const authorNames = item.authorIds.map(
      (aid) => authors.find((a) => a.id === aid)?.name || 'Peneliti FikLib'
    );
    const fileSize = writeSamplePdfFile(filePath, {
      id: item.id,
      title: item.dc_title,
      authors: authorNames,
      docType: item.dc_type,
      year: item.dc_date,
      publisher: item.dc_publisher,
      abstract: item.dc_description,
      identifier: item.dc_identifier,
    });

    insertCollection.run(
      item.id,
      item.dc_title,
      item.dc_description,
      item.dc_type,
      item.dc_date,
      item.dc_date_full,
      item.dc_publisher,
      item.dc_identifier,
      item.dc_language,
      item.dc_rights,
      'application/pdf',
      item.dc_source,
      item.dc_coverage,
      item.dc_relation,
      item.keywords,
      item.status,
      item.status === 'published' ? 'Terverifikasi oleh Kurator Repository' : '',
      filename,
      `${item.id}_${item.dc_type.replace(/\s+/g, '_')}.pdf`,
      fileSize,
      item.downloads_count,
      item.views_count,
      item.created_at,
      item.created_at
    );

    item.authorIds.forEach((aid, idx) => linkAuthor.run(item.id, aid, idx));
    item.subjectIds.forEach((sid) => linkSubject.run(item.id, sid));
  }
}
