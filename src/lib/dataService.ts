import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  WORKSPACE_ID,
} from './firebase';
import { clampString, clampStringList, todayISO } from './formatters';
import {
  LIMITS,
  type AccessRequest,
  type AgencySettings,
  type AuthorizedUser,
  type BerkasKategori,
  type LogProgres,
  type MasterBerkas,
  type MasterUrusan,
  type Pekerjaan,
  type PekerjaanPrioritas,
  type PekerjaanStatus,
  type SuratBerkas,
  type SuratJenis,
  type SuratSifat,
  type SuratStatus,
  type TeamMember,
  type TeamMemberPrivate,
  type TeamRole,
} from '../types/models';

// ---------------- Read Helpers (bounded with limit) ----------------

export async function fetchUrusan(): Promise<MasterUrusan[]> {
  const path = 'urusan';
  try {
    const q = query(
      collection(db, path),
      where('workspaceId', '==', WORKSPACE_ID),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<MasterUrusan, 'id'>) }))
      .sort((a, b) => (a.urutan ?? 0) - (b.urutan ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchKlasifikasiBerkas(): Promise<MasterBerkas[]> {
  const path = 'klasifikasi_berkas';
  try {
    const q = query(
      collection(db, path),
      where('workspaceId', '==', WORKSPACE_ID),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<MasterBerkas, 'id'>) }))
      .sort((a, b) => a.kode.localeCompare(b.kode));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchTeamMembers(): Promise<TeamMember[]> {
  const path = 'team_members';
  try {
    const q = query(
      collection(db, path),
      where('workspaceId', '==', WORKSPACE_ID),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<TeamMember, 'id'>) }))
      .sort((a, b) => {
        if (a.role !== b.role) return a.role === 'kepala_tim' ? -1 : 1;
        return a.nama.localeCompare(b.nama);
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMemberPrivateInfo(memberId: string): Promise<TeamMemberPrivate | null> {
  const path = `team_members/${memberId}/private/contact`;
  try {
    const snap = await getDoc(doc(db, 'team_members', memberId, 'private', 'contact'));
    if (!snap.exists()) return null;
    return snap.data() as TeamMemberPrivate;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAccessRequests(): Promise<AccessRequest[]> {
  const path = 'access_requests';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AccessRequest, 'id'>) }))
      .sort((a, b) => (a.status === 'pending' ? -1 : 1) - (b.status === 'pending' ? -1 : 1));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAuthorizedUsers(): Promise<AuthorizedUser[]> {
  const path = 'authorized_users';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuthorizedUser, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchSurat(): Promise<SuratBerkas[]> {
  const path = 'surat';
  try {
    const q = query(
      collection(db, path),
      where('workspaceId', '==', WORKSPACE_ID),
      limit(250),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<SuratBerkas, 'id'>) }))
      .sort((a, b) => (b.tanggalAgenda || '').localeCompare(a.tanggalAgenda || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPekerjaan(): Promise<Pekerjaan[]> {
  const path = 'pekerjaan';
  try {
    const q = query(
      collection(db, path),
      where('workspaceId', '==', WORKSPACE_ID),
      limit(250),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Pekerjaan, 'id'>) }))
      .sort((a, b) => (a.tenggat || '9999').localeCompare(b.tenggat || '9999'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchLogProgres(pekerjaanId: string): Promise<LogProgres[]> {
  const path = `pekerjaan/${pekerjaanId}/log_progres`;
  try {
    const q = query(
      collection(db, 'pekerjaan', pekerjaanId, 'log_progres'),
      orderBy('createdAt', 'desc'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LogProgres, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAgencySettings(): Promise<AgencySettings | null> {
  const path = 'agency_settings/profile';
  try {
    const snap = await getDoc(doc(db, 'agency_settings', 'profile'));
    if (!snap.exists()) return null;
    return snap.data() as AgencySettings;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// ---------------- Master Urusan CRUD ----------------

export interface UrusanInput {
  kode: string;
  nama: string;
  deskripsi: string;
  aktif: boolean;
  urutan: number;
}

export async function createUrusan(input: UrusanInput): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sesi pengguna tidak ditemukan.');
  const ref = doc(collection(db, 'urusan'));
  try {
    await setDoc(ref, {
      workspaceId: WORKSPACE_ID,
      kode: clampString(input.kode.toUpperCase(), LIMITS.URUSAN_KODE_MAX),
      nama: clampString(input.nama, LIMITS.URUSAN_NAMA_MAX),
      deskripsi: clampString(input.deskripsi, LIMITS.URUSAN_DESK_MAX),
      aktif: Boolean(input.aktif),
      urutan: Math.max(0, Math.min(999, Number(input.urutan) || 0)),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `urusan/${ref.id}`);
  }
}

export async function updateUrusan(id: string, input: UrusanInput): Promise<void> {
  try {
    await updateDoc(doc(db, 'urusan', id), {
      kode: clampString(input.kode.toUpperCase(), LIMITS.URUSAN_KODE_MAX),
      nama: clampString(input.nama, LIMITS.URUSAN_NAMA_MAX),
      deskripsi: clampString(input.deskripsi, LIMITS.URUSAN_DESK_MAX),
      aktif: Boolean(input.aktif),
      urutan: Math.max(0, Math.min(999, Number(input.urutan) || 0)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `urusan/${id}`);
  }
}

export async function deleteUrusan(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'urusan', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `urusan/${id}`);
  }
}

// ---------------- Master Berkas CRUD ----------------

export interface BerkasInput {
  kode: string;
  nama: string;
  kategori: BerkasKategori;
  deskripsi: string;
  items: string[];
  aktif: boolean;
}

export async function createMasterBerkas(input: BerkasInput): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sesi pengguna tidak ditemukan.');
  const ref = doc(collection(db, 'klasifikasi_berkas'));
  try {
    await setDoc(ref, {
      workspaceId: WORKSPACE_ID,
      kode: clampString(input.kode.toUpperCase(), LIMITS.BERKAS_KODE_MAX),
      nama: clampString(input.nama, LIMITS.BERKAS_NAMA_MAX),
      kategori: input.kategori,
      deskripsi: clampString(input.deskripsi, LIMITS.BERKAS_DESK_MAX),
      items: clampStringList(input.items, LIMITS.LIST_MAX_ITEMS, LIMITS.LIST_ITEM_STR_MAX),
      aktif: Boolean(input.aktif),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `klasifikasi_berkas/${ref.id}`);
  }
}

export async function updateMasterBerkas(id: string, input: BerkasInput): Promise<void> {
  try {
    await updateDoc(doc(db, 'klasifikasi_berkas', id), {
      kode: clampString(input.kode.toUpperCase(), LIMITS.BERKAS_KODE_MAX),
      nama: clampString(input.nama, LIMITS.BERKAS_NAMA_MAX),
      kategori: input.kategori,
      deskripsi: clampString(input.deskripsi, LIMITS.BERKAS_DESK_MAX),
      items: clampStringList(input.items, LIMITS.LIST_MAX_ITEMS, LIMITS.LIST_ITEM_STR_MAX),
      aktif: Boolean(input.aktif),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `klasifikasi_berkas/${id}`);
  }
}

export async function deleteMasterBerkas(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'klasifikasi_berkas', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `klasifikasi_berkas/${id}`);
  }
}

// ---------------- Master Tim CRUD (with isolated PII subcollection) ----------------

export interface TeamMemberInput {
  nama: string;
  jabatan: string;
  bidang: string;
  role: TeamRole;
  aktif: boolean;
  linkedUid: string;
  nip: string;
  email: string;
  telepon: string;
}

export async function createTeamMember(input: TeamMemberInput): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sesi pengguna tidak ditemukan.');
  const memberRef = doc(collection(db, 'team_members'));
  const privateRef = doc(db, 'team_members', memberRef.id, 'private', 'contact');
  const linkedUid = clampString(input.linkedUid, LIMITS.ID_MAX);

  try {
    const batch = writeBatch(db);
    batch.set(memberRef, {
      workspaceId: WORKSPACE_ID,
      nama: clampString(input.nama, LIMITS.NAMA_MAX),
      jabatan: clampString(input.jabatan, LIMITS.JABATAN_MAX),
      bidang: clampString(input.bidang, LIMITS.BIDANG_MAX),
      role: input.role,
      aktif: Boolean(input.aktif),
      linkedUid,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(privateRef, {
      nip: clampString(input.nip, LIMITS.NIP_MAX),
      email: clampString(input.email, LIMITS.EMAIL_MAX),
      telepon: clampString(input.telepon, LIMITS.TELEPON_MAX),
      linkedUid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return memberRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `team_members/${memberRef.id}`);
  }
}

export async function updateTeamMember(id: string, input: TeamMemberInput): Promise<void> {
  const linkedUid = clampString(input.linkedUid, LIMITS.ID_MAX);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'team_members', id), {
      nama: clampString(input.nama, LIMITS.NAMA_MAX),
      jabatan: clampString(input.jabatan, LIMITS.JABATAN_MAX),
      bidang: clampString(input.bidang, LIMITS.BIDANG_MAX),
      role: input.role,
      aktif: Boolean(input.aktif),
      linkedUid,
      updatedAt: serverTimestamp(),
    });
    batch.set(
      doc(db, 'team_members', id, 'private', 'contact'),
      {
        nip: clampString(input.nip, LIMITS.NIP_MAX),
        email: clampString(input.email, LIMITS.EMAIL_MAX),
        telepon: clampString(input.telepon, LIMITS.TELEPON_MAX),
        linkedUid,
        updatedAt: serverTimestamp(),
      },
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `team_members/${id}`);
  }
}

export async function deleteTeamMember(id: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'team_members', id, 'private', 'contact'));
    batch.delete(doc(db, 'team_members', id));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `team_members/${id}`);
  }
}

// ---------------- Access Requests & Approvals ----------------

export async function approveAccessRequest(
  req: AccessRequest,
  memberId: string,
  role: TeamRole,
): Promise<void> {
  const adminUid = auth.currentUser?.uid;
  if (!adminUid) throw new Error('Sesi admin tidak ditemukan.');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'authorized_users', req.uid), {
      uid: req.uid,
      memberId: clampString(memberId, LIMITS.ID_MAX),
      role,
      displayName: clampString(req.nama, LIMITS.NAMA_MAX),
      approvedBy: adminUid,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'access_requests', req.uid), {
      status: 'approved',
      updatedAt: serverTimestamp(),
    });
    if (memberId) {
      batch.update(doc(db, 'team_members', memberId), {
        linkedUid: req.uid,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `access_requests/${req.uid}`);
  }
}

export async function rejectAccessRequest(uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'access_requests', uid), {
      status: 'rejected',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `access_requests/${uid}`);
  }
}

// ---------------- Administrasi Surat CRUD ----------------

export interface SuratInput {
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
}

export async function createSurat(input: SuratInput): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sesi pengguna tidak ditemukan.');
  const ref = doc(collection(db, 'surat'));
  try {
    await setDoc(ref, {
      workspaceId: WORKSPACE_ID,
      jenis: input.jenis,
      nomorAgenda: clampString(input.nomorAgenda, LIMITS.SURAT_AGENDA_MAX),
      nomorSurat: clampString(input.nomorSurat, LIMITS.SURAT_NOMOR_MAX),
      tanggalSurat: clampString(input.tanggalSurat, LIMITS.DATE_STR_MAX),
      tanggalAgenda: clampString(input.tanggalAgenda, LIMITS.DATE_STR_MAX),
      pihakTerkait: clampString(input.pihakTerkait, LIMITS.SURAT_PIHAK_MAX),
      perihal: clampString(input.perihal, LIMITS.SURAT_PERIHAL_MAX),
      urusanId: clampString(input.urusanId, LIMITS.ID_MAX),
      klasifikasiId: clampString(input.klasifikasiId, LIMITS.ID_MAX),
      sifat: input.sifat,
      status: input.status,
      disposisi: clampString(input.disposisi, LIMITS.SURAT_DISPOSISI_MAX),
      picMemberId: clampString(input.picMemberId, LIMITS.ID_MAX),
      picUid: clampString(input.picUid, LIMITS.ID_MAX),
      itemDipilih: clampStringList(input.itemDipilih, LIMITS.LIST_MAX_ITEMS, LIMITS.LIST_ITEM_STR_MAX),
      itemSelesai: clampStringList(input.itemSelesai, LIMITS.LIST_MAX_ITEMS, LIMITS.LIST_ITEM_STR_MAX),
      catatan: clampString(input.catatan, LIMITS.SURAT_CATATAN_MAX),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `surat/${ref.id}`);
  }
}

export async function updateSuratFull(id: string, input: SuratInput): Promise<void> {
  try {
    await updateDoc(doc(db, 'surat', id), {
      jenis: input.jenis,
      nomorAgenda: clampString(input.nomorAgenda, LIMITS.SURAT_AGENDA_MAX),
      nomorSurat: clampString(input.nomorSurat, LIMITS.SURAT_NOMOR_MAX),
      tanggalSurat: clampString(input.tanggalSurat, LIMITS.DATE_STR_MAX),
      tanggalAgenda: clampString(input.tanggalAgenda, LIMITS.DATE_STR_MAX),
      pihakTerkait: clampString(input.pihakTerkait, LIMITS.SURAT_PIHAK_MAX),
      perihal: clampString(input.perihal, LIMITS.SURAT_PERIHAL_MAX),
      urusanId: clampString(input.urusanId, LIMITS.ID_MAX),
      klasifikasiId: clampString(input.klasifikasiId, LIMITS.ID_MAX),
      sifat: input.sifat,
      status: input.status,
      disposisi: clampString(input.disposisi, LIMITS.SURAT_DISPOSISI_MAX),
      picMemberId: clampString(input.picMemberId, LIMITS.ID_MAX),
      picUid: clampString(input.picUid, LIMITS.ID_MAX),
      itemDipilih: clampStringList(input.itemDipilih, LIMITS.LIST_MAX_ITEMS, LIMITS.LIST_ITEM_STR_MAX),
      itemSelesai: clampStringList(input.itemSelesai, LIMITS.LIST_MAX_ITEMS, LIMITS.LIST_ITEM_STR_MAX),
      catatan: clampString(input.catatan, LIMITS.SURAT_CATATAN_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `surat/${id}`);
  }
}

export async function updateSuratMonitoring(
  id: string,
  payload: { status: SuratStatus; itemSelesai: string[]; catatan: string },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'surat', id), {
      status: payload.status,
      itemSelesai: clampStringList(payload.itemSelesai, LIMITS.LIST_MAX_ITEMS, LIMITS.LIST_ITEM_STR_MAX),
      catatan: clampString(payload.catatan, LIMITS.SURAT_CATATAN_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `surat/${id}`);
  }
}

export async function deleteSurat(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'surat', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `surat/${id}`);
  }
}

