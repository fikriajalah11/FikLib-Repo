import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FolderPlus,
  LogOut,
  Plus,
  Search,
  Tags,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  type Author,
  type CollectionItem,
  type Subject,
  type User,
} from '../types/repository';
import { AdminCollectionModal } from './AdminCollectionModal';
import { formatBytes } from './CatalogPage';

type AdminTab = 'overview' | 'collections' | 'verify' | 'taxonomy' | 'users' | 'reports';

interface AdminOverviewData {
  totals: {
    totalCollections: number;
    publishedCollections: number;
    pendingCollections: number;
    rejectedCollections: number;
    totalDownloads: number;
    totalViews: number;
  };
  totalUsers: number;
  totalAuthors: number;
  totalSubjects: number;
  byType: { type: string; count: number; downloads: number }[];
  topDownloaded: {
    id: string;
    dc_title: string;
    dc_type: string;
    dc_date: number;
    downloads_count: number;
    views_count: number;
    status: string;
  }[];
}

interface ReportData {
  byType: {
    type: string;
    total_docs: number;
    published_docs: number;
    total_downloads: number;
    total_views: number;
  }[];
  byYear: {
    year: number;
    total_docs: number;
    total_downloads: number;
    total_views: number;
  }[];
  items: {
    id: string;
    dc_title: string;
    dc_type: string;
    dc_date: number;
    dc_identifier: string;
    status: string;
    downloads_count: number;
    views_count: number;
    pdf_size: number;
  }[];
}

interface AdminDashboardProps {
  onOpenDetail: (id: string) => void;
  onLoggedOut: () => void;
}

