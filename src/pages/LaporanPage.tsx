import React, { useMemo, useState } from 'react';
import { FileDown, Printer, Settings2 } from 'lucide-react';
import { Modal } from '../components/ui/Modal';
import { saveAgencySettings } from '../lib/dataService';
import {
  formatTanggalPanjang,
  formatTanggalPendek,
  parseReadableError,
} from '../lib/formatters';
import { exportReportToPDF, type ReportType } from '../lib/pdfExport';
import {
  DEFAULT_AGENCY_SETTINGS,
  PEKERJAAN_STATUS_LABELS,
  SURAT_STATUS_LABELS,
  type AgencySettings,
  type MasterUrusan,
  type Pekerjaan,
  type SuratBerkas,
  type TeamMember,
} from '../types/models';

interface LaporanPageProps {
  isAdmin: boolean;
  settings: AgencySettings | null;
  urusanList: MasterUrusan[];
  teamList: TeamMember[];
  suratList: SuratBerkas[];
  pekerjaanList: Pekerjaan[];
  onRefreshSettings: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const REPORT_TYPE_LABELS: Record<ReportType, string> = {
  rekap: 'Rekapitulasi Pengelolaan Perumahan',
  surat_masuk: 'Laporan Administrasi Surat Masuk',
  surat_keluar: 'Laporan Administrasi Surat Keluar',
  pekerjaan: 'Laporan Progres Pekerjaan Tim',
  beban_tim: 'Laporan Beban Kerja Anggota Tim',
};

export function LaporanPage({
  isAdmin,
  settings,
  urusanList,
  teamList,
  suratList,
  pekerjaanList,
  onRefreshSettings,
  onNotify,
}: LaporanPageProps) {
  const effectiveSettings = settings ?? DEFAULT_AGENCY_SETTINGS;

  const [reportType, setReportType] = useState<ReportType>('rekap');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [urusanFilter, setUrusanFilter] = useState('semua');
  const [picFilter, setPicFilter] = useState('semua');

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [kopForm, setKopForm] = useState<AgencySettings>(effectiveSettings);
  const [savingKop, setSavingKop] = useState(false);

  React.useEffect(() => {
    setKopForm(settings ?? DEFAULT_AGENCY_SETTINGS);
  }, [settings]);

  const urusanMap = useMemo(() => new Map(urusanList.map((u) => [u.id, u])), [urusanList]);
  const teamMap = useMemo(() => new Map(teamList.map((t) => [t.id, t])), [teamList]);

  const filteredSurat = useMemo(() => {
    return suratList.filter((s) => {
      if (reportType === 'surat_masuk' && s.jenis !== 'masuk') return false;
      if (reportType === 'surat_keluar' && s.jenis !== 'keluar') return false;
      if (urusanFilter !== 'semua' && s.urusanId !== urusanFilter) return false;
      if (picFilter !== 'semua' && s.picMemberId !== picFilter) return false;
      if (dateFrom && s.tanggalAgenda < dateFrom) return false;
      if (dateTo && s.tanggalAgenda > dateTo) return false;
      return true;
    });
  }, [dateFrom, dateTo, picFilter, reportType, suratList, urusanFilter]);

  const filteredPekerjaan = useMemo(() => {
    return pekerjaanList.filter((p) => {
      if (urusanFilter !== 'semua' && p.urusanId !== urusanFilter) return false;
      if (picFilter !== 'semua' && p.picMemberId !== picFilter) return false;
      if (dateFrom && p.tanggalMulai < dateFrom) return false;
      if (dateTo && p.tenggat > dateTo) return false;
      return true;
    });
  }, [dateFrom, dateTo, pekerjaanList, picFilter, urusanFilter]);

  const workloadRows = useMemo(() => {
    return teamList
      .filter((m) => (picFilter === 'semua' ? true : m.id === picFilter))
      .map((member) => {
        const rows = filteredPekerjaan.filter((p) => p.picMemberId === member.id);
        const aktif = rows.filter((p) => p.status !== 'selesai').length;
        const selesai = rows.filter((p) => p.status === 'selesai').length;
        const rata =
          rows.length > 0
            ? Math.round(rows.reduce((a, b) => a + b.progres, 0) / rows.length)
            : 0;
        return {
          id: member.id,
          nama: member.nama,
          jabatan: member.jabatan,
          total: rows.length,
          aktif,
          selesai,
          rata,
        };
      });
  }, [filteredPekerjaan, picFilter, teamList]);

  const periodeText = useMemo(() => {
    if (dateFrom && dateTo) {
      return `Periode: ${formatTanggalPendek(dateFrom)} s.d. ${formatTanggalPendek(dateTo)}`;
    }
    if (dateFrom) return `Sejak: ${formatTanggalPendek(dateFrom)}`;
    if (dateTo) return `Hingga: ${formatTanggalPendek(dateTo)}`;
    return `Per Tanggal: ${formatTanggalPanjang()}`;
  }, [dateFrom, dateTo]);

  const handleExportPDF = () => {
    try {
      exportReportToPDF({
        type: reportType,
        title: REPORT_TYPE_LABELS[reportType],
        periodeText,
        settings: effectiveSettings,
        urusanMap,
        teamMap,
        suratRows: filteredSurat,
        pekerjaanRows: filteredPekerjaan,
        workloadRows,
      });
      onNotify('success', 'Laporan PDF berhasil dibuat dan diunduh.');
    } catch (err) {
      onNotify('error', parseReadableError(err));
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleSaveKop = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingKop(true);
    try {
      await saveAgencySettings({
        workspaceId: 'perumahan',
        namaInstansiInduk: kopForm.namaInstansiInduk,
        namaDinas: kopForm.namaDinas,
        namaTim: kopForm.namaTim,
        alamat: kopForm.alamat,
        teleponEmail: kopForm.teleponEmail,
        kota: kopForm.kota,
        namaKepalaTim: kopForm.namaKepalaTim,
        nipKepalaTim: kopForm.nipKepalaTim,
        jabatanKepalaTim: kopForm.jabatanKepalaTim,
      });
      onNotify('success', 'Pengaturan kop surat dan penanda tangan disimpan.');
      setSettingsOpen(false);
      await onRefreshSettings();
    } catch (err) {
      onNotify('error', parseReadableError(err));
    } finally {
      setSavingKop(false);
    }
  };

  const masukCount = filteredSurat.filter((s) => s.jenis === 'masuk').length;
  const keluarCount = filteredSurat.filter((s) => s.jenis === 'keluar').length;
  const pkjSelesai = filteredPekerjaan.filter((p) => p.status === 'selesai').length;
  const pkjAvg =
    filteredPekerjaan.length > 0
      ? Math.round(filteredPekerjaan.reduce((a, b) => a + b.progres, 0) / filteredPekerjaan.length)
      : 0;

  return (
    <div className="space-y-6">
      {/* Control panel (hidden on print) */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Filter &amp; Pengaturan Laporan</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pilih jenis laporan, rentang tanggal, lalu unduh sebagai PDF atau cetak langsung ke printer.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                <Settings2 className="w-3.5 h-3.5" />
                Atur Kop Surat
              </button>
            )}
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              Cetak Printer
            </button>
            <button
              type="button"
              onClick={handleExportPDF}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 whitespace-nowrap"
            >
              <FileDown className="w-4 h-4" />
              Ekspor PDF
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-4 border-t border-slate-100">
          <div>
            <label htmlFor="lp-type" className="block text-[11px] font-medium text-slate-600 mb-1">
              Jenis Laporan
            </label>
            <select
              id="lp-type"
              value={reportType}
              onChange={(e) => setReportType(e.target.value as ReportType)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            >
              {(Object.keys(REPORT_TYPE_LABELS) as ReportType[]).map((t) => (
                <option key={t} value={t}>{REPORT_TYPE_LABELS[t]}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="lp-from" className="block text-[11px] font-medium text-slate-600 mb-1">
              Dari Tanggal
            </label>
            <input
              id="lp-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-3 py-2 font-mono text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label htmlFor="lp-to" className="block text-[11px] font-medium text-slate-600 mb-1">
              Sampai Tanggal
            </label>
            <input
              id="lp-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-3 py-2 font-mono text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label htmlFor="lp-urusan" className="block text-[11px] font-medium text-slate-600 mb-1">
              Filter Urusan
            </label>
            <select
              id="lp-urusan"
              value={urusanFilter}
              onChange={(e) => setUrusanFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            >
              <option value="semua">Semua Urusan</option>
              {urusanList.map((u) => (
                <option key={u.id} value={u.id}>{u.kode} — {u.nama}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="lp-pic" className="block text-[11px] font-medium text-slate-600 mb-1">
              Filter Anggota Tim
            </label>
            <select
              id="lp-pic"
              value={picFilter}
              onChange={(e) => setPicFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            >
              <option value="semua">Semua Anggota</option>
              {teamList.map((m) => (
                <option key={m.id} value={m.id}>{m.nama}</option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Printable Official A4 Preview Sheet */}
      <article className="print-sheet bg-white border border-slate-200 rounded-lg p-6 sm:p-10 max-w-5xl mx-auto">
        {/* Kop Surat */}
        <header className="text-center pb-4 border-b-2 border-slate-900 mb-1">
          <p className="text-xs font-semibold tracking-wider text-slate-800 uppercase">
            {effectiveSettings.namaInstansiInduk}
          </p>
          <p className="text-base sm:text-lg font-bold tracking-wide text-slate-900 uppercase mt-0.5">
            {effectiveSettings.namaDinas}
          </p>
          <p className="text-sm font-medium text-slate-700 mt-0.5">
            {effectiveSettings.namaTim}
          </p>
          {effectiveSettings.alamat && (
            <p className="text-[11px] text-slate-500 mt-1">{effectiveSettings.alamat}</p>
          )}
          {effectiveSettings.teleponEmail && (
            <p className="text-[11px] text-slate-500">{effectiveSettings.teleponEmail}</p>
          )}
        </header>
        <div className="border-t border-slate-900 mb-6" />

        {/* Title */}
        <div className="text-center mb-6">
          <h2 className="text-base font-bold uppercase tracking-wide text-slate-900">
            {REPORT_TYPE_LABELS[reportType]}
          </h2>
          <p className="text-xs text-slate-600 mt-1">{periodeText}</p>
        </div>

        {/* Body per report type */}
        {reportType === 'rekap' && (
          <div className="space-y-6">
            <table className="w-full text-sm border-collapse border border-slate-300">
              <thead>
                <tr className="bg-slate-100 text-xs font-semibold text-slate-800">
                  <th className="border border-slate-300 py-2 px-3 text-left">Indikator Ringkasan</th>
                  <th className="border border-slate-300 py-2 px-3 text-right w-40">Jumlah / Capaian</th>
                </tr>
              </thead>
              <tbody className="text-slate-800">
                <tr>
                  <td className="border border-slate-300 py-2 px-3">Total Surat Masuk</td>
                  <td className="border border-slate-300 py-2 px-3 text-right font-mono tabular-nums">{masukCount} berkas</td>
                </tr>
                <tr>
                  <td className="border border-slate-300 py-2 px-3">Total Surat Keluar</td>
                  <td className="border border-slate-300 py-2 px-3 text-right font-mono tabular-nums">{keluarCount} berkas</td>
                </tr>
                <tr>
                  <td className="border border-slate-300 py-2 px-3">Total Pekerjaan Terdaftar</td>
                  <td className="border border-slate-300 py-2 px-3 text-right font-mono tabular-nums">{filteredPekerjaan.length} pekerjaan</td>
                </tr>
                <tr>
                  <td className="border border-slate-300 py-2 px-3">Pekerjaan Selesai</td>
                  <td className="border border-slate-300 py-2 px-3 text-right font-mono tabular-nums">{pkjSelesai} pekerjaan</td>
                </tr>
                <tr>
                  <td className="border border-slate-300 py-2 px-3">Rata-Rata Progres Pekerjaan</td>
                  <td className="border border-slate-300 py-2 px-3 text-right font-mono tabular-nums">{pkjAvg}%</td>
                </tr>
              </tbody>
            </table>

            <div>
              <h3 className="text-xs font-semibold text-slate-800 mb-2">
                Rincian per Urusan / Tugas &amp; Fungsi Tim
              </h3>
              <table className="w-full text-xs border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 font-semibold">
                    <th className="border border-slate-300 py-2 px-2 text-center w-10">No</th>
                    <th className="border border-slate-300 py-2 px-2 text-left w-20">Kode</th>
                    <th className="border border-slate-300 py-2 px-3 text-left">Urusan / Tusi</th>
                    <th className="border border-slate-300 py-2 px-2 text-right w-16">Surat</th>
                    <th className="border border-slate-300 py-2 px-2 text-right w-20">Pekerjaan</th>
                    <th className="border border-slate-300 py-2 px-2 text-right w-20">Rata-Rata</th>
                  </tr>
                </thead>
                <tbody>
                  {urusanList.map((u, idx) => {
                    const sCount = filteredSurat.filter((s) => s.urusanId === u.id).length;
                    const pRows = filteredPekerjaan.filter((p) => p.urusanId === u.id);
                    const rata =
                      pRows.length > 0
                        ? `${Math.round(pRows.reduce((a, b) => a + b.progres, 0) / pRows.length)}%`
                        : '—';
                    return (
                      <tr key={u.id}>
                        <td className="border border-slate-300 py-1.5 px-2 text-center font-mono">{idx + 1}</td>
                        <td className="border border-slate-300 py-1.5 px-2 font-mono">{u.kode}</td>
                        <td className="border border-slate-300 py-1.5 px-3">{u.nama}</td>
                        <td className="border border-slate-300 py-1.5 px-2 text-right font-mono tabular-nums">{sCount}</td>
                        <td className="border border-slate-300 py-1.5 px-2 text-right font-mono tabular-nums">{pRows.length}</td>
                        <td className="border border-slate-300 py-1.5 px-2 text-right font-mono tabular-nums">{rata}</td>
                      </tr>
                    );
                  })}
                  {urusanList.length === 0 && (
                    <tr>
                      <td colSpan={6} className="border border-slate-300 py-4 text-center text-slate-400">
                        Belum ada data Master Urusan.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {(reportType === 'surat_masuk' || reportType === 'surat_keluar') && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse border border-slate-300">
              <thead>
                <tr className="bg-slate-100 text-slate-800 font-semibold">
                  <th className="border border-slate-300 py-2 px-2 text-center w-9">No</th>
                  <th className="border border-slate-300 py-2 px-2 text-left">Agenda &amp; Nomor</th>
                  <th className="border border-slate-300 py-2 px-2 text-left">Tanggal</th>
                  <th className="border border-slate-300 py-2 px-2 text-left">
                    {reportType === 'surat_masuk' ? 'Pengirim' : 'Tujuan'}
                  </th>
                  <th className="border border-slate-300 py-2 px-2 text-left">Perihal</th>
                  <th className="border border-slate-300 py-2 px-2 text-left">Urusan</th>
                  <th className="border border-slate-300 py-2 px-2 text-center">Berkas</th>
                  <th className="border border-slate-300 py-2 px-2 text-left">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredSurat.map((s, idx) => (
                  <tr key={s.id}>
                    <td className="border border-slate-300 py-1.5 px-2 text-center font-mono">{idx + 1}</td>
                    <td className="border border-slate-300 py-1.5 px-2 font-mono">
                      <div>{s.nomorAgenda}</div>
                      <div className="text-[10px] text-slate-500">{s.nomorSurat}</div>
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 font-mono whitespace-nowrap">
                      {formatTanggalPendek(s.tanggalAgenda)}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2">{s.pihakTerkait}</td>
                    <td className="border border-slate-300 py-1.5 px-2">{s.perihal}</td>
                    <td className="border border-slate-300 py-1.5 px-2 font-mono">
                      {urusanMap.get(s.urusanId)?.kode ?? '—'}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-center font-mono tabular-nums">
                      {s.itemDipilih.length > 0
                        ? `${s.itemSelesai.filter((x) => s.itemDipilih.includes(x)).length}/${s.itemDipilih.length}`
                        : '—'}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2">{SURAT_STATUS_LABELS[s.status]}</td>
                  </tr>
                ))}
                {filteredSurat.length === 0 && (
                  <tr>
                    <td colSpan={8} className="border border-slate-300 py-6 text-center text-slate-400">
                      Tidak ada data surat sesuai filter yang dipilih.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {reportType === 'pekerjaan' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse border border-slate-300">
              <thead>
                <tr className="bg-slate-100 text-slate-800 font-semibold">
                  <th className="border border-slate-300 py-2 px-2 text-center w-9">No</th>
                  <th className="border border-slate-300 py-2 px-2 text-left">Kode</th>
                  <th className="border border-slate-300 py-2 px-2 text-left">Judul Pekerjaan</th>
                  <th className="border border-slate-300 py-2 px-2 text-left">Urusan</th>
                  <th className="border border-slate-300 py-2 px-2 text-left">PIC</th>
                  <th className="border border-slate-300 py-2 px-2 text-left">Tenggat</th>
                  <th className="border border-slate-300 py-2 px-2 text-left">Status</th>
                  <th className="border border-slate-300 py-2 px-2 text-right">Progres</th>
                </tr>
              </thead>
              <tbody>
                {filteredPekerjaan.map((p, idx) => (
                  <tr key={p.id}>
                    <td className="border border-slate-300 py-1.5 px-2 text-center font-mono">{idx + 1}</td>
                    <td className="border border-slate-300 py-1.5 px-2 font-mono">{p.kode}</td>
                    <td className="border border-slate-300 py-1.5 px-2">{p.judul}</td>
                    <td className="border border-slate-300 py-1.5 px-2 font-mono">
                      {urusanMap.get(p.urusanId)?.kode ?? '—'}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2">
                      {teamMap.get(p.picMemberId)?.nama ?? '—'}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 font-mono whitespace-nowrap">
                      {formatTanggalPendek(p.tenggat)}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2">{PEKERJAAN_STATUS_LABELS[p.status]}</td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono tabular-nums">
                      {p.progres}%
                    </td>
                  </tr>
                ))}
                {filteredPekerjaan.length === 0 && (
                  <tr>
                    <td colSpan={8} className="border border-slate-300 py-6 text-center text-slate-400">
                      Tidak ada data pekerjaan sesuai filter yang dipilih.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {reportType === 'beban_tim' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse border border-slate-300">
              <thead>
                <tr className="bg-slate-100 text-slate-800 font-semibold">
                  <th className="border border-slate-300 py-2 px-2 text-center w-9">No</th>
                  <th className="border border-slate-300 py-2 px-3 text-left">Nama Anggota Tim</th>
                  <th className="border border-slate-300 py-2 px-3 text-left">Jabatan</th>
                  <th className="border border-slate-300 py-2 px-2 text-right">Total</th>
                  <th className="border border-slate-300 py-2 px-2 text-right">Aktif</th>
                  <th className="border border-slate-300 py-2 px-2 text-right">Selesai</th>
                  <th className="border border-slate-300 py-2 px-2 text-right">Rata-Rata</th>
                </tr>
              </thead>
              <tbody>
                {workloadRows.map((w, idx) => (
                  <tr key={w.id}>
                    <td className="border border-slate-300 py-1.5 px-2 text-center font-mono">{idx + 1}</td>
                    <td className="border border-slate-300 py-1.5 px-3 font-medium">{w.nama}</td>
                    <td className="border border-slate-300 py-1.5 px-3">{w.jabatan}</td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono tabular-nums">{w.total}</td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono tabular-nums">{w.aktif}</td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono tabular-nums">{w.selesai}</td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono tabular-nums">{w.rata}%</td>
                  </tr>
                ))}
                {workloadRows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="border border-slate-300 py-6 text-center text-slate-400">
                      Belum ada data anggota tim.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Official Signature Block */}
        <footer className="mt-10 flex justify-end print-break-inside-avoid">
          <div className="w-72 text-xs text-slate-900">
            <p>{effectiveSettings.kota}, {formatTanggalPanjang()}</p>
            <p className="mt-1">{effectiveSettings.jabatanKepalaTim}</p>
            <div className="h-16" />
            <p className="font-semibold underline underline-offset-4">
              {effectiveSettings.namaKepalaTim}
            </p>
            {effectiveSettings.nipKepalaTim && (
              <p className="font-mono text-[11px] text-slate-700 mt-1">
                NIP. {effectiveSettings.nipKepalaTim}
              </p>
            )}
          </div>
        </footer>
      </article>

      {/* Kop Surat Settings Modal */}
      <Modal
        open={settingsOpen}
        title="Pengaturan Kop Surat & Penanda Tangan"
        subtitle="Digunakan pada pratinjau cetak A4 dan file laporan PDF resmi."
        onClose={() => setSettingsOpen(false)}
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              form="form-kop"
              disabled={savingKop}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-60"
            >
              {savingKop ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </>
        }
      >
        <form id="form-kop" onSubmit={handleSaveKop} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="kp-induk" className="block text-xs font-medium text-slate-700 mb-1">
                Pemerintah Daerah / Induk
              </label>
              <input
                id="kp-induk"
                type="text"
                required
                value={kopForm.namaInstansiInduk}
                onChange={(e) => setKopForm({ ...kopForm, namaInstansiInduk: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label htmlFor="kp-kota" className="block text-xs font-medium text-slate-700 mb-1">
                Kota Penandatanganan
              </label>
              <input
                id="kp-kota"
                type="text"
                required
                value={kopForm.kota}
                onChange={(e) => setKopForm({ ...kopForm, kota: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="kp-dinas" className="block text-xs font-medium text-slate-700 mb-1">
                Nama Dinas / Instansi
              </label>
              <input
                id="kp-dinas"
                type="text"
                required
                value={kopForm.namaDinas}
                onChange={(e) => setKopForm({ ...kopForm, namaDinas: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="kp-tim" className="block text-xs font-medium text-slate-700 mb-1">
                Nama Tim / Bidang
              </label>
              <input
                id="kp-tim"
                type="text"
                required
                value={kopForm.namaTim}
                onChange={(e) => setKopForm({ ...kopForm, namaTim: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="kp-alamat" className="block text-xs font-medium text-slate-700 mb-1">
                Alamat Kantor
              </label>
              <input
                id="kp-alamat"
                type="text"
                value={kopForm.alamat}
                onChange={(e) => setKopForm({ ...kopForm, alamat: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="kp-kontak" className="block text-xs font-medium text-slate-700 mb-1">
                Telepon / Email Kantor
              </label>
              <input
                id="kp-kontak"
                type="text"
                value={kopForm.teleponEmail}
                onChange={(e) => setKopForm({ ...kopForm, teleponEmail: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="kp-jab" className="block text-xs font-medium text-slate-700 mb-1">
                Jabatan Penanda Tangan
              </label>
              <input
                id="kp-jab"
                type="text"
                required
                value={kopForm.jabatanKepalaTim}
                onChange={(e) => setKopForm({ ...kopForm, jabatanKepalaTim: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label htmlFor="kp-nama" className="block text-xs font-medium text-slate-700 mb-1">
                Nama Kepala Tim
              </label>
              <input
                id="kp-nama"
                type="text"
                required
                value={kopForm.namaKepalaTim}
                onChange={(e) => setKopForm({ ...kopForm, namaKepalaTim: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label htmlFor="kp-nip" className="block text-xs font-medium text-slate-700 mb-1">
                NIP Kepala Tim
              </label>
              <input
                id="kp-nip"
                type="text"
                value={kopForm.nipKepalaTim}
                onChange={(e) => setKopForm({ ...kopForm, nipKepalaTim: e.target.value })}
                className="w-full px-3 py-2 font-mono text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