// ---------------- Progres Pekerjaan CRUD ----------------

export interface PekerjaanInput {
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
}

export async function createPekerjaan(input: PekerjaanInput): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sesi pengguna tidak ditemukan.');
  const ref = doc(collection(db, 'pekerjaan'));
  const progres = Math.max(0, Math.min(100, Math.round(Number(input.progres) || 0)));
  try {
    await setDoc(ref, {
      workspaceId: WORKSPACE_ID,
      kode: clampString(input.kode.toUpperCase(), LIMITS.PKJ_KODE_MAX),
      judul: clampString(input.judul, LIMITS.PKJ_JUDUL_MAX),
      urusanId: clampString(input.urusanId, LIMITS.ID_MAX),
      suratId: clampString(input.suratId, LIMITS.ID_MAX),
      picMemberId: clampString(input.picMemberId, LIMITS.ID_MAX),
      picUid: clampString(input.picUid, LIMITS.ID_MAX),
      lokasi: clampString(input.lokasi, LIMITS.PKJ_LOKASI_MAX),
      deskripsi: clampString(input.deskripsi, LIMITS.PKJ_DESK_MAX),
      prioritas: input.prioritas,
      status: input.status,
      progres,
      tanggalMulai: clampString(input.tanggalMulai, LIMITS.DATE_STR_MAX),
      tenggat: clampString(input.tenggat, LIMITS.DATE_STR_MAX),
      catatan: clampString(input.catatan, LIMITS.PKJ_CATATAN_MAX),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `pekerjaan/${ref.id}`);
  }
}

