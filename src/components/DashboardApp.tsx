'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { loadDashboardData } from '@/lib/dashboard-data';
import type { DashboardData } from '@/lib/types';
import { DashboardView } from './DashboardView';
import { RivalsView } from './RivalsView';
import { PlayersView } from './PlayersView';
import { MatchesView } from './MatchesView';
import { AdminModal } from './AdminModal';

type ViewId = 'dashboard' | 'rivals' | 'players' | 'matches';

const NAV_TABS: { id: ViewId; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'rivals', label: 'Rivales' },
  { id: 'players', label: 'Jugadores' },
  { id: 'matches', label: 'Partidos' },
];

export function DashboardApp() {
  const [activeView, setActiveView] = useState<ViewId>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await loadDashboardData();
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cargando datos desde Supabase.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const yearRange = useMemo(() => {
    if (!data) return '2024-2026';
    const years = Object.keys(data.yearlyStats)
      .map(Number)
      .filter((n) => !Number.isNaN(n))
      .sort((a, b) => a - b);
    if (years.length === 0) return '2024-2026';
    if (years.length === 1) return String(years[0]);
    return `${years[0]}-${years[years.length - 1]}`;
  }, [data]);

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 bottom-0 z-40 w-[270px] h-screen bg-[var(--nav)] text-white p-5 flex flex-col shrink-0 shadow-xl transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex items-center gap-3 mb-7">
          <div className="grid place-items-center w-16 h-16 shrink-0 bg-white border-2 border-white rounded-[10px] overflow-hidden">
            <img
              src="/azul.png"
              alt="Escudo Old Boys"
              className="w-[54px] h-[54px] object-contain"
            />
          </div>
          <div>
            <strong className="block text-xl leading-tight">Old Boys</strong>
            <span className="block text-[13px] text-[#aab6c0]">{yearRange}</span>
          </div>
        </div>

        <nav className="grid gap-2 mb-6" aria-label="Vistas">
          {NAV_TABS.map((tab) => {
            const active = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveView(tab.id);
                  setSidebarOpen(false);
                }}
                className={`text-left rounded-lg px-3 py-2.5 text-sm font-medium border transition ${
                  active
                    ? 'bg-[var(--nav-soft)] text-white border-[#314352]'
                    : 'text-[#dce4ea] border-transparent hover:bg-[var(--nav-soft)] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            setAdminOpen(true);
          }}
          className="mt-auto rounded-lg border border-white/10 py-3 px-4 text-sm font-semibold text-[#aab6c0] bg-gradient-to-br from-[#1c2a36] to-[#101820] hover:text-white hover:border-white/30 transition shadow-md"
        >
          Modo Admin
        </button>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
        />
      )}

      {/* Main */}
      <main className="flex-1 min-w-0 p-4 sm:p-6">
        <header className="flex items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Abrir menú"
              className="lg:hidden text-[28px] leading-none text-[var(--blue)] p-0"
            >
              ☰
            </button>
            <div>
              <h1 className="text-3xl sm:text-[40px] font-extrabold leading-none text-[var(--ink)]">
                Estadísticas
              </h1>
              <p className="mt-1.5 text-sm text-[var(--muted)]">
                {loading
                  ? '⏳ Sincronizando con Supabase...'
                  : error
                  ? `❌ ${error}`
                  : 'Datos actualizados'}
              </p>
            </div>
          </div>
        </header>

        {!data && loading && (
          <div className="panel-card p-10 text-center text-sm text-[var(--muted)]">
            Cargando estadísticas de Old Boys...
          </div>
        )}

        {!data && error && (
          <div className="panel-card p-6 border-[var(--red)] text-sm text-[var(--red)]">
            <strong>No se pudieron cargar los datos:</strong> {error}
          </div>
        )}

        {data && (
          <>
            {activeView === 'dashboard' && <DashboardView data={data} />}
            {activeView === 'rivals' && <RivalsView rivalStats={data.rivalStats} />}
            {activeView === 'players' && <PlayersView playerStats={data.playerStats} />}
            {activeView === 'matches' && <MatchesView historial={data.historial} />}
          </>
        )}
      </main>

      <AdminModal
        open={adminOpen}
        onClose={() => setAdminOpen(false)}
        catalogs={data?.catalogs ?? null}
        onSaved={refresh}
      />
    </div>
  );
}
