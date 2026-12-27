import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatTanggalPanjang, formatTanggalPendek } from './formatters';
import {
  PEKERJAAN_STATUS_LABELS,
  SURAT_STATUS_LABELS,
  type AgencySettings,
  type MasterUrusan,
  type Pekerjaan,
  type SuratBerkas,
  type TeamMember,
} from '../types/models';

export type ReportType =
  | 'rekap'
  | 'surat_masuk'
  | 'surat_keluar'
  | 'pekerjaan'
  | 'beban_tim';

export interface ReportExportPayload {
  type: ReportType;
  title: string;
  periodeText: string;
  settings: AgencySettings;
  urusanMap: Map<string, MasterUrusan>;
  teamMap: Map<string, TeamMember>;
  suratRows: SuratBerkas[];
  pekerjaanRows: Pekerjaan[];
  workloadRows: Array<{
    nama: string;
    jabatan: string;
    total: number;
    aktif: number;
    selesai: number;
    rata: number;
  }>;
}

export function exportReportToPDF(payload: ReportExportPayload): void {
  const isLandscape = payload.type === 'surat_masuk' || payload.type === 'surat_keluar' || payload.type === 'pekerjaan';
  const doc = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const centerX = pageWidth / 2;

  // Kop Surat
  let y = 14;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(payload.settings.namaInstansiInduk.toUpperCase(), centerX, y, { align: 'center' });
  y += 5;
  doc.setFontSize(12);
  doc.text(payload.settings.namaDinas.toUpperCase(), centerX, y, { align: 'center' });
  y += 4.5;
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(payload.settings.namaTim, centerX, y, { align: 'center' });
  y += 4;
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  if (payload.settings.alamat) {
    doc.text(payload.settings.alamat, centerX, y, { align: 'center' });
    y += 3.5;
  }
  if (payload.settings.teleponEmail) {
    doc.text(payload.settings.teleponEmail, centerX, y, { align: 'center' });
    y += 3.5;
  }

  // Double horizontal line (Indonesian official letterhead rule)
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.7);
  doc.line(margin, y, pageWidth - margin, y);
  doc.setLineWidth(0.25);
  doc.line(margin, y + 1.1, pageWidth - margin, y + 1.1);
  y += 8;

  // Report title
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text(payload.title.toUpperCase(), centerX, y, { align: 'center' });
  y += 4.8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(payload.periodeText, centerX, y, { align: 'center' });
  y += 7;

  const headStyles = {
    fillColor: [15, 23, 42] as [number, number, number],
    textColor: [255, 255, 255] as [number, number, number],
    fontSize: 8,
    fontStyle: 'bold' as const,
  };

  const bodyStyles = {
    fontSize: 7.8,
    textColor: [30, 41, 59] as [number, number, number],
    cellPadding: 2.3,
  };

  const getLastY = () => ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y);

  if (payload.type === 'rekap') {
    const masukCount = payload.suratRows.filter((s) => s.jenis === 'masuk').length;
    const keluarCount = payload.suratRows.filter((s) => s.jenis === 'keluar').length;
    const pkjTotal = payload.pekerjaanRows.length;
    const pkjSelesai = payload.pekerjaanRows.filter((p) => p.status === 'selesai').length;
    const avg =
      pkjTotal > 0
        ? Math.round(payload.pekerjaanRows.reduce((a, b) => a + b.progres, 0) / pkjTotal)
        : 0;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Indikator Ringkasan', 'Jumlah / Capaian']],
      body: [
        ['Total Surat Masuk', `${masukCount} berkas`],
        ['Total Surat Keluar', `${keluarCount} berkas`],
        ['Total Pekerjaan Terdaftar', `${pkjTotal} pekerjaan`],
        ['Pekerjaan Selesai', `${pkjSelesai} pekerjaan`],
        ['Rata-Rata Progres Pekerjaan', `${avg}%`],
      ],
      headStyles,
      bodyStyles,
      columnStyles: { 1: { halign: 'right', cellWidth: 45 } },
    });

    y = getLastY() + 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Rekapitulasi per Urusan / Tugas & Fungsi', margin, y);
    y += 3;

    const urusanRows = Array.from(payload.urusanMap.values()).map((u, idx) => {
      const sCount = payload.suratRows.filter((s) => s.urusanId === u.id).length;
      const pRows = payload.pekerjaanRows.filter((p) => p.urusanId === u.id);
      const pAvg =
        pRows.length > 0
          ? `${Math.round(pRows.reduce((a, b) => a + b.progres, 0) / pRows.length)}%`
          : '—';
      return [String(idx + 1), u.kode, u.nama, String(sCount), String(pRows.length), pAvg];
    });

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['No', 'Kode', 'Urusan / Tugas & Fungsi', 'Surat', 'Pekerjaan', 'Rata-Rata']],
      body: urusanRows,
      headStyles,
      bodyStyles,
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 },
        1: { cellWidth: 18 },
        3: { halign: 'right', cellWidth: 18 },
        4: { halign: 'right', cellWidth: 22 },
        5: { halign: 'right', cellWidth: 22 },
      },
    });
    y = getLastY() + 10;
  } else if (payload.type === 'surat_masuk' || payload.type === 'surat_keluar') {
    const isMasuk = payload.type === 'surat_masuk';
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [[
        'No',
        'Agenda',
        'Nomor Surat',
        'Tgl Agenda',
        isMasuk ? 'Pengirim' : 'Tujuan',
        'Perihal',
        'Urusan',
        'Kelengkapan',
        'Status',
      ]],
      body: payload.suratRows.map((s, idx) => [
        String(idx + 1),
        s.nomorAgenda,
        s.nomorSurat,
        formatTanggalPendek(s.tanggalAgenda),
        s.pihakTerkait,
        s.perihal,
        payload.urusanMap.get(s.urusanId)?.kode ?? '—',
        s.itemDipilih.length > 0
          ? `${s.itemSelesai.filter((x) => s.itemDipilih.includes(x)).length}/${s.itemDipilih.length}`
          : '—',
        SURAT_STATUS_LABELS[s.status],
      ]),
      headStyles,
      bodyStyles,
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 },
        3: { cellWidth: 22 },
        6: { cellWidth: 16 },
        7: { halign: 'center', cellWidth: 22 },
      },
    });
    y = getLastY() + 10;
  } else if (payload.type === 'pekerjaan') {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [[
        'No',
        'Kode',
        'Judul Pekerjaan',
        'Urusan',
        'PIC',
        'Lokasi',
        'Tenggat',
        'Status',
        'Progres',
      ]],
      body: payload.pekerjaanRows.map((p, idx) => [
        String(idx + 1),
        p.kode,
        p.judul,
        payload.urusanMap.get(p.urusanId)?.kode ?? '—',
        payload.teamMap.get(p.picMemberId)?.nama ?? '—',
        p.lokasi || '—',
        formatTanggalPendek(p.tenggat),
        PEKERJAAN_STATUS_LABELS[p.status],
        `${p.progres}%`,
      ]),
      headStyles,
      bodyStyles,
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 },
        1: { cellWidth: 26 },
        3: { cellWidth: 16 },
        6: { cellWidth: 22 },
        8: { halign: 'right', cellWidth: 18 },
      },
    });
    y = getLastY() + 10;
  } else if (payload.type === 'beban_tim') {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['No', 'Nama Anggota Tim', 'Jabatan', 'Total Tugas', 'Aktif', 'Selesai', 'Rata-Rata']],
      body: payload.workloadRows.map((w, idx) => [
        String(idx + 1),
        w.nama,
        w.jabatan,
        String(w.total),
        String(w.aktif),
        String(w.selesai),
        `${w.rata}%`,
      ]),
      headStyles,
      bodyStyles,
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 },
        3: { halign: 'right', cellWidth: 22 },
        4: { halign: 'right', cellWidth: 16 },
        5: { halign: 'right', cellWidth: 18 },
        6: { halign: 'right', cellWidth: 22 },
      },
    });
    y = getLastY() + 10;
  }

  // Signature block (push to next page if insufficient vertical space)
  if (y > pageHeight - 44) {
    doc.addPage();
    y = 24;
  }

  const sigX = pageWidth - margin - 68;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(`${payload.settings.kota}, ${formatTanggalPanjang()}`, sigX, y);
  y += 5;
  doc.text(payload.settings.jabatanKepalaTim, sigX, y);
  y += 20;
  doc.setFont('helvetica', 'bold');
  doc.text(payload.settings.namaKepalaTim, sigX, y);
  y += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  if (payload.settings.nipKepalaTim) {
    doc.text(`NIP. ${payload.settings.nipKepalaTim}`, sigX, y);
  }

  // Page numbering footer
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `SIMPRUMA · Dicetak ${formatTanggalPanjang()}`,
      margin,
      pageHeight - 8,
    );
    doc.text(
      `Halaman ${i} dari ${totalPages}`,
      pageWidth - margin,
      pageHeight - 8,
      { align: 'right' },
    );
  }

  const fileSlug = payload.type.replace(/_/g, '-');
  doc.save(`laporan-${fileSlug}-${new Date().toISOString().slice(0, 10)}.pdf`);
}
