'use client';

import { useState } from 'react';
import type { DashboardData } from '@/lib/types';

interface DashboardViewProps {
  data: DashboardData;
}

export function DashboardView({ data }: DashboardViewProps) {
  const [yearMetric, setYearMetric] = useState<'record' | 'goals'>('record');
  const [compMetric, setCompMetric] = useState<'record' | 'goals'>('record');

  const st = data.stats;
  const years = Object.keys(data.yearlyStats).sort((a, b) => Number(b) - Number(a));
  const comps = Object.keys(data.compStats).sort((a, b) => {
    const ca = data.compStats[a];
    const cb = data.compStats[b];
    return cb.w + cb.d + cb.l - (ca.w + ca.d + ca.l);
  });

  const kpis = [
    { label: 'Partidos', value: st.jugados },
    { label: 'PG', value: st.victorias },
    { label: 'PE', value: st.empates },
    { label: 'PP', value: st.derrotas },
    { label: 'Rendimiento', value: `${st.rendimiento}%` },
    { label: 'Goles a favor', value: st.golesFavor },
    { label: 'Jugadores', value: st.jugadoresActivos },
  ];

  return (
    <section className="space-y-3">
      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="panel-card p-4">
            <span className="text-[13px] text-[var(--muted)]">{kpi.label}</span>
            <strong className="block mt-2 text-[28px] leading-none font-extrabold text-[var(--ink)]">
              {kpi.value}
            </strong>
          </div>
        ))}
      </div>

      {/* Gráficos de barras */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <article className="panel-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
            <h2 className="text-lg font-bold text-[var(--ink)]">Rendimiento por Año</h2>
            <div className="inline-flex gap-1 p-0.5 rounded-full border border-[var(--line)] bg-[#f8fafb]">
              <button
                type="button"
                onClick={() => setYearMetric('record')}
                className={`rounded-full px-2.5 py-1 text-xs font-extrabold transition ${
                  yearMetric === 'record'
                    ? 'bg-[var(--nav)] text-white'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                PG-PE-PP
              </button>
              <button
                type="button"
                onClick={() => setYearMetric('goals')}
                className={`rounded-full px-2.5 py-1 text-xs font-extrabold transition ${
                  yearMetric === 'goals'
                    ? 'bg-[var(--nav)] text-white'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                GF-GC
              </button>
            </div>
          </div>

          <div className="grid gap-2.5">
            {years.map((year) => {
              const ys = data.yearlyStats[year];
              if (yearMetric === 'goals') {
                const total = ys.gf + ys.gc;
                const pgf = total ? (ys.gf / total) * 100 : 0;
                const pgc = total ? (ys.gc / total) * 100 : 0;
                return (
                  <div
                    key={year}
                    className="grid grid-cols-[48px_minmax(0,1fr)_72px] gap-2.5 items-center min-h-[28px]"
                  >
                    <div className="text-sm font-medium">{year}</div>
                    <div className="flex h-3.5 rounded-full bg-[#edf1f4] overflow-hidden">
                      {ys.gf > 0 && (
                        <div className="bg-[var(--green)]" style={{ width: `${pgf}%` }} />
                      )}
                      {ys.gc > 0 && (
                        <div className="bg-[var(--red)]" style={{ width: `${pgc}%` }} />
                      )}
                    </div>
                    <div className="text-right font-bold text-[13px]">
                      {ys.gf}-{ys.gc}
                    </div>
                  </div>
                );
              }
              const total = ys.w + ys.d + ys.l;
              const pw = total ? (ys.w / total) * 100 : 0;
              const pd = total ? (ys.d / total) * 100 : 0;
              const pl = total ? (ys.l / total) * 100 : 0;
              return (
                <div
                  key={year}
                  className="grid grid-cols-[48px_minmax(0,1fr)_72px] gap-2.5 items-center min-h-[28px]"
                >
                  <div className="text-sm font-medium">{year}</div>
                  <div className="flex h-3.5 rounded-full bg-[#edf1f4] overflow-hidden">
                    {ys.w > 0 && <div className="bg-[var(--green)]" style={{ width: `${pw}%` }} />}
                    {ys.d > 0 && <div className="bg-[var(--amber)]" style={{ width: `${pd}%` }} />}
                    {ys.l > 0 && <div className="bg-[var(--red)]" style={{ width: `${pl}%` }} />}
                  </div>
                  <div className="text-right font-bold text-[13px]">
                    {ys.w}-{ys.d}-{ys.l}
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        <article className="panel-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
            <h2 className="text-lg font-bold text-[var(--ink)]">Rendimiento por Competencia</h2>
            <div className="inline-flex gap-1 p-0.5 rounded-full border border-[var(--line)] bg-[#f8fafb]">
              <button
                type="button"
                onClick={() => setCompMetric('record')}
                className={`rounded-full px-2.5 py-1 text-xs font-extrabold transition ${
                  compMetric === 'record'
                    ? 'bg-[var(--nav)] text-white'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                PG-PE-PP
              </button>
              <button
                type="button"
                onClick={() => setCompMetric('goals')}
                className={`rounded-full px-2.5 py-1 text-xs font-extrabold transition ${
                  compMetric === 'goals'
                    ? 'bg-[var(--nav)] text-white'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                GF-GC
              </button>
            </div>
          </div>

          <div className="grid gap-2.5">
            {comps.map((comp) => {
              const cs = data.compStats[comp];
              if (compMetric === 'goals') {
                const total = cs.gf + cs.gc;
                const pgf = total ? (cs.gf / total) * 100 : 0;
                const pgc = total ? (cs.gc / total) * 100 : 0;
                return (
                  <div
                    key={comp}
                    className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5 min-h-[28px]"
                  >
                    <div
                      className="sm:w-[140px] shrink-0 text-sm truncate text-[var(--ink)] font-medium sm:font-normal"
                      title={comp}
                    >
                      {comp}
                    </div>
                    <div className="flex-1 grid grid-cols-[minmax(0,1fr)_72px] gap-2.5 items-center">
                      <div className="flex h-3.5 rounded-full bg-[#edf1f4] overflow-hidden">
                        {cs.gf > 0 && (
                          <div className="bg-[var(--green)]" style={{ width: `${pgf}%` }} />
                        )}
                        {cs.gc > 0 && (
                          <div className="bg-[var(--red)]" style={{ width: `${pgc}%` }} />
                        )}
                      </div>
                      <div className="text-right font-bold text-[13px]">
                        {cs.gf}-{cs.gc}
                      </div>
                    </div>
                  </div>
                );
              }
              const total = cs.w + cs.d + cs.l;
              const pw = total ? (cs.w / total) * 100 : 0;
              const pd = total ? (cs.d / total) * 100 : 0;
              const pl = total ? (cs.l / total) * 100 : 0;
              return (
                <div
                  key={comp}
                  className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5 min-h-[28px]"
                >
                  <div
                    className="sm:w-[140px] shrink-0 text-sm truncate text-[var(--ink)] font-medium sm:font-normal"
                    title={comp}
                  >
                    {comp}
                  </div>
                  <div className="flex-1 grid grid-cols-[minmax(0,1fr)_72px] gap-2.5 items-center">
                    <div className="flex h-3.5 rounded-full bg-[#edf1f4] overflow-hidden">
                      {cs.w > 0 && (
                        <div className="bg-[var(--green)]" style={{ width: `${pw}%` }} />
                      )}
                      {cs.d > 0 && (
                        <div className="bg-[var(--amber)]" style={{ width: `${pd}%` }} />
                      )}
                      {cs.l > 0 && <div className="bg-[var(--red)]" style={{ width: `${pl}%` }} />}
                    </div>
                    <div className="text-right font-bold text-[13px]">
                      {cs.w}-{cs.d}-{cs.l}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      </div>

      {/* Rankings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <article className="panel-card p-4">
          <div className="flex items-baseline justify-between mb-3.5">
            <h2 className="text-lg font-bold text-[var(--ink)]">Goleadores</h2>
            <span className="text-[13px] text-[var(--muted)]">Top 10</span>
          </div>
          {data.goleadores.length === 0 ? (
            <p className="text-sm text-[var(--muted)] py-4">No hay goleadores registrados.</p>
          ) : (
            <div className="divide-y divide-[#eef2f4]">
              {data.goleadores.map((g, idx) => (
                <div key={g.nombre} className="flex items-center justify-between py-2 text-sm">
                  <div className="flex items-center gap-2.5">
                    <span className="w-5 text-xs font-bold text-[var(--muted)]">{idx + 1}.</span>
                    <strong className="font-semibold text-[var(--ink)]">{g.nombre}</strong>
                  </div>
                  <strong className="font-extrabold text-[var(--ink)]">{g.count}</strong>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="panel-card p-4">
          <div className="flex items-baseline justify-between mb-3.5">
            <h2 className="text-lg font-bold text-[var(--ink)]">Citaciones</h2>
            <span className="text-[13px] text-[var(--muted)]">Top 10</span>
          </div>
          {data.citados.length === 0 ? (
            <p className="text-sm text-[var(--muted)] py-4">No hay citaciones registradas.</p>
          ) : (
            <div className="divide-y divide-[#eef2f4]">
              {data.citados.map((c, idx) => (
                <div key={c.nombre} className="flex items-center justify-between py-2 text-sm">
                  <div className="flex items-center gap-2.5">
                    <span className="w-5 text-xs font-bold text-[var(--muted)]">{idx + 1}.</span>
                    <strong className="font-semibold text-[var(--ink)]">{c.nombre}</strong>
                  </div>
                  <strong className="font-extrabold text-[var(--ink)]">{c.count}</strong>
                </div>
              ))}
            </div>
          )}
        </article>
      </div>
    </section>
  );
}
