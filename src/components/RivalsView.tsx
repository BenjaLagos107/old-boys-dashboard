'use client';

import { useMemo, useState } from 'react';
import type { RivalStat } from '@/lib/types';
import { TeamLogo } from './TeamLogo';
import { MatchCard } from './MatchCard';

interface RivalsViewProps {
  rivalStats: RivalStat[];
}

type RivalSortKey = 'rival' | 'pj' | 'wins' | 'draws' | 'losses' | 'gf' | 'gc' | 'performance';

export function RivalsView({ rivalStats }: RivalsViewProps) {
  const [sort, setSort] = useState<{ key: RivalSortKey; dir: 'asc' | 'desc' }>({
    key: 'pj',
    dir: 'desc',
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [detailTab, setDetailTab] = useState<'partidos' | 'goleadores'>('partidos');

  const sorted = useMemo(() => {
    const copy = [...rivalStats];
    copy.sort((a, b) => {
      let va: string | number = 0;
      let vb: string | number = 0;
      switch (sort.key) {
        case 'rival':
          va = a.nombre.toLowerCase();
          vb = b.nombre.toLowerCase();
          break;
        case 'pj':
          va = a.pj;
          vb = b.pj;
          break;
        case 'wins':
          va = a.w;
          vb = b.w;
          break;
        case 'draws':
          va = a.d;
          vb = b.d;
          break;
        case 'losses':
          va = a.l;
          vb = b.l;
          break;
        case 'gf':
          va = a.gf;
          vb = b.gf;
          break;
        case 'gc':
          va = a.gc;
          vb = b.gc;
          break;
        case 'performance':
          va = a.rend;
          vb = b.rend;
          break;
      }
      if (va < vb) return sort.dir === 'asc' ? -1 : 1;
      if (va > vb) return sort.dir === 'asc' ? 1 : -1;
      return 0;
    });
    return copy;
  }, [rivalStats, sort]);

  const activeRival = useMemo(() => {
    if (selectedId) {
      const found = sorted.find((r) => r.id_rival === selectedId);
      if (found) return found;
    }
    return sorted[0] || null;
  }, [sorted, selectedId]);

  const rivalScorers = useMemo(() => {
    if (!activeRival) return [];
    const counts: Record<string, number> = {};
    for (const m of activeRival.partidos) {
      for (const g of m.goleadores) {
        counts[g] = (counts[g] || 0) + 1;
      }
    }
    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [activeRival]);

  const handleSort = (key: RivalSortKey) => {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'rival' ? 'asc' : 'desc' }
    );
  };

  const columns: { key: RivalSortKey; label: string }[] = [
    { key: 'rival', label: 'Rival' },
    { key: 'pj', label: 'PJ' },
    { key: 'wins', label: 'G' },
    { key: 'draws', label: 'E' },
    { key: 'losses', label: 'P' },
    { key: 'gf', label: 'GF' },
    { key: 'gc', label: 'GC' },
    { key: 'performance', label: 'Rend.' },
  ];

  return (
    <section className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] gap-3 lg:h-[calc(100vh-146px)]">
      {/* Tabla de rivales */}
      <article className="panel-card p-4 flex flex-col min-h-0">
        <div className="flex items-baseline justify-between gap-3 mb-3.5">
          <h2 className="text-lg font-bold text-[var(--ink)]">Historial contra rivales</h2>
          <span className="text-[13px] text-[var(--muted)]">{sorted.length} rivales</span>
        </div>

        <div className="overflow-auto flex-1 min-h-0">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#edf1f4]">
                {columns.map((col) => {
                  const isActive = sort.key === col.key;
                  return (
                    <th
                      key={col.key}
                      className="sticky top-0 z-10 bg-white py-2.5 px-2 text-left text-xs font-bold uppercase text-[var(--muted)] whitespace-nowrap"
                    >
                      <button
                        type="button"
                        onClick={() => handleSort(col.key)}
                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 transition ${
                          isActive
                            ? 'bg-[#eef5fc] text-[var(--blue)] font-bold'
                            : 'hover:bg-[#eaf1f5] hover:text-[var(--ink)]'
                        }`}
                      >
                        {col.label}
                        <span className="text-[10px]">
                          {isActive ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}
                        </span>
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => {
                const isSelected = activeRival?.id_rival === r.id_rival;
                return (
                  <tr
                    key={r.id_rival}
                    onClick={() => {
                      setSelectedId(r.id_rival);
                      setDetailTab('partidos');
                      setMobileOpen(true);
                    }}
                    className={`border-b border-[#edf1f4] cursor-pointer transition whitespace-nowrap ${
                      isSelected ? 'bg-[#f0f6fb]' : 'hover:bg-[#f4f8fb]'
                    }`}
                  >
                    <td className="py-2.5 px-2">
                      <div className="inline-flex items-center gap-2.5">
                        <TeamLogo name={r.nombre} logoUrl={r.logo_url} size="md" />
                        <strong className="font-semibold text-[var(--ink)]">{r.nombre}</strong>
                      </div>
                    </td>
                    <td className="py-2.5 px-2">{r.pj}</td>
                    <td className="py-2.5 px-2">{r.w}</td>
                    <td className="py-2.5 px-2">{r.d}</td>
                    <td className="py-2.5 px-2">{r.l}</td>
                    <td className="py-2.5 px-2">{r.gf}</td>
                    <td className="py-2.5 px-2">{r.gc}</td>
                    <td className="py-2.5 px-2 font-bold">{r.rend}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </article>

      {/* Panel de detalle (lateral en desktop, overlay full-screen en móvil) */}
      <article
        className={`panel-card p-4 flex-col min-h-0 ${
          mobileOpen
            ? 'fixed inset-0 z-50 rounded-none bg-[var(--bg)] flex lg:static lg:rounded-[10px] lg:bg-white'
            : 'hidden lg:flex'
        }`}
      >
        {activeRival ? (
          <>
            <div className="relative mb-3">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="lg:hidden absolute top-0 right-0 w-8 h-8 rounded-full bg-white border border-[var(--line)] grid place-items-center font-bold text-[var(--ink)]"
                aria-label="Cerrar detalle"
              >
                ✕
              </button>
              <span className="text-xs font-extrabold text-[var(--muted)]">
                {activeRival.pj} partidos
              </span>
              <div className="flex items-center gap-3 mt-1.5 pr-10">
                <TeamLogo name={activeRival.nombre} logoUrl={activeRival.logo_url} size="lg" />
                <h2 className="text-2xl font-extrabold text-[var(--ink)] truncate">
                  {activeRival.nombre}
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 mb-3">
              <div className="bg-[#f5f8fa] rounded-lg p-2.5 border border-[#e7eef3]">
                <span className="block text-xs text-[var(--muted)]">Registro</span>
                <strong className="block mt-1 text-xl font-extrabold">
                  {activeRival.w}-{activeRival.d}-{activeRival.l}
                </strong>
              </div>
              <div className="bg-[#f5f8fa] rounded-lg p-2.5 border border-[#e7eef3]">
                <span className="block text-xs text-[var(--muted)]">Goles</span>
                <strong className="block mt-1 text-xl font-extrabold">
                  {activeRival.gf}-{activeRival.gc}
                </strong>
              </div>
              <div className="bg-[#f5f8fa] rounded-lg p-2.5 border border-[#e7eef3]">
                <span className="block text-xs text-[var(--muted)]">Rend.</span>
                <strong className="block mt-1 text-xl font-extrabold">{activeRival.rend}%</strong>
              </div>
            </div>

            <div className="flex gap-2 p-1 rounded-lg bg-[var(--bg)] border border-[var(--line)] mb-3">
              <button
                type="button"
                onClick={() => setDetailTab('partidos')}
                className={`flex-1 py-1.5 text-[13px] font-semibold rounded-md transition ${
                  detailTab === 'partidos'
                    ? 'bg-white text-[var(--ink)] shadow-sm'
                    : 'text-[var(--muted)]'
                }`}
              >
                Partidos
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('goleadores')}
                className={`flex-1 py-1.5 text-[13px] font-semibold rounded-md transition ${
                  detailTab === 'goleadores'
                    ? 'bg-white text-[var(--ink)] shadow-sm'
                    : 'text-[var(--muted)]'
                }`}
              >
                Goleadores
              </button>
            </div>

            {detailTab === 'partidos' ? (
              <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 min-h-0">
                {activeRival.partidos.length === 0 ? (
                  <p className="text-sm text-[var(--muted)] py-4">No hay partidos registrados.</p>
                ) : (
                  activeRival.partidos.map((m) => <MatchCard key={m.id_partido} match={m} />)
                )}
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto min-h-0">
                {rivalScorers.length === 0 ? (
                  <p className="text-sm text-[var(--muted)] py-4">No hay goleadores registrados.</p>
                ) : (
                  <div className="bg-white border border-[var(--line)] rounded-xl px-4 divide-y divide-[var(--line)]">
                    {rivalScorers.map((s) => (
                      <div
                        key={s.name}
                        className="flex items-center justify-between py-3 text-[15px]"
                      >
                        <strong className="font-bold text-[var(--ink)]">{s.name}</strong>
                        <strong className="font-extrabold text-[var(--ink)]">{s.count}</strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-[var(--muted)] py-6">Selecciona un rival para ver el detalle.</p>
        )}
      </article>
    </section>
  );
}
