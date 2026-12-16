import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface AuthModalProps {
  isOpen: boolean;
  initialTab?: 'login' | 'register' | 'claim';
  onClose: () => void;
  onSuccess: (role: 'admin' | 'user') => void;
}

export function AuthModal({
  isOpen,
  initialTab = 'login',
  onClose,
  onSuccess,
}: AuthModalProps) {
  const { login, register, claimAdmin, setupStatus } = useAuth();
  const [tab, setTab] = useState<'login' | 'register' | 'claim'>(initialTab);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [affiliation, setAffiliation] = useState('Universitas FikLib');
  const [department, setDepartment] = useState('');
  const [passcode, setPasscode] = useState('');

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setError('');
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const canShowClaimTab = !setupStatus.adminClaimed || setupStatus.hasEnvPasscode;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (tab === 'login') {
        const loggedUser = await login(email, password);
        onSuccess(loggedUser.role);
        onClose();
      } else if (tab === 'register') {
        const regUser = await register({ name, email, password, affiliation, department });
        onSuccess(regUser.role);
        onClose();
      } else {
        const adminUser = await claimAdmin({ name, email, password, passcode });
        onSuccess(adminUser.role);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-navy-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Autentikasi Pengguna FikLib"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden shadow-xl">
        <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold">Akun FikLib Repository</h2>
            <p className="text-xs text-sky-200">Masuk atau daftar untuk mengelola koleksi Anda</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="p-1.5 text-slate-300 hover:text-white rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Tab Switcher */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError('');
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                tab === 'login'
                  ? 'bg-white text-navy-900 shadow-xs'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError('');
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                tab === 'register'
                  ? 'bg-white text-navy-900 shadow-xs'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              Daftar Akun
            </button>
            {canShowClaimTab ? (
              <button
                type="button"
                onClick={() => {
                  setTab('claim');
                  setError('');
                }}
                className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                  tab === 'claim'
                    ? 'bg-white text-navy-900 shadow-xs'
                    : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                Aktivasi Admin
              </button>
            ) : null}
          </div>

          {tab === 'claim' ? (
            <div className="bg-sky-50 border border-sky-200 rounded-lg p-3.5 text-xs text-navy-900 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                {setupStatus.hasEnvPasscode
                  ? 'Masukkan passcode administrator server untuk mendaftarkan akun admin terotorisasi.'
                  : 'Belum ada Administrator yang diaktifkan. Buat akun Administrator pertama Anda di bawah ini untuk mengakses Dashboard Admin.'}
              </p>
            </div>
          ) : null}

          {error ? (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg px-3.5 py-2.5">
              {error}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab !== 'login' ? (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="cth. Dr. Ahmad Fikri"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                />
              </div>
            ) : null}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alamat Email Institusi / Pribadi
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@fiklib.ac.id"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kata Sandi</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
              />
            </div>

            {tab === 'register' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Afiliasi</label>
                  <input
                    type="text"
                    value={affiliation}
                    onChange={(e) => setAffiliation(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Fakultas / Prodi
                  </label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="cth. Teknik Informatika"
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>
            ) : null}

            {tab === 'claim' && setupStatus.hasEnvPasscode ? (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Passcode Administrator Server
                </label>
                <input
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Masukkan ADMIN_PASSCODE"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                />
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              {submitting
                ? 'Memproses...'
                : tab === 'login'
                  ? 'Masuk Sekarang'
                  : tab === 'register'
                    ? 'Buat Akun Pengguna'
                    : 'Aktifkan Administrator'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