export async function updatePekerjaanFull(id: string, input: PekerjaanInput): Promise<void> {
  const progres = Math.max(0, Math.min(100, Math.round(Number(input.progres) || 0)));
  try {
    await updateDoc(doc(db, 'pekerjaan', id), {
      kode: clampString(input.kode.toUpperCase(), LIMITS.PKJ_KODE_MAX),
      judul: clampString(input.judul, LIMITS.PKJ_JUDUL_MAX),
      urusanId: clampString(input.urusanId, LIMITS.ID_MAX),
      suratId: clampString(input.suratId, LIMITS.ID_MAX),
      picMemberId: clampString(input.picMemberId, LIMITS.ID_MAX),
      picUid: clampString(input.picUid, LIMITS.ID_MAX),
      lokasi: clampString(input.lokasi, LIMITS.PKJ_LOKASI_MAX),
      deskripsi: clampString(input.deskripsi, LIMITS.PKJ_DESK_MAX),
      prioritas: input.prioritas,
      status: input.status,
      progres,
      tanggalMulai: clampString(input.tanggalMulai, LIMITS.DATE_STR_MAX),
      tenggat: clampString(input.tenggat, LIMITS.DATE_STR_MAX),
      catatan: clampString(input.catatan, LIMITS.PKJ_CATATAN_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `pekerjaan/${id}`);
  }
}

export async function updatePekerjaanProgressWithLog(
  pekerjaanId: string,
  payload: { status: PekerjaanStatus; progres: number; catatan: string; authorNama: string },
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sesi pengguna tidak ditemukan.');
  const progres = Math.max(0, Math.min(100, Math.round(Number(payload.progres) || 0)));
  const catatanTrim = clampString(payload.catatan || 'Pembaruan progres pekerjaan', LIMITS.LOG_CATATAN_MAX);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'pekerjaan', pekerjaanId), {
      status: payload.status,
      progres,
      catatan: clampString(payload.catatan, LIMITS.PKJ_CATATAN_MAX),
      updatedAt: serverTimestamp(),
    });
    const logRef = doc(collection(db, 'pekerjaan', pekerjaanId, 'log_progres'));
    batch.set(logRef, {
      catatan: catatanTrim,
      progres,
      status: payload.status,
      authorUid: uid,
      authorNama: clampString(payload.authorNama || 'Anggota Tim', LIMITS.NAMA_MAX),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `pekerjaan/${pekerjaanId}/log_progres`);
  }
}

