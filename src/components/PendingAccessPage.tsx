import React, { useState } from 'react';
import { Clock, LogOut, RefreshCw, Send } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { parseReadableError } from '../lib/formatters';

export function PendingAccessPage() {
  const { user, accessRequest, submitAccessRequest, refreshAccessStatus, logout } = useAuth();
  const [nama, setNama] = useState(accessRequest?.nama || user?.displayName || '');
  const [catatan, setCatatan] = useState(accessRequest?.catatan || '');
  const [submitting, setSubmitting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim()) {
      setError('Nama lengkap wajib diisi.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      await submitAccessRequest(nama, catatan);
      setMessage('Permohonan akses telah dikirim kepada Kepala Tim.');
    } catch (err) {
      setError(parseReadableError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefresh = async () => {
    setChecking(true);
    setError(null);
    try {
      await refreshAccessStatus();
    } catch (err) {
      setError(parseReadableError(err));
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-white border border-slate-200 rounded-lg p-8">
        <div className="flex items-center justify-between gap-4 mb-6 pb-5 border-b border-slate-200">
          <div>
            <p className="text-xs font-medium text-teal-700 mb-1">Verifikasi Anggota Tim</p>
            <h1 className="text-xl font-semibold text-slate-900">
              {accessRequest?.status === 'pending'
                ? 'Menunggu Persetujuan Kepala Tim'
                : accessRequest?.status === 'rejected'
                  ? 'Permohonan Akses Belum Disetujui'
                  : 'Ajukan Akses ke SIMPRUMA'}
            </h1>
          </div>
          <Clock className="w-6 h-6 text-slate-400 shrink-0" />
        </div>

        <div className="text-sm text-slate-600 mb-6 space-y-1">
          <p>
            Akun terhubung: <span className="font-medium text-slate-900">{user?.email}</span>
          </p>
          {accessRequest?.status === 'pending' && (
            <p className="text-xs text-slate-500">
              Permohonan Anda sedang ditinjau. Silakan hubungi Kepala Tim atau klik tombol
              periksa status di bawah setelah disetujui.
            </p>
          )}
        </div>

        {message && (
          <div className="mb-4 p-3 rounded-md border border-emerald-200 bg-emerald-50 text-xs text-emerald-800">
            {message}
          </div>
        )}
        {error && (
          <div className="mb-4 p-3 rounded-md border border-red-200 bg-red-50 text-xs text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="req-nama" className="block text-xs font-medium text-slate-700 mb-1.5">
              Nama Lengkap &amp; Gelar
            </label>
            <input
              id="req-nama"
              type="text"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              maxLength={120}
              required
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:border-teal-700 focus:ring-1 focus:ring-teal-700"
              placeholder="Contoh: Budi Santoso, S.T."
            />
          </div>

          <div>
            <label htmlFor="req-catatan" className="block text-xs font-medium text-slate-700 mb-1.5">
              Jabatan / Keterangan Singkat
            </label>
            <textarea
              id="req-catatan"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              maxLength={300}
              rows={3}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:border-teal-700 focus:ring-1 focus:ring-teal-700"
              placeholder="Contoh: Penelaah Teknis PSU / Staf Administrasi"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              {accessRequest?.status === 'pending' ? 'Perbarui Permohonan' : 'Kirim Permohonan'}
            </button>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={checking}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
              Periksa Status
            </button>
          </div>
        </form>

        <div className="mt-8 pt-5 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <LogOut className="w-4 h-4" />
            Keluar dari Akun
          </button>
        </div>
      </div>
    </div>
  );
}
