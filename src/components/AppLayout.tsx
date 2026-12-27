import React, { useState } from 'react';
import {
  Briefcase,
  Building2,
  ClipboardList,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Printer,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ROLE_LABELS, type AppModule } from '../types/models';

const EMBLEM_IMG = '/src/assets/images/civic_housing_emblem_1798375797007.jpg';

interface AppLayoutProps {
  activeModule: AppModule;
  onSelectModule: (mod: AppModule) => void;
  breadcrumb: string;
  pageTitle: string;
  headerAction?: React.ReactNode;
  pendingRequestsCount: number;
  children: React.ReactNode;
}

interface NavGroup {
  label: string;
  items: Array<{
    id: AppModule;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }>;
}

export function AppLayout({
  activeModule,
  onSelectModule,
  breadcrumb,
  pageTitle,
  headerAction,
  pendingRequestsCount,
  children,
}: AppLayoutProps) {
  const { user, userRole, isAdmin, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [emblemError, setEmblemError] = useState(false);

  const navGroups: NavGroup[] = [
    {
      label: 'Ringkasan',
      items: [
        { id: 'dashboard', label: 'Dashboard Utama', icon: LayoutDashboard },
      ],
    },
    {
      label: 'Master Data',
      items: [
        {
          id: 'master_tim',
          label: 'Master Tim',
          icon: Users,
          badge: isAdmin && pendingRequestsCount > 0 ? pendingRequestsCount : undefined,
        },
        { id: 'master_berkas', label: 'Master Berkas', icon: FolderKanban },
        { id: 'master_urusan', label: 'Master Urusan', icon: ClipboardList },
      ],
    },
    {
      label: 'Operasional',
      items: [
        { id: 'surat', label: 'Administrasi Surat', icon: Mail },
        { id: 'pekerjaan', label: 'Progres Pekerjaan', icon: Briefcase },
      ],
    },
    {
      label: 'Pelaporan',
      items: [
        { id: 'laporan', label: 'Laporan & Cetak', icon: Printer },
      ],
    },
  ];

  const handleNavClick = (id: AppModule) => {
    onSelectModule(id);
    setSidebarOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-100">
      {/* Brand */}
      <div className="flex items-center justify-between gap-3 px-5 py-5 border-b border-slate-800">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-md bg-white flex items-center justify-center shrink-0 overflow-hidden">
            {!emblemError ? (
              <img
                src={EMBLEM_IMG}
                alt="SIMPRUMA"
                referrerPolicy="no-referrer"
                onError={() => setEmblemError(true)}
                className="w-full h-full object-contain p-0.5"
              />
            ) : (
              <Building2 className="w-5 h-5 text-teal-700" />
            )}
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm font-semibold tracking-tight text-white truncate">
              SIMPRUMA
            </p>
            <p className="text-[11px] text-slate-400 truncate">
              Pengelolaan Perumahan
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Tutup menu"
          className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-md"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6" aria-label="Menu utama">
        {navGroups.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-2 text-[11px] font-medium text-slate-400 tracking-wide">
              {group.label}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm rounded-md transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-teal-700 text-white font-medium'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge !== undefined && (
                        <span className="text-xs font-mono tabular-nums font-semibold text-amber-300">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Account footer */}
      <div className="px-4 py-4 border-t border-slate-800">
        <div className="flex items-center gap-3 mb-3 min-w-0">
          <div className="w-9 h-9 rounded-md bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-semibold text-slate-100 shrink-0">
            {(user?.displayName || user?.email || 'U').slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-white truncate">
              {user?.displayName || 'Pengguna'}
            </p>
            <p className="text-[11px] text-slate-400 truncate">
              {userRole ? ROLE_LABELS[userRole] : 'Anggota Tim'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30 no-print">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden no-print flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] h-full z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-[11px] text-slate-500 truncate leading-tight">
                {breadcrumb}
              </p>
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate leading-tight">
                {pageTitle}
              </h1>
            </div>
          </div>

          {headerAction && (
            <div className="flex items-center gap-2 shrink-0">{headerAction}</div>
          )}
        </header>

        {/* Viewport content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
