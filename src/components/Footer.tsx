import { Mail, MapPin, Phone, Clock } from 'lucide-react';
import type { AppView, DocumentType } from '../types/repository';

interface FooterProps {
  onNavigate: (view: AppView) => void;
  onSelectType: (type: DocumentType) => void;
}

export function Footer({ onNavigate, onSelectType }: FooterProps) {
  return (
    <footer className="bg-navy-950 text-slate-300 border-t border-navy-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-navy-800">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <svg
                width="26"
                height="26"
                viewBox="0 0 32 32"
                fill="none"
                aria-hidden="true"
                className="shrink-0"
              >
                <rect width="32" height="32" rx="7" fill="#0EA5E9" />
                <path d="M8 9.5H16.5V22.5H8V9.5Z" fill="#0B1F3A" />
                <path d="M18.5 9.5H24V14.5H18.5V9.5Z" fill="#FFFFFF" />
                <path d="M18.5 16.5H24V22.5H18.5V16.5Z" fill="#E0F2FE" />
              </svg>
              <span className="text-lg font-bold text-white tracking-tight">
                FikLib — Fikri Library Repository
              </span>
            </div>
            <p className="text-sm leading-relaxed text-slate-400 max-w-md">
              Repositori institusional resmi untuk penyimpanan, pelestarian jangka panjang, dan
              penyebaran karya ilmiah sivitas akademika secara terbuka berdasarkan standar metadata
              Dublin Core.
            </p>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-sm font-semibold text-white">Jenis Koleksi</h3>
            <ul className="space-y-2 text-sm">
              {(['Skripsi', 'Tesis', 'Disertasi', 'Jurnal', 'Laporan Penelitian'] as DocumentType[]).map(
                (t) => (
                  <li key={t}>
                    <button
                      type="button"
                      onClick={() => onSelectType(t)}
                      className="text-slate-400 hover:text-sky-300 transition-colors"
                    >
                      {t}
                    </button>
                  </li>
                )
              )}
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h3 className="text-sm font-semibold text-white">Kontak Perpustakaan</h3>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <span>Gedung Perpustakaan Pusat Lt. 2, Jl. Akademika Raya No. 14, Bandung</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-sky-400 shrink-0" />
                <span>perpustakaan@fiklib.ac.id</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="tabular-nums">(022) 8841-2900</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-sky-400 shrink-0" />
                <span>Senin – Jumat, 08.00 – 16.30 WIB</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} UPT Perpustakaan FikLib. Seluruh hak cipta dilindungi.</p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => onNavigate('catalog')}
              className="hover:text-white transition-colors"
            >
              Telusuri Katalog
            </button>
            <button
              type="button"
              onClick={() => onNavigate('about')}
              className="hover:text-white transition-colors"
            >
              Kebijakan Akses Terbuka
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
