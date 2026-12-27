import React, { useMemo, useState } from 'react';
import {
  Activity,
  Edit3,
  LayoutGrid,
  List,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import {
  createPekerjaan,
  deletePekerjaan,
  fetchLogProgres,
  updatePekerjaanFull,
  updatePekerjaanProgressWithLog,
  type PekerjaanInput,
} from '../lib/dataService';
import {
  daysUntil,
  formatTanggalPendek,
  getPekerjaanStatusTone,
  getPrioritasTone,
  parseReadableError,
  todayISO,
} from '../lib/formatters';
import {
  LIMITS,
  PEKERJAAN_PRIORITAS_LABELS,
  PEKERJAAN_STATUS_LABELS,
  type LogProgres,
  type MasterUrusan,
  type Pekerjaan,
  type PekerjaanPrioritas,
  type PekerjaanStatus,
  type SuratBerkas,
  type TeamMember,
} from '../types/models';

interface ProgresPekerjaanPageProps {
  isAdmin: boolean;
  currentUid: string;
  currentUserName: string;
  pekerjaanList: Pekerjaan[];
  urusanList: MasterUrusan[];
  teamList: TeamMember[];
  suratList: SuratBerkas[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
  modalOpenRequest: number;
}

const KANBAN_STATUSES: PekerjaanStatus[] = [
  'belum_mulai',
  'berjalan',
  'review',
  'tertunda',
  'selesai',
];

export function ProgresPekerjaanPage({
  isAdmin,
  currentUid,
  currentUserName,
  pekerjaanList,
  urusanList,
  teamList,
  suratList,
  loading,
  onRefresh,
  onNotify,
  modalOpenRequest,
}: ProgresPekerjaanPageProps) {
  const [viewMode, setViewMode] = useState<'tabel' | 'papan'>('tabel');
  const [search, setSearch] = useState('');
  const [urusanFilter, setUrusanFilter] = useState('semua');
  const [picFilter, setPicFilter] = useState('semua');
  const [statusFilter, setStatusFilter] = useState<'semua' | PekerjaanStatus>('semua');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Pekerjaan | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [progressTarget, setProgressTarget] = useState<Pekerjaan | null>(null);
  const [progStatus, setProgStatus] = useState<PekerjaanStatus>('berjalan');
  const [progValue, setProgValue] = useState(0);
  const [progNote, setProgNote] = useState('');
  const [logs, setLogs] = useState<LogProgres[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [savingProg, setSavingProg] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Pekerjaan | null>(null);
  const [deleting, setDeleting] = useState(false);

  const makeEmptyForm = React.useCallback((): PekerjaanInput => {
    const activeMembers = teamList.filter((t) => t.aktif);
    const firstMember = activeMembers[0] ?? teamList[0];
    return {
      kode: `PKJ-${new Date().getFullYear()}-${String(pekerjaanList.length + 1).padStart(3, '0')}`,
      judul: '',
      urusanId: urusanList[0]?.id ?? '',
      suratId: '',
      picMemberId: firstMember?.id ?? '',
      picUid: firstMember?.linkedUid ?? '',
      lokasi: '',
      deskripsi: '',
      prioritas: 'sedang',
      status: 'belum_mulai',
      progres: 0,
      tanggalMulai: todayISO(),
      tenggat: todayISO(),
      catatan: '',
    };
  }, [pekerjaanList.length, teamList, urusanList]);

  const [form, setForm] = useState<PekerjaanInput>(makeEmptyForm);

  React.useEffect(() => {
    if (modalOpenRequest > 0 && isAdmin) {
      setEditing(null);
      setForm(makeEmptyForm());
      setFormError(null);
      setFormOpen(true);
    }
  }, [isAdmin, makeEmptyForm, modalOpenRequest]);

  const urusanMap = useMemo(() => new Map(urusanList.map((u) => [u.id, u])), [urusanList]);
  const teamMap = useMemo(() => new Map(teamList.map((t) => [t.id, t])), [teamList]);
  const suratMap = useMemo(() => new Map(suratList.map((s) => [s.id, s])), [suratList]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pekerjaanList.filter((p) => {
      if (urusanFilter !== 'semua' && p.urusanId !== urusanFilter) return false;
      if (picFilter !== 'semua' && p.picMemberId !== picFilter) return false;
      if (statusFilter !== 'semua' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.kode.toLowerCase().includes(q) ||
        p.judul.toLowerCase().includes(q) ||
        p.lokasi.toLowerCase().includes(q) ||
        (teamMap.get(p.picMemberId)?.nama.toLowerCase().includes(q) ?? false)
      );
    });
  }, [pekerjaanList, picFilter, search, statusFilter, teamMap, urusanFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(makeEmptyForm());
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (item: Pekerjaan) => {
    setEditing(item);
    setForm({
      kode: item.kode,
      judul: item.judul,
      urusanId: item.urusanId,
      suratId: item.suratId,
      picMemberId: item.picMemberId,
      picUid: item.picUid,
      lokasi: item.lokasi,
      deskripsi: item.deskripsi,
      prioritas: item.prioritas,
      status: item.status,
      progres: item.progres,
      tanggalMulai: item.tanggalMulai,
      tenggat: item.tenggat,
      catatan: item.catatan,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openProgress = async (item: Pekerjaan) => {
    setProgressTarget(item);
    setProgStatus(item.status);
    setProgValue(item.progres);
    setProgNote('');
    setLogs([]);
    setLoadingLogs(true);
    try {
      const history = await fetchLogProgres(item.id);
      setLogs(history);
    } catch {
      setLogs([]);
    } finally {
      setLoadingLogs(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.urusanId || !form.picMemberId) {
      setFormError('Master Urusan dan Penanggung Jawab (PIC) wajib dipilih.');
      return;
    }
    if (!form.judul.trim()) {
      setFormError('Judul pekerjaan wajib diisi.');
      return;
    }
    const member = teamMap.get(form.picMemberId);
    const payload: PekerjaanInput = {
      ...form,
      picUid: member?.linkedUid || '',
      progres: form.status === 'selesai' ? 100 : form.progres,
    };

    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await updatePekerjaanFull(editing.id, payload);
        onNotify('success', `Pekerjaan "${form.judul}" berhasil diperbarui.`);
      } else {
        await createPekerjaan(payload);
        onNotify('success', `Pekerjaan "${form.judul}" berhasil ditugaskan.`);
      }
      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      setFormError(parseReadableError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProgress = async () => {
    if (!progressTarget) return;
    setSavingProg(true);
    try {
      await updatePekerjaanProgressWithLog(progressTarget.id, {
        status: progStatus,
        progres: progStatus === 'selesai' ? 100 : progValue,
        catatan: progNote || `Pembaruan status ke ${PEKERJAAN_STATUS_LABELS[progStatus]}`,
        authorNama: currentUserName,
      });
      onNotify('success', `Progres "${progressTarget.judul}" berhasil dicatat.`);
      setProgressTarget(null);
      await onRefresh();
    } catch (err) {
      onNotify('error', parseReadableError(err));
    } finally {
      setSavingProg(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deletePekerjaan(deleteTarget.id);
      onNotify('success', `Pekerjaan "${deleteTarget.judul}" berhasil dihapus.`);
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      onNotify('error', parseReadableError(err));
    } finally {
      setDeleting(false);
    }
  };

  const canUpdateProgress =
    progressTarget &&
    (isAdmin || (progressTarget.status !== 'selesai' && progressTarget.picUid === currentUid));

  return (
    <div className="space-y-5">
      {(urusanList.length === 0 || teamList.length === 0) && isAdmin && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
          Pastikan <strong>Master Urusan</strong> dan <strong>Master Tim</strong> sudah terisi
          sebelum menugaskan pekerjaan baru.
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setViewMode('tabel')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'tabel'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            Tabel
          </button>
          <button
            type="button"
            onClick={() => setViewMode('papan')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'papan'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Papan Status
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari pekerjaan, lokasi, PIC..."
              className="w-full sm:w-56 pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
            />
          </div>
          <select
            value={urusanFilter}
            onChange={(e) => setUrusanFilter(e.target.value)}
            aria-label="Filter urusan"
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md max-w-[180px]"
          >
            <option value="semua">Semua Urusan</option>
            {urusanList.map((u) => (
              <option key={u.id} value={u.id}>{u.kode} — {u.nama}</option>
            ))}
          </select>
          <select
            value={picFilter}
            onChange={(e) => setPicFilter(e.target.value)}
            aria-label="Filter penanggung jawab"
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md max-w-[180px]"
          >
            <option value="semua">Semua PIC</option>
            {teamList.map((t) => (
              <option key={t.id} value={t.id}>{t.nama}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'semua' | PekerjaanStatus)}
            aria-label="Filter status pekerjaan"
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
          >
            <option value="semua">Semua Status</option>
            {KANBAN_STATUSES.map((st) => (
              <option key={st} value={st}>{PEKERJAAN_STATUS_LABELS[st]}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 bg-slate-100 rounded animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
          <p className="text-sm font-medium text-slate-900 mb-1">
            {pekerjaanList.length === 0
              ? 'Belum ada pekerjaan yang ditugaskan'
              : 'Tidak ada pekerjaan sesuai filter'}
          </p>
          <p className="text-xs text-slate-500 mb-5">
            Tambahkan pekerjaan, tentukan penanggung jawab (PIC), dan kaitkan dengan berkas surat terkait.
          </p>
          {isAdmin && pekerjaanList.length === 0 && urusanList.length > 0 && teamList.length > 0 && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Buat Penugasan Pertama
            </button>
          )}
        </div>
      ) : viewMode === 'tabel' ? (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4">Kode &amp; Pekerjaan</th>
                  <th className="py-3 px-3">PIC / Urusan</th>
                  <th className="py-3 px-3">Progres</th>
                  <th className="py-3 px-3">Status / Prioritas</th>
                  <th className="py-3 px-3 text-right">Tenggat</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((p) => {
                  const statusTone = getPekerjaanStatusTone(p.status);
                  const prioTone = getPrioritasTone(p.prioritas);
                  const pic = teamMap.get(p.picMemberId);
                  const urusan = urusanMap.get(p.urusanId);
                  const linkedSurat = p.suratId ? suratMap.get(p.suratId) : null;
                  const diff = daysUntil(p.tenggat);
                  const overdue = p.status !== 'selesai' && diff !== null && diff < 0;

                  return (
                    <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 max-w-sm align-top">
                        <p className="font-mono text-[11px] text-slate-500">{p.kode}</p>
                        <p className="font-medium text-slate-900 mt-0.5 line-clamp-2">{p.judul}</p>
                        {linkedSurat && (
                          <p className="text-[11px] text-teal-700 mt-0.5 truncate">
                            Surat: {linkedSurat.nomorSurat}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top text-xs">
                        <p className="font-medium text-slate-800">{pic?.nama || '—'}</p>
                        <p className="text-slate-500 mt-0.5">{urusan?.kode || '—'}</p>
                      </td>
                      <td className="py-3 px-3 align-top w-36">
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-600 mb-1">
                          <span>Capaian</span>
                          <span>{p.progres}%</span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${statusTone.bar}`}
                            style={{ width: `${p.progres}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top text-xs whitespace-nowrap">
                        <p className={`font-medium ${statusTone.text}`}>{statusTone.label}</p>
                        <p className={`text-[11px] mt-0.5 ${prioTone.text}`}>
                          Prioritas {prioTone.label}
                        </p>
                      </td>
                      <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                        <p
                          className={`font-mono text-xs tabular-nums ${
                            overdue ? 'text-red-700 font-semibold' : 'text-slate-700'
                          }`}
                        >
                          {formatTanggalPendek(p.tenggat)}
                        </p>
                        {overdue && (
                          <p className="text-[11px] text-red-700">Terlambat {Math.abs(diff!)} hr</p>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openProgress(p)}
                            className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-md"
                            aria-label={`Perbarui progres ${p.judul}`}
                          >
                            <Activity className="w-4 h-4" />
                          </button>
                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(p)}
                                className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-md"
                                aria-label={`Edit ${p.judul}`}
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(p)}
                                className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md"
                                aria-label={`Hapus ${p.judul}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Compact Kanban Board */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4 items-start">
          {KANBAN_STATUSES.map((colStatus) => {
            const items = filtered.filter((p) => p.status === colStatus);
            const tone = getPekerjaanStatusTone(colStatus);
            return (
              <div key={colStatus} className="bg-slate-100/80 border border-slate-200 rounded-lg p-3 min-h-[240px]">
                <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-slate-200">
                  <h3 className={`text-xs font-semibold ${tone.text}`}>{tone.label}</h3>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">{items.length}</span>
                </div>
                <div className="space-y-2.5">
                  {items.map((p) => {
                    const pic = teamMap.get(p.picMemberId);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => openProgress(p)}
                        className="w-full text-left bg-white border border-slate-200 rounded-md p-3 hover:border-teal-600 transition-colors"
                      >
                        <p className="font-mono text-[10px] text-slate-400">{p.kode}</p>
                        <p className="text-xs font-medium text-slate-900 mt-0.5 line-clamp-2 leading-snug">
                          {p.judul}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1.5 truncate">
                          {pic?.nama || 'PIC'} · {formatTanggalPendek(p.tenggat)}
                        </p>
                        <div className="mt-2 flex items-center gap-2">
                          <div className="flex-1 h-1 bg-slate-100 rounded-full overflow-hidden">
                            <div className={`h-full ${tone.bar}`} style={{ width: `${p.progres}%` }} />
                          </div>
                          <span className="font-mono text-[10px] text-slate-500 tabular-nums">{p.progres}%</span>
                        </div>
                      </button>
                    );
                  })}
                  {items.length === 0 && (
                    <p className="text-[11px] text-slate-400 text-center py-6">Kosong</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        title={editing ? 'Edit Penugasan Pekerjaan' : 'Tambah Pekerjaan Baru'}
        subtitle="Tetapkan penanggung jawab (PIC) dan kaitkan dengan berkas administrasi surat jika relevan."
        onClose={() => setFormOpen(false)}
        size="xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              form="form-pekerjaan"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Penugasan'}
            </button>
          </>
        }
      >
        <form id="form-pekerjaan" onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-md border border-red-200 bg-red-50 text-xs text-red-800">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="pk-kode" className="block text-xs font-medium text-slate-700 mb-1">
                Kode Pekerjaan <span className="text-red-600">*</span>
              </label>
              <input
                id="pk-kode"
                type="text"
                required
                maxLength={LIMITS.PKJ_KODE_MAX}
                value={form.kode}
                onChange={(e) => setForm({ ...form, kode: e.target.value })}
                className="w-full px-3 py-2 font-mono text-sm border border-slate-300 rounded-md uppercase"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="pk-judul" className="block text-xs font-medium text-slate-700 mb-1">
                Judul Pekerjaan <span className="text-red-600">*</span>
              </label>
              <input
                id="pk-judul"
                type="text"
                required
                maxLength={LIMITS.PKJ_JUDUL_MAX}
                value={form.judul}
                onChange={(e) => setForm({ ...form, judul: e.target.value })}
                placeholder="Verifikasi Lapangan PSU Perumahan Griya Asri"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pk-urusan" className="block text-xs font-medium text-slate-700 mb-1">
                Master Urusan <span className="text-red-600">*</span>
              </label>
              <select
                id="pk-urusan"
                required
                value={form.urusanId}
                onChange={(e) => setForm({ ...form, urusanId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              >
                <option value="">— Pilih Urusan —</option>
                {urusanList.map((u) => (
                  <option key={u.id} value={u.id}>{u.kode} — {u.nama}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pk-pic" className="block text-xs font-medium text-slate-700 mb-1">
                Penanggung Jawab (PIC) <span className="text-red-600">*</span>
              </label>
              <select
                id="pk-pic"
                required
                value={form.picMemberId}
                onChange={(e) => setForm({ ...form, picMemberId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              >
                <option value="">— Pilih Anggota Tim —</option>
                {teamList.filter((t) => t.aktif).map((m) => (
                  <option key={m.id} value={m.id}>{m.nama} ({m.jabatan})</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pk-surat" className="block text-xs font-medium text-slate-700 mb-1">
                Kaitkan Berkas Surat (Opsional)
              </label>
              <select
                id="pk-surat"
                value={form.suratId}
                onChange={(e) => setForm({ ...form, suratId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              >
                <option value="">— Tanpa tautan surat —</option>
                {suratList.map((s) => (
                  <option key={s.id} value={s.id}>
                    [{s.jenis === 'masuk' ? 'SM' : 'SK'}] {s.nomorSurat} — {s.perihal.slice(0, 48)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pk-lokasi" className="block text-xs font-medium text-slate-700 mb-1">
                Lokasi / Objek Kegiatan
              </label>
              <input
                id="pk-lokasi"
                type="text"
                maxLength={LIMITS.PKJ_LOKASI_MAX}
                value={form.lokasi}
                onChange={(e) => setForm({ ...form, lokasi: e.target.value })}
                placeholder="Kecamatan / Nama Perumahan / Rusun"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label htmlFor="pk-prio" className="block text-xs font-medium text-slate-700 mb-1">
                Prioritas
              </label>
              <select
                id="pk-prio"
                value={form.prioritas}
                onChange={(e) => setForm({ ...form, prioritas: e.target.value as PekerjaanPrioritas })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              >
                {(Object.keys(PEKERJAAN_PRIORITAS_LABELS) as PekerjaanPrioritas[]).map((pr) => (
                  <option key={pr} value={pr}>{PEKERJAAN_PRIORITAS_LABELS[pr]}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pk-status" className="block text-xs font-medium text-slate-700 mb-1">
                Status
              </label>
              <select
                id="pk-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as PekerjaanStatus })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              >
                {KANBAN_STATUSES.map((st) => (
                  <option key={st} value={st}>{PEKERJAAN_STATUS_LABELS[st]}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pk-mulai" className="block text-xs font-medium text-slate-700 mb-1">
                Tanggal Mulai
              </label>
              <input
                id="pk-mulai"
                type="date"
                required
                value={form.tanggalMulai}
                onChange={(e) => setForm({ ...form, tanggalMulai: e.target.value })}
                className="w-full px-3 py-2 font-mono text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label htmlFor="pk-tenggat" className="block text-xs font-medium text-slate-700 mb-1">
                Tenggat Waktu
              </label>
              <input
                id="pk-tenggat"
                type="date"
                required
                value={form.tenggat}
                onChange={(e) => setForm({ ...form, tenggat: e.target.value })}
                className="w-full px-3 py-2 font-mono text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pk-progres" className="flex justify-between text-xs font-medium text-slate-700 mb-1">
              <span>Persentase Progres Awal</span>
              <span className="font-mono tabular-nums">{form.progres}%</span>
            </label>
            <input
              id="pk-progres"
              type="range"
              min={0}
              max={100}
              step={5}
              value={form.progres}
              onChange={(e) => setForm({ ...form, progres: Number(e.target.value) })}
              className="w-full accent-teal-700"
            />
          </div>

          <div>
            <label htmlFor="pk-desk" className="block text-xs font-medium text-slate-700 mb-1">
              Uraian Tugas / Target Output
            </label>
            <textarea
              id="pk-desk"
              rows={3}
              maxLength={LIMITS.PKJ_DESK_MAX}
              value={form.deskripsi}
              onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
        </form>
      </Modal>

      {/* Progress Update & Log History Modal */}
      <Modal
        open={Boolean(progressTarget)}
        title={progressTarget ? progressTarget.judul : ''}
        subtitle={
          progressTarget
            ? `${progressTarget.kode} · PIC: ${teamMap.get(progressTarget.picMemberId)?.nama ?? '—'} · Tenggat ${formatTanggalPendek(progressTarget.tenggat)}`
            : ''
        }
        onClose={() => setProgressTarget(null)}
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setProgressTarget(null)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Tutup
            </button>
            {canUpdateProgress && (
              <button
                type="button"
                onClick={handleSaveProgress}
                disabled={savingProg}
                className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-60"
              >
                {savingProg ? 'Menyimpan...' : 'Simpan Pembaruan'}
              </button>
            )}
          </>
        }
      >
        {progressTarget && (
          <div className="space-y-5">
            <div className="text-xs text-slate-600 space-y-1">
              <p>
                <span className="font-medium text-slate-800">Urusan: </span>
                {urusanMap.get(progressTarget.urusanId)?.nama ?? '—'}
              </p>
              {progressTarget.lokasi && (
                <p>
                  <span className="font-medium text-slate-800">Lokasi: </span>
                  {progressTarget.lokasi}
                </p>
              )}
              {progressTarget.suratId && suratMap.get(progressTarget.suratId) && (
                <p>
                  <span className="font-medium text-slate-800">Berkas Terkait: </span>
                  {suratMap.get(progressTarget.suratId)?.nomorSurat} — {suratMap.get(progressTarget.suratId)?.perihal}
                </p>
              )}
              {progressTarget.deskripsi && (
                <p className="pt-2 text-slate-700 leading-relaxed">{progressTarget.deskripsi}</p>
              )}
            </div>

            {canUpdateProgress && (
              <div className="pt-4 border-t border-slate-200 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="pg-status" className="block text-xs font-medium text-slate-700 mb-1">
                      Status Terkini
                    </label>
                    <select
                      id="pg-status"
                      value={progStatus}
                      onChange={(e) => {
                        const next = e.target.value as PekerjaanStatus;
                        setProgStatus(next);
                        if (next === 'selesai') setProgValue(100);
                      }}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    >
                      {KANBAN_STATUSES
                        .filter((st) => isAdmin || st !== 'selesai')
                        .map((st) => (
                          <option key={st} value={st}>{PEKERJAAN_STATUS_LABELS[st]}</option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="pg-range" className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                      <span>Persentase Capaian</span>
                      <span className="font-mono tabular-nums">{progValue}%</span>
                    </label>
                    <input
                      id="pg-range"
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={progValue}
                      onChange={(e) => setProgValue(Number(e.target.value))}
                      className="w-full mt-2 accent-teal-700"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="pg-note" className="block text-xs font-medium text-slate-700 mb-1">
                    Catatan Tindak Lanjut / Kendala
                  </label>
                  <textarea
                    id="pg-note"
                    rows={3}
                    maxLength={LIMITS.LOG_CATATAN_MAX}
                    value={progNote}
                    onChange={(e) => setProgNote(e.target.value)}
                    placeholder="Contoh: Survei lapangan tahap 1 selesai, menunggu kelengkapan gambar as-built..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-slate-200">
              <h4 className="text-xs font-semibold text-slate-700 mb-3">
                Riwayat Pembaruan Progres
              </h4>
              {loadingLogs ? (
                <p className="text-xs text-slate-400">Memuat riwayat...</p>
              ) : logs.length === 0 ? (
                <p className="text-xs text-slate-400 italic">Belum ada riwayat pembaruan.</p>
              ) : (
                <ul className="space-y-2.5 max-h-56 overflow-y-auto">
                  {logs.map((lg) => {
                    const tone = getPekerjaanStatusTone(lg.status);
                    return (
                      <li key={lg.id} className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-medium text-slate-900">{lg.authorNama}</span>
                          <span className={`font-mono tabular-nums ${tone.text}`}>
                            {tone.label} · {lg.progres}%
                          </span>
                        </div>
                        <p className="text-slate-600 leading-relaxed">{lg.catatan}</p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Pekerjaan"
        description={`Yakin ingin menghapus pekerjaan "${deleteTarget?.judul}"?`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
