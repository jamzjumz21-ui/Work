import React, { useMemo, useState } from 'react';
import { Database, Edit3, Plus, Search, Trash2, X } from 'lucide-react';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import {
  createMasterBerkas,
  deleteMasterBerkas,
  seedStandardBerkas,
  updateMasterBerkas,
  type BerkasInput,
} from '../lib/dataService';
import { parseReadableError } from '../lib/formatters';
import {
  KATEGORI_BERKAS_LABELS,
  LIMITS,
  type BerkasKategori,
  type MasterBerkas,
} from '../types/models';

interface MasterBerkasPageProps {
  isAdmin: boolean;
  berkasList: MasterBerkas[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
  modalOpenRequest: number;
}

const EMPTY_FORM: BerkasInput = {
  kode: '',
  nama: '',
  kategori: 'keduanya',
  deskripsi: '',
  items: [],
  aktif: true,
};

export function MasterBerkasPage({
  isAdmin,
  berkasList,
  loading,
  onRefresh,
  onNotify,
  modalOpenRequest,
}: MasterBerkasPageProps) {
  const [search, setSearch] = useState('');
  const [kategoriFilter, setKategoriFilter] = useState<'semua' | BerkasKategori>('semua');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MasterBerkas | null>(null);
  const [form, setForm] = useState<BerkasInput>(EMPTY_FORM);
  const [newItemText, setNewItemText] = useState('');
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MasterBerkas | null>(null);
  const [deleting, setDeleting] = useState(false);

  React.useEffect(() => {
    if (modalOpenRequest > 0 && isAdmin) {
      setEditing(null);
      setForm(EMPTY_FORM);
      setNewItemText('');
      setFormError(null);
      setModalOpen(true);
    }
  }, [modalOpenRequest, isAdmin]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return berkasList.filter((b) => {
      if (kategoriFilter !== 'semua' && b.kategori !== kategoriFilter) return false;
      if (!q) return true;
      return (
        b.kode.toLowerCase().includes(q) ||
        b.nama.toLowerCase().includes(q) ||
        b.items.some((i) => i.toLowerCase().includes(q))
      );
    });
  }, [berkasList, kategoriFilter, search]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setNewItemText('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (item: MasterBerkas) => {
    setEditing(item);
    setForm({
      kode: item.kode,
      nama: item.nama,
      kategori: item.kategori,
      deskripsi: item.deskripsi,
      items: [...item.items],
      aktif: item.aktif,
    });
    setNewItemText('');
    setFormError(null);
    setModalOpen(true);
  };

  const addChecklistItem = () => {
    const trimmed = newItemText.trim();
    if (!trimmed) return;
    if (form.items.length >= LIMITS.LIST_MAX_ITEMS) {
      setFormError(`Maksimal ${LIMITS.LIST_MAX_ITEMS} item kelengkapan per klasifikasi.`);
      return;
    }
    if (form.items.includes(trimmed)) {
      setNewItemText('');
      return;
    }
    setForm({ ...form, items: [...form.items, trimmed] });
    setNewItemText('');
    setFormError(null);
  };

  const removeChecklistItem = (index: number) => {
    setForm({ ...form, items: form.items.filter((_, idx) => idx !== index) });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.kode.trim() || !form.nama.trim()) {
      setFormError('Kode dan nama klasifikasi wajib diisi.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await updateMasterBerkas(editing.id, form);
        onNotify('success', `Klasifikasi "${form.nama}" berhasil diperbarui.`);
      } else {
        await createMasterBerkas(form);
        onNotify('success', `Klasifikasi "${form.nama}" berhasil ditambahkan.`);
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
      await deleteMasterBerkas(deleteTarget.id);
      onNotify('success', `Klasifikasi "${deleteTarget.nama}" berhasil dihapus.`);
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
      await seedStandardBerkas();
      onNotify('success', '6 klasifikasi berkas standar berhasil dimuat.');
      await onRefresh();
    } catch (err) {
      onNotify('error', parseReadableError(err));
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
          {(['semua', 'masuk', 'keluar', 'keduanya'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKategoriFilter(k)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                kategoriFilter === k
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {k === 'semua' ? 'Semua' : KATEGORI_BERKAS_LABELS[k]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode, klasifikasi, item..."
              className="w-full sm:w-64 pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-teal-700 focus:ring-1 focus:ring-teal-700"
            />
          </div>
          {isAdmin && berkasList.length === 0 && (
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 whitespace-nowrap"
            >
              <Database className="w-4 h-4" />
              {seeding ? 'Memuat...' : 'Muat Template'}
            </button>
          )}
        </div>
      </div>

      {/* Classification list */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-44 bg-white border border-slate-200 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
          <p className="text-sm font-medium text-slate-900 mb-1">
            {berkasList.length === 0 ? 'Belum ada klasifikasi master berkas' : 'Tidak ada hasil pencarian'}
          </p>
          <p className="text-xs text-slate-500 mb-5 max-w-md mx-auto">
            Setiap klasifikasi berisi daftar item kelengkapan yang dapat dipilih dan dipantau
            pada modul Administrasi Surat Masuk &amp; Keluar.
          </p>
          {isAdmin && berkasList.length === 0 && (
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleSeed}
                disabled={seeding}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 whitespace-nowrap"
              >
                <Database className="w-4 h-4" />
                {seeding ? 'Memuat...' : 'Muat 6 Template Berkas'}
              </button>
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Buat Manual
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col"
            >
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="min-w-0">
                  <p className="font-mono text-xs text-slate-500">
                    {item.kode} · {KATEGORI_BERKAS_LABELS[item.kategori]} ·{' '}
                    <span className={item.aktif ? 'text-emerald-700' : 'text-slate-400'}>
                      {item.aktif ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </p>
                  <h3 className="text-base font-semibold text-slate-900 mt-1">
                    {item.nama}
                  </h3>
                </div>
                {isAdmin && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-md transition-colors"
                      aria-label={`Edit ${item.nama}`}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors"
                      aria-label={`Hapus ${item.nama}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {item.deskripsi && (
                <p className="text-xs text-slate-600 leading-relaxed mb-4">
                  {item.deskripsi}
                </p>
              )}

              <div className="pt-3 border-t border-slate-100 mt-auto">
                <p className="text-[11px] font-medium text-slate-500 mb-2 tabular-nums">
                  Item Kelengkapan ({item.items.length})
                </p>
                {item.items.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">Belum ada item kelengkapan.</p>
                ) : (
                  <ol className="text-xs text-slate-700 space-y-1 list-decimal list-inside">
                    {item.items.map((lbl, idx) => (
                      <li key={idx} className="truncate">{lbl}</li>
                    ))}
                  </ol>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal Create / Edit */}
      <Modal
        open={modalOpen}
        title={editing ? 'Edit Klasifikasi Berkas' : 'Tambah Klasifikasi Berkas'}
        subtitle="Daftar item kelengkapan akan otomatis muncul sebagai pilihan pada administrasi surat."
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
              form="form-master-berkas"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Klasifikasi'}
            </button>
          </>
        }
      >
        <form id="form-master-berkas" onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-md border border-red-200 bg-red-50 text-xs text-red-800">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="kb-kode" className="block text-xs font-medium text-slate-700 mb-1">
                Kode <span className="text-red-600">*</span>
              </label>
              <input
                id="kb-kode"
                type="text"
                required
                maxLength={LIMITS.BERKAS_KODE_MAX}
                value={form.kode}
                onChange={(e) => setForm({ ...form, kode: e.target.value })}
                placeholder="KB-PSU"
                className="w-full px-3 py-2 font-mono text-sm border border-slate-300 rounded-md uppercase"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="kb-nama" className="block text-xs font-medium text-slate-700 mb-1">
                Nama Klasifikasi <span className="text-red-600">*</span>
              </label>
              <input
                id="kb-nama"
                type="text"
                required
                maxLength={LIMITS.BERKAS_NAMA_MAX}
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                placeholder="Berkas Permohonan Serah Terima PSU"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>

            <div>
              <label htmlFor="kb-kat" className="block text-xs font-medium text-slate-700 mb-1">
                Kategori Surat
              </label>
              <select
                id="kb-kat"
                value={form.kategori}
                onChange={(e) => setForm({ ...form, kategori: e.target.value as BerkasKategori })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              >
                <option value="masuk">Surat Masuk</option>
                <option value="keluar">Surat Keluar</option>
                <option value="keduanya">Masuk &amp; Keluar</option>
              </select>
            </div>

            <div className="sm:col-span-2 flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.aktif}
                  onChange={(e) => setForm({ ...form, aktif: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 text-teal-700"
                />
                Tersedia aktif pada pilihan administrasi surat
              </label>
            </div>
          </div>

          <div>
            <label htmlFor="kb-desk" className="block text-xs font-medium text-slate-700 mb-1">
              Deskripsi Singkat
            </label>
            <textarea
              id="kb-desk"
              rows={2}
              maxLength={LIMITS.BERKAS_DESK_MAX}
              value={form.deskripsi}
              onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              placeholder="Keterangan ruang lingkup berkas..."
            />
          </div>

          {/* Dynamic checklist item builder */}
          <div className="pt-4 border-t border-slate-200">
            <label htmlFor="kb-new-item" className="block text-xs font-medium text-slate-700 mb-1.5">
              Daftar Item Kelengkapan Berkas (maks. {LIMITS.LIST_MAX_ITEMS} item)
            </label>
            <div className="flex gap-2 mb-3">
              <input
                id="kb-new-item"
                type="text"
                maxLength={LIMITS.LIST_ITEM_STR_MAX}
                value={newItemText}
                onChange={(e) => setNewItemText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addChecklistItem();
                  }
                }}
                placeholder="Contoh: Gambar As-Built PSU"
                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <button
                type="button"
                onClick={addChecklistItem}
                className="px-4 py-2 text-sm font-medium text-white bg-slate-800 rounded-md hover:bg-slate-900 whitespace-nowrap"
              >
                Tambah Item
              </button>
            </div>

            {form.items.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                Belum ada item. Ketik nama item lalu klik Tambah Item.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                {form.items.map((lbl, idx) => (
                  <li
                    key={idx}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                  >
                    <span className="truncate">
                      <span className="font-mono text-xs text-slate-400 mr-2">{idx + 1}.</span>
                      {lbl}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeChecklistItem(idx)}
                      aria-label={`Hapus item ${lbl}`}
                      className="p-1 text-slate-400 hover:text-red-700 rounded"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Klasifikasi Berkas"
        description={`Yakin ingin menghapus "${deleteTarget?.nama}"? Surat lama yang sudah memakai klasifikasi ini tetap menyimpan riwayat itemnya.`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