export async function deletePekerjaan(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'pekerjaan', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `pekerjaan/${id}`);
  }
}

// ---------------- Agency Settings ----------------

export async function saveAgencySettings(settings: Omit<AgencySettings, 'updatedAt' | 'updatedBy'>): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sesi pengguna tidak ditemukan.');
  try {
    await setDoc(doc(db, 'agency_settings', 'profile'), {
      workspaceId: WORKSPACE_ID,
      namaInstansiInduk: clampString(settings.namaInstansiInduk, 160),
      namaDinas: clampString(settings.namaDinas, 200),
      namaTim: clampString(settings.namaTim, 160),
      alamat: clampString(settings.alamat, 260),
      teleponEmail: clampString(settings.teleponEmail, 160),
      kota: clampString(settings.kota, 80),
      namaKepalaTim: clampString(settings.namaKepalaTim, 150),
      nipKepalaTim: clampString(settings.nipKepalaTim, 40),
      jabatanKepalaTim: clampString(settings.jabatanKepalaTim, 150),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'agency_settings/profile');
  }
}

// ---------------- Explicit User-Triggered Initial Data Templates ----------------

export const STANDARD_URUSAN_TEMPLATE: Array<{
  id: string;
  kode: string;
  nama: string;
  deskripsi: string;
  urutan: number;
}> = [
  {
    id: 'urusan-psu',
    kode: 'PSU',
    nama: 'Serah Terima PSU',
    deskripsi: 'Fasilitasi verifikasi administrasi dan teknis serah terima Prasarana, Sarana, dan Utilitas Umum perumahan dari pengembang ke pemerintah daerah.',
    urutan: 1,
  },
  {
    id: 'urusan-spm',
    kode: 'SPM',
    nama: 'Standar Pelayanan Minimal (SPM) Perumahan Rakyat',
    deskripsi: 'Perencanaan, monitoring, evaluasi, dan pelaporan capaian Standar Pelayanan Minimal bidang perumahan rakyat.',
    urutan: 2,
  },
  {
    id: 'urusan-rusun',
    kode: 'RSN',
    nama: 'Pembangunan Rumah Susun (Teknis)',
    deskripsi: 'Pengendalian teknis, pengawasan mutu, dan koordinasi pembangunan serta pemeliharaan rumah susun.',
    urutan: 3,
  },
  {
    id: 'urusan-p3srs',
    kode: 'P3S',
    nama: 'P3SRS',
    deskripsi: 'Pembinaan, fasilitasi pembentukan, dan pengesahan Perhimpunan Pemilik dan Penghuni Satuan Rumah Susun.',
    urutan: 4,
  },
  {
    id: 'urusan-pertelaan',
    kode: 'PRT',
    nama: 'Pertelaan',
    deskripsi: 'Pemeriksaan teknis dan administrasi permohonan pengesahan pertelaan satuan rumah susun beserta Nilai Perbandingan Proporsional.',
    urutan: 5,
  },
  {
    id: 'urusan-rtlh',
    kode: 'RTLH',
    nama: 'RTLH',
    deskripsi: 'Pendataan, verifikasi calon penerima, pendampingan teknis, dan monitoring penanganan Rumah Tidak Layak Huni.',
    urutan: 6,
  },
  {
    id: 'urusan-tpu',
    kode: 'TPU',
    nama: 'Penyediaan Lahan TPU',
    deskripsi: 'Koordinasi kewajiban penyediaan lahan Tempat Pemakaman Umum bagi pembangunan perumahan dan permukiman.',
    urutan: 7,
  },
  {
    id: 'urusan-saran-teknis',
    kode: 'SRT',
    nama: 'Saran Teknis Pembangunan Perumahan',
    deskripsi: 'Penelaahan siteplan, kelayakan teknis infrastruktur, dan penerbitan rekomendasi/saran teknis pembangunan perumahan.',
    urutan: 8,
  },
  {
    id: 'urusan-lainnya',
    kode: 'LNY',
    nama: 'Lainnya',
    deskripsi: 'Tugas kedinasan lainnya yang berkaitan dengan pengelolaan perumahan dan koordinasi lintas perangkat daerah.',
    urutan: 9,
  },
];

