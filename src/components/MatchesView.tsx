'use client';

import { useMemo, useState } from 'react';
import type { MatchRecord } from '@/lib/types';
import { MatchCard } from './MatchCard';

interface MatchesViewProps {
  historial: MatchRecord[];
}

type MatchSortKey = 'date' | 'rival' | 'competition' | 'gf' | 'gc' | 'result';

export function MatchesView({ historial }: MatchesViewProps) {
  const [sort, setSort] = useState<{ key: MatchSortKey; dir: 'asc' | 'desc' }>({
    key: 'date',
    dir: 'desc',
  });
  const [yearFilter, setYearFilter] = useState('all');
  const [compFilter, setCompFilter] = useState('all');
  const [resultFilter, setResultFilter] = useState('all');
  const [dgFilter, setDgFilter] = useState('');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const years = useMemo(
    () =>
      Array.from(new Set(historial.map((m) => m.year).filter((y) => y && y !== 'Desconocido')))
        .sort()
        .reverse(),
    [historial]
  );

  const comps = useMemo(
    () =>
      Array.from(
        new Set(historial.map((m) => m.competencia).filter((c) => c && c !== 'Desconocido'))
      ).sort(),
    [historial]
  );

  const filtered = useMemo(() => {
    const list = historial.filter((m) => {
      if (yearFilter !== 'all' && m.year !== yearFilter) return false;
      if (compFilter !== 'all' && m.competencia !== compFilter) return false;
      if (resultFilter !== 'all') {
        const resLetter = m.resultado === 'Victoria' ? 'G' : m.resultado === 'Empate' ? 'E' : 'P';
        if (resLetter !== resultFilter) return false;
      }
      if (dgFilter.trim() !== '') {
        const dgVal = parseInt(dgFilter.replace(/\s/g, ''), 10);
        if (!Number.isNaN(dgVal) && m.g_favor - m.g_contra !== dgVal) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let va: string | number = 0;
      let vb: string | number = 0;
      switch (sort.key) {
        case 'date':
          va = a.isoFecha;
          vb = b.isoFecha;
          break;
        case 'rival':
          va = a.rival.toLowerCase();
          vb = b.rival.toLowerCase();
          break;
        case 'competition':
          va = a.competencia.toLowerCase();
          vb = b.competencia.toLowerCase();
          break;
        case 'gf':
          va = a.g_favor;
          vb = b.g_favor;
          break;
        case 'gc':
          va = a.g_contra;
          vb = b.g_contra;
          break;
        case 'result':
          va = a.resultado === 'Victoria' ? 3 : a.resultado === 'Empate' ? 2 : 1;
          vb = b.resultado === 'Victoria' ? 3 : b.resultado === 'Empate' ? 2 : 1;
          break;
      }
      if (va < vb) return sort.dir === 'asc' ? -1 : 1;
      if (va > vb) return sort.dir === 'asc' ? 1 : -1;
      return 0;
    });

    return list;
  }, [historial, yearFilter, compFilter, resultFilter, dgFilter, sort]);

  const handleSort = (key: MatchSortKey) => {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'rival' || key === 'competition' ? 'asc' : 'desc' }
    );
  };

  const sortButtons: { key: MatchSortKey; label: string }[] = [
    { key: 'date', label: 'Fecha' },
    { key: 'rival', label: 'Rival' },
    { key: 'competition', label: 'Competencia' },
    { key: 'gf', label: 'GF' },
    { key: 'gc', label: 'GC' },
    { key: 'result', label: 'Resultado' },
  ];

  return (
    <section>
      <article className="panel-card p-4 flex flex-col lg:h-[calc(100vh-146px)]">
        <div className="flex items-baseline justify-between gap-3 mb-3">
          <h2 className="text-lg font-bold text-[var(--ink)]">Partidos</h2>
          <span className="text-[13px] text-[var(--muted)]">{filtered.length} partidos</span>
        </div>

        <div className="flex flex-wrap gap-1.5 mb-3">
          {sortButtons.map((btn) => {
            const isActive = sort.key === btn.key;
            return (
              <button
                key={btn.key}
                type="button"
                onClick={() => handleSort(btn.key)}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-bold transition ${
                  isActive
                    ? 'border-[var(--blue)] bg-[#eef5fc] text-[var(--blue)]'
                    : 'border-[var(--line)] bg-[#f8fafb] text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                {btn.label}
                <span className="text-[10px]">
                  {isActive ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setMobileFiltersOpen((v) => !v)}
          className="md:hidden w-full mb-3 py-2.5 px-3 rounded-lg bg-[var(--bg)] border border-[var(--line)] font-bold text-sm text-[var(--ink)]"
        >
          {mobileFiltersOpen ? 'Ocultar Filtros ▴' : 'Mostrar Filtros ▾'}
        </button>

        <div
          className={`${
            mobileFiltersOpen ? 'grid' : 'hidden md:grid'
          } grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-3.5 p-3 rounded-lg border border-[#edf1f4] bg-[#fbfcfd]`}
        >
          <label className="grid gap-1 text-xs font-medium text-[var(--muted)]">
            Año
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="min-h-[38px] rounded-md border border-[var(--line)] bg-white px-2.5 text-sm text-[var(--ink)]"
            >
              <option value="all">Todos los años</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1 text-xs font-medium text-[var(--muted)]">
            Competencia
            <select
              value={compFilter}
              onChange={(e) => setCompFilter(e.target.value)}
              className="min-h-[38px] rounded-md border border-[var(--line)] bg-white px-2.5 text-sm text-[var(--ink)]"
            >
              <option value="all">Todas</option>
              {comps.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1 text-xs font-medium text-[var(--muted)]">
            Resultado
            <select
              value={resultFilter}
              onChange={(e) => setResultFilter(e.target.value)}
              className="min-h-[38px] rounded-md border border-[var(--line)] bg-white px-2.5 text-sm text-[var(--ink)]"
            >
              <option value="all">Todos</option>
              <option value="G">Ganados</option>
              <option value="E">Empatados</option>
              <option value="P">Perdidos</option>
            </select>
          </label>

          <label className="grid gap-1 text-xs font-medium text-[var(--muted)]">
            DG
            <input
              type="number"
              value={dgFilter}
              onChange={(e) => setDgFilter(e.target.value)}
              placeholder="+2 / -3"
              className="min-h-[38px] rounded-md border border-[var(--line)] bg-white px-2.5 text-sm text-[var(--ink)]"
            />
          </label>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 min-h-0">
          {filtered.length === 0 ? (
            <p className="text-sm text-[var(--muted)] py-6">
              No hay partidos que coincidan con los filtros.
            </p>
          ) : (
            filtered.map((m) => <MatchCard key={m.id_partido} match={m} />)
          )}
        </div>
      </article>
    </section>
  );
}
