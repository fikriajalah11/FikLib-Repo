import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { AppView } from '../types/repository';

interface HeaderProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenAuth: (tab?: 'login' | 'register' | 'claim') => void;
}

export function Header({ currentView, onNavigate, onOpenAuth }: HeaderProps) {
  const { user, setupStatus } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  const navLinkClass = (active: boolean) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b-2 ${
      active
        ? 'text-navy-900 border-sky-500'
        : 'text-slate-600 border-transparent hover:text-navy-900 hover:border-sky-300'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-500"
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 32 32"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="32" height="32" rx="7" fill="#0B1F3A" />
            <path d="M8 9.5H16.5V22.5H8V9.5Z" fill="#38BDF8" />
            <path d="M18.5 9.5H24V14.5H18.5V9.5Z" fill="#FFFFFF" />
            <path d="M18.5 16.5H24V22.5H18.5V16.5Z" fill="#BAE6FD" />
          </svg>
          <span className="text-xl font-bold tracking-tight text-navy-900">FikLib</span>
        </button>

        {/* Zone 2: 4 concise single-line navigation links */}
        <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-7">
          <button
            type="button"
            onClick={() => handleNav('home')}
            className={navLinkClass(currentView === 'home')}
          >
            Beranda
          </button>
          <button
            type="button"
            onClick={() => handleNav('catalog')}
            className={navLinkClass(currentView === 'catalog' || currentView === 'detail')}
          >
            Katalog
          </button>
          <button
            type="button"
            onClick={() => handleNav('about')}
            className={navLinkClass(currentView === 'about')}
          >
            Tentang
          </button>
          {user ? (
            <button
              type="button"
              onClick={() => handleNav('workspace')}
              className={navLinkClass(currentView === 'workspace')}
            >
              Ruang Saya
            </button>
          ) : null}
          {user?.role === 'admin' ? (
            <button
              type="button"
              onClick={() => handleNav('admin')}
              className={navLinkClass(currentView === 'admin')}
            >
              Dashboard Admin
            </button>
          ) : null}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="hidden md:flex items-center shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => handleNav(user.role === 'admin' ? 'admin' : 'workspace')}
              className="px-4 py-2 text-sm font-medium text-white bg-navy-900 hover:bg-navy-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {user.role === 'admin' ? 'Panel Admin' : user.name.split(' ')[0]}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth(!setupStatus.adminClaimed ? 'claim' : 'login')}
              className="px-4 py-2 text-sm font-medium text-white bg-navy-900 hover:bg-navy-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Masuk
            </button>
          )}
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
          className="md:hidden p-2.5 text-navy-900 hover:bg-slate-100 rounded-lg transition-colors"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-navy-900 hover:bg-slate-50 rounded-lg"
          >
            Beranda
          </button>
          <button
            type="button"
            onClick={() => handleNav('catalog')}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-navy-900 hover:bg-slate-50 rounded-lg"
          >
            Katalog Koleksi
          </button>
          <button
            type="button"
            onClick={() => handleNav('about')}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-navy-900 hover:bg-slate-50 rounded-lg"
          >
            Tentang Repository
          </button>
          {user ? (
            <button
              type="button"
              onClick={() => handleNav('workspace')}
              className="w-full text-left px-3 py-2.5 text-sm font-medium text-navy-900 hover:bg-slate-50 rounded-lg"
            >
              Ruang Saya
            </button>
          ) : null}
          {user?.role === 'admin' ? (
            <button
              type="button"
              onClick={() => handleNav('admin')}
              className="w-full text-left px-3 py-2.5 text-sm font-medium text-sky-700 bg-sky-50 rounded-lg"
            >
              Dashboard Admin
            </button>
          ) : null}
          {!user ? (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenAuth(!setupStatus.adminClaimed ? 'claim' : 'login');
              }}
              className="w-full mt-2 px-4 py-2.5 text-sm font-medium text-white bg-navy-900 rounded-lg"
            >
              Masuk / Daftar
            </button>
          ) : null}
        </div>
      ) : null}
    </header>
  );
}
