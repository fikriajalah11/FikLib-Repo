import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Download,
  FileText,
  GraduationCap,
  Search,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  type AppView,
  type CollectionItem,
  DOCUMENT_TYPES,
  type DocumentType,
  type RepositoryStats,
} from '../types/repository';
import { formatBytes } from './CatalogPage';

interface HomePageProps {
  onSearch: (query: string, type?: DocumentType | '') => void;
  onSelectType: (type: DocumentType) => void;
  onOpenDetail: (id: string) => void;
  onNavigate: (view: AppView) => void;
}

export function HomePage({
  onSearch,
  onSelectType,
  onOpenDetail,
  onNavigate,
}: HomePageProps) {
  const { apiFetch } = useAuth();
  const [searchInput, setSearchInput] = useState('');
  const [searchType, setSearchType] = useState<DocumentType | ''>('');
  const [stats, setStats] = useState<RepositoryStats | null>(null);
  const [latestCollections, setLatestCollections] = useState<CollectionItem[]>([]);
  const [popularCollections, setPopularCollections] = useState<CollectionItem[]>([]);
  const [heroImgError, setHeroImgError] = useState(false);
  const [aboutImgError, setAboutImgError] = useState(false);

  useEffect(() => {
    let active = true;
    const loadHomeData = async () => {
      try {
        const [statsRes, latestRes, popularRes] = await Promise.all([
          fetch('/api/stats'),
          apiFetch('/api/collections?sort=latest&limit=4'),
          apiFetch('/api/collections?sort=popular&limit=4'),
        ]);
        if (!active) return;
        if (statsRes.ok) {
          setStats(await statsRes.json());
        }
        if (latestRes.ok) {
          const lData = await latestRes.json();
          setLatestCollections(lData.collections || []);
        }
        if (popularRes.ok) {
          const pData = await popularRes.json();
          setPopularCollections(pData.collections || []);
        }
      } catch {
        // ignore
      }
    };
    void loadHomeData();
    return () => {
      active = false;
    };
  }, [apiFetch]);

  const handleSubmitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch(searchInput.trim(), searchType);
  };

  const typeCountMap = new Map<string, number>();
  stats?.byType.forEach((entry) => typeCountMap.set(entry.type, entry.count));

  const categoryDescriptions: Record<DocumentType, string> = {
    Skripsi: 'Tugas akhir program sarjana dari seluruh fakultas.',
    Tesis: 'Karya penelitian program magister dan pascasarjana.',
    Disertasi: 'Riset doktoral orisinal dan kontribusi keilmuan.',
    Jurnal: 'Terbitan berkala ilmiah terakreditasi institusional.',
    'Artikel Ilmiah': 'Makalah konferensi, prosiding, dan kajian ilmiah.',
    'Laporan Penelitian': 'Luaran hibah riset dosen dan pusat studi.',
    'Dokumen Akademik': 'Pedoman, kebijakan kurasi, dan naskah institusional.',
  };

  return (
    <div>
      {/* 1. HERO SECTION */}
      <section className="relative bg-navy-950 text-white overflow-hidden">
        {/* Background architectural library image with measured contrast scrim */}
        {!heroImgError ? (
          <img
            src="/src/assets/images/hero_university_library_1797380287834.jpg"
            alt="Ruang baca utama Perpustakaan Universitas FikLib"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgError(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-30"
          />
        ) : null}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-navy-950/90 via-navy-900/85 to-navy-950"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 lg:pt-24 lg:pb-24">
          <div className="max-w-3xl space-y-5">
            <p className="text-xs sm:text-sm font-medium tracking-wide text-sky-300">
              Fikri Library Repository · Akses Terbuka Karya Ilmiah
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-tight">
              Digital Institutional Repository
            </h1>
            <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-2xl">
              Platform terpadu untuk penyimpanan, pengindeksan metadata Dublin Core, pelestarian
              digital, dan penyebaran karya ilmiah sivitas akademika Universitas FikLib.
            </p>
          </div>

          {/* 2. SEARCH BAR */}
          <form
            onSubmit={handleSubmitSearch}
            className="mt-9 max-w-4xl bg-white rounded-xl p-2 shadow-lg flex flex-col md:flex-row items-stretch md:items-center gap-2"
          >
            <div className="flex-1 flex items-center gap-3 px-3">
              <Search className="w-5 h-5 text-slate-400 shrink-0" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari judul karya ilmiah, nama penulis, tahun, subjek, atau kata kunci..."
                aria-label="Cari koleksi repository"
                className="w-full py-2.5 text-sm text-navy-900 placeholder:text-slate-400 focus:outline-none"
              />
            </div>

            <div className="md:border-l border-slate-200 md:pl-2">
              <select
                value={searchType}
                onChange={(e) => setSearchType(e.target.value as DocumentType | '')}
                aria-label="Pilih jenis dokumen"
                className="w-full md:w-44 px-3 py-2.5 text-sm text-slate-700 bg-slate-50 md:bg-transparent rounded-lg focus:outline-none"
              >
                <option value="">Semua Jenis</option>
                {DOCUMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="px-6 py-3 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Telusuri Koleksi
            </button>
          </form>

          {/* 3. STATS STRIP (3-column KPI strip below hero search) */}
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-4xl">
            <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl px-5 py-4">
              <p className="text-xs font-medium text-sky-200">Total Koleksi Terbit</p>
              <p className="text-2xl sm:text-3xl font-bold text-white mt-1 tabular-nums">
                {stats ? stats.totalCollections.toLocaleString('id-ID') : '—'}
              </p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl px-5 py-4">
              <p className="text-xs font-medium text-sky-200">Penulis & Peneliti</p>
              <p className="text-2xl sm:text-3xl font-bold text-white mt-1 tabular-nums">
                {stats ? stats.totalAuthors.toLocaleString('id-ID') : '—'}
              </p>
            </div>
            <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl px-5 py-4">
              <p className="text-xs font-medium text-sky-200">Total Unduhan Dokumen</p>
              <p className="text-2xl sm:text-3xl font-bold text-white mt-1 tabular-nums">
                {stats ? stats.totalDownloads.toLocaleString('id-ID') : '—'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. KATEGORI KOLEKSI BERDASARKAN JENIS DOKUMEN */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-bold text-navy-900 tracking-tight">
              Kategori Koleksi Akademik
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Jelajahi karya ilmiah berdasarkan klasifikasi jenis dokumen institusional.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('catalog')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 hover:text-sky-900 whitespace-nowrap"
          >
            Lihat Semua Katalog
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {DOCUMENT_TYPES.map((docType) => {
            const count = typeCountMap.get(docType) ?? 0;
            return (
              <button
                key={docType}
                type="button"
                onClick={() => onSelectType(docType)}
                className="group text-left bg-white border border-slate-200 hover:border-sky-400 rounded-xl p-5 transition-colors flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-sky-700 tabular-nums">
                      {count} Dokumen
                    </span>
                    <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-sky-600 transition-colors" />
                  </div>
                  <h3 className="text-base font-semibold text-navy-900 group-hover:text-sky-700 transition-colors">
                    {docType}
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {categoryDescriptions[docType]}
                  </p>
                </div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onNavigate('catalog')}
            className="group text-left bg-navy-900 hover:bg-navy-800 text-white rounded-xl p-5 transition-colors flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-sky-300">Pencarian Lanjutan</span>
                <GraduationCap className="w-4 h-4 text-sky-300" />
              </div>
              <h3 className="text-base font-semibold text-white">Jelajahi Semua Koleksi</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Saring berdasarkan tahun terbit, bidang subjek, dan urutan unduhan tertinggi.
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* 5. KOLEKSI TERBARU & 6. PALING BANYAK DIUNDUH */}
      <section className="bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            {/* Koleksi Terbaru (7 cols) */}
            <div className="lg:col-span-7 space-y-6">
              <div className="flex items-end justify-between border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
                    Koleksi Terbaru
                  </h2>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Publikasi mutakhir yang baru saja diverifikasi kurator.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('catalog')}
                  className="text-xs font-semibold text-sky-700 hover:text-sky-900 whitespace-nowrap"
                >
                  Selengkapnya
                </button>
              </div>

              <div className="divide-y divide-slate-200">
                {latestCollections.map((item) => (
                  <article
                    key={item.id}
                    onClick={() => onOpenDetail(item.id)}
                    className="py-5 first:pt-2 last:pb-2 cursor-pointer group space-y-2"
                  >
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-sky-700">{item.dc_type}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{item.dc_date}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatBytes(item.pdf_size)}</span>
                    </div>
                    <h3 className="text-base font-semibold text-navy-900 group-hover:text-sky-700 transition-colors leading-snug">
                      {item.dc_title}
                    </h3>
                    <p className="text-xs text-slate-600">
                      {item.authors.map((a) => a.name).join(', ')}
                    </p>
                    <p className="text-sm text-slate-500 line-clamp-2 leading-relaxed">
                      {item.dc_description}
                    </p>
                  </article>
                ))}
              </div>
            </div>

            {/* Koleksi Paling Banyak Diunduh (5 cols) */}
            <div className="lg:col-span-5 space-y-6">
              <div className="flex items-end justify-between border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
                    Paling Banyak Diunduh
                  </h2>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Karya dengan tingkat rujukan dan unduhan tertinggi.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {popularCollections.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenDetail(item.id)}
                    className="w-full text-left bg-slate-50 hover:bg-sky-50/70 border border-slate-200 hover:border-sky-300 rounded-xl p-4 transition-colors flex items-start gap-4"
                  >
                    <span className="text-lg font-bold text-navy-900/40 tabular-nums shrink-0 w-6 pt-0.5">
                      0{idx + 1}
                    </span>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-medium text-sky-700">{item.dc_type}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{item.dc_date}</span>
                      </div>
                      <h3 className="text-sm font-semibold text-navy-900 leading-snug line-clamp-2">
                        {item.dc_title}
                      </h3>
                      <div className="flex items-center justify-between pt-1 text-xs text-slate-500">
                        <span className="truncate pr-2">
                          {item.authors[0]?.name || 'Penulis Institusi'}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-navy-900 tabular-nums shrink-0">
                          <Download className="w-3.5 h-3.5 text-sky-600" />
                          {item.downloads_count}
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. INFORMASI TENTANG REPOSITORY */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[280px]">
            {!aboutImgError ? (
              <img
                src="/src/assets/images/about_digital_archive_1797380285953.jpg"
                alt="Arsip skripsi cetak dan dokumen digital FikLib"
                referrerPolicy="no-referrer"
                onError={() => setAboutImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-navy-900 bg-gradient-to-br from-slate-100 to-sky-50">
                <BookOpen className="w-10 h-10 text-sky-600 mb-3" />
                <p className="text-sm font-semibold">Arsip Digital FikLib</p>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
              Tentang FikLib Repository
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight leading-snug">
              Preservasi Pengetahuan Ilmiah Berstandar Dublin Core
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              FikLib (Fikri Library Repository) mengelola seluruh keluaran intelektual sivitas
              akademika—mulai dari skripsi, tesis, disertasi, artikel jurnal, hingga laporan riset
              institusional. Setiap naskah melalui proses kurasi dan verifikasi metadata agar mudah
              ditemukan, dikutip, dan diakses secara berkelanjutan.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="border border-slate-200 bg-white rounded-xl p-4 space-y-1">
                <FileText className="w-5 h-5 text-sky-600 mb-1" />
                <h3 className="text-sm font-semibold text-navy-900">Standar ISO 15836</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Seluruh koleksi dilengkapi 15 elemen metadata Dublin Core untuk interoperabilitas
                  indeksasi global.
                </p>
              </div>
              <div className="border border-slate-200 bg-white rounded-xl p-4 space-y-1">
                <BookOpen className="w-5 h-5 text-sky-600 mb-1" />
                <h3 className="text-sm font-semibold text-navy-900">Verifikasi Kurator</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Setiap dokumen PDF diverifikasi kelengkapan berkas dan hak aksesnya sebelum terbit
                  ke publik.
                </p>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-navy-900 hover:bg-navy-800 rounded-lg transition-colors"
              >
                Pelajari Kebijakan Repository
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
