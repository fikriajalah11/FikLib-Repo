import React, { useCallback, useEffect, useState } from 'react';
import {
  Download,
  FilePlus2,
  Heart,
  History,
  LogOut,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  type CollectionItem,
  DOCUMENT_TYPES,
  type DownloadHistoryItem,
  type Subject,
} from '../types/repository';
import { formatBytes } from './CatalogPage';

interface UserWorkspaceProps {
  onOpenDetail: (id: string) => void;
  onLoggedOut: () => void;
}

export function UserWorkspace({ onOpenDetail, onLoggedOut }: UserWorkspaceProps) {
  const { user, apiFetch, updateProfile, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<'favorites' | 'downloads' | 'submit' | 'profile'>(
    'favorites'
  );

  const [favorites, setFavorites] = useState<CollectionItem[]>([]);
  const [downloads, setDownloads] = useState<DownloadHistoryItem[]>([]);
  const [submissions, setSubmissions] = useState<CollectionItem[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);

  // Profile form
  const [profName, setProfName] = useState(user?.name || '');
  const [profAff, setProfAff] = useState(user?.affiliation || '');
  const [profDept, setProfDept] = useState(user?.department || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [profMessage, setProfMessage] = useState('');
  const [profError, setProfError] = useState('');

  // Self-submission form
  const [subTitle, setSubTitle] = useState('');
  const [subAbstract, setSubAbstract] = useState('');
  const [subType, setSubType] = useState<string>('Skripsi');
  const [subYear, setSubYear] = useState<number>(new Date().getFullYear());
  const [subAuthorName, setSubAuthorName] = useState(user?.name || '');
  const [subKeywords, setSubKeywords] = useState('');
  const [subSubjectIds, setSubSubjectIds] = useState<string[]>([]);
  const [subPdf, setSubPdf] = useState<File | null>(null);
  const [subMessage, setSubMessage] = useState('');
  const [subError, setSubError] = useState('');
  const [submittingDoc, setSubmittingDoc] = useState(false);

  const loadWorkspaceData = useCallback(async () => {
    setLoading(true);
    try {
      const [favRes, dlRes, subRes, catSubRes] = await Promise.all([
        apiFetch('/api/user/favorites'),
        apiFetch('/api/user/downloads'),
        apiFetch('/api/user/submissions'),
        fetch('/api/subjects'),
      ]);
      if (favRes.ok) {
        const fData = await favRes.json();
        setFavorites(fData.favorites || []);
      }
      if (dlRes.ok) {
        const dData = await dlRes.json();
        setDownloads(dData.downloads || []);
      }
      if (subRes.ok) {
        const sData = await subRes.json();
        setSubmissions(sData.submissions || []);
      }
      if (catSubRes.ok) {
        const csData = await catSubRes.json();
        setSubjects(csData.subjects || []);
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    if (user) {
      setProfName(user.name);
      setProfAff(user.affiliation || '');
      setProfDept(user.department || '');
      setSubAuthorName(user.name);
      void loadWorkspaceData();
    }
  }, [user, loadWorkspaceData]);

  if (!user) return null;

  const handleRemoveFavorite = async (id: string) => {
    const res = await apiFetch(`/api/user/favorites/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setFavorites((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const handleDownloadPdf = async (id: string, originalName: string) => {
    const res = await apiFetch(`/api/collections/${encodeURIComponent(id)}/pdf?download=1`);
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = originalName || `${id}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    void loadWorkspaceData();
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfMessage('');
    setProfError('');
    try {
      await updateProfile({
        name: profName,
        affiliation: profAff,
        department: profDept,
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined,
      });
      setCurrentPassword('');
      setNewPassword('');
      setProfMessage('Profil berhasil diperbarui.');
    } catch (err) {
      setProfError(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    }
  };

  const handleDocSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubMessage('');
    setSubError('');
    if (!subPdf) {
      setSubError('Silakan pilih berkas PDF terlebih dahulu.');
      return;
    }

    setSubmittingDoc(true);
    try {
      const formData = new FormData();
      formData.append('dc_title', subTitle);
      formData.append('dc_description', subAbstract);
      formData.append('dc_type', subType);
      formData.append('dc_date', String(subYear));
      formData.append('authorName', subAuthorName);
      formData.append('keywords', subKeywords);
      formData.append('subjectIds', JSON.stringify(subSubjectIds));
      formData.append('pdf', subPdf);

      const res = await apiFetch('/api/collections/submit', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setSubError(data.error || 'Gagal mengunggah karya.');
      } else {
        setSubMessage(
          'Karya ilmiah berhasil dikirim dan sedang menunggu verifikasi kurator repository.'
        );
        setSubTitle('');
        setSubAbstract('');
        setSubKeywords('');
        setSubSubjectIds([]);
        setSubPdf(null);
        void loadWorkspaceData();
      }
    } catch {
      setSubError('Terjadi gangguan jaringan saat mengunggah berkas.');
    } finally {
      setSubmittingDoc(false);
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="bg-navy-900 text-white rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-sky-300">
            {user.role === 'admin' ? 'Administrator Repository' : 'Anggota Sivitas Akademika'}
          </p>
          <h1 className="text-2xl font-bold">{user.name}</h1>
          <p className="text-sm text-slate-300">
            {user.email} · {user.affiliation || 'Universitas FikLib'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            logout();
            onLoggedOut();
          }}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg transition-colors self-start sm:self-center"
        >
          <LogOut className="w-4 h-4" />
          Keluar Akun
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto bg-white border border-slate-200 p-1.5 rounded-xl">
        <button
          type="button"
          onClick={() => setActiveTab('favorites')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
            activeTab === 'favorites'
              ? 'bg-navy-900 text-white'
              : 'text-slate-600 hover:text-navy-900'
          }`}
        >
          <Heart className="w-3.5 h-3.5" />
          Koleksi Favorit ({favorites.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('downloads')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
            activeTab === 'downloads'
              ? 'bg-navy-900 text-white'
              : 'text-slate-600 hover:text-navy-900'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          Riwayat Unduhan ({downloads.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('submit')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
            activeTab === 'submit'
              ? 'bg-navy-900 text-white'
              : 'text-slate-600 hover:text-navy-900'
          }`}
        >
          <FilePlus2 className="w-3.5 h-3.5" />
          Unggah Karya ({submissions.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
            activeTab === 'profile'
              ? 'bg-navy-900 text-white'
              : 'text-slate-600 hover:text-navy-900'
          }`}
        >
          <UserIcon className="w-3.5 h-3.5" />
          Profil Pengguna
        </button>
      </div>

      {/* Tab Content */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          Memuat data akun...
        </div>
      ) : null}

      {!loading && activeTab === 'favorites' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-navy-900">Koleksi Favorit Tersimpan</h2>
          </div>
          {favorites.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Belum ada karya ilmiah yang disimpan ke favorit.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {favorites.map((item) => (
                <div
                  key={item.id}
                  className="p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70"
                >
                  <div
                    onClick={() => onOpenDetail(item.id)}
                    className="cursor-pointer space-y-1 flex-1 min-w-0"
                  >
                    <p className="text-xs text-slate-500">
                      <span className="font-semibold text-sky-700">{item.dc_type}</span> ·{' '}
                      {item.dc_date} · {item.authors.map((a) => a.name).join(', ')}
                    </p>
                    <h3 className="text-sm font-semibold text-navy-900 hover:text-sky-700">
                      {item.dc_title}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(item.id, item.pdf_original_name)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-navy-900 rounded-lg"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Unduh
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveFavorite(item.id)}
                      aria-label="Hapus dari favorit"
                      className="p-2 text-slate-400 hover:text-red-600 rounded-lg border border-slate-200"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {!loading && activeTab === 'downloads' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-navy-900">Riwayat Unduhan Dokumen</h2>
          </div>
          {downloads.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Anda belum mengunduh dokumen PDF apa pun.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {downloads.map((dl) => (
                <div
                  key={dl.history_id}
                  className="p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 flex-1 min-w-0">
                    <p className="text-xs text-slate-500 tabular-nums">
                      Diunduh pada {new Date(dl.downloaded_at).toLocaleString('id-ID')} ·{' '}
                      <span className="font-medium text-sky-700">{dl.dc_type}</span> ·{' '}
                      {formatBytes(dl.pdf_size)}
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenDetail(dl.id)}
                      className="text-left text-sm font-semibold text-navy-900 hover:text-sky-700"
                    >
                      {dl.dc_title}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownloadPdf(dl.id, dl.pdf_original_name)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-navy-900 border border-slate-200 hover:border-sky-400 rounded-lg shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh Ulang
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {!loading && activeTab === 'submit' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-navy-900">
                Kirim Karya Ilmiah ke Repository
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Dokumen yang dikirim akan diverifikasi oleh administrator sebelum terbit ke katalog
                publik.
              </p>
            </div>

            {subMessage ? (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg p-3">
                {subMessage}
              </div>
            ) : null}
            {subError ? (
              <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg p-3">
                {subError}
              </div>
            ) : null}

            <form onSubmit={handleDocSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Judul Karya Ilmiah (dc:title)
                </label>
                <input
                  type="text"
                  required
                  value={subTitle}
                  onChange={(e) => setSubTitle(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jenis Dokumen (dc:type)
                  </label>
                  <select
                    value={subType}
                    onChange={(e) => setSubType(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                  >
                    {DOCUMENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tahun Terbit (dc:date)
                  </label>
                  <input
                    type="number"
                    min={1950}
                    max={2100}
                    value={subYear}
                    onChange={(e) => setSubYear(Number(e.target.value))}
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500 tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Penulis Utama (dc:creator)
                </label>
                <input
                  type="text"
                  required
                  value={subAuthorName}
                  onChange={(e) => setSubAuthorName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Subjek Keilmuan
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 border border-slate-200 rounded-lg p-3 max-h-36 overflow-y-auto">
                  {subjects.map((s) => (
                    <label key={s.id} className="flex items-center gap-2 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={subSubjectIds.includes(s.id)}
                        onChange={(e) => {
                          if (e.target.checked) setSubSubjectIds([...subSubjectIds, s.id]);
                          else setSubSubjectIds(subSubjectIds.filter((id) => id !== s.id));
                        }}
                      />
                      <span>{s.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Abstrak (dc:description)
                </label>
                <textarea
                  required
                  rows={4}
                  value={subAbstract}
                  onChange={(e) => setSubAbstract(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Kata Kunci (pisahkan dengan koma)
                </label>
                <input
                  type="text"
                  value={subKeywords}
                  onChange={(e) => setSubKeywords(e.target.value)}
                  placeholder="pembelajaran mesin, arsip digital, repository"
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Unggah Berkas PDF (Maks. 25 MB)
                </label>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  required
                  onChange={(e) => setSubPdf(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-sky-50 file:text-sky-700 hover:file:bg-sky-100"
                />
              </div>

              <button
                type="submit"
                disabled={submittingDoc}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 disabled:opacity-60 rounded-lg transition-colors"
              >
                {submittingDoc ? 'Mengunggah PDF...' : 'Kirim untuk Verifikasi'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden self-start">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-navy-900">Status Pengiriman Saya</h2>
            </div>
            {submissions.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Belum ada karya ilmiah yang Anda kirimkan.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {submissions.map((sub) => (
                  <div key={sub.id} className="p-5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-sky-700">{sub.dc_type}</span>
                      <span
                        className={`font-semibold ${
                          sub.status === 'published'
                            ? 'text-emerald-700'
                            : sub.status === 'rejected'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {sub.status === 'published'
                          ? 'Diterbitkan'
                          : sub.status === 'rejected'
                            ? 'Ditolak'
                            : 'Menunggu Verifikasi'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenDetail(sub.id)}
                      className="text-left text-sm font-semibold text-navy-900 hover:text-sky-700"
                    >
                      {sub.dc_title}
                    </button>
                    {sub.verification_note ? (
                      <p className="text-xs text-slate-500">Catatan: {sub.verification_note}</p>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {!loading && activeTab === 'profile' ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-2xl space-y-5">
          <h2 className="text-base font-semibold text-navy-900">Pengaturan Profil Pengguna</h2>
          {profMessage ? (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg p-3">
              {profMessage}
            </div>
          ) : null}
          {profError ? (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg p-3">
              {profError}
            </div>
          ) : null}

          <form onSubmit={handleProfileSave} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap</label>
              <input
                type="text"
                required
                value={profName}
                onChange={(e) => setProfName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Afiliasi / Institusi
                </label>
                <input
                  type="text"
                  value={profAff}
                  onChange={(e) => setProfAff(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Fakultas / Program Studi
                </label>
                <input
                  type="text"
                  value={profDept}
                  onChange={(e) => setProfDept(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4 space-y-3">
              <p className="text-xs font-semibold text-slate-700">
                Ubah Kata Sandi (Opsional)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Kata sandi saat ini"
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                />
                <input
                  type="password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Kata sandi baru (min. 8 karakter)"
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg transition-colors"
            >
              Simpan Perubahan
            </button>
          </form>
        </div>
      ) : null}
    </section>
  );
}
