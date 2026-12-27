import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Edit3,
  Eye,
  Plus,
  Search,
  Square,
  Trash2,
} from 'lucide-react';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import {
  createSurat,
  deleteSurat,
  updateSuratFull,
  updateSuratMonitoring,
  type SuratInput,
} from '../lib/dataService';
import {
  formatTanggalPendek,
  getSuratSifatTone,
  getSuratStatusTone,
  parseReadableError,
  todayISO,
} from '../lib/formatters';
import {
  LIMITS,
  SURAT_SIFAT_LABELS,
  SURAT_STATUS_LABELS,
  type MasterBerkas,
  type MasterUrusan,
  type Pekerjaan,
  type SuratBerkas,
  type SuratJenis,
  type SuratSifat,
  type SuratStatus,
  type TeamMember,
} from '../types/models';

interface AdministrasiSuratPageProps {
  isAdmin: boolean;
  currentUid: string;
  suratList: SuratBerkas[];
  urusanList: MasterUrusan[];
  berkasList: MasterBerkas[];
  teamList: TeamMember[];
  pekerjaanList: Pekerjaan[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
  modalOpenRequest: number;
}

export function AdministrasiSuratPage({
  isAdmin,
  currentUid,
  suratList,
  urusanList,
  berkasList,
  teamList,
  pekerjaanList,
  loading,
  onRefresh,
  onNotify,
  modalOpenRequest,
}: AdministrasiSuratPageProps) {
  const [jenisTab, setJenisTab] = useState<'semua' | SuratJenis>('semua');
  const [search, setSearch] = useState('');
  const [urusanFilter, setUrusanFilter] = useState('semua');
  const [statusFilter, setStatusFilter] = useState<'semua' | SuratStatus>('semua');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SuratBerkas | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [detailTarget, setDetailTarget] = useState<SuratBerkas | null>(null);
  const [monStatus, setMonStatus] = useState<SuratStatus>('diterima');
  const [monSelesai, setMonSelesai] = useState<string[]>([]);
  const [monCatatan, setMonCatatan] = useState('');
  const [savingMon, setSavingMon] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<SuratBerkas | null>(null);
  const [deleting, setDeleting] = useState(false);

  const makeEmptyForm = React.useCallback((): SuratInput => {
    const defaultJenis: SuratJenis = jenisTab === 'keluar' ? 'keluar' : 'masuk';
    const eligibleBerkas = berkasList.filter(
      (b) => b.aktif && (b.kategori === 'keduanya' || b.kategori === defaultJenis),
    );
    const firstBerkas = eligibleBerkas[0] ?? berkasList[0];
    return {
      jenis: defaultJenis,
      nomorAgenda: `AGD-${new Date().getFullYear()}-${String(suratList.length + 1).padStart(3, '0')}`,
      nomorSurat: '',
      tanggalSurat: todayISO(),
      tanggalAgenda: todayISO(),
      pihakTerkait: '',
      perihal: '',
      urusanId: urusanList[0]?.id ?? '',
      klasifikasiId: firstBerkas?.id ?? '',
      sifat: 'biasa',
      status: 'diterima',
      disposisi: '',
      picMemberId: '',
      picUid: '',
      itemDipilih: firstBerkas ? [...firstBerkas.items] : [],
      itemSelesai: [],
      catatan: '',
    };
  }, [berkasList, jenisTab, suratList.length, urusanList]);

  const [form, setForm] = useState<SuratInput>(makeEmptyForm);

  React.useEffect(() => {
    if (modalOpenRequest > 0) {
      setEditing(null);
      setForm(makeEmptyForm());
      setFormError(null);
      setFormOpen(true);
    }
  }, [modalOpenRequest, makeEmptyForm]);

  const urusanMap = useMemo(() => new Map(urusanList.map((u) => [u.id, u])), [urusanList]);
  const berkasMap = useMemo(() => new Map(berkasList.map((b) => [b.id, b])), [berkasList]);
  const teamMap = useMemo(() => new Map(teamList.map((t) => [t.id, t])), [teamList]);

  const linkedJobsCountMap = useMemo(() => {
    const map = new Map<string, number>();
    pekerjaanList.forEach((p) => {
      if (p.suratId) map.set(p.suratId, (map.get(p.suratId) ?? 0) + 1);
    });
    return map;
  }, [pekerjaanList]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suratList.filter((s) => {
      if (jenisTab !== 'semua' && s.jenis !== jenisTab) return false;
      if (urusanFilter !== 'semua' && s.urusanId !== urusanFilter) return false;
      if (statusFilter !== 'semua' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.nomorAgenda.toLowerCase().includes(q) ||
        s.nomorSurat.toLowerCase().includes(q) ||
        s.perihal.toLowerCase().includes(q) ||
        s.pihakTerkait.toLowerCase().includes(q)
      );
    });
  }, [jenisTab, search, statusFilter, suratList, urusanFilter]);

