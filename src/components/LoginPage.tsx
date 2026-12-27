import React, { useState } from 'react';
import { Building2, LogIn, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const HERO_IMG = '/src/assets/images/login_civic_housing_1798375797958.jpg';
const EMBLEM_IMG = '/src/assets/images/civic_housing_emblem_1798375797007.jpg';

export function LoginPage() {
  const { loginWithGoogle, authError } = useAuth();
  const [loading, setLoading] = useState(false);
  const [heroError, setHeroError] = useState(false);
  const [emblemError, setEmblemError] = useState(false);

  const handleLogin = async () => {
    setLoading(true);
    try {
      await loginWithGoogle();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 grid lg:grid-cols-12 items-stretch">
      {/* Left architectural panel */}
      <div className="relative hidden lg:flex lg:col-span-7 bg-slate-900 overflow-hidden">
        {!heroError ? (
          <img
            src={HERO_IMG}
            alt="Kompleks rumah susun dan prasarana perumahan rakyat"
            referrerPolicy="no-referrer"
            onError={() => setHeroError(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-teal-950 to-slate-800 flex items-center justify-center">
            <Building2 className="w-24 h-24 text-teal-700/40" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/50 to-slate-900/25" />

        <div className="relative z-10 flex flex-col justify-between p-12 text-white w-full">
          <div className="flex items-center gap-3 text-sm font-medium tracking-wide text-slate-100">
            <span>SIMPRUMA</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="text-slate-200 font-normal">Pengelolaan Perumahan</span>
          </div>

          <div className="max-w-xl">
            <h1 className="text-3xl xl:text-4xl font-semibold tracking-tight leading-tight text-white mb-4">
              Sistem Informasi Terpadu Tim Kerja Pengelolaan Perumahan
            </h1>
            <p className="text-sm xl:text-base text-slate-200 leading-relaxed mb-8">
              Satu ruang kerja untuk mengelola administrasi surat masuk dan keluar,
              klasifikasi berkas, penugasan dan progres pekerjaan tim, serta pelaporan
              resmi siap cetak maupun ekspor PDF.
            </p>
            <div className="border-t border-white/20 pt-5 grid grid-cols-2 gap-x-8 gap-y-2 text-xs text-slate-200">
              <span>Serah Terima PSU &amp; Saran Teknis</span>
              <span>SPM Perumahan Rakyat &amp; RTLH</span>
              <span>Rumah Susun, P3SRS &amp; Pertelaan</span>
              <span>Penyediaan Lahan TPU &amp; Lainnya</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right login panel */}
      <div className="lg:col-span-5 flex flex-col justify-center px-6 py-12 sm:px-12 bg-white border-l border-slate-200">
        <div className="w-full max-w-sm mx-auto">
          <div className="mb-8">
            <div className="w-14 h-14 mb-5 border border-slate-200 rounded-lg overflow-hidden bg-white flex items-center justify-center">
              {!emblemError ? (
                <img
                  src={EMBLEM_IMG}
                  alt="Lambang SIMPRUMA"
                  referrerPolicy="no-referrer"
                  onError={() => setEmblemError(true)}
                  className="w-full h-full object-contain p-1"
                />
              ) : (
                <Building2 className="w-7 h-7 text-teal-700" />
              )}
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
              Masuk ke Ruang Kerja Tim
            </h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Gunakan akun Google resmi Anda untuk mengakses data persuratan,
              penugasan pekerjaan, dan laporan tim.
            </p>
          </div>

          {authError && (
            <div className="mb-5 p-3.5 rounded-md border border-red-200 bg-red-50 text-xs text-red-800 leading-relaxed">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={handleLogin}
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-3 px-4 py-3 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-60 transition-colors min-h-[44px] whitespace-nowrap"
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>{loading ? 'Menghubungkan...' : 'Masuk dengan Akun Google'}</span>
          </button>

          <div className="mt-8 pt-6 border-t border-slate-200 flex items-start gap-3 text-xs text-slate-500 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
            <p>
              Akses anggota tim baru memerlukan persetujuan Kepala Tim pada menu
              Master Data Tim setelah login pertama kali.
            </p>
          </div>

          <p className="mt-8 text-xs text-slate-400">
            SIMPRUMA · Dinas Perumahan Rakyat dan Kawasan Permukiman
          </p>
        </div>
      </div>
    </div>
  );
}
