import React, { useEffect, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  type Author,
  type CollectionItem,
  DOCUMENT_TYPES,
  type Subject,
} from '../types/repository';

interface AdminCollectionModalProps {
  isOpen: boolean;
  editingItem: CollectionItem | null;
  authors: Author[];
  subjects: Subject[];
  onClose: () => void;
  onSaved: () => void;
}

export function AdminCollectionModal({
  isOpen,
  editingItem,
  authors,
  subjects,
  onClose,
  onSaved,
}: AdminCollectionModalProps) {
  const { apiFetch } = useAuth();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [docType, setDocType] = useState('Skripsi');
  const [year, setYear] = useState(new Date().getFullYear());
  const [dateFull, setDateFull] = useState(new Date().toISOString().slice(0, 10));
  const [publisher, setPublisher] = useState('Fikri Library Press');
  const [identifier, setIdentifier] = useState('');
  const [language, setLanguage] = useState<'id' | 'en'>('id');
  const [rights, setRights] = useState('Open Access (CC BY-NC-SA 4.0)');
  const [source, setSource] = useState('');
  const [coverage, setCoverage] = useState('Indonesia');
  const [relation, setRelation] = useState('');
  const [keywords, setKeywords] = useState('');
  const [status, setStatus] = useState<'published' | 'pending' | 'rejected'>('published');
  const [selectedAuthorIds, setSelectedAuthorIds] = useState<string[]>([]);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [pdfFile, setPdfFile] = useState<File | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setPdfFile(null);
    if (editingItem) {
      setTitle(editingItem.dc_title);
      setDescription(editingItem.dc_description);
      setDocType(editingItem.dc_type);
      setYear(editingItem.dc_date);
      setDateFull(editingItem.dc_date_full);
      setPublisher(editingItem.dc_publisher);
      setIdentifier(editingItem.dc_identifier);
      setLanguage(editingItem.dc_language);
      setRights(editingItem.dc_rights);
      setSource(editingItem.dc_source);
      setCoverage(editingItem.dc_coverage);
      setRelation(editingItem.dc_relation);
      setKeywords(editingItem.keywords);
      setStatus(editingItem.status);
      setSelectedAuthorIds(editingItem.authors.map((a) => a.id));
      setSelectedSubjectIds(editingItem.subjects.map((s) => s.id));
    } else {
      setTitle('');
      setDescription('');
      setDocType('Skripsi');
      setYear(new Date().getFullYear());
      setDateFull(new Date().toISOString().slice(0, 10));
      setPublisher('Fikri Library Press');
      setIdentifier('');
      setLanguage('id');
      setRights('Open Access (CC BY-NC-SA 4.0)');
      setSource('');
      setCoverage('Indonesia');
      setRelation('');
      setKeywords('');
      setStatus('published');
      setSelectedAuthorIds(authors[0] ? [authors[0].id] : []);
      setSelectedSubjectIds(subjects[0] ? [subjects[0].id] : []);
    }
  }, [isOpen, editingItem, authors, subjects]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!editingItem && !pdfFile) {
      setError('Berkas dokumen PDF wajib diunggah untuk koleksi baru.');
      return;
    }

    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('dc_title', title);
      formData.append('dc_description', description);
      formData.append('dc_type', docType);
      formData.append('dc_date', String(year));
      formData.append('dc_date_full', dateFull);
      formData.append('dc_publisher', publisher);
      if (identifier.trim()) formData.append('dc_identifier', identifier.trim());
      formData.append('dc_language', language);
      formData.append('dc_rights', rights);
      formData.append('dc_source', source);
      formData.append('dc_coverage', coverage);
      formData.append('dc_relation', relation);
      formData.append('keywords', keywords);
      formData.append('status', status);
      formData.append('authorIds', JSON.stringify(selectedAuthorIds));
      formData.append('subjectIds', JSON.stringify(selectedSubjectIds));
      if (pdfFile) {
        formData.append('pdf', pdfFile);
      }

      const url = editingItem
        ? `/api/admin/collections/${encodeURIComponent(editingItem.id)}`
        : '/api/admin/collections';
      const method = editingItem ? 'PUT' : 'POST';

      const res = await apiFetch(url, { method, body: formData });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal menyimpan koleksi.');
      } else {
        onSaved();
        onClose();
      }
    } catch {
      setError('Terjadi kesalahan saat menyimpan dokumen.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-navy-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editingItem ? 'Edit Koleksi & Metadata Dublin Core' : 'Tambah Koleksi Baru'}
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-base font-bold">
              {editingItem ? 'Edit Koleksi & Metadata Dublin Core' : 'Tambah Koleksi & Upload PDF'}
            </h2>
            <p className="text-xs text-sky-200">
              Lengkapi deskripsi bibliografi sesuai standar metadata Dublin Core (ISO 15836).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="p-1.5 text-slate-300 hover:text-white rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6">
          {error ? (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg p-3">
              {error}
            </div>
          ) : null}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-navy-900 mb-1">
                Judul Dokumen (dc:title) *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">
                Jenis Dokumen (dc:type) *
              </label>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
              >
                {DOCUMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-navy-900 mb-1">
                  Tahun (dc:date) *
                </label>
                <input
                  type="number"
                  required
                  min={1950}
                  max={2100}
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-navy-900 mb-1">
                  Tanggal Terbit
                </label>
                <input
                  type="date"
                  value={dateFull}
                  onChange={(e) => setDateFull(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500 tabular-nums"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-navy-900 mb-1">
                Abstrak / Ringkasan (dc:description) *
              </label>
              <textarea
                required
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
              />
            </div>

            {/* Penulis & Subjek */}
            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                Penulis / Creator (dc:creator)
              </label>
              <div className="border border-slate-200 rounded-lg p-3 max-h-36 overflow-y-auto space-y-1.5">
                {authors.map((a) => (
                  <label key={a.id} className="flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={selectedAuthorIds.includes(a.id)}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedAuthorIds([...selectedAuthorIds, a.id]);
                        else setSelectedAuthorIds(selectedAuthorIds.filter((id) => id !== a.id));
                      }}
                    />
                    <span className="truncate">{a.name}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                Subjek / Klasifikasi (dc:subject)
              </label>
              <div className="border border-slate-200 rounded-lg p-3 max-h-36 overflow-y-auto space-y-1.5">
                {subjects.map((s) => (
                  <label key={s.id} className="flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={selectedSubjectIds.includes(s.id)}
                      onChange={(e) => {
                        if (e.target.checked)
                          setSelectedSubjectIds([...selectedSubjectIds, s.id]);
                        else setSelectedSubjectIds(selectedSubjectIds.filter((id) => id !== s.id));
                      }}
                    />
                    <span className="truncate">
                      {s.code ? `${s.code} — ` : ''}
                      {s.name}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">
                Penerbit (dc:publisher)
              </label>
              <input
                type="text"
                value={publisher}
                onChange={(e) => setPublisher(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">
                Sumber / Unit Akademik (dc:source)
              </label>
              <input
                type="text"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="cth. Fakultas Ilmu Komputer"
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">
                Identifier URI / DOI (dc:identifier)
              </label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Otomatis jika dikosongkan"
                className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">
                Relasi / ISBN / ISSN (dc:relation)
              </label>
              <input
                type="text"
                value={relation}
                onChange={(e) => setRelation(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">
                Bahasa (dc:language)
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'id' | 'en')}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
              >
                <option value="id">Indonesia (id)</option>
                <option value="en">Inggris (en)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">
                Hak Akses (dc:rights)
              </label>
              <input
                type="text"
                value={rights}
                onChange={(e) => setRights(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">
                Cakupan (dc:coverage)
              </label>
              <input
                type="text"
                value={coverage}
                onChange={(e) => setCoverage(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy-900 mb-1">
                Status Publikasi
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'published' | 'pending' | 'rejected')}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
              >
                <option value="published">Diterbitkan (Publik)</option>
                <option value="pending">Menunggu Verifikasi</option>
                <option value="rejected">Ditolak</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-navy-900 mb-1">
                Kata Kunci Pencarian
              </label>
              <input
                type="text"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                placeholder="Pisahkan dengan koma"
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-navy-900 mb-1.5">
                {editingItem
                  ? `Ganti Berkas PDF (Saat ini: ${editingItem.pdf_original_name})`
                  : 'Unggah Berkas Dokumen PDF (Maks. 25 MB) *'}
              </label>
              <label className="flex items-center gap-3 px-4 py-3 border border-dashed border-slate-300 hover:border-sky-500 rounded-lg bg-slate-50 cursor-pointer transition-colors">
                <Upload className="w-5 h-5 text-sky-600 shrink-0" />
                <span className="text-xs text-slate-700 truncate">
                  {pdfFile
                    ? `Dipilih: ${pdfFile.name} (${(pdfFile.size / 1024).toFixed(1)} KB)`
                    : 'Klik untuk memilih berkas .pdf dari komputer Anda'}
                </span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-navy-900 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              {saving ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Simpan & Unggah'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
