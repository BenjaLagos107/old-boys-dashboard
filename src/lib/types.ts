export interface SuperficieRow {
  id_superficie: string;
  superficie: string;
}

export interface CanchaRow {
  id_cancha: string;
  nombre: string;
  id_superficie: string | null;
}

export interface CategoriaRow {
  id_categoria: string;
  nombre: string;
}

export interface CompetenciaRow {
  id_competencia: string;
  nombre: string;
  id_cancha: string | null;
  id_categoria: string | null;
}

export interface RivalRow {
  id_rival: string;
  nombre: string;
  logo_url: string | null;
}

export interface FaseRow {
  id_fase: string;
  fase: string;
}

export interface EstadoPartidoRow {
  id_estado: string;
  estado: string;
}

export interface PosicionRow {
  id_posicion: string;
  posicion: string;
}

export interface ActivoRow {
  id_activo: string;
  activo: string;
}

export interface TipoEventoRow {
  id_tipo_evento: string;
  evento: string;
}

export interface JugadorRow {
  id_jugador: string;
  nombre: string;
  apellido: string;
  nacimiento: string | null;
  id_posicion: string | null;
  apodo: string | null;
  id_activo: string | null;
  generacion: number | null;
}

export interface PartidoRow {
  id_partido: string;
  fecha: string;
  id_competencia: string | null;
  id_cancha: string | null;
  id_categoria: string | null;
  g_favor: number;
  g_contra: number;
  id_rival: string | null;
  id_fase: string | null;
  id_estado: string | null;
}

export interface EventoRow {
  id_evento: string;
  id_partido: string;
  id_jugador: string;
  id_tipo_evento: string;
}

export interface AdminCatalogs {
  competencias: CompetenciaRow[];
  canchas: CanchaRow[];
  categorias: CategoriaRow[];
  rivales: RivalRow[];
  fases: FaseRow[];
  estados: EstadoPartidoRow[];
  jugadores: JugadorRow[];
  tiposEvento: TipoEventoRow[];
  partidos: PartidoRow[];
  posiciones: PosicionRow[];
  activos: ActivoRow[];
  eventos: EventoRow[];
}

export type MatchResult = 'Victoria' | 'Empate' | 'Derrota';

export interface MatchRecord {
  id_partido: string;
  id_rival: string;
  fecha: string; // dd/MM/yyyy
  isoFecha: string; // yyyy-MM-dd
  timestamp: number;
  year: string;
  rival: string;
  rivalLogo: string | null;
  competencia: string;
  fase: string;
  cancha: string;
  categoria: string;
  id_estado: string;
  isWO: boolean;
  g_favor: number;
  g_contra: number;
  resultado: MatchResult;
  goleadores: string[];
  citados: string[];
  rojas: string[];
  autogoles: string[];
}

export interface PeriodStats {
  gf: number;
  gc: number;
  w: number;
  d: number;
  l: number;
}

export interface RivalStat {
  id_rival: string;
  nombre: string;
  logo_url: string | null;
  pj: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  gc: number;
  rend: number;
  partidos: MatchRecord[];
}

export interface PlayerStat {
  id_jugador: string;
  nombre: string;
  goles: number;
  citaciones: number;
  rojas: number;
  autogoles: number;
  ratio: string;
  years: string[];
  competencias: Record<string, { cit: number; gol: number }>;
  rivales: Record<string, { cit: number; gol: number }>;
  partidos: MatchRecord[];
}

export interface DashboardData {
  stats: {
    jugados: number;
    victorias: number;
    empates: number;
    derrotas: number;
    golesFavor: number;
    golesContra: number;
    jugadoresActivos: number;
    rendimiento: number;
  };
  historial: MatchRecord[];
  goleadores: { nombre: string; count: number }[];
  citados: { nombre: string; count: number }[];
  yearlyStats: Record<string, PeriodStats>;
  compStats: Record<string, PeriodStats>;
  rivalStats: RivalStat[];
  playerStats: PlayerStat[];
  catalogs: AdminCatalogs;
}
