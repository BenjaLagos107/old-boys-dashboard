import { getSupabase } from './supabase';
import type {
  ActivoRow,
  AdminCatalogs,
  CanchaRow,
  CategoriaRow,
  CompetenciaRow,
  DashboardData,
  EstadoPartidoRow,
  EventoRow,
  FaseRow,
  JugadorRow,
  MatchRecord,
  MatchResult,
  PartidoRow,
  PeriodStats,
  PlayerStat,
  PosicionRow,
  RivalRow,
  RivalStat,
  TipoEventoRow,
} from './types';

async function fetchAllRows<T>(table: string, orderBy?: string): Promise<T[]> {
  const supabase = getSupabase();
  const pageSize = 1000;
  const all: T[] = [];
  let from = 0;

  while (true) {
    let query = supabase.from(table).select('*').range(from, from + pageSize - 1);
    if (orderBy) {
      query = query.order(orderBy, { ascending: true });
    }
    const { data, error } = await query;
    if (error) {
      throw new Error(`Error leyendo ${table}: ${error.message}`);
    }
    if (!data || data.length === 0) break;
    all.push(...(data as T[]));
    if (data.length < pageSize) break;
    from += pageSize;
  }

  return all;
}

export async function fetchAllCatalogs(): Promise<AdminCatalogs> {
  const [
    competencias,
    canchas,
    categorias,
    rivales,
    fases,
    estados,
    jugadores,
    tiposEvento,
    partidos,
    posiciones,
    activos,
    eventos,
  ] = await Promise.all([
    fetchAllRows<CompetenciaRow>('competencias', 'id_competencia'),
    fetchAllRows<CanchaRow>('canchas', 'id_cancha'),
    fetchAllRows<CategoriaRow>('categorias', 'id_categoria'),
    fetchAllRows<RivalRow>('rivales', 'nombre'),
    fetchAllRows<FaseRow>('fases', 'id_fase'),
    fetchAllRows<EstadoPartidoRow>('estados_partidos', 'id_estado'),
    fetchAllRows<JugadorRow>('jugadores', 'nombre'),
    fetchAllRows<TipoEventoRow>('tipos_evento', 'id_tipo_evento'),
    fetchAllRows<PartidoRow>('partidos', 'fecha'),
    fetchAllRows<PosicionRow>('posiciones', 'id_posicion'),
    fetchAllRows<ActivoRow>('activos', 'id_activo'),
    fetchAllRows<EventoRow>('eventos', 'id_evento'),
  ]);

  return {
    competencias,
    canchas,
    categorias,
    rivales,
    fases,
    estados,
    jugadores,
    tiposEvento,
    partidos,
    posiciones,
    activos,
    eventos,
  };
}