export function AdminDashboard({ onOpenDetail, onLoggedOut }: AdminDashboardProps) {
  const { user, apiFetch, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');

  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [collections, setCollections] = useState<CollectionItem[]>([]);
  const [authors, setAuthors] = useState<Author[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [reports, setReports] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);

  const [collectionSearch, setCollectionSearch] = useState('');
  const [collectionStatusFilter, setCollectionStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CollectionItem | null>(null);

  // Verification modal/preview state
  const [rejectTarget, setRejectTarget] = useState<CollectionItem | null>(null);
  const [rejectNote, setRejectNote] = useState('');
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState('');

  // Author & Subject CRUD forms
  const [authorName, setAuthorName] = useState('');
  const [authorEmail, setAuthorEmail] = useState('');
  const [authorAff, setAuthorAff] = useState('Universitas FikLib');
  const [authorOrcid, setAuthorOrcid] = useState('');
  const [editingAuthorId, setEditingAuthorId] = useState<string | null>(null);

  const [subjectName, setSubjectName] = useState('');
  const [subjectCode, setSubjectCode] = useState('');
  const [subjectDesc, setSubjectDesc] = useState('');
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [taxonomyMessage, setTaxonomyMessage] = useState('');

  // Report filters
  const [reportYear, setReportYear] = useState('');

  const loadAllAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (collectionSearch.trim()) params.set('q', collectionSearch.trim());
      if (collectionStatusFilter) params.set('status', collectionStatusFilter);

      const repParams = new URLSearchParams();
      if (reportYear) repParams.set('year', reportYear);

      const [ovRes, colRes, authRes, subRes, usrRes, repRes] = await Promise.all([
        apiFetch('/api/admin/overview'),
        apiFetch(`/api/admin/collections?${params.toString()}`),
        fetch('/api/authors'),
        fetch('/api/subjects'),
        apiFetch('/api/admin/users'),
        apiFetch(`/api/admin/reports?${repParams.toString()}`),
      ]);

      if (ovRes.ok) setOverview(await ovRes.json());
      if (colRes.ok) {
        const cData = await colRes.json();
        setCollections(cData.collections || []);
      }
      if (authRes.ok) {
        const aData = await authRes.json();
        setAuthors(aData.authors || []);
      }
      if (subRes.ok) {
        const sData = await subRes.json();
        setSubjects(sData.subjects || []);
      }
      if (usrRes.ok) {
        const uData = await usrRes.json();
        setUsersList(uData.users || []);
      }
      if (repRes.ok) {
        setReports(await repRes.json());
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch, collectionSearch, collectionStatusFilter, reportYear]);

  useEffect(() => {
    if (user?.role === 'admin') {
      void loadAllAdminData();
    }
  }, [user?.role, loadAllAdminData]);

  useEffect(() => {
    return () => {
      if (previewPdfUrl) URL.revokeObjectURL(previewPdfUrl);
    };
  }, [previewPdfUrl]);

  if (!user || user.role !== 'admin') {
    return (
      <section className="max-w-3xl mx-auto px-4 py-16 text-center space-y-3">
        <h1 className="text-xl font-bold text-navy-900">Akses Terbatas</h1>
        <p className="text-sm text-slate-600">
          Halaman Dashboard Admin hanya dapat diakses oleh pengguna dengan hak akses Administrator.
        </p>
      </section>
    );
  }

  const pendingQueue = collections.filter((c) => c.status === 'pending');

  const handleDeleteCollection = async (item: CollectionItem) => {
    const res = await apiFetch(`/api/admin/collections/${encodeURIComponent(item.id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      void loadAllAdminData();
    }
  };

  const handleVerifyCollection = async (
    id: string,
    status: 'published' | 'rejected',
    note = ''
  ) => {
    const res = await apiFetch(`/api/admin/collections/${encodeURIComponent(id)}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ status, verification_note: note }),
    });
    if (res.ok) {
      setRejectTarget(null);
      setRejectNote('');
      void loadAllAdminData();
    }
  };

  const handlePreviewPdf = async (item: CollectionItem) => {
    const res = await apiFetch(`/api/collections/${encodeURIComponent(item.id)}/pdf`);
    if (!res.ok) return;
    const blob = await res.blob();
    if (previewPdfUrl) URL.revokeObjectURL(previewPdfUrl);
    setPreviewPdfUrl(URL.createObjectURL(blob));
    setPreviewTitle(item.dc_title);
  };

  const handleSaveAuthor = async (e: React.FormEvent) => {
    e.preventDefault();
    setTaxonomyMessage('');
    const url = editingAuthorId
      ? `/api/admin/authors/${encodeURIComponent(editingAuthorId)}`
      : '/api/admin/authors';
    const method = editingAuthorId ? 'PUT' : 'POST';
    const res = await apiFetch(url, {
      method,
      body: JSON.stringify({
        name: authorName,
        email: authorEmail,
        affiliation: authorAff,
        orcid: authorOrcid,
      }),
    });
    if (res.ok) {
      setAuthorName('');
      setAuthorEmail('');
      setAuthorAff('Universitas FikLib');
      setAuthorOrcid('');
      setEditingAuthorId(null);
      setTaxonomyMessage('Data penulis berhasil disimpan.');
      void loadAllAdminData();
    }
  };

  const handleDeleteAuthor = async (id: string) => {
    const res = await apiFetch(`/api/admin/authors/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) void loadAllAdminData();
  };

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    setTaxonomyMessage('');
    const url = editingSubjectId
      ? `/api/admin/subjects/${encodeURIComponent(editingSubjectId)}`
      : '/api/admin/subjects';
    const method = editingSubjectId ? 'PUT' : 'POST';
    const res = await apiFetch(url, {
      method,
      body: JSON.stringify({
        name: subjectName,
        code: subjectCode,
        description: subjectDesc,
      }),
    });
    if (res.ok) {
      setSubjectName('');
      setSubjectCode('');
      setSubjectDesc('');
      setEditingSubjectId(null);
      setTaxonomyMessage('Data subjek berhasil disimpan.');
      void loadAllAdminData();
    }
  };

  const handleDeleteSubject = async (id: string) => {
    const res = await apiFetch(`/api/admin/subjects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) void loadAllAdminData();
  };

  const handleUpdateUser = async (
    targetUser: User,
    updates: { role?: 'admin' | 'user'; status?: 'active' | 'suspended' }
  ) => {
    const res = await apiFetch(`/api/admin/users/${encodeURIComponent(targetUser.id)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    if (res.ok) void loadAllAdminData();
  };

  const handleExportCsv = async () => {
    const res = await apiFetch('/api/admin/reports/export');
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'laporan-koleksi-fiklib.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview', label: 'Statistik & Ringkasan', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'collections', label: 'Koleksi & Dublin Core', icon: <BookOpen className="w-4 h-4" /> },
    {
      id: 'verify',
      label: 'Verifikasi Dokumen',
      icon: <ClipboardCheck className="w-4 h-4" />,
      badge: overview?.totals.pendingCollections || pendingQueue.length,
    },
    { id: 'taxonomy', label: 'Penulis & Subjek', icon: <Tags className="w-4 h-4" /> },
    { id: 'users', label: 'Manajemen Pengguna', icon: <Users className="w-4 h-4" /> },
    { id: 'reports', label: 'Laporan & Ekspor', icon: <FileSpreadsheet className="w-4 h-4" /> },
  ];

  const maxTypeCount = Math.max(1, ...(overview?.byType.map((b) => b.count) || [1]));

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col lg:flex-row bg-slate-50">
      {/* Sidebar Navigation */}
      <aside className="w-full lg:w-64 bg-navy-950 text-slate-300 shrink-0 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-navy-800">
        <div className="p-4 space-y-5">
          <div className="px-3 pt-2">
            <p className="text-xs font-medium text-sky-400">Administrator Console</p>
            <p className="text-sm font-semibold text-white truncate mt-0.5">{user.name}</p>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
            {navItems.map((nav) => {
              const active = activeTab === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => setActiveTab(nav.id)}
                  className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-sky-500 text-navy-950 font-semibold'
                      : 'text-slate-300 hover:bg-navy-900 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {nav.icon}
                    {nav.label}
                  </span>
                  {typeof nav.badge === 'number' && nav.badge > 0 ? (
                    <span
                      className={`text-[11px] font-bold tabular-nums px-1.5 py-0.5 rounded ${
                        active ? 'bg-navy-950 text-white' : 'bg-sky-500/20 text-sky-300'
                      }`}
                    >
                      {nav.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block p-4 border-t border-navy-800">
          <button
            type="button"
            onClick={() => {
              logout();
              onLoggedOut();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-navy-900 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Keluar Sesi Admin
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 p-4 sm:p-8 space-y-6">
        {/* Top contextual header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="text-xs text-slate-500">FikLib Admin / {navItems.find((n) => n.id === activeTab)?.label}</p>
            <h1 className="text-2xl font-bold text-navy-900 tracking-tight mt-0.5">
              {navItems.find((n) => n.id === activeTab)?.label}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg transition-colors whitespace-nowrap self-start sm:self-center"
          >
            <FolderPlus className="w-4 h-4 text-sky-300" />
            Tambah Koleksi & Upload PDF
          </button>
        </div>

        {/* 1. OVERVIEW TAB */}
        {activeTab === 'overview' && overview ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">Total Koleksi</p>
                <p className="text-2xl font-bold text-navy-900 tabular-nums mt-1">
                  {overview.totals.totalCollections}
                </p>
                <p className="text-xs text-slate-500 mt-1 tabular-nums">
                  {overview.totals.publishedCollections} terbit · {overview.totals.pendingCollections}{' '}
                  menunggu
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">Antrean Verifikasi</p>
                <p className="text-2xl font-bold text-amber-700 tabular-nums mt-1">
                  {overview.totals.pendingCollections}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('verify')}
                  className="text-xs font-semibold text-sky-700 hover:text-sky-900 mt-1"
                >
                  Tinjau Dokumen
                </button>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">Total Unduhan PDF</p>
                <p className="text-2xl font-bold text-navy-900 tabular-nums mt-1">
                  {overview.totals.totalDownloads.toLocaleString('id-ID')}
                </p>
                <p className="text-xs text-slate-500 mt-1 tabular-nums">
                  {overview.totals.totalViews.toLocaleString('id-ID')} total kunjungan
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">Penulis & Pengguna</p>
                <p className="text-2xl font-bold text-navy-900 tabular-nums mt-1">
                  {overview.totalAuthors} / {overview.totalUsers}
                </p>
                <p className="text-xs text-slate-500 mt-1 tabular-nums">
                  {overview.totalSubjects} subjek aktif
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-sm font-semibold text-navy-900">
                  Distribusi Koleksi per Jenis Dokumen
                </h2>
                <div className="space-y-3">
                  {overview.byType.map((entry) => (
                    <div key={entry.type} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-navy-900">{entry.type}</span>
                        <span className="text-slate-500 tabular-nums">
                          {entry.count} dokumen · {entry.downloads} unduhan
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-sky-600 rounded-full"
                          style={{ width: `${Math.max(8, (entry.count / maxTypeCount) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h2 className="text-sm font-semibold text-navy-900">
                    Dokumen dengan Unduhan Tertinggi
                  </h2>
                </div>
                <div className="divide-y divide-slate-100">
                  {overview.topDownloaded.map((doc) => (
                    <div
                      key={doc.id}
                      className="px-6 py-3.5 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="text-xs text-slate-500">
                          {doc.dc_type} · {doc.dc_date}
                        </p>
                        <button
                          type="button"
                          onClick={() => onOpenDetail(doc.id)}
                          className="text-left text-sm font-medium text-navy-900 hover:text-sky-700 truncate block max-w-md"
                        >
                          {doc.dc_title}
                        </button>
                      </div>
                      <span className="text-sm font-bold text-navy-900 tabular-nums shrink-0">
                        {doc.downloads_count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* 2. COLLECTIONS & DUBLIN CORE TAB */}
        {activeTab === 'collections' ? (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={collectionSearch}
                  onChange={(e) => setCollectionSearch(e.target.value)}
                  placeholder="Cari judul, identifier, atau kata kunci..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                />
              </div>
              <select
                value={collectionStatusFilter}
                onChange={(e) => setCollectionStatusFilter(e.target.value)}
                className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
              >
                <option value="">Semua Status</option>
                <option value="published">Diterbitkan</option>
                <option value="pending">Menunggu Verifikasi</option>
                <option value="rejected">Ditolak</option>
              </select>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Judul & Identifier</th>
                    <th className="py-3 px-4">Jenis / Tahun</th>
                    <th className="py-3 px-4">Berkas PDF</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Unduhan</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {collections.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 max-w-md">
                        <button
                          type="button"
                          onClick={() => onOpenDetail(item.id)}
                          className="text-left font-semibold text-navy-900 hover:text-sky-700 line-clamp-1"
                        >
                          {item.dc_title}
                        </button>
                        <p className="text-xs font-mono text-slate-400 mt-0.5">
                          {item.dc_identifier}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs text-slate-600">
                        <span className="font-medium text-navy-900">{item.dc_type}</span> ·{' '}
                        <span className="tabular-nums">{item.dc_date}</span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs text-slate-500 tabular-nums">
                        {formatBytes(item.pdf_size)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs font-semibold">
                        <span
                          className={
                            item.status === 'published'
                              ? 'text-emerald-700'
                              : item.status === 'pending'
                                ? 'text-amber-700'
                                : 'text-red-700'
                          }
                        >
                          {item.status === 'published'
                            ? 'Diterbitkan'
                            : item.status === 'pending'
                              ? 'Menunggu'
                              : 'Ditolak'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-navy-900">
                        {item.downloads_count}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handlePreviewPdf(item)}
                            title="Pratinjau PDF"
                            className="p-1.5 text-slate-500 hover:text-sky-700 rounded-md border border-slate-200"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingItem(item);
                              setModalOpen(true);
                            }}
                            title="Edit Metadata & PDF"
                            className="p-1.5 text-slate-500 hover:text-navy-900 rounded-md border border-slate-200"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCollection(item)}
                            title="Hapus Koleksi"
                            className="p-1.5 text-slate-500 hover:text-red-600 rounded-md border border-slate-200"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!loading && collections.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                        Tidak ada koleksi ditemukan.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {/* 3. VERIFICATION QUEUE TAB */}
        {activeTab === 'verify' ? (
          <div className="space-y-4">
            {pendingQueue.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <p className="text-base font-semibold text-navy-900">
                  Seluruh Antrean Verifikasi Telah Diproses
                </p>
                <p className="text-sm text-slate-500">
                  Tidak ada dokumen berstatus menunggu verifikasi saat ini.
                </p>
              </div>
            ) : (
              pendingQueue.map((item) => (
                <div
                  key={item.id}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-2">
                      <p className="text-xs text-slate-500">
                        <span className="font-semibold text-amber-700">Menunggu Verifikasi</span> ·{' '}
                        {item.dc_type} · Tahun {item.dc_date} ·{' '}
                        <span className="font-mono">{item.dc_identifier}</span>
                      </p>
                      <h2 className="text-lg font-bold text-navy-900">{item.dc_title}</h2>
                      <p className="text-xs text-slate-600">
                        Penulis: {item.authors.map((a) => a.name).join(', ') || '—'} · Berkas:{' '}
                        {item.pdf_original_name} ({formatBytes(item.pdf_size)})
                      </p>
                      <p className="text-sm text-slate-600 leading-relaxed max-w-3xl">
                        {item.dc_description}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handlePreviewPdf(item)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-navy-900 border border-slate-200 hover:border-sky-400 rounded-lg"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Periksa PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingItem(item);
                          setModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-navy-900 border border-slate-200 hover:border-slate-300 rounded-lg"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Sunting Metadata
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleVerifyCollection(
                            item.id,
                            'published',
                            'Lolos verifikasi kelengkapan metadata dan berkas PDF.'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-600 rounded-lg"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Setujui & Terbitkan
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectTarget(item);
                          setRejectNote('');
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Tolak
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : null}

        {/* 4. AUTHORS & SUBJECTS MANAGEMENT TAB */}
        {activeTab === 'taxonomy' ? (
          <div className="space-y-6">
            {taxonomyMessage ? (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg px-4 py-2.5">
                {taxonomyMessage}
              </div>
            ) : null}

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {/* Authors Management */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <h2 className="text-base font-semibold text-navy-900">
                  Pengelolaan Penulis ({authors.length})
                </h2>

                <form onSubmit={handleSaveAuthor} className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      value={authorName}
                      onChange={(e) => setAuthorName(e.target.value)}
                      placeholder="Nama Penulis *"
                      className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                    />
                    <input
                      type="email"
                      value={authorEmail}
                      onChange={(e) => setAuthorEmail(e.target.value)}
                      placeholder="Email Penulis"
                      className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                    />
                    <input
                      type="text"
                      value={authorAff}
                      onChange={(e) => setAuthorAff(e.target.value)}
                      placeholder="Afiliasi / Fakultas"
                      className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                    />
                    <input
                      type="text"
                      value={authorOrcid}
                      onChange={(e) => setAuthorOrcid(e.target.value)}
                      placeholder="ORCID ID (cth. 0000-0002-...)"
                      className="px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-navy-900 rounded-lg"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {editingAuthorId ? 'Perbarui Penulis' : 'Tambah Penulis'}
                    </button>
                    {editingAuthorId ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAuthorId(null);
                          setAuthorName('');
                          setAuthorEmail('');
                          setAuthorAff('Universitas FikLib');
                          setAuthorOrcid('');
                        }}
                        className="text-xs text-slate-500 hover:text-navy-900"
                      >
                        Batal
                      </button>
                    ) : null}
                  </div>
                </form>

                <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                  {authors.map((a) => (
                    <div key={a.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-navy-900 truncate">{a.name}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {a.affiliation} {a.orcid ? `· ORCID ${a.orcid}` : ''} ·{' '}
                          <span className="tabular-nums">{a.collection_count ?? 0} karya</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAuthorId(a.id);
                            setAuthorName(a.name);
                            setAuthorEmail(a.email);
                            setAuthorAff(a.affiliation);
                            setAuthorOrcid(a.orcid);
                          }}
                          className="p-1.5 text-slate-500 hover:text-navy-900 rounded border border-slate-200"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAuthor(a.id)}
                          className="p-1.5 text-slate-500 hover:text-red-600 rounded border border-slate-200"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Subjects Management */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <h2 className="text-base font-semibold text-navy-900">
                  Pengelolaan Subjek ({subjects.length})
                </h2>

                <form onSubmit={handleSaveSubject} className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      value={subjectCode}
                      onChange={(e) => setSubjectCode(e.target.value)}
                      placeholder="Kode (DDC-004)"
                      className="px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                    />
                    <input
                      type="text"
                      required
                      value={subjectName}
                      onChange={(e) => setSubjectName(e.target.value)}
                      placeholder="Nama Subjek *"
                      className="sm:col-span-2 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                    />
                  </div>
                  <input
                    type="text"
                    value={subjectDesc}
                    onChange={(e) => setSubjectDesc(e.target.value)}
                    placeholder="Deskripsi singkat cakupan subjek"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-navy-900 rounded-lg"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {editingSubjectId ? 'Perbarui Subjek' : 'Tambah Subjek'}
                    </button>
                    {editingSubjectId ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSubjectId(null);
                          setSubjectName('');
                          setSubjectCode('');
                          setSubjectDesc('');
                        }}
                        className="text-xs text-slate-500 hover:text-navy-900"
                      >
                        Batal
                      </button>
                    ) : null}
                  </div>
                </form>

                <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                  {subjects.map((s) => (
                    <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-navy-900 truncate">
                          {s.code ? <span className="font-mono text-sky-700 mr-1.5">{s.code}</span> : null}
                          {s.name}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {s.description || 'Tanpa deskripsi'} ·{' '}
                          <span className="tabular-nums">{s.collection_count ?? 0} koleksi</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSubjectId(s.id);
                            setSubjectName(s.name);
                            setSubjectCode(s.code);
                            setSubjectDesc(s.description);
                          }}
                          className="p-1.5 text-slate-500 hover:text-navy-900 rounded border border-slate-200"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSubject(s.id)}
                          className="p-1.5 text-slate-500 hover:text-red-600 rounded border border-slate-200"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* 5. USERS MANAGEMENT TAB */}
        {activeTab === 'users' ? (
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nama & Email</th>
                  <th className="py-3 px-4">Afiliasi</th>
                  <th className="py-3 px-4">Hak Akses</th>
                  <th className="py-3 px-4">Status Akun</th>
                  <th className="py-3 px-4 text-right">Aktivitas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {usersList.map((u) => {
                  const isSelf = u.id === user.id;
                  return (
                    <tr key={u.id}>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-navy-900">{u.name}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        {u.affiliation || '—'}
                        {u.department ? ` · ${u.department}` : ''}
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          disabled={isSelf}
                          value={u.role}
                          onChange={(e) =>
                            handleUpdateUser(u, { role: e.target.value as 'admin' | 'user' })
                          }
                          className="px-2.5 py-1 text-xs border border-slate-200 rounded-md bg-white disabled:opacity-60"
                        >
                          <option value="user">Pengguna</option>
                          <option value="admin">Administrator</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() =>
                            handleUpdateUser(u, {
                              status: u.status === 'active' ? 'suspended' : 'active',
                            })
                          }
                          className={`px-2.5 py-1 text-xs font-semibold rounded-md border disabled:opacity-50 ${
                            u.status === 'active'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-red-200 bg-red-50 text-red-700'
                          }`}
                        >
                          {u.status === 'active' ? 'Aktif' : 'Dinonaktifkan'}
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-right text-xs text-slate-500 tabular-nums">
                        {u.download_count ?? 0} unduhan · {u.favorite_count ?? 0} favorit
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}

        {/* 6. REPORTS & CSV EXPORT TAB */}
        {activeTab === 'reports' && reports ? (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <label className="text-xs font-medium text-slate-600">Filter Tahun:</label>
                <select
                  value={reportYear}
                  onChange={(e) => setReportYear(e.target.value)}
                  className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg"
                >
                  <option value="">Semua Tahun</option>
                  {[2026, 2025, 2024, 2023].map((y) => (
                    <option key={y} value={String(y)}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition-colors self-start sm:self-center"
              >
                <Download className="w-4 h-4" />
                Ekspor Laporan CSV
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
                  <h2 className="text-sm font-semibold text-navy-900">
                    Rekapitulasi per Jenis Dokumen
                  </h2>
                </div>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 px-4">Jenis</th>
                      <th className="py-2.5 px-4 text-right">Total</th>
                      <th className="py-2.5 px-4 text-right">Terbit</th>
                      <th className="py-2.5 px-4 text-right">Unduhan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {reports.byType.map((r) => (
                      <tr key={r.type}>
                        <td className="py-2.5 px-4 font-medium text-navy-900">{r.type}</td>
                        <td className="py-2.5 px-4 text-right">{r.total_docs}</td>
                        <td className="py-2.5 px-4 text-right">{r.published_docs}</td>
                        <td className="py-2.5 px-4 text-right font-semibold text-sky-700">
                          {r.total_downloads}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
                  <h2 className="text-sm font-semibold text-navy-900">
                    Rekapitulasi per Tahun Terbit
                  </h2>
                </div>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 px-4">Tahun</th>
                      <th className="py-2.5 px-4 text-right">Total Karya</th>
                      <th className="py-2.5 px-4 text-right">Kunjungan</th>
                      <th className="py-2.5 px-4 text-right">Unduhan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {reports.byYear.map((r) => (
                      <tr key={r.year}>
                        <td className="py-2.5 px-4 font-semibold text-navy-900">{r.year}</td>
                        <td className="py-2.5 px-4 text-right">{r.total_docs}</td>
                        <td className="py-2.5 px-4 text-right">{r.total_views}</td>
                        <td className="py-2.5 px-4 text-right font-semibold text-sky-700">
                          {r.total_downloads}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Add/Edit Collection Modal */}
      <AdminCollectionModal
        isOpen={modalOpen}
        editingItem={editingItem}
        authors={authors}
        subjects={subjects}
        onClose={() => setModalOpen(false)}
        onSaved={() => void loadAllAdminData()}
      />

      {/* Reject Reason Modal */}
      {rejectTarget ? (
        <div
          className="fixed inset-0 z-50 bg-navy-950/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 border border-slate-200">
            <h3 className="text-base font-bold text-navy-900">Tolak Dokumen</h3>
            <p className="text-xs text-slate-600">
              Berikan catatan revisi untuk dokumen <strong>{rejectTarget.dc_title}</strong>:
            </p>
            <textarea
              rows={3}
              required
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="cth. Berkas PDF tidak memuat halaman pengesahan..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 text-xs font-medium text-slate-600"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleVerifyCollection(rejectTarget.id, 'rejected', rejectNote)}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg"
              >
                Kirim Penolakan
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Admin PDF Preview Modal */}
      {previewPdfUrl ? (
        <div
          className="fixed inset-0 z-50 bg-navy-950/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl w-full max-w-5xl h-[86vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3 bg-navy-900 text-white flex items-center justify-between gap-4">
              <p className="text-sm font-semibold truncate">{previewTitle}</p>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(previewPdfUrl);
                  setPreviewPdfUrl(null);
                }}
                className="p-1 text-slate-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <iframe src={previewPdfUrl} title={previewTitle} className="w-full flex-1 bg-slate-100" />
          </div>
        </div>
      ) : null}
    </div>
  );
}
