import { useState } from 'react';
import { BookOpen, CheckCircle2, FileCheck2, ShieldCheck } from 'lucide-react';
import type { AppView } from '../types/repository';

interface AboutPageProps {
  onNavigate: (view: AppView) => void;
}

export function AboutPage({ onNavigate }: AboutPageProps) {
  const [coverError, setCoverError] = useState(false);

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
        <div className="md:col-span-8 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
            Informasi Institusi
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-navy-900 tracking-tight">
            Tentang FikLib (Fikri Library Repository)
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            FikLib adalah sistem repositori digital institusional yang dikelola oleh UPT
            Perpustakaan Pusat untuk menghimpun, melestarikan, dan menyebarluaskan karya ilmiah
            mahasiswa, dosen, dan peneliti dalam format digital terbuka.
          </p>
        </div>

        <div className="md:col-span-4 rounded-xl overflow-hidden border border-slate-200 bg-navy-900 aspect-[3/4]">
          {!coverError ? (
            <img
              src="/src/assets/images/collection_featured_cover_1797380286050.jpg"
              alt="Monograf dan standar arsip FikLib"
              referrerPolicy="no-referrer"
              onError={() => setCoverError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-white">
              <BookOpen className="w-8 h-8 text-sky-300 mb-2" />
              <span className="text-sm font-semibold">FikLib Press</span>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <FileCheck2 className="w-5 h-5 text-sky-600" />
          <h2 className="text-base font-semibold text-navy-900">Skema Dublin Core</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Setiap entri menyimpan elemen standar seperti Title, Creator, Subject, Description,
            Publisher, Date, Type, Format, Identifier, Language, Coverage, dan Rights.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <ShieldCheck className="w-5 h-5 text-sky-600" />
          <h2 className="text-base font-semibold text-navy-900">Kurasi & Verifikasi</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Karya yang diunggah peneliti masuk ke antrean verifikasi administrator perpustakaan
            untuk memastikan keaslian berkas PDF dan kelengkapan bibliografi.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <CheckCircle2 className="w-5 h-5 text-sky-600" />
          <h2 className="text-base font-semibold text-navy-900">Akses Terbuka & Sitasi</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Pengunjung dapat menelusuri katalog, membaca pratinjau PDF secara langsung, mengunduh
            dokumen lengkap, dan menyalin format sitasi APA, IEEE, maupun BibTeX.
          </p>
        </div>
      </div>

      <div className="bg-navy-900 text-white rounded-xl p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold">Siap Menjelajahi Koleksi Ilmiah?</h2>
          <p className="text-sm text-slate-300">
            Temukan ribuan referensi skripsi, tesis, disertasi, dan jurnal terverifikasi.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('catalog')}
          className="px-5 py-2.5 text-sm font-semibold text-navy-950 bg-sky-400 hover:bg-sky-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          Buka Katalog Koleksi
        </button>
      </div>
    </section>
  );
}
