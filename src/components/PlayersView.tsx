'use client';

import { useMemo, useState } from 'react';
import type { PlayerStat } from '@/lib/types';
import { MatchCard } from './MatchCard';

interface PlayersViewProps {
  playerStats: PlayerStat[];
}

type PlayerSortKey = 'name' | 'goals' | 'citations' | 'ratio' | 'redCards' | 'years' | 'autogoles';

export function PlayersView({ playerStats }: PlayersViewProps) {
  const [yearFilter, setYearFilter] = useState('all');
  const [compFilter, setCompFilter] = useState('all');
  const [sort, setSort] = useState<{ key: PlayerSortKey; dir: 'asc' | 'desc' }>({
    key: 'goals',
    dir: 'desc',
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [detailTab, setDetailTab] = useState<'comp' | 'goals' | 'matches'>('comp');
  const [rivalFilter, setRivalFilter] = useState('all');

  const filterOptions = useMemo(() => {
    const years = new Set<string>();
    const comps = new Set<string>();
    for (const p of playerStats) {
      p.years.forEach((y) => {
        if (y && y !== 'Desconocido') years.add(y);
      });
      Object.keys(p.competencias).forEach((c) => {
        if (c && c !== 'Desconocido') comps.add(c);
      });
    }
    return {
      years: Array.from(years).sort().reverse(),
      comps: Array.from(comps).sort(),
    };
  }, [playerStats]);

  const filteredAndSorted = useMemo(() => {
    const computed: PlayerStat[] = [];

    for (const p of playerStats) {
      if (yearFilter === 'all' && compFilter === 'all') {
        computed.push(p);
        continue;
      }

      const playedMatches = p.partidos.filter((m) => {
        if (yearFilter !== 'all' && m.year !== yearFilter) return false;
        if (compFilter !== 'all' && m.competencia !== compFilter) return false;
        return true;
      });

      if (playedMatches.length === 0) continue;

      let goles = 0;
      let rojas = 0;
      let autogoles = 0;
      const competencias: Record<string, { cit: number; gol: number }> = {};
      const rivales: Record<string, { cit: number; gol: number }> = {};
      const years = new Set<string>();

      for (const m of playedMatches) {
        const gInMatch = m.goleadores.filter((n) => n === p.nombre).length;
        const rInMatch = m.rojas.filter((n) => n === p.nombre).length;
        const aInMatch = m.autogoles.filter((n) => n === p.nombre).length;
        goles += gInMatch;
        rojas += rInMatch;
        autogoles += aInMatch;
        years.add(m.year);

        if (!competencias[m.competencia]) competencias[m.competencia] = { cit: 0, gol: 0 };
        competencias[m.competencia].cit++;
        competencias[m.competencia].gol += gInMatch;

        if (!rivales[m.rival]) rivales[m.rival] = { cit: 0, gol: 0 };
        rivales[m.rival].cit++;
        rivales[m.rival].gol += gInMatch;
      }

      const citaciones = playedMatches.length;
      computed.push({
        ...p,
        goles,
        citaciones,
        rojas,
        autogoles,
        ratio: citaciones > 0 ? (goles / citaciones).toFixed(2) : '0.00',
        years: Array.from(years).sort(),
        competencias,
        rivales,
        partidos: playedMatches,
      });
    }

    computed.sort((a, b) => {
      let va: string | number = 0;
      let vb: string | number = 0;
      switch (sort.key) {
        case 'name':
          va = a.nombre.toLowerCase();
          vb = b.nombre.toLowerCase();
          break;
        case 'goals':
          va = a.goles;
          vb = b.goles;
          break;
        case 'citations':
          va = a.citaciones;
          vb = b.citaciones;
          break;
        case 'ratio':
          va = parseFloat(a.ratio);
          vb = parseFloat(b.ratio);
          break;
        case 'redCards':
          va = a.rojas;
          vb = b.rojas;
          break;
        case 'years':
          va = a.years.join(', ');
          vb = b.years.join(', ');
          break;
        case 'autogoles':
          va = a.autogoles;
          vb = b.autogoles;
          break;
      }
      if (va < vb) return sort.dir === 'asc' ? -1 : 1;
      if (va > vb) return sort.dir === 'asc' ? 1 : -1;
      return 0;
    });

    return computed;
  }, [playerStats, yearFilter, compFilter, sort]);

  const activePlayer = useMemo(() => {
    if (selectedId) {
      const found = filteredAndSorted.find((p) => p.id_jugador === selectedId);
      if (found) return found;
    }
    return filteredAndSorted[0] || null;
  }, [filteredAndSorted, selectedId]);

  const uniquePlayerRivals = useMemo(() => {
    if (!activePlayer) return [];
    return Array.from(new Set(activePlayer.partidos.map((m) => m.rival))).sort();
  }, [activePlayer]);

  const playerMatchesFiltered = useMemo(() => {
    if (!activePlayer) return [];
    if (rivalFilter === 'all') return activePlayer.partidos;
    return activePlayer.partidos.filter((m) => m.rival === rivalFilter);
  }, [activePlayer, rivalFilter]);

  const handleSort = (key: PlayerSortKey) => {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'name' ? 'asc' : 'desc' }
    );
  };

  const columns: { key: PlayerSortKey; label: string; hideMobile?: boolean }[] = [
    { key: 'name', label: 'Jugador' },
    { key: 'goals', label: 'Goles' },
    { key: 'citations', label: 'Cit.' },
    { key: 'ratio', label: 'Ratio' },
    { key: 'redCards', label: 'Rojas' },
    { key: 'years', label: 'Años', hideMobile: true },
    { key: 'autogoles', label: 'AG' },
  ];

  return (
    <section className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] gap-3 lg:h-[calc(100vh-146px)]">
      {/* Tabla de jugadores */}
      <article className="panel-card p-4 flex flex-col min-h-0">
        <div className="flex items-baseline justify-between gap-3 mb-2.5">
          <h2 className="text-lg font-bold text-[var(--ink)]">Estadísticas de jugadores</h2>
          <span className="text-[13px] text-[var(--muted)]">
            {filteredAndSorted.length} jugadores
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 mb-3">
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="w-full min-h-[38px] rounded-lg border border-[var(--line)] bg-white px-2.5 py-1.5 text-sm text-[var(--ink)]"
          >
            <option value="all">Todos los años</option>
            {filterOptions.years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <select
            value={compFilter}
            onChange={(e) => setCompFilter(e.target.value)}
            className="w-full min-h-[38px] rounded-lg border border-[var(--line)] bg-white px-2.5 py-1.5 text-sm text-[var(--ink)]"
          >
            <option value="all">Todas las competencias</option>
            {filterOptions.comps.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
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
                      className={`sticky top-0 z-10 bg-white py-2.5 px-2 text-left text-xs font-bold uppercase text-[var(--muted)] whitespace-nowrap ${
                        col.hideMobile ? 'hidden md:table-cell' : ''
                      }`}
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
              {filteredAndSorted.map((p) => {
                const isSelected = activePlayer?.id_jugador === p.id_jugador;
                return (
                  <tr
                    key={p.id_jugador}
                    onClick={() => {
                      setSelectedId(p.id_jugador);
                      setDetailTab('comp');
                      setRivalFilter('all');
                      setMobileOpen(true);
                    }}
                    className={`border-b border-[#edf1f4] cursor-pointer transition whitespace-nowrap ${
                      isSelected ? 'bg-[#f0f6fb]' : 'hover:bg-[#f4f8fb]'
                    }`}
                  >
                    <td className="py-2.5 px-2 font-semibold text-[var(--ink)]">{p.nombre}</td>
                    <td className="py-2.5 px-2">{p.goles}</td>
                    <td className="py-2.5 px-2">{p.citaciones}</td>
                    <td className="py-2.5 px-2">{p.ratio}</td>
                    <td className="py-2.5 px-2">{p.rojas}</td>
                    <td className="py-2.5 px-2 hidden md:table-cell text-xs text-[var(--muted)]">
                      {p.years.join(', ')}
                    </td>
                    <td className="py-2.5 px-2">{p.autogoles}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </article>

      {/* Detalle del jugador */}
      <article
        className={`panel-card p-4 flex-col min-h-0 ${
          mobileOpen
            ? 'fixed inset-0 z-50 rounded-none bg-[var(--bg)] flex lg:static lg:rounded-[10px] lg:bg-white'
            : 'hidden lg:flex'
        }`}
      >
        {activePlayer ? (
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
                {activePlayer.years.join(', ')}
              </span>
              <h2 className="text-2xl font-extrabold text-[var(--ink)] mt-1 pr-10">
                {activePlayer.nombre}
              </h2>
            </div>

            <div className="grid grid-cols-4 gap-2 mb-3">
              <div className="bg-[#f5f8fa] rounded-lg p-2.5 border border-[#e7eef3]">
                <span className="block text-[11px] text-[var(--muted)]">Goles</span>
                <strong className="block mt-1 text-xl font-extrabold">{activePlayer.goles}</strong>
              </div>
              <div className="bg-[#f5f8fa] rounded-lg p-2.5 border border-[#e7eef3]">
                <span className="block text-[11px] text-[var(--muted)]">Citaciones</span>
                <strong className="block mt-1 text-xl font-extrabold">
                  {activePlayer.citaciones}
                </strong>
              </div>
              <div className="bg-[#f5f8fa] rounded-lg p-2.5 border border-[#e7eef3]">
                <span className="block text-[11px] text-[var(--muted)]">Autogoles</span>
                <strong className="block mt-1 text-xl font-extrabold">
                  {activePlayer.autogoles}
                </strong>
              </div>
              <div className="bg-[#f5f8fa] rounded-lg p-2.5 border border-[#e7eef3]">
                <span className="block text-[11px] text-[var(--muted)]">Rojas</span>
                <strong className="block mt-1 text-xl font-extrabold">{activePlayer.rojas}</strong>
              </div>
            </div>

            <div className="flex gap-2 p-1 rounded-lg bg-[var(--bg)] border border-[var(--line)] mb-3">
              <button
                type="button"
                onClick={() => setDetailTab('comp')}
                className={`flex-1 py-1.5 text-[13px] font-semibold rounded-md transition ${
                  detailTab === 'comp'
                    ? 'bg-white text-[var(--ink)] shadow-sm'
                    : 'text-[var(--muted)]'
                }`}
              >
                Comp.
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('goals')}
                className={`flex-1 py-1.5 text-[13px] font-semibold rounded-md transition ${
                  detailTab === 'goals'
                    ? 'bg-white text-[var(--ink)] shadow-sm'
                    : 'text-[var(--muted)]'
                }`}
              >
                Goles
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('matches')}
                className={`flex-1 py-1.5 text-[13px] font-semibold rounded-md transition ${
                  detailTab === 'matches'
                    ? 'bg-white text-[var(--ink)] shadow-sm'
                    : 'text-[var(--muted)]'
                }`}
              >
                Partidos
              </button>
            </div>

            {detailTab === 'comp' && (
              <div className="flex-1 overflow-y-auto min-h-0">
                <div className="bg-white border border-[var(--line)] rounded-xl px-4 divide-y divide-[var(--line)]">
                  {Object.keys(activePlayer.competencias).length > 0 ? (
                    <>
                      <div className="flex items-center justify-between py-3 text-[11px] font-bold text-[var(--muted)]">
                        <span>COMPETENCIA</span>
                        <div className="flex gap-5 w-16 justify-end">
                          <span className="w-6 text-center">PJ</span>
                          <span className="w-6 text-center">G</span>
                        </div>
                      </div>
                      {Object.keys(activePlayer.competencias)
                        .sort()
                        .map((comp) => (
                          <div
                            key={comp}
                            className="flex items-center justify-between py-3 text-[15px]"
                          >
                            <strong className="font-bold text-[var(--ink)]">{comp}</strong>
                            <div className="flex gap-5 w-16 justify-end font-bold">
                              <span className="w-6 text-center">
                                {activePlayer.competencias[comp].cit}
                              </span>
                              <span className="w-6 text-center">
                                {activePlayer.competencias[comp].gol}
                              </span>
                            </div>
                          </div>
                        ))}
                    </>
                  ) : (
                    <div className="py-4 text-sm text-[var(--muted)] text-center">Sin datos</div>
                  )}
                </div>
              </div>
            )}

            {detailTab === 'goals' && (
              <div className="flex-1 overflow-y-auto min-h-0">
                {(() => {
                  const rivalsWithGoals = Object.keys(activePlayer.rivales)
                    .filter((r) => activePlayer.rivales[r].gol > 0)
                    .sort((a, b) => activePlayer.rivales[b].gol - activePlayer.rivales[a].gol);
                  if (rivalsWithGoals.length === 0) {
                    return (
                      <p className="text-sm text-[var(--muted)] py-4">No hay goles registrados.</p>
                    );
                  }
                  return (
                    <div className="bg-white border border-[var(--line)] rounded-xl px-4 divide-y divide-[var(--line)]">
                      {rivalsWithGoals.map((r) => (
                        <div
                          key={r}
                          className="flex items-center justify-between py-3 text-[15px]"
                        >
                          <strong className="font-bold text-[var(--ink)]">{r}</strong>
                          <strong className="font-extrabold text-[var(--ink)]">
                            {activePlayer.rivales[r].gol}
                          </strong>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            )}

            {detailTab === 'matches' && (
              <div className="flex flex-col flex-1 min-h-0">
                <div className="mb-2.5 flex justify-end">
                  <select
                    value={rivalFilter}
                    onChange={(e) => setRivalFilter(e.target.value)}
                    className="rounded-md border border-[var(--line)] bg-white px-2.5 py-1.5 text-[13px] text-[var(--ink)]"
                  >
                    <option value="all">Todos los rivales</option>
                    {uniquePlayerRivals.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 min-h-0">
                  {playerMatchesFiltered.length === 0 ? (
                    <p className="text-sm text-[var(--muted)] py-4">No hay partidos registrados.</p>
                  ) : (
                    playerMatchesFiltered.map((m) => (
                      <MatchCard key={m.id_partido} match={m} showPhase={false} />
                    ))
                  )}
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-[var(--muted)] py-6">
            Selecciona un jugador para ver sus estadísticas.
          </p>
        )}
      </article>
    </section>
  );
}
