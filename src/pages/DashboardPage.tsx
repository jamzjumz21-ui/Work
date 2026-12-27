import React, { useMemo } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Mail,
  Briefcase,
  AlertCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from 'recharts';
import {
  daysUntil,
  formatTanggalPendek,
  getPekerjaanStatusTone,
  getSuratStatusTone,
} from '../lib/formatters';
import type {
  AppModule,
  MasterUrusan,
  Pekerjaan,
  SuratBerkas,
  TeamMember,
} from '../types/models';

interface DashboardPageProps {
  isAdmin: boolean;
  loading: boolean;
  urusanList: MasterUrusan[];
  teamList: TeamMember[];
  suratList: SuratBerkas[];
  pekerjaanList: Pekerjaan[];
  berkasCount: number;
  onNavigate: (mod: AppModule) => void;
  onSeedStarterTemplates: () => Promise<void>;
  seeding: boolean;
}

export function DashboardPage({
  isAdmin,
  loading,
  urusanList,
  teamList,
  suratList,
  pekerjaanList,
  berkasCount,
  onNavigate,
  onSeedStarterTemplates,
  seeding,
}: DashboardPageProps) {
  const stats = useMemo(() => {
    const suratMasuk = suratList.filter((s) => s.jenis === 'masuk').length;
    const suratKeluar = suratList.filter((s) => s.jenis === 'keluar').length;
    const suratProses = suratList.filter((s) => s.status !== 'selesai' && s.status !== 'arsip').length;

    const pkjTotal = pekerjaanList.length;
    const pkjAktif = pekerjaanList.filter((p) => p.status !== 'selesai').length;
    const pkjSelesai = pekerjaanList.filter((p) => p.status === 'selesai').length;
    const pkjReview = pekerjaanList.filter((p) => p.status === 'review').length;
    const pkjTerlambat = pekerjaanList.filter((p) => {
      if (p.status === 'selesai') return false;
      const d = daysUntil(p.tenggat);
      return d !== null && d < 0;
    }).length;
    const avgProgres =
      pkjTotal > 0
        ? Math.round(pekerjaanList.reduce((acc, item) => acc + (item.progres || 0), 0) / pkjTotal)
        : 0;

    return {
      suratMasuk,
      suratKeluar,
      suratProses,
      pkjTotal,
      pkjAktif,
      pkjSelesai,
      pkjReview,
      pkjTerlambat,
      avgProgres,
      anggotaAktif: teamList.filter((t) => t.aktif).length,
    };
  }, [pekerjaanList, suratList, teamList]);

  const urusanMap = useMemo(() => {
    const map = new Map<string, MasterUrusan>();
    urusanList.forEach((u) => map.set(u.id, u));
    return map;
  }, [urusanList]);

  const teamMap = useMemo(() => {
    const map = new Map<string, TeamMember>();
    teamList.forEach((t) => map.set(t.id, t));
    return map;
  }, [teamList]);

  const chartData = useMemo(() => {
    return urusanList.slice(0, 9).map((u) => ({
      kode: u.kode,
      nama: u.nama,
      Surat: suratList.filter((s) => s.urusanId === u.id).length,
      Pekerjaan: pekerjaanList.filter((p) => p.urusanId === u.id).length,
    }));
  }, [pekerjaanList, suratList, urusanList]);

  const workloadData = useMemo(() => {
    return teamList
      .filter((t) => t.aktif)
      .map((member) => {
        const assigned = pekerjaanList.filter((p) => p.picMemberId === member.id);
        const aktif = assigned.filter((p) => p.status !== 'selesai').length;
        const selesai = assigned.filter((p) => p.status === 'selesai').length;
        const rata =
          assigned.length > 0
            ? Math.round(assigned.reduce((s, p) => s + p.progres, 0) / assigned.length)
            : 0;
        return {
          id: member.id,
          nama: member.nama,
          jabatan: member.jabatan,
          total: assigned.length,
          aktif,
          selesai,
          rata,
        };
      })
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
  }, [pekerjaanList, teamList]);

  const upcomingJobs = useMemo(() => {
    return pekerjaanList
      .filter((p) => p.status !== 'selesai')
      .slice()
      .sort((a, b) => (a.tenggat || '9999').localeCompare(b.tenggat || '9999'))
      .slice(0, 5);
  }, [pekerjaanList]);

  const recentSurat = useMemo(() => {
    return suratList.slice(0, 5);
  }, [suratList]);

  const needsSetup = urusanList.length === 0 || berkasCount === 0 || teamList.length === 0;

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white border border-slate-200 rounded-lg animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 h-80 bg-white border border-slate-200 rounded-lg animate-pulse" />
          <div className="lg:col-span-4 h-80 bg-white border border-slate-200 rounded-lg animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Starter Template Banner for fresh database */}
      {isAdmin && needsSetup && (
        <section className="bg-white border border-teal-200 rounded-lg p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Lengkapi Master Data Awal Tim Pengelolaan Perumahan
              </h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed max-w-2xl">
                Muat otomatis 9 Master Urusan (Serah Terima PSU, SPM, Rumah Susun, P3SRS,
                Pertelaan, RTLH, Lahan TPU, Saran Teknis, Lainnya), 6 Klasifikasi Master
                Berkas beserta item kelengkapan, dan profil Kepala Tim Anda.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSeedStarterTemplates}
            disabled={seeding}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {seeding ? 'Memuat Master Data...' : 'Muat Master Data Standar'}
          </button>
        </section>
      )}

      {/* KPI Strip (single elevation, flat border, tabular nums) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Ringkasan data utama">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Surat Masuk</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {stats.suratMasuk}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {stats.suratProses} berkas aktif berjalan
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Surat Keluar</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {stats.suratKeluar}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {berkasCount} klasifikasi master berkas
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Pekerjaan Berjalan</p>
          <div className="mt-2 flex items-baseline gap-2">
            <p className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {stats.pkjAktif}
            </p>
            <span className="text-xs text-slate-500 tabular-nums">
              / {stats.pkjTotal} total
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-600 flex items-center gap-1.5">
            {stats.pkjTerlambat > 0 ? (
              <>
                <AlertCircle className="w-3.5 h-3.5 text-red-700 shrink-0" />
                <span className="text-red-700 font-medium">{stats.pkjTerlambat} melewati tenggat</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span className="text-emerald-700">{stats.pkjSelesai} pekerjaan selesai</span>
              </>
            )}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Rata-Rata Capaian</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {stats.avgProgres}%
          </p>
          <div className="mt-3 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-teal-700 transition-all duration-300"
              style={{ width: `${stats.avgProgres}%` }}
            />
          </div>
        </div>
      </section>

      {/* Chart + Workload Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-6 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Rekapitulasi Surat &amp; Pekerjaan per Urusan
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Distribusi beban administrasi dan kegiatan teknis pada setiap tugas tim
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('laporan')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap"
            >
              Buka Laporan PDF
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {chartData.length === 0 ? (
            <div className="flex-1 min-h-[240px] flex flex-col items-center justify-center text-center text-sm text-slate-500 py-8">
              <p className="mb-3">Belum ada data Master Urusan untuk ditampilkan pada grafik.</p>
              <button
                type="button"
                onClick={() => onNavigate('master_urusan')}
                className="text-xs font-medium text-teal-700 hover:underline"
              >
                Kelola Master Urusan
              </button>
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="kode"
                    tick={{ fontSize: 12, fill: '#475569' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: '#475569' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '6px',
                      fontSize: '12px',
                    }}
                    labelFormatter={(_, payload) => {
                      const row = payload?.[0]?.payload as { kode: string; nama: string } | undefined;
                      return row ? `${row.kode} — ${row.nama}` : '';
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                  <Bar dataKey="Surat" fill="#0F766E" radius={[3, 3, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="Pekerjaan" fill="#334155" radius={[3, 3, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-6 flex flex-col">
          <div className="flex items-baseline justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Beban Kerja Tim
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {stats.anggotaAktif} anggota aktif · {stats.pkjReview} menunggu review
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('master_tim')}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap"
            >
              Tim
            </button>
          </div>

          {workloadData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center text-sm text-slate-500 py-8">
              <p className="mb-2">Belum ada anggota tim terdaftar.</p>
              <button
                type="button"
                onClick={() => onNavigate('master_tim')}
                className="text-xs font-medium text-teal-700 hover:underline"
              >
                Tambah Anggota Tim
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 flex-1">
              {workloadData.map((w) => (
                <li key={w.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{w.nama}</p>
                      <p className="text-xs text-slate-500 truncate">{w.jabatan}</p>
                    </div>
                    <span className="font-mono text-xs text-slate-700 tabular-nums shrink-0">
                      {w.aktif} aktif · {w.selesai} selesai
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-teal-700"
                        style={{ width: `${w.rata}%` }}
                      />
                    </div>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums w-9 text-right">
                      {w.rata}%
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Operational Lists */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Upcoming Jobs */}
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-slate-500" />
              <h2 className="text-base font-semibold text-slate-900">Tenggat Pekerjaan Terdekat</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pekerjaan')}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap"
            >
              Lihat Semua
            </button>
          </div>
          {upcomingJobs.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 flex-1 flex flex-col items-center justify-center">
              <p className="mb-2">Belum ada pekerjaan aktif.</p>
              <button
                type="button"
                onClick={() => onNavigate('pekerjaan')}
                className="text-xs font-medium text-teal-700 hover:underline"
              >
                Kelola Progres Pekerjaan
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-500">
                    <th className="py-2.5 px-4">Pekerjaan &amp; PIC</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-4 text-right">Tenggat / Progres</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {upcomingJobs.map((job) => {
                    const tone = getPekerjaanStatusTone(job.status);
                    const remaining = daysUntil(job.tenggat);
                    const pic = teamMap.get(job.picMemberId);
                    const urusan = urusanMap.get(job.urusanId);
                    return (
                      <tr key={job.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900 line-clamp-1">{job.judul}</p>
                          <p className="text-xs text-slate-500 mt-0.5 truncate">
                            {pic?.nama || 'PIC'} · {urusan?.kode || '—'}
                          </p>
                        </td>
                        <td className={`py-3 px-3 text-xs font-medium whitespace-nowrap ${tone.text}`}>
                          {tone.label}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <p
                            className={`font-mono text-xs tabular-nums ${
                              remaining !== null && remaining < 0
                                ? 'text-red-700 font-semibold'
                                : 'text-slate-700'
                            }`}
                          >
                            {formatTanggalPendek(job.tenggat)}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500 tabular-nums mt-0.5">
                            {job.progres}%
                          </p>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Recent Letters */}
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-slate-500" />
              <h2 className="text-base font-semibold text-slate-900">Administrasi Surat Terbaru</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('surat')}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap"
            >
              Lihat Semua
            </button>
          </div>
          {recentSurat.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 flex-1 flex flex-col items-center justify-center">
              <p className="mb-2">Belum ada surat masuk atau keluar tercatat.</p>
              <button
                type="button"
                onClick={() => onNavigate('surat')}
                className="text-xs font-medium text-teal-700 hover:underline"
              >
                Catat Berkas Surat
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-500">
                    <th className="py-2.5 px-4">Perihal &amp; Nomor</th>
                    <th className="py-2.5 px-3">Jenis / Status</th>
                    <th className="py-2.5 px-4 text-right">Tanggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {recentSurat.map((s) => {
                    const tone = getSuratStatusTone(s.status);
                    return (
                      <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900 line-clamp-1">{s.perihal}</p>
                          <p className="font-mono text-[11px] text-slate-500 mt-0.5 truncate">
                            {s.nomorSurat} · {s.pihakTerkait}
                          </p>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <p className="text-xs font-medium text-slate-700">
                            {s.jenis === 'masuk' ? 'Surat Masuk' : 'Surat Keluar'}
                          </p>
                          <p className={`text-[11px] mt-0.5 ${tone.text}`}>{tone.label}</p>
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {formatTanggalPendek(s.tanggalAgenda)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