function formatIsoToDmy(iso: string): string {
  if (!iso) return '';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function buildDashboardData(catalogs: AdminCatalogs): DashboardData {
  const {
    partidos,
    eventos,
    jugadores,
    rivales,
    competencias,
    fases,
    tiposEvento,
    categorias,
    canchas,
  } = catalogs;

  const rivalesMap = new Map(rivales.map((r) => [r.id_rival, r]));
  const competenciasMap = new Map(competencias.map((c) => [c.id_competencia, c.nombre]));
  const fasesMap = new Map(fases.map((f) => [f.id_fase, f.fase]));
  const categoriasMap = new Map(categorias.map((c) => [c.id_categoria, c.nombre]));
  const canchasMap = new Map(canchas.map((c) => [c.id_cancha, c.nombre]));
  const jugadoresMap = new Map(
    jugadores.map((j) => [j.id_jugador, `${j.nombre || ''} ${j.apellido || ''}`.trim()])
  );

  let idTipoGol: string | null = null;
  let idTipoCitacion: string | null = null;
  let idTipoRoja: string | null = null;
  let idTipoAutogol: string | null = null;

  for (const t of tiposEvento) {
    const nombre = (t.evento || '').trim().toLowerCase();
    if (nombre === 'gol') idTipoGol = t.id_tipo_evento;
    if (nombre.includes('citacion') || nombre.includes('citación')) idTipoCitacion = t.id_tipo_evento;
    if (nombre.includes('roja') || nombre.includes('expulsión')) idTipoRoja = t.id_tipo_evento;
    if (nombre.includes('autogol')) idTipoAutogol = t.id_tipo_evento;
  }

  const eventosPorPartido = new Map<
    string,
    { goleadores: string[]; citados: string[]; rojas: string[]; autogoles: string[] }
  >();

  for (const e of eventos) {
    let ev = eventosPorPartido.get(e.id_partido);
    if (!ev) {
      ev = { goleadores: [], citados: [], rojas: [], autogoles: [] };
      eventosPorPartido.set(e.id_partido, ev);
    }
    const nombreJugador = jugadoresMap.get(e.id_jugador) || 'Desconocido';
    if (e.id_tipo_evento === idTipoGol) ev.goleadores.push(nombreJugador);
    if (e.id_tipo_evento === idTipoCitacion) ev.citados.push(nombreJugador);
    if (e.id_tipo_evento === idTipoRoja) ev.rojas.push(nombreJugador);
    if (e.id_tipo_evento === idTipoAutogol) ev.autogoles.push(nombreJugador);
  }

  let jugados = 0;
  let victorias = 0;
  let empates = 0;
  let derrotas = 0;
  let golesFavor = 0;
  let golesContra = 0;

  const historial: MatchRecord[] = [];
  const yearlyStats: Record<string, PeriodStats> = {};
  const compStats: Record<string, PeriodStats> = {};
  const rivalStatsMap = new Map<string, RivalStat>();

  for (const p of partidos) {
    const isoFecha = p.fecha || '';
    const year = isoFecha ? isoFecha.slice(0, 4) : 'Desconocido';
    const ts = isoFecha ? new Date(`${isoFecha}T12:00:00Z`).getTime() : 0;
    const rivalObj = p.id_rival ? rivalesMap.get(p.id_rival) : undefined;
    const rivalName = rivalObj?.nombre || 'Desconocido';
    const rivalLogo = rivalObj?.logo_url || null;
    const compName = (p.id_competencia && competenciasMap.get(p.id_competencia)) || 'Desconocido';
    const faseName = (p.id_fase && fasesMap.get(p.id_fase)) || '';
    const catName = (p.id_categoria && categoriasMap.get(p.id_categoria)) || 'Desconocido';
    const canchaName = (p.id_cancha && canchasMap.get(p.id_cancha)) || '';
    const evInfo = eventosPorPartido.get(p.id_partido) || {
      goleadores: [],
      citados: [],
      rojas: [],
      autogoles: [],
    };

    const isWOFavor = p.id_estado === 'EST-002';
    const isWOContra = p.id_estado === 'EST-003';
    const isWO = isWOFavor || isWOContra;

    const gf = isWOFavor ? 3 : isWOContra ? 0 : Number(p.g_favor) || 0;
    const gc = isWOFavor ? 0 : isWOContra ? 3 : Number(p.g_contra) || 0;

    jugados++;
    golesFavor += gf;
    golesContra += gc;

    let resultado: MatchResult;
    if (gf > gc) {
      victorias++;
      resultado = 'Victoria';
    } else if (gf === gc) {
      empates++;
      resultado = 'Empate';
    } else {
      derrotas++;
      resultado = 'Derrota';
    }

    const record: MatchRecord = {
      id_partido: p.id_partido,
      id_rival: p.id_rival || '',
      fecha: formatIsoToDmy(isoFecha),
      isoFecha,
      timestamp: ts,
      year,
      rival: rivalName,
      rivalLogo,
      competencia: compName,
      fase: faseName,
      cancha: canchaName,
      categoria: catName,
      id_estado: p.id_estado || 'EST-001',
      isWO,
      g_favor: gf,
      g_contra: gc,
      resultado,
      goleadores: evInfo.goleadores,
      citados: evInfo.citados,
      rojas: evInfo.rojas,
      autogoles: evInfo.autogoles,
    };

    historial.push(record);

    if (year !== 'Desconocido') {
      if (!yearlyStats[year]) yearlyStats[year] = { gf: 0, gc: 0, w: 0, d: 0, l: 0 };
      yearlyStats[year].gf += gf;
      yearlyStats[year].gc += gc;
      if (resultado === 'Victoria') yearlyStats[year].w++;
      else if (resultado === 'Empate') yearlyStats[year].d++;
      else yearlyStats[year].l++;
    }

    if (compName !== 'Desconocido') {
      if (!compStats[compName]) compStats[compName] = { gf: 0, gc: 0, w: 0, d: 0, l: 0 };
      compStats[compName].gf += gf;
      compStats[compName].gc += gc;
      if (resultado === 'Victoria') compStats[compName].w++;
      else if (resultado === 'Empate') compStats[compName].d++;
      else compStats[compName].l++;
    }

    if (p.id_rival) {
      let rStat = rivalStatsMap.get(p.id_rival);
      if (!rStat) {
        rStat = {
          id_rival: p.id_rival,
          nombre: rivalName,
          logo_url: rivalLogo,
          pj: 0,
          w: 0,
          d: 0,
          l: 0,
          gf: 0,
          gc: 0,
          rend: 0,
          partidos: [],
        };
        rivalStatsMap.set(p.id_rival, rStat);
      }
      rStat.pj++;
      rStat.gf += gf;
      rStat.gc += gc;
      if (resultado === 'Victoria') rStat.w++;
      else if (resultado === 'Empate') rStat.d++;
      else rStat.l++;
      rStat.partidos.push(record);
    }
  }

  for (const rStat of rivalStatsMap.values()) {
    rStat.rend = rStat.pj > 0 ? Math.round(((rStat.w * 3 + rStat.d) / (rStat.pj * 3)) * 100) : 0;
    rStat.partidos.sort((a, b) => b.timestamp - a.timestamp);
  }

  historial.sort((a, b) => b.timestamp - a.timestamp || b.id_partido.localeCompare(a.id_partido));

  const partidosLookup = new Map(historial.map((h) => [h.id_partido, h]));
  const playerStatsMap = new Map<
    string,
    {
      id_jugador: string;
      nombre: string;
      goles: number;
      citaciones: number;
      rojas: number;
      autogoles: number;
      years: Set<string>;
      competencias: Record<string, { cit: number; gol: number }>;
      rivales: Record<string, { cit: number; gol: number }>;
      partidos: MatchRecord[];
    }
  >();

  const getPlayerStat = (jid: string) => {
    let pStat = playerStatsMap.get(jid);
    if (!pStat) {
      pStat = {
        id_jugador: jid,
        nombre: jugadoresMap.get(jid) || 'Desconocido',
        goles: 0,
        citaciones: 0,
        rojas: 0,
        autogoles: 0,
        years: new Set<string>(),
        competencias: {},
        rivales: {},
        partidos: [],
      };
      playerStatsMap.set(jid, pStat);
    }
    return pStat;
  };

  for (const e of eventos) {
    const matchInfo = partidosLookup.get(e.id_partido);
    if (!matchInfo) continue;
    const pStat = getPlayerStat(e.id_jugador);

    if (e.id_tipo_evento === idTipoGol) {
      pStat.goles++;
      if (!pStat.competencias[matchInfo.competencia]) {
        pStat.competencias[matchInfo.competencia] = { cit: 0, gol: 0 };
      }
      pStat.competencias[matchInfo.competencia].gol++;
      if (!pStat.rivales[matchInfo.rival]) {
        pStat.rivales[matchInfo.rival] = { cit: 0, gol: 0 };
      }
      pStat.rivales[matchInfo.rival].gol++;
    } else if (e.id_tipo_evento === idTipoCitacion) {
      pStat.citaciones++;
      pStat.years.add(matchInfo.year);
      if (!pStat.competencias[matchInfo.competencia]) {
        pStat.competencias[matchInfo.competencia] = { cit: 0, gol: 0 };
      }
      pStat.competencias[matchInfo.competencia].cit++;
      if (!pStat.rivales[matchInfo.rival]) {
        pStat.rivales[matchInfo.rival] = { cit: 0, gol: 0 };
      }
      pStat.rivales[matchInfo.rival].cit++;
      pStat.partidos.push(matchInfo);
    } else if (e.id_tipo_evento === idTipoRoja) {
      pStat.rojas++;
    } else if (e.id_tipo_evento === idTipoAutogol) {
      pStat.autogoles++;
    }
  }

  const playerStats: PlayerStat[] = Array.from(playerStatsMap.values()).map((p) => {
    const partidosSorted = [...p.partidos].sort((a, b) => b.timestamp - a.timestamp);
    return {
      id_jugador: p.id_jugador,
      nombre: p.nombre,
      goles: p.goles,
      citaciones: p.citaciones,
      rojas: p.rojas,
      autogoles: p.autogoles,
      ratio: p.citaciones > 0 ? (p.goles / p.citaciones).toFixed(2) : '0.00',
      years: Array.from(p.years).sort(),
      competencias: p.competencias,
      rivales: p.rivales,
      partidos: partidosSorted,
    };
  });

  const goleadores = [...playerStats]
    .filter((p) => p.goles > 0)
    .sort((a, b) => b.goles - a.goles)
    .slice(0, 10)
    .map((p) => ({ nombre: p.nombre, count: p.goles }));

  const citados = [...playerStats]
    .filter((p) => p.citaciones > 0)
    .sort((a, b) => b.citaciones - a.citaciones)
    .slice(0, 10)
    .map((p) => ({ nombre: p.nombre, count: p.citaciones }));

  const rendimiento =
    jugados > 0 ? Math.round(((victorias * 3 + empates) / 3 / jugados) * 100) : 0;

  return {
    stats: {
      jugados,
      victorias,
      empates,
      derrotas,
      golesFavor,
      golesContra,
      jugadoresActivos: playerStats.length,
      rendimiento,
    },
    historial,
    goleadores,
    citados,
    yearlyStats,
    compStats,
    rivalStats: Array.from(rivalStatsMap.values()),
    playerStats,
    catalogs,
  };
}

export async function loadDashboardData(): Promise<DashboardData> {
  const catalogs = await fetchAllCatalogs();
  return buildDashboardData(catalogs);
}
