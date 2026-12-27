import React, { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginPage } from './components/LoginPage';
import { PendingAccessPage } from './components/PendingAccessPage';
import { AppLayout } from './components/AppLayout';
import { ToastContainer, type ToastMessage } from './components/ui/Toast';
import { DashboardPage } from './pages/DashboardPage';
import { MasterTimPage } from './pages/MasterTimPage';
import { MasterBerkasPage } from './pages/MasterBerkasPage';
import { MasterUrusanPage } from './pages/MasterUrusanPage';
import { AdministrasiSuratPage } from './pages/AdministrasiSuratPage';
import { ProgresPekerjaanPage } from './pages/ProgresPekerjaanPage';
import { LaporanPage } from './pages/LaporanPage';
import {
  fetchAccessRequests,
  fetchAgencySettings,
  fetchKlasifikasiBerkas,
  fetchPekerjaan,
  fetchSurat,
  fetchTeamMembers,
  fetchUrusan,
  seedSelfAsTeamHead,
  seedStandardBerkas,
  seedStandardUrusan,
} from './lib/dataService';
import { parseReadableError } from './lib/formatters';
import type {
  AccessRequest,
  AgencySettings,
  AppModule,
  MasterBerkas,
  MasterUrusan,
  Pekerjaan,
  SuratBerkas,
  TeamMember,
} from './types/models';

const MODULE_META: Record<AppModule, { breadcrumb: string; title: string; addLabel?: string; adminOnlyAdd?: boolean }> = {
  dashboard: { breadcrumb: 'Ringkasan / SIMPRUMA', title: 'Dashboard Utama' },
  master_tim: { breadcrumb: 'Master Data / Tim', title: 'Master Data Tim', addLabel: 'Tambah Anggota', adminOnlyAdd: true },
  master_berkas: { breadcrumb: 'Master Data / Berkas', title: 'Master Klasifikasi Berkas', addLabel: 'Tambah Klasifikasi', adminOnlyAdd: true },
  master_urusan: { breadcrumb: 'Master Data / Urusan', title: 'Master Urusan & Tusi', addLabel: 'Tambah Urusan', adminOnlyAdd: true },
  surat: { breadcrumb: 'Operasional / Surat', title: 'Administrasi Surat Masuk & Keluar', addLabel: 'Catat Surat', adminOnlyAdd: false },
  pekerjaan: { breadcrumb: 'Operasional / Pekerjaan', title: 'Monitoring Progres Pekerjaan', addLabel: 'Tambah Pekerjaan', adminOnlyAdd: true },
  laporan: { breadcrumb: 'Pelaporan / Cetak', title: 'Laporan, Ekspor PDF & Cetak' },
};