export const STANDARD_BERKAS_TEMPLATE: Array<{
  id: string;
  kode: string;
  nama: string;
  kategori: BerkasKategori;
  deskripsi: string;
  items: string[];
}> = [
  {
    id: 'berkas-psu-masuk',
    kode: 'KB-PSU',
    nama: 'Berkas Permohonan Serah Terima PSU',
    kategori: 'masuk',
    deskripsi: 'Kelengkapan dokumen permohonan penyerahan PSU dari pengembang.',
    items: [
      'Surat Permohonan Pengembang',
      'Akta Pendirian & NIB Perusahaan',
      'Siteplan yang Disahkan',
      'Daftar & Gambar As-Built PSU',
      'Sertifikat Tanah / Pelepasan Hak',
      'Berita Acara Cek Lapangan',
    ],
  },
  {
    id: 'berkas-pertelaan',
    kode: 'KB-PRT',
    nama: 'Berkas Permohonan Pertelaan & P3SRS',
    kategori: 'masuk',
    deskripsi: 'Dokumen administrasi pengesahan pertelaan serta pembentukan/pengurus P3SRS.',
    items: [
      'Surat Permohonan Pengesahan',
      'Gambar Pertelaan & Uraian Batas',
      'Perhitungan NPP',
      'AD/ART & Daftar Hadir Musyawarah',
      'SLF / PBG Bangunan Gedung',
    ],
  },
  {
    id: 'berkas-rtlh',
    kode: 'KB-RTLH',
    nama: 'Berkas Verifikasi RTLH & SPM',
    kategori: 'keduanya',
    deskripsi: 'Dokumen usulan, verifikasi faktual, dan pelaporan capaian RTLH maupun SPM.',
    items: [
      'Surat Usulan / Pengantar Kelurahan',
      'Fotokopi KTP & KK Calon Penerima',
      'Bukti Penguasaan Tanah',
      'Foto Kondisi Eksisting (0%)',
      'Formulir Verifikasi Teknis',
    ],
  },
  {
    id: 'berkas-saran-teknis',
    kode: 'KB-SRT',
    nama: 'Berkas Rekomendasi & Saran Teknis',
    kategori: 'keluar',
    deskripsi: 'Dokumen keluaran berupa kajian, nota dinas, dan surat rekomendasi teknis.',
    items: [
      'Nota Dinas Telaah Teknis',
      'Berita Acara Rapat Pembahasan',
      'Lampiran Peta / Sketsa Teknis',
      'Draft Surat Rekomendasi Kepala Dinas',
    ],
  },
  {
    id: 'berkas-tpu',
    kode: 'KB-TPU',
    nama: 'Berkas Kewajiban Lahan TPU',
    kategori: 'keduanya',
    deskripsi: 'Dokumen penyediaan lahan pemakaman umum atau berita acara kompensasi.',
    items: [
      'Surat Pernyataan Kesanggupan TPU',
      'Dokumen Alas Hak Lahan TPU',
      'Keterangan Rencana Tata Ruang',
      'Berita Acara Survey Lokasi TPU',
    ],
  },
  {
    id: 'berkas-umum',
    kode: 'KB-UM',
    nama: 'Surat Dinas Umum / Koordinasi',
    kategori: 'keduanya',
    deskripsi: 'Undangan rapat, surat tugas, pemberitahuan, dan koordinasi kedinasan umum.',
    items: [
      'Lembar Disposisi',
      'Lampiran Surat / Undangan',
      'Notulen / Laporan Hasil',
    ],
  },
];

