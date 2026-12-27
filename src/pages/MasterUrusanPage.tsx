import React, { useMemo, useState } from 'react';
import { Database, Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import {
  createUrusan,
  deleteUrusan,
  seedStandardUrusan,
  updateUrusan,
  type UrusanInput,
} from '../lib/dataService';
import { parseReadableError } from '../lib/formatters';
import { LIMITS, type MasterUrusan } from '../types/models';

interface MasterUrusanPageProps {
  isAdmin: boolean;
  urusanList: MasterUrusan[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
  modalOpenRequest: number;
}

const EMPTY_FORM: UrusanInput = {
  kode: '',
  nama: '',
  deskripsi: '',
  aktif: true,
  urutan: 10,
};

export function MasterUrusanPage({
  isAdmin,
  urusanList,
  loading,
  onRefresh,
  onNotify,
  modalOpenRequest,
}: MasterUrusanPageProps) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MasterUrusan | null>(null);
  const [form, setForm] = useState<UrusanInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MasterUrusan | null>(null);
  const [deleting, setDeleting] = useState(false);

  React.useEffect(() => {
    if (modalOpenRequest > 0 && isAdmin) {
      setEditing(null);
      setForm({ ...EMPTY_FORM, urutan: urusanList.length + 1 });
      setFormError(null);
      setModalOpen(true);
    }
  }, [modalOpenRequest, isAdmin, urusanList.length]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return urusanList.filter((u) => {
      if (!q) return true;
      return (
        u.kode.toLowerCase().includes(q) ||
        u.nama.toLowerCase().includes(q) ||
        u.deskripsi.toLowerCase().includes(q)
      );
    });
  }, [search, urusanList]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, urutan: urusanList.length + 1 });
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (item: MasterUrusan) => {
    setEditing(item);
    setForm({
      kode: item.kode,
      nama: item.nama,
      deskripsi: item.deskripsi,
      aktif: item.aktif,
      urutan: item.urutan,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.kode.trim() || !form.nama.trim()) {
      setFormError('Kode dan nama urusan wajib diisi.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await updateUrusan(editing.id, form);
        onNotify('success', `Urusan "${form.nama}" berhasil diperbarui.`);
      } else {
        await createUrusan(form);
        onNotify('success', `Urusan "${form.nama}" berhasil ditambahkan.`);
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
      await deleteUrusan(deleteTarget.id);
      onNotify('success', `Urusan "${deleteTarget.nama}" berhasil dihapus.`);
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      onNotify('error', parseReadableError(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedStandardUrusan();
      onNotify('success', '9 tugas dan fungsi pengelolaan perumahan berhasil dimuat.');
      await onRefresh();
    } catch (err) {
      onNotify('error', parseReadableError(err));
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-sm text-slate-600">
          Daftar tugas dan fungsi resmi tim pengelolaan perumahan ({urusanList.length} urusan).
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode atau nama urusan..."
              className="w-full sm:w-64 pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-teal-700 focus:ring-1 focus:ring-teal-700"
            />
          </div>
          {isAdmin && urusanList.length === 0 && (
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 whitespace-nowrap"
            >
              <Database className="w-4 h-4" />
              {seeding ? 'Memuat...' : 'Muat 9 Urusan Standar'}
            </button>
          )}
        </div>
      </div>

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
              {urusanList.length === 0 ? 'Belum ada Master Urusan' : 'Tidak ada hasil pencarian'}
            </p>
            <p className="text-xs text-slate-500 mb-5 max-w-lg mx-auto">
              Muat otomatis 9 tugas dan fungsi tim: Serah Terima PSU, SPM Perumahan Rakyat,
              Pembangunan Rumah Susun, P3SRS, Pertelaan, RTLH, Penyediaan Lahan TPU,
              Saran Teknis Pembangunan Perumahan, dan Lainnya.
            </p>
            {isAdmin && urusanList.length === 0 && (
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleSeed}
                  disabled={seeding}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 whitespace-nowrap"
                >
                  <Database className="w-4 h-4" />
                  {seeding ? 'Memuat...' : 'Muat 9 Urusan Standar'}
                </button>
                <button
                  type="button"
                  onClick={openCreate}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  Tambah Manual
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4 w-16 text-center">No</th>
                  <th className="py-3 px-4 w-28">Kode</th>
                  <th className="py-3 px-4">Nama Urusan &amp; Ruang Lingkup</th>
                  <th className="py-3 px-4 w-28">Status</th>
                  {isAdmin && <th className="py-3 px-5 w-28 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-4 text-center font-mono text-xs text-slate-500 tabular-nums">
                      {item.urutan}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs font-semibold text-teal-800 whitespace-nowrap">
                      {item.kode}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-slate-900">{item.nama}</p>
                      {item.deskripsi && (
                        <p className="text-xs text-slate-500 mt-0.5 leading-relaxed max-w-2xl">
                          {item.deskripsi}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                      <span className={item.aktif ? 'text-emerald-700 font-medium' : 'text-slate-400'}>
                        {item.aktif ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-md"
                            aria-label={`Edit ${item.nama}`}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md"
                            aria-label={`Hapus ${item.nama}`}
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

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Master Urusan' : 'Tambah Master Urusan'}
        subtitle="Urusan ini digunakan sebagai kategori pada administrasi surat, pekerjaan, dan laporan."
        onClose={() => setModalOpen(false)}
        size="md"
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
              form="form-master-urusan"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Urusan'}
            </button>
          </>
        }
      >
        <form id="form-master-urusan" onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-md border border-red-200 bg-red-50 text-xs text-red-800">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="ur-kode" className="block text-xs font-medium text-slate-700 mb-1">
                Kode <span className="text-red-600">*</span>
              </label>
              <input
                id="ur-kode"
                type="text"
                required
                maxLength={LIMITS.URUSAN_KODE_MAX}
                value={form.kode}
                onChange={(e) => setForm({ ...form, kode: e.target.value })}
                placeholder="PSU"
                className="w-full px-3 py-2 font-mono text-sm border border-slate-300 rounded-md uppercase"
              />
            </div>
            <div>
              <label htmlFor="ur-urut" className="block text-xs font-medium text-slate-700 mb-1">
                Nomor Urut
              </label>
              <input
                id="ur-urut"
                type="number"
                min={0}
                max={999}
                value={form.urutan}
                onChange={(e) => setForm({ ...form, urutan: Number(e.target.value) })}
                className="w-full px-3 py-2 font-mono text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ur-nama" className="block text-xs font-medium text-slate-700 mb-1">
              Nama Urusan / Tusi <span className="text-red-600">*</span>
            </label>
            <input
              id="ur-nama"
              type="text"
              required
              maxLength={LIMITS.URUSAN_NAMA_MAX}
              value={form.nama}
              onChange={(e) => setForm({ ...form, nama: e.target.value })}
              placeholder="Serah Terima PSU"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label htmlFor="ur-desk" className="block text-xs font-medium text-slate-700 mb-1">
              Deskripsi Ruang Lingkup
            </label>
            <textarea
              id="ur-desk"
              rows={3}
              maxLength={LIMITS.URUSAN_DESK_MAX}
              value={form.deskripsi}
              onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.aktif}
              onChange={(e) => setForm({ ...form, aktif: e.target.checked })}
              className="w-4 h-4 rounded border-slate-300 text-teal-700"
            />
            Urusan aktif digunakan
          </label>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Master Urusan"
        description={`Yakin ingin menghapus "${deleteTarget?.nama}"? Pastikan tidak ada surat atau pekerjaan baru yang membutuhkan kode urusan ini.`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
