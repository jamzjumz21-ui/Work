import {
  SURAT_STATUS_LABELS,
  PEKERJAAN_STATUS_LABELS,
  PEKERJAAN_PRIORITAS_LABELS,
  SURAT_SIFAT_LABELS,
  type SuratStatus,
  type PekerjaanStatus,
  type PekerjaanPrioritas,
  type SuratSifat,
} from '../types/models';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTH_LONG = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export function formatTanggalPendek(isoDate?: string): string {
  if (!isoDate) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  const [, year, month, day] = match;
  const mIdx = Number(month) - 1;
  return `${day} ${MONTH_SHORT[mIdx] ?? month} ${year}`;
}

export function formatTanggalPanjang(isoDate?: string): string {
  if (!isoDate) {
    const now = new Date();
    return `${now.getDate()} ${MONTH_LONG[now.getMonth()]} ${now.getFullYear()}`;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  const [, year, month, day] = match;
  const mIdx = Number(month) - 1;
  return `${Number(day)} ${MONTH_LONG[mIdx] ?? month} ${year}`;
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysUntil(isoDate?: string): number | null {
  if (!isoDate) return null;
  const target = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - startToday.getTime()) / (1000 * 60 * 60 * 24));
}

export function getSuratStatusTone(status: SuratStatus): { text: string; label: string } {
  const label = SURAT_STATUS_LABELS[status] ?? status;
  switch (status) {
    case 'selesai':
      return { text: 'text-emerald-700', label };
    case 'proses':
      return { text: 'text-sky-700', label };
    case 'disposisi':
      return { text: 'text-amber-700', label };
    case 'arsip':
      return { text: 'text-slate-500', label };
    default:
      return { text: 'text-slate-700', label };
  }
}

export function getSuratSifatTone(sifat: SuratSifat): { text: string; label: string } {
  const label = SURAT_SIFAT_LABELS[sifat] ?? sifat;
  switch (sifat) {
    case 'segera':
      return { text: 'text-red-700 font-semibold', label };
    case 'penting':
      return { text: 'text-amber-700 font-medium', label };
    case 'rahasia':
      return { text: 'text-slate-900 font-semibold', label };
    default:
      return { text: 'text-slate-600', label };
  }
}

export function getPekerjaanStatusTone(status: PekerjaanStatus): { text: string; bar: string; label: string } {
  const label = PEKERJAAN_STATUS_LABELS[status] ?? status;
  switch (status) {
    case 'selesai':
      return { text: 'text-emerald-700', bar: 'bg-emerald-600', label };
    case 'review':
      return { text: 'text-teal-700', bar: 'bg-teal-600', label };
    case 'berjalan':
      return { text: 'text-sky-700', bar: 'bg-sky-600', label };
    case 'tertunda':
      return { text: 'text-red-700', bar: 'bg-red-600', label };
    default:
      return { text: 'text-slate-600', bar: 'bg-slate-400', label };
  }
}

export function getPrioritasTone(prioritas: PekerjaanPrioritas): { text: string; label: string } {
  const label = PEKERJAAN_PRIORITAS_LABELS[prioritas] ?? prioritas;
  switch (prioritas) {
    case 'tinggi':
      return { text: 'text-red-700 font-semibold', label };
    case 'sedang':
      return { text: 'text-amber-700 font-medium', label };
    default:
      return { text: 'text-slate-600', label };
  }
}

export function parseReadableError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  try {
    const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
    if (parsed.error && parsed.error.toLowerCase().includes('quota')) {
      return 'Kuota harian database Firestore telah tercapai. Kuota akan direset keesokan hari.';
    }
    if (parsed.error && parsed.error.toLowerCase().includes('permission')) {
      return `Akses ditolak untuk operasi ${parsed.operationType ?? ''} pada ${parsed.path ?? 'data'}. Pastikan akun Anda memiliki hak akses yang sesuai.`;
    }
    return parsed.error || raw;
  } catch {
    if (raw.toLowerCase().includes('popup-closed-by-user')) {
      return 'Jendela login Google ditutup sebelum proses selesai.';
    }
    if (raw.toLowerCase().includes('quota')) {
      return 'Kuota harian database Firestore telah tercapai. Kuota akan direset keesokan hari.';
    }
    return raw;
  }
}

export function clampString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function clampStringList(items: string[], maxItems = 15, maxLen = 200): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const cleaned = item.trim().slice(0, maxLen);
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    result.push(cleaned);
    if (result.length >= maxItems) break;
  }
  return result;
}