export async function seedStandardUrusan(): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sesi pengguna tidak ditemukan.');
  try {
    const batch = writeBatch(db);
    for (const item of STANDARD_URUSAN_TEMPLATE) {
      batch.set(doc(db, 'urusan', item.id), {
        workspaceId: WORKSPACE_ID,
        kode: item.kode,
        nama: item.nama,
        deskripsi: item.deskripsi,
        aktif: true,
        urutan: item.urutan,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'urusan');
  }
}

export async function seedStandardBerkas(): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sesi pengguna tidak ditemukan.');
  try {
    const batch = writeBatch(db);
    for (const item of STANDARD_BERKAS_TEMPLATE) {
      batch.set(doc(db, 'klasifikasi_berkas', item.id), {
        workspaceId: WORKSPACE_ID,
        kode: item.kode,
        nama: item.nama,
        kategori: item.kategori,
        deskripsi: item.deskripsi,
        items: item.items,
        aktif: true,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'klasifikasi_berkas');
  }
}

export async function seedSelfAsTeamHead(displayName: string, email: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sesi pengguna tidak ditemukan.');
  const memberId = 'member-kepala-tim';
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'team_members', memberId), {
      workspaceId: WORKSPACE_ID,
      nama: clampString(displayName || 'Kepala Tim Perumahan', LIMITS.NAMA_MAX),
      jabatan: 'Kepala Tim Kerja Pengelolaan Perumahan',
      bidang: 'Pengelolaan Perumahan',
      role: 'kepala_tim',
      aktif: true,
      linkedUid: uid,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'team_members', memberId, 'private', 'contact'), {
      nip: '',
      email: clampString(email, LIMITS.EMAIL_MAX),
      telepon: '',
      linkedUid: uid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'team_members');
  }
}

export async function seedSampleOperationalHint(): Promise<{ today: string }> {
  return { today: todayISO() };
}
