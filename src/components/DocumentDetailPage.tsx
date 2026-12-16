import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Eye,
  FileText,
  Heart,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { CollectionItem } from '../types/repository';
import { formatBytes } from './CatalogPage';

interface DocumentDetailPageProps {
  collectionId: string;
  onBack: () => void;
  onOpenAuth: () => void;
  onSelectSubject: (subjectId: string) => void;
}

export function DocumentDetailPage({
  collectionId,
  onBack,
  onOpenAuth,
  onSelectSubject,
}: DocumentDetailPageProps) {
  const { user, apiFetch } = useAuth();
  const [item, setItem] = useState<CollectionItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [citationFormat, setCitationFormat] = useState<'apa' | 'ieee' | 'bibtex'>('apa');
  const [copiedCitation, setCopiedCitation] = useState(false);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');

  useEffect(() => {
    let active = true;
    const loadDetail = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await apiFetch(`/api/collections/${encodeURIComponent(collectionId)}`);
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.error || 'Dokumen tidak ditemukan.');
        } else {
          setItem(data.collection);
        }
      } catch {
        if (active) setError('Gagal memuat detail dokumen.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadDetail();
    return () => {
      active = false;
    };
  }, [collectionId, apiFetch]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleToggleFavorite = async () => {
    if (!item) return;
    if (!user) {
      onOpenAuth();
      return;
    }
    const method = item.is_favorite ? 'DELETE' : 'POST';
    const res = await apiFetch(`/api/user/favorites/${encodeURIComponent(item.id)}`, { method });
    if (res.ok) {
      setItem({ ...item, is_favorite: !item.is_favorite });
    }
  };

  const handleDownloadPdf = async () => {
    if (!item) return;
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
    setItem({ ...item, downloads_count: item.downloads_count + 1 });
  };

  const handleOpenPreview = async () => {
    if (!item) return;
    setPreviewLoading(true);
    setPreviewError('');
    try {
      const res = await apiFetch(`/api/collections/${encodeURIComponent(item.id)}/pdf`);
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setPreviewError(errData.error || 'Gagal memuat pratinjau PDF.');
        return;
      }
      const blob = await res.blob();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(URL.createObjectURL(blob));
    } catch {
      setPreviewError('Gagal membuka berkas PDF.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const buildCitation = (doc: CollectionItem, format: 'apa' | 'ieee' | 'bibtex'): string => {
    const authorsList = doc.authors.map((a) => a.name).join(', ') || 'Anonim';
    if (format === 'apa') {
      return `${authorsList} (${doc.dc_date}). ${doc.dc_title}. [${doc.dc_type}]. ${doc.dc_publisher}. ${doc.dc_identifier}`;
    }
    if (format === 'ieee') {
      return `${authorsList}, "${doc.dc_title}," ${doc.dc_type}, ${doc.dc_publisher}, ${doc.dc_date}. [${doc.dc_identifier}]`;
    }
    const bibKey = doc.id.replace(/[^a-zA-Z0-9]/g, '');
    return `@misc{${bibKey},\n  author = {${authorsList}},\n  title = {${doc.dc_title}},\n  year = {${doc.dc_date}},\n  publisher = {${doc.dc_publisher}},\n  note = {${doc.dc_type}, ${doc.dc_identifier}}\n}`;
  };

  const handleCopyCitation = async () => {
    if (!item) return;
    const text = buildCitation(item, citationFormat);
    await navigator.clipboard.writeText(text);
    setCopiedCitation(true);
    setTimeout(() => setCopiedCitation(false), 2000);
  };

  if (loading) {
    return (
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-8 animate-pulse space-y-4">
          <div className="h-4 w-40 bg-slate-200 rounded" />
          <div className="h-8 w-3/4 bg-slate-200 rounded" />
          <div className="h-24 w-full bg-slate-100 rounded" />
        </div>
      </section>
    );
  }

  if (error || !item) {
    return (
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center space-y-4">
        <p className="text-lg font-semibold text-navy-900">{error || 'Dokumen tidak ditemukan'}</p>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-navy-900 rounded-lg"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Katalog
        </button>
      </section>
    );
  }

  const dublinCoreRows = [
    { key: 'dc:title', label: 'Judul', value: item.dc_title },
    {
      key: 'dc:creator',
      label: 'Penulis',
      value: item.authors.map((a) => `${a.name}${a.affiliation ? ` (${a.affiliation})` : ''}`).join('; ') || '—',
    },
    {
      key: 'dc:subject',
      label: 'Subjek',
      value: item.subjects.map((s) => `${s.code ? `${s.code} — ` : ''}${s.name}`).join('; ') || '—',
    },
    { key: 'dc:type', label: 'Jenis Dokumen', value: item.dc_type },
    { key: 'dc:date', label: 'Tanggal / Tahun Terbit', value: `${item.dc_date_full} (${item.dc_date})` },
    { key: 'dc:publisher', label: 'Penerbit', value: item.dc_publisher || '—' },
    { key: 'dc:source', label: 'Sumber / Unit Akademik', value: item.dc_source || '—' },
    { key: 'dc:identifier', label: 'Identifier (URI / DOI)', value: item.dc_identifier },
    { key: 'dc:language', label: 'Bahasa', value: item.dc_language === 'en' ? 'Inggris (en)' : 'Indonesia (id)' },
    { key: 'dc:format', label: 'Format Berkas', value: `${item.dc_format} · ${formatBytes(item.pdf_size)}` },
    { key: 'dc:coverage', label: 'Cakupan', value: item.dc_coverage || '—' },
    { key: 'dc:relation', label: 'Relasi / ISSN / ISBN', value: item.dc_relation || '—' },
    { key: 'dc:rights', label: 'Hak Akses', value: item.dc_rights },
  ];

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-navy-900 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Kembali ke Katalog
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Main Record Column */}
        <div className="lg:col-span-8 space-y-8">
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-sky-700">{item.dc_type}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Tahun {item.dc_date}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-400">{item.dc_identifier}</span>
              {item.status !== 'published' ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-amber-700">
                    Status: {item.status === 'pending' ? 'Menunggu Verifikasi' : 'Ditolak'}
                  </span>
                </>
              ) : null}
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-navy-900 leading-snug">
              {item.dc_title}
            </h1>

            <div className="space-y-1.5 pt-1">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Penulis</p>
              <div className="space-y-1">
                {item.authors.map((a) => (
                  <p key={a.id} className="text-sm text-navy-900 font-medium">
                    {a.name}
                    {a.affiliation ? (
                      <span className="text-slate-500 font-normal"> — {a.affiliation}</span>
                    ) : null}
                    {a.orcid ? (
                      <span className="font-mono text-xs text-sky-700 ml-2">ORCID: {a.orcid}</span>
                    ) : null}
                  </p>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-5 space-y-2">
              <h2 className="text-sm font-semibold text-navy-900">Abstrak</h2>
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
                {item.dc_description}
              </p>
            </div>

            {item.keywords ? (
              <div className="border-t border-slate-100 pt-4 space-y-1">
                <p className="text-xs font-medium text-slate-400">Kata Kunci</p>
                <p className="text-sm text-slate-700">{item.keywords}</p>
              </div>
            ) : null}

            {item.subjects.length > 0 ? (
              <div className="border-t border-slate-100 pt-4 space-y-1.5">
                <p className="text-xs font-medium text-slate-400">Bidang Subjek</p>
                <div className="flex flex-wrap gap-3">
                  {item.subjects.map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => onSelectSubject(sub.id)}
                      className="text-sm font-medium text-sky-700 hover:text-sky-900 underline underline-offset-4"
                    >
                      {sub.name}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          {/* Dublin Core Metadata Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/70">
              <h2 className="text-base font-semibold text-navy-900">
                Metadata Standar Dublin Core (ISO 15836)
              </h2>
            </div>
            <dl className="divide-y divide-slate-100">
              {dublinCoreRows.map((row) => (
                <div
                  key={row.key}
                  className="px-6 py-3.5 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 text-sm"
                >
                  <dt className="sm:col-span-4 font-mono text-xs text-sky-800 pt-0.5">
                    {row.key}
                    <span className="block font-sans text-slate-500 mt-0.5">{row.label}</span>
                  </dt>
                  <dd className="sm:col-span-8 text-slate-800 break-words">{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        {/* Action & Citation Sidebar */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <FileText className="w-6 h-6 text-sky-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-navy-900">Berkas Dokumen PDF</h2>
                <p className="text-xs text-slate-500 truncate mt-0.5">{item.pdf_original_name}</p>
                <p className="text-xs text-slate-400 tabular-nums mt-0.5">
                  Ukuran: {formatBytes(item.pdf_size)}
                </p>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg transition-colors"
              >
                <Download className="w-4 h-4" />
                Unduh Dokumen PDF
              </button>

              <button
                type="button"
                onClick={handleOpenPreview}
                disabled={previewLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-navy-900 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors"
              >
                <Eye className="w-4 h-4 text-sky-700" />
                {previewLoading ? 'Membuka Pratinjau...' : 'Baca / Pratinjau PDF'}
              </button>

              <button
                type="button"
                onClick={handleToggleFavorite}
                className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border transition-colors ${
                  item.is_favorite
                    ? 'bg-sky-50 border-sky-300 text-sky-800'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                }`}
              >
                <Heart className="w-4 h-4" fill={item.is_favorite ? 'currentColor' : 'none'} />
                {item.is_favorite ? 'Tersimpan di Favorit' : 'Simpan ke Favorit'}
              </button>
            </div>

            {previewError ? <p className="text-xs text-red-600">{previewError}</p> : null}

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100 text-center">
              <div>
                <p className="text-xs text-slate-500">Kunjungan</p>
                <p className="text-lg font-bold text-navy-900 tabular-nums">{item.views_count}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Unduhan</p>
                <p className="text-lg font-bold text-navy-900 tabular-nums">
                  {item.downloads_count}
                </p>
              </div>
            </div>
          </div>

          {/* Citation Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-navy-900">Format Sitasi</h2>
              <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
                {(['apa', 'ieee', 'bibtex'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setCitationFormat(fmt)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md uppercase transition-colors ${
                      citationFormat === fmt
                        ? 'bg-white text-navy-900 shadow-xs'
                        : 'text-slate-600 hover:text-navy-900'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>

            <pre className="text-xs bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-700 whitespace-pre-wrap break-words font-mono leading-relaxed">
              {buildCitation(item, citationFormat)}
            </pre>

            <button
              type="button"
              onClick={handleCopyCitation}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-navy-900 border border-slate-200 hover:border-sky-400 rounded-lg transition-colors"
            >
              {copiedCitation ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Sitasi Disalin
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                  Salin Sitasi
                </>
              )}
            </button>
          </div>
        </aside>
      </div>

      {/* Embedded PDF Reader Modal */}
      {previewUrl ? (
        <div
          className="fixed inset-0 z-50 bg-navy-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau Dokumen PDF"
        >
          <div className="bg-white rounded-xl w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden border border-slate-200">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4 bg-navy-900 text-white">
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{item.dc_title}</p>
                <p className="text-xs text-sky-300 truncate">{item.pdf_original_name}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sky-500 hover:bg-sky-400 text-navy-950 rounded-lg transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh
                </button>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(previewUrl);
                    setPreviewUrl(null);
                  }}
                  aria-label="Tutup pratinjau"
                  className="p-1.5 text-slate-300 hover:text-white rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <iframe
              src={previewUrl}
              title={`Pratinjau ${item.dc_title}`}
              className="w-full flex-1 bg-slate-100"
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}
