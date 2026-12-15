'use client';

import type { MatchRecord } from '@/lib/types';
import { TeamLogo } from './TeamLogo';

interface MatchCardProps {
  match: MatchRecord;
  showPhase?: boolean;
}

export function MatchCard({ match, showPhase = true }: MatchCardProps) {
  const badgeStyle =
    match.resultado === 'Victoria'
      ? 'bg-[#dff2e9] text-[var(--green)]'
      : match.resultado === 'Empate'
      ? 'bg-[#fff1d7] text-[#8b6415]'
      : 'bg-[#f8e2df] text-[var(--red)]';

  const badgeText =
    match.resultado === 'Victoria'
      ? 'Ganado'
      : match.resultado === 'Empate'
      ? 'Empate'
      : 'Perdido';

  const golesStr = match.goleadores.length > 0 ? match.goleadores.join(', ') : 'Sin goles';
  const citadosStr = match.citados.length > 0 ? match.citados.join(', ') : 'No registrado';

  return (
    <article className="grid gap-2 p-3 border border-[#e6edf2] rounded-lg bg-[#fbfcfd]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center flex-wrap gap-1.5 font-extrabold text-sm text-[var(--ink)]">
          <span>
            Old Boys {match.g_favor}-{match.g_contra}
          </span>
          {match.isWO && (
            <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
              W.O.
            </span>
          )}
          <TeamLogo name={match.rival} logoUrl={match.rivalLogo} size="xs" />
          <span>{match.rival}</span>
        </div>
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold shrink-0 ${badgeStyle}`}
        >
          {badgeText}
        </span>
      </div>

      <div className="text-xs text-[var(--muted)]">
        {match.fecha} · {match.competencia}
        {showPhase && match.fase ? ` · ${match.fase}` : ''}
      </div>

      <div className="text-[13px] text-[var(--muted)] space-y-1 pt-0.5">
        <div>
          <strong className="text-[var(--ink)]">Goles:</strong> {golesStr}
        </div>
        {match.autogoles.length > 0 && (
          <div>
            <strong className="text-[var(--ink)]">Autogoles:</strong> {match.autogoles.join(', ')}
          </div>
        )}
        {match.rojas.length > 0 && (
          <div>
            <strong className="text-[var(--ink)]">Tarjetas Rojas:</strong> {match.rojas.join(', ')}
          </div>
        )}
        <div>
          <strong className="text-[var(--ink)]">Citados:</strong> {citadosStr}
        </div>
      </div>
    </article>
  );
}
