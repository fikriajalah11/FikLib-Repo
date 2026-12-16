import React, { useEffect, useState } from 'react';
import { Download, Eye, Heart, Search, SlidersHorizontal, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  type CollectionItem,
  DOCUMENT_TYPES,
  type DocumentType,
  type Subject,
} from '../types/repository';

interface CatalogPageProps {
  initialQuery?: string;
  initialType?: DocumentType | '';
  initialYear?: string;
  initialSubject?: string;
  onOpenDetail: (id: string) => void;
  onOpenAuth: () => void;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function CatalogPage({
  initialQuery = '',
  initialType = '',
  initialYear = '',
  initialSubject = '',
  onOpenDetail,
  onOpenAuth,
}: CatalogPageProps) {
  const { user, apiFetch } = useAuth();
  const [query, setQuery] = useState(initialQuery);
  const [selectedType, setSelectedType] = useState<string>(initialType);
  const [selectedYear, setSelectedYear] = useState<string>(initialYear);
  const [selectedSubject, setSelectedSubject] = useState<string>(initialSubject);
  const [sortBy, setSortBy] = useState<'latest' | 'popular' | 'title'>('latest');

  const [collections, setCollections] = useState<CollectionItem[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [availableYears, setAvailableYears] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setSelectedType(initialType);
  }, [initialType]);

  useEffect(() => {
    setSelectedYear(initialYear);
  }, [initialYear]);

  useEffect(() => {
    setSelectedSubject(initialSubject);
  }, [initialSubject]);

  useEffect(() => {
    const loadFilters = async () => {
      try {
        const [subRes, statsRes] = await Promise.all([fetch('/api/subjects'), fetch('/api/stats')]);
        if (subRes.ok) {
          const sData = await subRes.json();
          setSubjects(sData.subjects || []);
        }
        if (statsRes.ok) {
          const stData = await statsRes.json();
          setAvailableYears(stData.years || []);
        }
      } catch {
        // ignore
      }
    };
    void loadFilters();
  }, []);

  useEffect(() => {
    let active = true;
    const fetchCatalog = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set('q', query.trim());
        if (selectedType) params.set('type', selectedType);
        if (selectedYear) params.set('year', selectedYear);
        if (selectedSubject) params.set('subject', selectedSubject);
        params.set('sort', sortBy);

        const res = await apiFetch(`/api/collections?${params.toString()}`);
        if (res.ok && active) {
          const data = await res.json();
          setCollections(data.collections || []);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void fetchCatalog();
    return () => {
      active = false;
    };
  }, [query, selectedType, selectedYear, selectedSubject, sortBy, apiFetch, user?.id]);

  const handleToggleFavorite = async (item: CollectionItem, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) {
      onOpenAuth();
      return;
    }
    const method = item.is_favorite ? 'DELETE' : 'POST';
    const res = await apiFetch(`/api/user/favorites/${encodeURIComponent(item.id)}`, { method });
    if (res.ok) {
      setCollections((prev) =>
        prev.map((c) => (c.id === item.id ? { ...c, is_favorite: !c.is_favorite } : c))
      );
    }
  };