function WorkspaceShell() {
  const { user, authReady, isAdmin, isAuthorized, accessChecked } = useAuth();
  const [activeModule, setActiveModule] = useState<AppModule>('dashboard');

  const [urusanList, setUrusanList] = useState<MasterUrusan[]>([]);
  const [berkasList, setBerkasList] = useState<MasterBerkas[]>([]);
  const [teamList, setTeamList] = useState<TeamMember[]>([]);
  const [accessRequests, setAccessRequests] = useState<AccessRequest[]>([]);
  const [suratList, setSuratList] = useState<SuratBerkas[]>([]);
  const [pekerjaanList, setPekerjaanList] = useState<Pekerjaan[]>([]);
  const [settings, setSettings] = useState<AgencySettings | null>(null);

  const [loadingData, setLoadingData] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Trigger counter to open contextual "Add" modal from top bar button
  const [addTriggers, setAddTriggers] = useState<Record<AppModule, number>>({
    dashboard: 0,
    master_tim: 0,
    master_berkas: 0,
    master_urusan: 0,
    surat: 0,
    pekerjaan: 0,
    laporan: 0,
  });

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), type, text });
  }, []);

  const loadAllData = useCallback(async () => {
    if (!user || !isAuthorized) return;
    setLoadingData(true);
    try {
      const [u, b, t, s, p, cfg] = await Promise.all([
        fetchUrusan(),
        fetchKlasifikasiBerkas(),
        fetchTeamMembers(),
        fetchSurat(),
        fetchPekerjaan(),
        fetchAgencySettings().catch(() => null),
      ]);
      setUrusanList(u);
      setBerkasList(b);
      setTeamList(t);
      setSuratList(s);
      setPekerjaanList(p);
      setSettings(cfg);

      if (isAdmin) {
        const reqs = await fetchAccessRequests().catch(() => []);
        setAccessRequests(reqs);
      } else {
        setAccessRequests([]);
      }
    } catch (err) {
      notify('error', parseReadableError(err));
    } finally {
      setLoadingData(false);
    }
  }, [isAdmin, isAuthorized, notify, user]);

  useEffect(() => {
    if (authReady && accessChecked && user && isAuthorized) {
      void loadAllData();
    }
  }, [authReady, accessChecked, user, isAuthorized, loadAllData]);

  const handleSeedStarterTemplates = useCallback(async () => {
    if (!user || !isAdmin) return;
    setSeeding(true);
    try {
      if (urusanList.length === 0) await seedStandardUrusan();
      if (berkasList.length === 0) await seedStandardBerkas();
      if (teamList.length === 0) {
        await seedSelfAsTeamHead(user.displayName || 'Kepala Tim', user.email || '');
      }
      notify('success', 'Master data standar (9 urusan, 6 klasifikasi berkas, & kepala tim) berhasil dimuat.');
      await loadAllData();
    } catch (err) {
      notify('error', parseReadableError(err));
    } finally {
      setSeeding(false);
    }
  }, [berkasList.length, isAdmin, loadAllData, notify, teamList.length, urusanList.length, user]);

  const handleRefreshSettings = useCallback(async () => {
    try {
      const cfg = await fetchAgencySettings();
      setSettings(cfg);
    } catch (err) {
      notify('error', parseReadableError(err));
    }
  }, [notify]);

  if (!authReady || (user && !accessChecked)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <RefreshCw className="w-4 h-4 animate-spin text-teal-700" />
          Memuat sistem SIMPRUMA...
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  if (!isAuthorized) {
    return <PendingAccessPage />;
  }

  const meta = MODULE_META[activeModule];
  const canShowAdd = Boolean(meta.addLabel && (!meta.adminOnlyAdd || isAdmin));
  const pendingRequestsCount = accessRequests.filter((r) => r.status === 'pending').length;

  const headerAction = (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => void loadAllData()}
        disabled={loadingData}
        aria-label="Muat ulang data"
        className="p-2 text-slate-600 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors"
      >
        <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
      </button>
      {canShowAdd && (
        <button
          type="button"
          onClick={() =>
            setAddTriggers((prev) => ({
              ...prev,
              [activeModule]: prev[activeModule] + 1,
            }))
          }
          className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>{meta.addLabel}</span>
        </button>
      )}
    </div>
  );

  return (
    <AppLayout
      activeModule={activeModule}
      onSelectModule={setActiveModule}
      breadcrumb={meta.breadcrumb}
      pageTitle={meta.title}
      headerAction={headerAction}
      pendingRequestsCount={pendingRequestsCount}
    >
      {activeModule === 'dashboard' && (
        <DashboardPage
          isAdmin={isAdmin}
          loading={loadingData}
          urusanList={urusanList}
          teamList={teamList}
          suratList={suratList}
          pekerjaanList={pekerjaanList}
          berkasCount={berkasList.length}
          onNavigate={setActiveModule}
          onSeedStarterTemplates={handleSeedStarterTemplates}
          seeding={seeding}
        />
      )}

      {activeModule === 'master_tim' && (
        <MasterTimPage
          isAdmin={isAdmin}
          currentUid={user.uid}
          teamList={teamList}
          accessRequests={accessRequests}
          loading={loadingData}
          onRefresh={loadAllData}
          onNotify={notify}
          modalOpenRequest={addTriggers.master_tim}
        />
      )}

      {activeModule === 'master_berkas' && (
        <MasterBerkasPage
          isAdmin={isAdmin}
          berkasList={berkasList}
          loading={loadingData}
          onRefresh={loadAllData}
          onNotify={notify}
          modalOpenRequest={addTriggers.master_berkas}
        />
      )}

      {activeModule === 'master_urusan' && (
        <MasterUrusanPage
          isAdmin={isAdmin}
          urusanList={urusanList}
          loading={loadingData}
          onRefresh={loadAllData}
          onNotify={notify}
          modalOpenRequest={addTriggers.master_urusan}
        />
      )}

      {activeModule === 'surat' && (
        <AdministrasiSuratPage
          isAdmin={isAdmin}
          currentUid={user.uid}
          suratList={suratList}
          urusanList={urusanList}
          berkasList={berkasList}
          teamList={teamList}
          pekerjaanList={pekerjaanList}
          loading={loadingData}
          onRefresh={loadAllData}
          onNotify={notify}
          modalOpenRequest={addTriggers.surat}
        />
      )}

      {activeModule === 'pekerjaan' && (
        <ProgresPekerjaanPage
          isAdmin={isAdmin}
          currentUid={user.uid}
          currentUserName={user.displayName || user.email || 'Anggota Tim'}
          pekerjaanList={pekerjaanList}
          urusanList={urusanList}
          teamList={teamList}
          suratList={suratList}
          loading={loadingData}
          onRefresh={loadAllData}
          onNotify={notify}
          modalOpenRequest={addTriggers.pekerjaan}
        />
      )}

      {activeModule === 'laporan' && (
        <LaporanPage
          isAdmin={isAdmin}
          settings={settings}
          urusanList={urusanList}
          teamList={teamList}
          suratList={suratList}
          pekerjaanList={pekerjaanList}
          onRefreshSettings={handleRefreshSettings}
          onNotify={notify}
        />
      )}

      <ToastContainer toast={toast} onDismiss={() => setToast(null)} />
    </AppLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <WorkspaceShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