  const eligibleBerkasForForm = useMemo(() => {
    return berkasList.filter(
      (b) => b.aktif && (b.kategori === 'keduanya' || b.kategori === form.jenis),
    );
  }, [berkasList, form.jenis]);

  const selectedBerkasObj = berkasMap.get(form.klasifikasiId);

  const openCreate = () => {
    setEditing(null);
    setForm(makeEmptyForm());
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (item: SuratBerkas) => {
    setEditing(item);
    setForm({
      jenis: item.jenis,
      nomorAgenda: item.nomorAgenda,
      nomorSurat: item.nomorSurat,
      tanggalSurat: item.tanggalSurat,
      tanggalAgenda: item.tanggalAgenda,
      pihakTerkait: item.pihakTerkait,
      perihal: item.perihal,
      urusanId: item.urusanId,
      klasifikasiId: item.klasifikasiId,
      sifat: item.sifat,
      status: item.status,
      disposisi: item.disposisi,
      picMemberId: item.picMemberId,
      picUid: item.picUid,
      itemDipilih: [...item.itemDipilih],
      itemSelesai: [...item.itemSelesai],
      catatan: item.catatan,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openDetail = (item: SuratBerkas) => {
    setDetailTarget(item);
    setMonStatus(item.status);
    setMonSelesai([...item.itemSelesai]);
    setMonCatatan(item.catatan);
  };

  const handleKlasifikasiChange = (nextId: string) => {
    const found = berkasMap.get(nextId);
    setForm((prev) => ({
      ...prev,
      klasifikasiId: nextId,
      itemDipilih: found ? [...found.items] : [],
      itemSelesai: prev.itemSelesai.filter((x) => found?.items.includes(x)),
    }));
  };

  const toggleItemDipilih = (label: string) => {
    setForm((prev) => {
      const exists = prev.itemDipilih.includes(label);
      const nextDipilih = exists
        ? prev.itemDipilih.filter((x) => x !== label)
        : [...prev.itemDipilih, label].slice(0, LIMITS.LIST_MAX_ITEMS);
      const nextSelesai = prev.itemSelesai.filter((x) => nextDipilih.includes(x));
      return { ...prev, itemDipilih: nextDipilih, itemSelesai: nextSelesai };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.urusanId || !form.klasifikasiId) {
      setFormError('Master Urusan dan Klasifikasi Master Berkas wajib dipilih terlebih dahulu.');
      return;
    }
    if (!form.nomorSurat.trim() || !form.perihal.trim() || !form.pihakTerkait.trim()) {
      setFormError('Nomor surat, pengirim/tujuan, dan perihal wajib diisi.');
      return;
    }
    const selectedMember = teamMap.get(form.picMemberId);
    const payload: SuratInput = {
      ...form,
      picUid: selectedMember?.linkedUid || form.picUid || '',
    };

    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await updateSuratFull(editing.id, payload);
        onNotify('success', `Berkas "${form.nomorSurat}" berhasil diperbarui.`);
      } else {
        await createSurat(payload);
        onNotify('success', `Berkas "${form.nomorSurat}" berhasil dicatat.`);
      }
      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      setFormError(parseReadableError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMonitoring = async () => {
    if (!detailTarget) return;
    setSavingMon(true);
    try {
      await updateSuratMonitoring(detailTarget.id, {
        status: monStatus,
        itemSelesai: monSelesai,
        catatan: monCatatan,
      });
      onNotify('success', `Status & kelengkapan "${detailTarget.nomorSurat}" diperbarui.`);
      setDetailTarget(null);
      await onRefresh();
    } catch (err) {
      onNotify('error', parseReadableError(err));
    } finally {
      setSavingMon(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteSurat(deleteTarget.id);
      onNotify('success', `Berkas "${deleteTarget.nomorSurat}" berhasil dihapus.`);
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      onNotify('error', parseReadableError(err));
    } finally {
      setDeleting(false);
    }
  };

  const canMonitorDetail =
    detailTarget &&
    (isAdmin ||
      (detailTarget.status !== 'arsip' &&
        (detailTarget.picUid === currentUid || detailTarget.createdBy === currentUid)));

  const countMasuk = suratList.filter((s) => s.jenis === 'masuk').length;
  const countKeluar = suratList.filter((s) => s.jenis === 'keluar').length;

  return (
    <div className="space-y-5">
      {/* Warning when master data empty */}
      {(urusanList.length === 0 || berkasList.length === 0) && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
          Pastikan <strong>Master Urusan</strong> dan <strong>Master Berkas</strong> sudah
          terisi agar Anda dapat mencatat surat masuk dan keluar.
        </div>
      )}

      {/* Segmented tabs + Filters */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setJenisTab('semua')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              jenisTab === 'semua'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Semua ({suratList.length})
          </button>
          <button
            type="button"
            onClick={() => setJenisTab('masuk')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              jenisTab === 'masuk'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Surat Masuk ({countMasuk})
          </button>
          <button
            type="button"
            onClick={() => setJenisTab('keluar')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              jenisTab === 'keluar'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Surat Keluar ({countKeluar})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nomor, perihal, instansi..."
              className="w-full sm:w-64 pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
            />
          </div>
          <select
            value={urusanFilter}
            onChange={(e) => setUrusanFilter(e.target.value)}
            aria-label="Filter urusan"
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md max-w-[200px]"
          >
            <option value="semua">Semua Urusan</option>
            {urusanList.map((u) => (
              <option key={u.id} value={u.id}>
                {u.kode} — {u.nama}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'semua' | SuratStatus)}
            aria-label="Filter status surat"
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
          >
            <option value="semua">Semua Status</option>
            {(Object.keys(SURAT_STATUS_LABELS) as SuratStatus[]).map((st) => (
              <option key={st} value={st}>
                {SURAT_STATUS_LABELS[st]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Correspondence table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-900 mb-1">
              {suratList.length === 0
                ? 'Belum ada administrasi surat tercatat'
                : 'Tidak ada surat yang sesuai filter'}
            </p>
            <p className="text-xs text-slate-500 mb-5">
              Catat surat masuk atau surat keluar lengkap dengan pilihan item dari Master Berkas.
            </p>
            {suratList.length === 0 && urusanList.length > 0 && berkasList.length > 0 && (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Catat Surat Pertama
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4">Agenda &amp; Nomor Surat</th>
                  <th className="py-3 px-4">Perihal &amp; Pengirim/Tujuan</th>
                  <th className="py-3 px-3">Urusan / Klasifikasi</th>
                  <th className="py-3 px-3">Kelengkapan</th>
                  <th className="py-3 px-3">Status / Sifat</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((s) => {
                  const statusTone = getSuratStatusTone(s.status);
                  const sifatTone = getSuratSifatTone(s.sifat);
                  const urusan = urusanMap.get(s.urusanId);
                  const klas = berkasMap.get(s.klasifikasiId);
                  const totalItems = s.itemDipilih.length;
                  const doneItems = s.itemSelesai.filter((x) => s.itemDipilih.includes(x)).length;
                  const linkedCount = linkedJobsCountMap.get(s.id) ?? 0;

                  return (
                    <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap align-top">
                        <p className="font-mono text-xs font-medium text-slate-900">
                          {s.nomorAgenda}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500 mt-0.5">
                          {s.nomorSurat}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {s.jenis === 'masuk' ? 'Masuk' : 'Keluar'} · {formatTanggalPendek(s.tanggalAgenda)}
                        </p>
                      </td>
                      <td className="py-3 px-4 align-top max-w-xs">
                        <p className="font-medium text-slate-900 line-clamp-2">{s.perihal}</p>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">{s.pihakTerkait}</p>
                        {linkedCount > 0 && (
                          <p className="text-[11px] text-teal-700 mt-0.5">
                            Terhubung ke {linkedCount} pekerjaan
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top text-xs">
                        <p className="font-medium text-slate-800">{urusan?.kode || '—'}</p>
                        <p className="text-slate-500 mt-0.5 line-clamp-1">{klas?.nama || '—'}</p>
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap font-mono text-xs tabular-nums text-slate-700">
                        {totalItems > 0 ? `${doneItems}/${totalItems} item` : '—'}
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap text-xs">
                        <p className={`font-medium ${statusTone.text}`}>{statusTone.label}</p>
                        <p className={`text-[11px] mt-0.5 ${sifatTone.text}`}>{sifatTone.label}</p>
                      </td>
                      <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openDetail(s)}
                            className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-md"
                            aria-label={`Pantau ${s.nomorSurat}`}
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(s)}
                                className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-md"
                                aria-label={`Edit ${s.nomorSurat}`}
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(s)}
                                className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md"
                                aria-label={`Hapus ${s.nomorSurat}`}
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
        )}
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        title={editing ? 'Edit Administrasi Surat' : 'Catat Berkas Surat Baru'}
        subtitle="Pilihan item kelengkapan diambil secara dinamis dari modul Master Berkas."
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
              form="form-surat"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Berkas'}
            </button>
          </>
        }
      >
        <form id="form-surat" onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-md border border-red-200 bg-red-50 text-xs text-red-800">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="sr-jenis" className="block text-xs font-medium text-slate-700 mb-1">
                Jenis Surat <span className="text-red-600">*</span>
              </label>
              <select
                id="sr-jenis"
                value={form.jenis}
                onChange={(e) => setForm({ ...form, jenis: e.target.value as SuratJenis })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              >
                <option value="masuk">Surat Masuk</option>
                <option value="keluar">Surat Keluar</option>
              </select>
            </div>
            <div>
              <label htmlFor="sr-agenda" className="block text-xs font-medium text-slate-700 mb-1">
                Nomor Agenda <span className="text-red-600">*</span>
              </label>
              <input
                id="sr-agenda"
                type="text"
                required
                maxLength={LIMITS.SURAT_AGENDA_MAX}
                value={form.nomorAgenda}
                onChange={(e) => setForm({ ...form, nomorAgenda: e.target.value })}
                className="w-full px-3 py-2 font-mono text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label htmlFor="sr-nomor" className="block text-xs font-medium text-slate-700 mb-1">
                Nomor Surat <span className="text-red-600">*</span>
              </label>
              <input
                id="sr-nomor"
                type="text"
                required
                maxLength={LIMITS.SURAT_NOMOR_MAX}
                value={form.nomorSurat}
                onChange={(e) => setForm({ ...form, nomorSurat: e.target.value })}
                placeholder="600/123/DPRKP/2026"
                className="w-full px-3 py-2 font-mono text-sm border border-slate-300 rounded-md"
              />
            </div>

            <div>
              <label htmlFor="sr-tgl-surat" className="block text-xs font-medium text-slate-700 mb-1">
                Tanggal Surat
              </label>
              <input
                id="sr-tgl-surat"
                type="date"
                required
                value={form.tanggalSurat}
                onChange={(e) => setForm({ ...form, tanggalSurat: e.target.value })}
                className="w-full px-3 py-2 font-mono text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label htmlFor="sr-tgl-agenda" className="block text-xs font-medium text-slate-700 mb-1">
                {form.jenis === 'masuk' ? 'Tanggal Diterima' : 'Tanggal Dikirim'}
              </label>
              <input
                id="sr-tgl-agenda"
                type="date"
                required
                value={form.tanggalAgenda}
                onChange={(e) => setForm({ ...form, tanggalAgenda: e.target.value })}
                className="w-full px-3 py-2 font-mono text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label htmlFor="sr-sifat" className="block text-xs font-medium text-slate-700 mb-1">
                Sifat Surat
              </label>
              <select
                id="sr-sifat"
                value={form.sifat}
                onChange={(e) => setForm({ ...form, sifat: e.target.value as SuratSifat })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              >
                {(Object.keys(SURAT_SIFAT_LABELS) as SuratSifat[]).map((sf) => (
                  <option key={sf} value={sf}>{SURAT_SIFAT_LABELS[sf]}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sr-pihak" className="block text-xs font-medium text-slate-700 mb-1">
                {form.jenis === 'masuk' ? 'Asal Pengirim' : 'Tujuan / Penerima'} <span className="text-red-600">*</span>
              </label>
              <input
                id="sr-pihak"
                type="text"
                required
                maxLength={LIMITS.SURAT_PIHAK_MAX}
                value={form.pihakTerkait}
                onChange={(e) => setForm({ ...form, pihakTerkait: e.target.value })}
                placeholder="PT / Instansi / Kelurahan"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label htmlFor="sr-urusan" className="block text-xs font-medium text-slate-700 mb-1">
                Master Urusan <span className="text-red-600">*</span>
              </label>
              <select
                id="sr-urusan"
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
          </div>

          <div>
            <label htmlFor="sr-perihal" className="block text-xs font-medium text-slate-700 mb-1">
              Perihal <span className="text-red-600">*</span>
            </label>
            <input
              id="sr-perihal"
              type="text"
              required
              maxLength={LIMITS.SURAT_PERIHAL_MAX}
              value={form.perihal}
              onChange={(e) => setForm({ ...form, perihal: e.target.value })}
              placeholder="Ringkasan perihal surat..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="sr-klas" className="block text-xs font-medium text-slate-700 mb-1">
                Klasifikasi Master Berkas <span className="text-red-600">*</span>
              </label>
              <select
                id="sr-klas"
                required
                value={form.klasifikasiId}
                onChange={(e) => handleKlasifikasiChange(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              >
                <option value="">— Pilih Klasifikasi —</option>
                {(eligibleBerkasForForm.length > 0 ? eligibleBerkasForForm : berkasList).map((b) => (
                  <option key={b.id} value={b.id}>{b.kode} — {b.nama}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sr-status" className="block text-xs font-medium text-slate-700 mb-1">
                Status Alur
              </label>
              <select
                id="sr-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as SuratStatus })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              >
                {(Object.keys(SURAT_STATUS_LABELS) as SuratStatus[]).map((st) => (
                  <option key={st} value={st}>{SURAT_STATUS_LABELS[st]}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sr-pic" className="block text-xs font-medium text-slate-700 mb-1">
                PIC / Penanggung Jawab
              </label>
              <select
                id="sr-pic"
                value={form.picMemberId}
                onChange={(e) => setForm({ ...form, picMemberId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              >
                <option value="">— Belum Ditentukan —</option>
                {teamList.filter((t) => t.aktif).map((m) => (
                  <option key={m.id} value={m.id}>{m.nama}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Dynamic item selector from Master Berkas */}
          {selectedBerkasObj && (
            <div className="pt-4 border-t border-slate-200">
              <p className="text-xs font-medium text-slate-700 mb-2">
                Pilih Item Berkas yang Dipersyaratkan ({form.itemDipilih.length}/{selectedBerkasObj.items.length})
              </p>
              {selectedBerkasObj.items.length === 0 ? (
                <p className="text-xs text-slate-500 italic">
                  Klasifikasi ini belum memiliki daftar item. Tambahkan di modul Master Berkas.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedBerkasObj.items.map((lbl, idx) => {
                    const checked = form.itemDipilih.includes(lbl);
                    return (
                      <label
                        key={idx}
                        className="flex items-start gap-2.5 p-2.5 border border-slate-200 rounded-md cursor-pointer hover:bg-slate-50 text-xs text-slate-800"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleItemDipilih(lbl)}
                          className="mt-0.5 w-4 h-4 rounded border-slate-300 text-teal-700"
                        />
                        <span>{lbl}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sr-disp" className="block text-xs font-medium text-slate-700 mb-1">
                Arahan Disposisi Kepala Tim
              </label>
              <textarea
                id="sr-disp"
                rows={2}
                maxLength={LIMITS.SURAT_DISPOSISI_MAX}
                value={form.disposisi}
                onChange={(e) => setForm({ ...form, disposisi: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label htmlFor="sr-cat" className="block text-xs font-medium text-slate-700 mb-1">
                Catatan Monitoring
              </label>
              <textarea
                id="sr-cat"
                rows={2}
                maxLength={LIMITS.SURAT_CATATAN_MAX}
                value={form.catatan}
                onChange={(e) => setForm({ ...form, catatan: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Detail & Checklist Monitoring Modal */}
      <Modal
        open={Boolean(detailTarget)}
        title={detailTarget ? `${detailTarget.nomorAgenda} · ${detailTarget.nomorSurat}` : ''}
        subtitle={
          detailTarget
            ? `${detailTarget.jenis === 'masuk' ? 'Surat Masuk' : 'Surat Keluar'} · ${urusanMap.get(detailTarget.urusanId)?.nama ?? '—'}`
            : ''
        }
        onClose={() => setDetailTarget(null)}
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDetailTarget(null)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Tutup
            </button>
            {canMonitorDetail && (
              <button
                type="button"
                onClick={handleSaveMonitoring}
                disabled={savingMon}
                className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-60"
              >
                {savingMon ? 'Menyimpan...' : 'Simpan Monitoring'}
              </button>
            )}
          </>
        }
      >
        {detailTarget && (
          <div className="space-y-5">
            <div>
              <h3 className="text-base font-semibold text-slate-900">{detailTarget.perihal}</h3>
              <p className="text-xs text-slate-500 mt-1">
                {detailTarget.jenis === 'masuk' ? 'Pengirim' : 'Tujuan'}: {detailTarget.pihakTerkait} ·
                Tgl Surat {formatTanggalPendek(detailTarget.tanggalSurat)} ·
                PIC: {teamMap.get(detailTarget.picMemberId)?.nama || 'Belum ditentukan'}
              </p>
              {detailTarget.disposisi && (
                <div className="mt-3 p-3 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700">
                  <span className="font-medium text-slate-900">Disposisi: </span>
                  {detailTarget.disposisi}
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-200">
              <p className="text-xs font-medium text-slate-700 mb-2">
                Checklist Kelengkapan Item ({monSelesai.filter((x) => detailTarget.itemDipilih.includes(x)).length}/{detailTarget.itemDipilih.length})
              </p>
              {detailTarget.itemDipilih.length === 0 ? (
                <p className="text-xs text-slate-500 italic">Tidak ada item kelengkapan terpilih.</p>
              ) : (
                <ul className="space-y-1.5">
                  {detailTarget.itemDipilih.map((lbl, idx) => {
                    const checked = monSelesai.includes(lbl);
                    return (
                      <li key={idx}>
                        <button
                          type="button"
                          disabled={!canMonitorDetail}
                          onClick={() =>
                            setMonSelesai((prev) =>
                              prev.includes(lbl) ? prev.filter((x) => x !== lbl) : [...prev, lbl],
                            )
                          }
                          className="w-full flex items-center gap-2.5 p-2.5 text-left border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-70 text-sm"
                        >
                          {checked ? (
                            <CheckSquare className="w-4 h-4 text-emerald-700 shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                          <span className={checked ? 'line-through text-slate-500' : 'text-slate-800'}>
                            {lbl}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {canMonitorDetail && (
              <div className="pt-4 border-t border-slate-200 space-y-4">
                <div>
                  <label htmlFor="mon-status" className="block text-xs font-medium text-slate-700 mb-1">
                    Perbarui Status Surat
                  </label>
                  <select
                    id="mon-status"
                    value={monStatus}
                    onChange={(e) => setMonStatus(e.target.value as SuratStatus)}
                    className="w-full sm:w-64 px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    {(Object.keys(SURAT_STATUS_LABELS) as SuratStatus[])
                      .filter((st) => isAdmin || st !== 'arsip')
                      .map((st) => (
                        <option key={st} value={st}>{SURAT_STATUS_LABELS[st]}</option>
                      ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="mon-catatan" className="block text-xs font-medium text-slate-700 mb-1">
                    Catatan Perkembangan
                  </label>
                  <textarea
                    id="mon-catatan"
                    rows={3}
                    maxLength={LIMITS.SURAT_CATATAN_MAX}
                    value={monCatatan}
                    onChange={(e) => setMonCatatan(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Berkas Surat"
        description={`Yakin ingin menghapus surat "${deleteTarget?.nomorSurat}" (${deleteTarget?.perihal})?`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