  const handleDownloadPdf = async (item: CollectionItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const res = await apiFetch(`/api/collections/${encodeURIComponent(item.id)}/pdf?download=1`);
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = item.pdf_original_name || `${item.id}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setCollections((prev) =>
      prev.map((c) => (c.id === item.id ? { ...c, downloads_count: c.downloads_count + 1 } : c))
    );
  };

  const resetFilters = () => {
    setQuery('');
    setSelectedType('');
    setSelectedYear('');
    setSelectedSubject('');
    setSortBy('latest');
  };

  const hasActiveFilter = Boolean(query || selectedType || selectedYear || selectedSubject);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight">
          Katalog Karya Ilmiah
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Telusuri koleksi terverifikasi berdasarkan judul, penulis, tahun terbit, subjek, dan kata
          kunci.
        </p>
      </div>

      {/* Search & Multi-Facet Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 mb-8 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari judul, penulis, tahun, subjek, atau kata kunci..."
              aria-label="Cari koleksi"
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-navy-900 placeholder:text-slate-400 focus:outline-none focus:border-sky-500 focus:bg-white transition-colors"
            />
          </div>

          <div className="lg:col-span-2">
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              aria-label="Filter jenis dokumen"
              className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-navy-900 focus:outline-none focus:border-sky-500"
            >
              <option value="">Semua Jenis</option>
              {DOCUMENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              aria-label="Filter tahun terbit"
              className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-navy-900 focus:outline-none focus:border-sky-500"
            >
              <option value="">Semua Tahun</option>
              {availableYears.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              aria-label="Filter subjek"
              className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-navy-900 focus:outline-none focus:border-sky-500"
            >
              <option value="">Semua Subjek</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Interactive Type Tabs & Sort */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            <button
              type="button"
              onClick={() => setSelectedType('')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedType === ''
                  ? 'bg-navy-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:text-navy-900'
              }`}
            >
              Semua
            </button>
            {DOCUMENT_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setSelectedType(t)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  selectedType === t
                    ? 'bg-navy-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-navy-900'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'latest' | 'popular' | 'title')}
                aria-label="Urutkan hasil"
                className="bg-transparent font-medium text-navy-900 focus:outline-none cursor-pointer"
              >
                <option value="latest">Terbaru</option>
                <option value="popular">Paling Banyak Diunduh</option>
                <option value="title">Judul A–Z</option>
              </select>
            </div>
            {hasActiveFilter ? (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:text-sky-900 whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" />
                Reset
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-slate-600">
          Menampilkan <span className="font-semibold text-navy-900 tabular-nums">{collections.length}</span>{' '}
          karya ilmiah
        </p>
      </div>

      {/* Results List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="bg-white border border-slate-200 rounded-xl p-6 animate-pulse space-y-3"
            >
              <div className="h-4 w-48 bg-slate-200 rounded" />
              <div className="h-6 w-3/4 bg-slate-200 rounded" />
              <div className="h-4 w-full bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      ) : collections.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <p className="text-base font-semibold text-navy-900">
            Tidak ada dokumen yang cocok dengan pencarian Anda
          </p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Coba gunakan kata kunci yang lebih umum atau hapus sebagian filter tahun dan subjek.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-2 px-4 py-2 text-sm font-medium text-white bg-navy-900 hover:bg-navy-800 rounded-lg transition-colors"
          >
            Tampilkan Semua Koleksi
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {collections.map((item) => (
            <article
              key={item.id}
              onClick={() => onOpenDetail(item.id)}
              className="group bg-white border border-slate-200 hover:border-sky-400 rounded-xl p-5 sm:p-6 transition-colors cursor-pointer"
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-2.5 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-sky-700">{item.dc_type}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{item.dc_date}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-slate-400">{item.dc_identifier}</span>
                  </div>

                  <h2 className="text-lg font-semibold text-navy-900 group-hover:text-sky-700 transition-colors leading-snug">
                    {item.dc_title}
                  </h2>

                  <p className="text-xs font-medium text-slate-700">
                    {item.authors.map((a) => a.name).join(', ') || 'Penulis Institusi'}
                    {item.subjects.length > 0 ? (
                      <>
                        <span className="text-slate-300 mx-2">/</span>
                        <span className="text-slate-500 font-normal">
                          {item.subjects.map((s) => s.name).join(', ')}
                        </span>
                      </>
                    ) : null}
                  </p>

                  <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed max-w-4xl">
                    {item.dc_description}
                  </p>
                </div>

                <div className="flex lg:flex-col items-center lg:items-end justify-between gap-3 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                  <div className="flex items-center gap-4 text-xs text-slate-500 tabular-nums">
                    <span className="inline-flex items-center gap-1" title="Kunjungan">
                      <Eye className="w-3.5 h-3.5 text-slate-400" />
                      {item.views_count}
                    </span>
                    <span className="inline-flex items-center gap-1" title="Unduhan">
                      <Download className="w-3.5 h-3.5 text-slate-400" />
                      {item.downloads_count}
                    </span>
                    <span className="text-slate-400">{formatBytes(item.pdf_size)}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => handleToggleFavorite(item, e)}
                      aria-label={
                        item.is_favorite ? 'Hapus dari favorit' : 'Simpan ke favorit'
                      }
                      className={`p-2 rounded-lg border transition-colors ${
                        item.is_favorite
                          ? 'border-sky-300 bg-sky-50 text-sky-700'
                          : 'border-slate-200 text-slate-500 hover:text-navy-900 hover:border-slate-300'
                      }`}
                    >
                      <Heart
                        className="w-4 h-4"
                        fill={item.is_favorite ? 'currentColor' : 'none'}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDownloadPdf(item, e)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-navy-900 hover:bg-navy-800 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Unduh PDF
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
