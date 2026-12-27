import type { Timestamp } from 'firebase/firestore';

export type TeamRole = 'kepala_tim' | 'anggota_tim';
export type BerkasKategori = 'masuk' | 'keluar' | 'keduanya';
export type SuratJenis = 'masuk' | 'keluar';
export type SuratSifat = 'biasa' | 'penting' | 'segera' | 'rahasia';
export type SuratStatus = 'diterima' | 'disposisi' | 'proses' | 'selesai' | 'arsip';
export type PekerjaanPrioritas = 'rendah' | 'sedang' | 'tinggi';
export type PekerjaanStatus = 'belum_mulai' | 'berjalan' | 'review' | 'selesai' | 'tertunda';
export type AccessRequestStatus = 'pending' | 'approved' | 'rejected';

export type AppModule =
  | 'dashboard'
  | 'master_tim'
  | 'master_berkas'
  | 'master_urusan'
  | 'surat'
  | 'pekerjaan'
  | 'laporan';

// Validation constants synced verbatim with firebase-blueprint.json & firestore.rules
export const LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ID_MAX: 128,
  NAMA_MAX: 120,
  JABATAN_MAX: 150,
  BIDANG_MAX: 120,
  NIP_MAX: 40,
  EMAIL_MAX: 160,
  TELEPON_MAX: 30,
  URUSAN_KODE_MAX: 24,
  URUSAN_NAMA_MAX: 160,
  URUSAN_DESK_MAX: 600,
  BERKAS_KODE_MAX: 30,
  BERKAS_NAMA_MAX: 160,
  BERKAS_DESK_MAX: 500,
  LIST_MAX_ITEMS: 15,
  LIST_ITEM_STR_MAX: 200,
  SURAT_AGENDA_MAX: 60,
  SURAT_NOMOR_MAX: 120,
  SURAT_PIHAK_MAX: 200,
  SURAT_PERIHAL_MAX: 350,
  SURAT_DISPOSISI_MAX: 1000,
  SURAT_CATATAN_MAX: 1500,
  PKJ_KODE_MAX: 40,
  PKJ_JUDUL_MAX: 200,
  PKJ_LOKASI_MAX: 200,
  PKJ_DESK_MAX: 1500,
  PKJ_CATATAN_MAX: 1500,
  LOG_CATATAN_MAX: 600,
  DATE_STR_MAX: 20,
} as const;

export interface AuthorizedUser {
  id: string;
  uid: string;
  memberId: string;
  role: TeamRole;
  displayName: string;
  approvedBy: string;
  createdAt?: Timestamp | null;
}

export interface AccessRequest {
  id: string;
  uid: string;
  nama: string;
  email: string;
  catatan: string;
  status: AccessRequestStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface TeamMember {
  id: string;
  workspaceId: 'perumahan';
  nama: string;
  jabatan: string;
  bidang: string;
  role: TeamRole;
  aktif: boolean;
  linkedUid: string;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface TeamMemberPrivate {
  nip: string;
  email: string;
  telepon: string;
  linkedUid: string;
  updatedAt?: Timestamp | null;
}

export interface TeamMemberFull extends TeamMember {
  privateInfo?: TeamMemberPrivate | null;
}

export interface MasterUrusan {
  id: string;
  workspaceId: 'perumahan';
  kode: string;
  nama: string;
  deskripsi: string;
  aktif: boolean;
  urutan: number;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface MasterBerkas {
  id: string;
  workspaceId: 'perumahan';
  kode: string;
  nama: string;
  kategori: BerkasKategori;
  deskripsi: string;
  items: string[];
  aktif: boolean;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SuratBerkas {
  id: string;
  workspaceId: 'perumahan';
  jenis: SuratJenis;
  nomorAgenda: string;
  nomorSurat: string;
  tanggalSurat: string;
  tanggalAgenda: string;
  pihakTerkait: string;
  perihal: string;
  urusanId: string;
  klasifikasiId: string;
  sifat: SuratSifat;
  status: SuratStatus;
  disposisi: string;
  picMemberId: string;
  picUid: string;
  itemDipilih: string[];
  itemSelesai: string[];
  catatan: string;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Pekerjaan {
  id: string;
  workspaceId: 'perumahan';
  kode: string;
  judul: string;
  urusanId: string;
  suratId: string;
  picMemberId: string;
  picUid: string;
  lokasi: string;
  deskripsi: string;
  prioritas: PekerjaanPrioritas;
  status: PekerjaanStatus;
  progres: number;
  tanggalMulai: string;
  tenggat: string;
  catatan: string;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface LogProgres {
  id: string;
  catatan: string;
  progres: number;
  status: PekerjaanStatus;
  authorUid: string;
  authorNama: string;
  createdAt?: Timestamp | null;
}

export interface AgencySettings {
  workspaceId: 'perumahan';
  namaInstansiInduk: string;
  namaDinas: string;
  namaTim: string;
  alamat: string;
  teleponEmail: string;
  kota: string;
  namaKepalaTim: string;
  nipKepalaTim: string;
  jabatanKepalaTim: string;
  updatedBy?: string;
  updatedAt?: Timestamp | null;
}

export const DEFAULT_AGENCY_SETTINGS: AgencySettings = {
  workspaceId: 'perumahan',
  namaInstansiInduk: 'PEMERINTAH KABUPATEN / KOTA',
  namaDinas: 'DINAS PERUMAHAN RAKYAT DAN KAWASAN PERMUKIMAN',
  namaTim: 'Tim Kerja Pengelolaan Perumahan',
  alamat: 'Jl. Balaikota No. 1, Pusat Pemerintahan Daerah',
  teleponEmail: 'Telp. (021) 555-0148 · Email: perumahan@pemda.go.id',
  kota: 'Jakarta',
  namaKepalaTim: 'Kepala Tim Pengelolaan Perumahan',
  nipKepalaTim: '19800101 200604 1 001',
  jabatanKepalaTim: 'Kepala Tim Kerja Pengelolaan Perumahan',
};

export const SURAT_STATUS_LABELS: Record<SuratStatus, string> = {
  diterima: 'Diterima / Konsep',
  disposisi: 'Disposisi',
  proses: 'Dalam Proses',
  selesai: 'Selesai / Terkirim',
  arsip: 'Diarsipkan',
};

export const SURAT_SIFAT_LABELS: Record<SuratSifat, string> = {
  biasa: 'Biasa',
  penting: 'Penting',
  segera: 'Segera',
  rahasia: 'Rahasia',
};

export const PEKERJAAN_STATUS_LABELS: Record<PekerjaanStatus, string> = {
  belum_mulai: 'Belum Dimulai',
  berjalan: 'Sedang Berjalan',
  review: 'Review Kepala Tim',
  selesai: 'Selesai',
  tertunda: 'Tertunda',
};

export const PEKERJAAN_PRIORITAS_LABELS: Record<PekerjaanPrioritas, string> = {
  rendah: 'Rendah',
  sedang: 'Sedang',
  tinggi: 'Tinggi',
};

export const KATEGORI_BERKAS_LABELS: Record<BerkasKategori, string> = {
  masuk: 'Surat Masuk',
  keluar: 'Surat Keluar',
  keduanya: 'Masuk & Keluar',
};

export const ROLE_LABELS: Record<TeamRole, string> = {
  kepala_tim: 'Kepala Tim',
  anggota_tim: 'Anggota Tim',
};
