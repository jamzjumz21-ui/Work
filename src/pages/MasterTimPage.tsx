import React, { useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  Plus,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import {
  approveAccessRequest,
  createTeamMember,
  deleteTeamMember,
  fetchMemberPrivateInfo,
  rejectAccessRequest,
  updateTeamMember,
  type TeamMemberInput,
} from '../lib/dataService';
import { parseReadableError } from '../lib/formatters';
import {
  LIMITS,
  ROLE_LABELS,
  type AccessRequest,
  type TeamMember,
  type TeamRole,
} from '../types/models';

interface MasterTimPageProps {
  isAdmin: boolean;
  currentUid: string;
  teamList: TeamMember[];
  accessRequests: AccessRequest[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
  modalOpenRequest: number;
}

const EMPTY_FORM: TeamMemberInput = {
  nama: '',
  jabatan: '',
  bidang: 'Pengelolaan Perumahan',
  role: 'anggota_tim',
  aktif: true,
  linkedUid: '',
  nip: '',
  email: '',
  telepon: '',
};

export function MasterTimPage({
  isAdmin,
  currentUid,
  teamList,
  accessRequests,
  loading,
  onRefresh,
  onNotify,
  modalOpenRequest,
}: MasterTimPageProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | 'aktif' | 'nonaktif'>('semua');
  const [tab, setTab] = useState<'anggota' | 'permohonan'>('anggota');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TeamMember | null>(null);
  const [form, setForm] = useState<TeamMemberInput>(EMPTY_FORM);
  const [loadingPrivate, setLoadingPrivate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<TeamMember | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Approval state
  const [approveTarget, setApproveTarget] = useState<AccessRequest | null>(null);
  const [approveMemberId, setApproveMemberId] = useState('');
  const [approveRole, setApproveRole] = useState<TeamRole>('anggota_tim');
  const [approving, setApproving] = useState(false);

  React.useEffect(() => {
    if (modalOpenRequest > 0 && isAdmin) {
      setEditing(null);
      setForm(EMPTY_FORM);
      setFormError(null);
      setModalOpen(true);
    }
  }, [modalOpenRequest, isAdmin]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teamList.filter((m) => {
      if (statusFilter === 'aktif' && !m.aktif) return false;
      if (statusFilter === 'nonaktif' && m.aktif) return false;
      if (!q) return true;
      return (
        m.nama.toLowerCase().includes(q) ||
        m.jabatan.toLowerCase().includes(q) ||
        m.bidang.toLowerCase().includes(q)
      );
    });
  }, [search, statusFilter, teamList]);

  const pendingRequests = useMemo(
    () => accessRequests.filter((r) => r.status === 'pending'),
    [accessRequests],
  );

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = async (member: TeamMember) => {
    setEditing(member);
    setFormError(null);
    setForm({
      nama: member.nama,
      jabatan: member.jabatan,
      bidang: member.bidang,
      role: member.role,
      aktif: member.aktif,
      linkedUid: member.linkedUid,
      nip: '',
      email: '',
      telepon: '',
    });
    setModalOpen(true);

    if (isAdmin || member.linkedUid === currentUid) {
      setLoadingPrivate(true);
      try {
        const priv = await fetchMemberPrivateInfo(member.id);
        if (priv) {
          setForm((prev) => ({
            ...prev,
            nip: priv.nip || '',
            email: priv.email || '',
            telepon: priv.telepon || '',
          }));
        }
      } catch {
        // Ignore if private contact record doesn't exist yet
      } finally {
        setLoadingPrivate(false);
      }
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nama.trim() || !form.jabatan.trim()) {
      setFormError('Nama lengkap dan jabatan wajib diisi.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await updateTeamMember(editing.id, form);
        onNotify('success', `Data anggota "${form.nama}" berhasil diperbarui.`);
      } else {
        await createTeamMember(form);
        onNotify('success', `Anggota tim "${form.nama}" berhasil ditambahkan.`);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setFormError(parseReadableError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteTeamMember(deleteTarget.id);
      onNotify('success', `Anggota "${deleteTarget.nama}" berhasil dihapus.`);
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      onNotify('error', parseReadableError(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleApproveSubmit = async () => {
    if (!approveTarget) return;
    setApproving(true);
    try {
      await approveAccessRequest(approveTarget, approveMemberId, approveRole);
      onNotify('success', `Akses untuk "${approveTarget.nama}" telah disetujui.`);
      setApproveTarget(null);
      await onRefresh();
    } catch (err) {
      onNotify('error', parseReadableError(err));
    } finally {
      setApproving(false);
    }
  };

  const handleReject = async (req: AccessRequest) => {
    try {
      await rejectAccessRequest(req.uid);
      onNotify('success', `Permohonan "${req.nama}" ditolak.`);
      await onRefresh();
    } catch (err) {
      onNotify('error', parseReadableError(err));
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation tabs & toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setTab('anggota')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'anggota'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Daftar Anggota ({teamList.length})
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setTab('permohonan')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'permohonan'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Permohonan Akses ({pendingRequests.length})
            </button>
          )}
        </div>

        {tab === 'anggota' && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama atau jabatan..."
                className="w-full sm:w-64 pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-teal-700 focus:ring-1 focus:ring-teal-700"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'semua' | 'aktif' | 'nonaktif')}
              aria-label="Filter status anggota"
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-teal-700 focus:ring-1 focus:ring-teal-700"
            >
              <option value="semua">Semua Status</option>
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </select>
          </div>
        )}
      </div>

      {/* Table view: Anggota Tim */}
      {tab === 'anggota' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-sm font-medium text-slate-900 mb-1">
                {teamList.length === 0 ? 'Belum ada data anggota tim' : 'Tidak ada hasil pencarian'}
              </p>
              <p className="text-xs text-slate-500 mb-5">
                {teamList.length === 0
                  ? 'Tambahkan kepala tim dan anggota di bawah koordinasi Anda untuk mulai menugaskan pekerjaan.'
                  : 'Coba ubah kata kunci pencarian atau filter status.'}
              </p>
              {isAdmin && teamList.length === 0 && (
                <button
                  type="button"
                  onClick={openCreate}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  Tambah Anggota Pertama
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                    <th className="py-3 px-5">Nama Anggota</th>
                    <th className="py-3 px-4">Jabatan &amp; Bidang</th>
                    <th className="py-3 px-4">Peran</th>
                    <th className="py-3 px-4">Akun &amp; Status</th>
                    {isAdmin && <th className="py-3 px-5 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((member) => (
                    <tr key={member.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-5 font-medium text-slate-900 whitespace-nowrap">
                        {member.nama}
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-slate-800">{member.jabatan}</p>
                        <p className="text-xs text-slate-500">{member.bidang || '—'}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {ROLE_LABELS[member.role]}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <span className={member.aktif ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                          {member.aktif ? 'Aktif' : 'Nonaktif'}
                        </span>
                        <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
                        <span className="text-slate-500">
                          {member.linkedUid ? 'Akun terhubung' : 'Belum terhubung'}
                        </span>
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(member)}
                              className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-md transition-colors"
                              aria-label={`Edit ${member.nama}`}
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(member)}
                              className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors"
                              aria-label={`Hapus ${member.nama}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab: Permohonan Akses */}
      {tab === 'permohonan' && isAdmin && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          {accessRequests.length === 0 ? (
            <div className="p-12 text-center">
              <UserCheck className="w-8 h-8 text-slate-300 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-900 mb-1">
                Tidak ada permohonan akses
              </p>
              <p className="text-xs text-slate-500">
                Saat anggota tim baru login menggunakan akun Google mereka, permohonan akses
                akan muncul di daftar ini untuk Anda setujui.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                    <th className="py-3 px-5">Nama &amp; Email</th>
                    <th className="py-3 px-4">Keterangan</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Tindakan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {accessRequests.map((req) => (
                    <tr key={req.uid} className="hover:bg-slate-50">
                      <td className="py-3 px-5">
                        <p className="font-medium text-slate-900">{req.nama}</p>
                        <p className="text-xs text-slate-500">{req.email}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 max-w-xs">
                        {req.catatan || '—'}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <span
                          className={
                            req.status === 'approved'
                              ? 'text-emerald-700 font-medium'
                              : req.status === 'rejected'
                                ? 'text-red-700 font-medium'
                                : 'text-amber-700 font-medium'
                          }
                        >
                          {req.status === 'approved'
                            ? 'Disetujui'
                            : req.status === 'rejected'
                              ? 'Ditolak'
                              : 'Menunggu'}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        {req.status === 'pending' && (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setApproveTarget(req);
                                setApproveMemberId('');
                                setApproveRole('anggota_tim');
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 whitespace-nowrap"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Setujui
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReject(req)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-md hover:bg-red-50 whitespace-nowrap"
                            >
                              <X className="w-3.5 h-3.5" />
                              Tolak
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        title={editing ? 'Edit Anggota Tim' : 'Tambah Anggota Tim'}
        subtitle="Data kepegawaian (NIP, email, telepon) disimpan terisolasi untuk privasi tim."
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              form="form-team-member"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Anggota'}
            </button>
          </>
        }
      >
        <form id="form-team-member" onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-md border border-red-200 bg-red-50 text-xs text-red-800">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="tm-nama" className="block text-xs font-medium text-slate-700 mb-1">
                Nama Lengkap &amp; Gelar <span className="text-red-600">*</span>
              </label>
              <input
                id="tm-nama"
                type="text"
                required
                maxLength={LIMITS.NAMA_MAX}
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                placeholder="Contoh: Ir. Hendra Wijaya, M.T."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:border-teal-700 focus:ring-1 focus:ring-teal-700"
              />
            </div>

            <div>
              <label htmlFor="tm-jabatan" className="block text-xs font-medium text-slate-700 mb-1">
                Jabatan <span className="text-red-600">*</span>
              </label>
              <input
                id="tm-jabatan"
                type="text"
                required
                maxLength={LIMITS.JABATAN_MAX}
                value={form.jabatan}
                onChange={(e) => setForm({ ...form, jabatan: e.target.value })}
                placeholder="Penelaah Teknis PSU"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:border-teal-700 focus:ring-1 focus:ring-teal-700"
              />
            </div>

            <div>
              <label htmlFor="tm-bidang" className="block text-xs font-medium text-slate-700 mb-1">
                Sub-Bidang / Unit
              </label>
              <input
                id="tm-bidang"
                type="text"
                maxLength={LIMITS.BIDANG_MAX}
                value={form.bidang}
                onChange={(e) => setForm({ ...form, bidang: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:border-teal-700 focus:ring-1 focus:ring-teal-700"
              />
            </div>

            <div>
              <label htmlFor="tm-role" className="block text-xs font-medium text-slate-700 mb-1">
                Peran dalam Tim
              </label>
              <select
                id="tm-role"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as TeamRole })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:border-teal-700 focus:ring-1 focus:ring-teal-700"
              >
                <option value="anggota_tim">Anggota Tim</option>
                <option value="kepala_tim">Kepala Tim</option>
              </select>
            </div>

            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.aktif}
                  onChange={(e) => setForm({ ...form, aktif: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
                Status aktif bertugas
              </label>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-4">
            <p className="text-xs font-medium text-slate-500">
              Data Kontak &amp; Kepegawaian (Privat){loadingPrivate ? ' — memuat...' : ''}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="tm-nip" className="block text-xs font-medium text-slate-700 mb-1">
                  NIP / ID Pegawai
                </label>
                <input
                  id="tm-nip"
                  type="text"
                  maxLength={LIMITS.NIP_MAX}
                  value={form.nip}
                  onChange={(e) => setForm({ ...form, nip: e.target.value })}
                  placeholder="19850101 201001 1 002"
                  className="w-full px-3 py-2 font-mono text-sm border border-slate-300 rounded-md focus:border-teal-700 focus:ring-1 focus:ring-teal-700"
                />
              </div>

              <div>
                <label htmlFor="tm-telp" className="block text-xs font-medium text-slate-700 mb-1">
                  No. Telepon / WhatsApp
                </label>
                <input
                  id="tm-telp"
                  type="text"
                  maxLength={LIMITS.TELEPON_MAX}
                  value={form.telepon}
                  onChange={(e) => setForm({ ...form, telepon: e.target.value })}
                  placeholder="0812xxxxxxxx"
                  className="w-full px-3 py-2 font-mono text-sm border border-slate-300 rounded-md focus:border-teal-700 focus:ring-1 focus:ring-teal-700"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="tm-email" className="block text-xs font-medium text-slate-700 mb-1">
                  Email Kedinasan / Google
                </label>
                <input
                  id="tm-email"
                  type="email"
                  maxLength={LIMITS.EMAIL_MAX}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="nama@dinas.go.id"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:border-teal-700 focus:ring-1 focus:ring-teal-700"
                />
              </div>
            </div>
          </div>
        </form>
      </Modal>

      {/* Approve Access Modal */}
      <Modal
        open={Boolean(approveTarget)}
        title="Setujui Akses Anggota Tim"
        subtitle={approveTarget ? `${approveTarget.nama} · ${approveTarget.email}` : ''}
        onClose={() => setApproveTarget(null)}
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setApproveTarget(null)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleApproveSubmit}
              disabled={approving}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-60"
            >
              {approving ? 'Menyetujui...' : 'Setujui & Hubungkan'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="app-member" className="block text-xs font-medium text-slate-700 mb-1">
              Tautkan ke Data Master Tim (opsional)
            </label>
            <select
              id="app-member"
              value={approveMemberId}
              onChange={(e) => setApproveMemberId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            >
              <option value="">— Tanpa menautkan dulu —</option>
              {teamList.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nama} ({m.jabatan})
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-500 mt-1">
              Menautkan akun memungkinkan anggota memperbarui progres pekerjaan yang di-assign kepada mereka.
            </p>
          </div>
          <div>
            <label htmlFor="app-role" className="block text-xs font-medium text-slate-700 mb-1">
              Hak Akses
            </label>
            <select
              id="app-role"
              value={approveRole}
              onChange={(e) => setApproveRole(e.target.value as TeamRole)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            >
              <option value="anggota_tim">Anggota Tim</option>
              <option value="kepala_tim">Kepala Tim</option>
            </select>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Anggota Tim"
        description={`Yakin ingin menghapus "${deleteTarget?.nama}" dari Master Data Tim? Data kontak terkait juga akan dihapus.`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
