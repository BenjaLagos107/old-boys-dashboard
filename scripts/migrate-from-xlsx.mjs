import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import XLSX from 'xlsx';
import { createClient } from '@supabase/supabase-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(__dirname, '..');
const envPath = path.join(webDir, '.env.local');
const xlsxPath = path.resolve(webDir, '..', 'BBDD.xlsx');

function loadEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnv(envPath);

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceKey) {
  console.error('❌ Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en web/.env.local');
  process.exit(1);
}

if (!fs.existsSync(xlsxPath)) {
  console.error(`❌ No se encontró el archivo Excel en: ${xlsxPath}`);
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
  realtime: { transport: class NoopWebSocket {} },
});

function excelSerialToIsoDate(val) {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (!parsed) return null;
    const y = String(parsed.y).padStart(4, '0');
    const m = String(parsed.m).padStart(2, '0');
    const d = String(parsed.d).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const str = String(val).trim();
  if (!str) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const dmy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  const dt = new Date(str);
  if (!Number.isNaN(dt.getTime())) {
    return dt.toISOString().slice(0, 10);
  }
  return null;
}

function cleanStr(val) {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  return s === '' ? null : s;
}

function cleanInt(val, fallback = null) {
  if (val === null || val === undefined || val === '') return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

function readSheet(wb, name) {
  const sheet = wb.Sheets[name];
  if (!sheet) throw new Error(`Hoja no encontrada en BBDD.xlsx: ${name}`);
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
  return rows.map((row) => {
    const normalized = {};
    for (const [k, v] of Object.entries(row)) {
      normalized[k.trim().toLowerCase()] = v;
    }
    return normalized;
  });
}

async function upsertInBatches(table, rows, conflictCol, batchSize = 500) {
  if (rows.length === 0) return;
  for (let i = 0; i < rows.length; i += batchSize) {
    const chunk = rows.slice(i, i + batchSize);
    const { error } = await supabase.from(table).upsert(chunk, { onConflict: conflictCol });
    if (error) {
      throw new Error(`Error insertando en ${table} (lote ${i}): ${error.message}`);
    }
  }
}

async function main() {
  console.log(`📖 Leyendo ${xlsxPath}...`);
  const wb = XLSX.readFile(xlsxPath);

  const superficies = readSheet(wb, 'Superficies')
    .filter((r) => cleanStr(r.id_superficies || r.id_superficie))
    .map((r) => ({
      id_superficie: cleanStr(r.id_superficies || r.id_superficie),
      superficie: cleanStr(r.superficie) || '',
    }));

  const canchas = readSheet(wb, 'Canchas')
    .filter((r) => cleanStr(r.id_cancha))
    .map((r) => ({
      id_cancha: cleanStr(r.id_cancha),
      nombre: cleanStr(r.nombre) || '',
      id_superficie: cleanStr(r.id_superficie),
    }));

  const categorias = readSheet(wb, 'Categorias')
    .filter((r) => cleanStr(r.id_categoria))
    .map((r) => ({
      id_categoria: cleanStr(r.id_categoria),
      nombre: cleanStr(r.nombre || r.categoria) || '',
    }));

  const competencias = readSheet(wb, 'Competencias')
    .filter((r) => cleanStr(r.id_competencia))
    .map((r) => ({
      id_competencia: cleanStr(r.id_competencia),
      nombre: cleanStr(r.nombre) || '',
      id_cancha: cleanStr(r.id_cancha),
      id_categoria: cleanStr(r.id_categoria),
    }));

  const rivales = readSheet(wb, 'Rivales')
    .filter((r) => cleanStr(r.id_rival))
    .map((r) => ({
      id_rival: cleanStr(r.id_rival),
      nombre: cleanStr(r.nombre) || '',
    }));

  const fases = readSheet(wb, 'Fases')
    .filter((r) => cleanStr(r.id_fase))
    .map((r) => ({
      id_fase: cleanStr(r.id_fase),
      fase: cleanStr(r.fase || r.nombre) || '',
    }));

  const estadosPartidos = readSheet(wb, 'Estados_partidos')
    .filter((r) => cleanStr(r.id_estado))
    .map((r) => ({
      id_estado: cleanStr(r.id_estado),
      estado: cleanStr(r.estado) || '',
    }));

  const posiciones = readSheet(wb, 'Posiciones')
    .filter((r) => cleanStr(r.id_posicion))
    .map((r) => ({
      id_posicion: cleanStr(r.id_posicion),
      posicion: cleanStr(r.posicion) || '',
    }));

  const activos = readSheet(wb, 'Activos')
    .filter((r) => cleanStr(r.id_activo))
    .map((r) => ({
      id_activo: cleanStr(r.id_activo),
      activo: cleanStr(r.activo) || '',
    }));

  const tiposEvento = readSheet(wb, 'Tipos_evento')
    .filter((r) => cleanStr(r.id_tipo_evento))
    .map((r) => ({
      id_tipo_evento: cleanStr(r.id_tipo_evento),
      evento: cleanStr(r.evento) || '',
    }));

  const jugadores = readSheet(wb, 'Jugadores')
    .filter((r) => cleanStr(r.id_jugador))
    .map((r) => ({
      id_jugador: cleanStr(r.id_jugador),
      nombre: cleanStr(r.nombre) || '',
      apellido: cleanStr(r.apellido) || '',
      nacimiento: excelSerialToIsoDate(r.nacimiento),
      id_posicion: cleanStr(r.id_posicion),
      apodo: cleanStr(r.apodo),
      id_activo: cleanStr(r.id_activo),
      generacion: cleanInt(r.generacion, null),
    }));

  const partidos = readSheet(wb, 'Partidos')
    .filter((r) => cleanStr(r.id_partido))
    .map((r) => ({
      id_partido: cleanStr(r.id_partido),
      fecha: excelSerialToIsoDate(r.fecha),
      id_competencia: cleanStr(r.id_competencia),
      id_cancha: cleanStr(r.id_cancha),
      id_categoria: cleanStr(r.id_categoria),
      g_favor: cleanInt(r.g_favor, 0),
      g_contra: cleanInt(r.g_contra, 0),
      id_rival: cleanStr(r.id_rival),
      id_fase: cleanStr(r.id_fase),
      id_estado: cleanStr(r.id_estado),
    }));

  const eventos = readSheet(wb, 'Eventos')
    .filter((r) => cleanStr(r.id_evento) && cleanStr(r.id_partido) && cleanStr(r.id_jugador) && cleanStr(r.id_tipo_evento))
    .map((r) => ({
      id_evento: cleanStr(r.id_evento),
      id_partido: cleanStr(r.id_partido),
      id_jugador: cleanStr(r.id_jugador),
      id_tipo_evento: cleanStr(r.id_tipo_evento),
    }));

  const plan = [
    ['superficies', superficies, 'id_superficie'],
    ['canchas', canchas, 'id_cancha'],
    ['categorias', categorias, 'id_categoria'],
    ['competencias', competencias, 'id_competencia'],
    ['rivales', rivales, 'id_rival'],
    ['fases', fases, 'id_fase'],
    ['estados_partidos', estadosPartidos, 'id_estado'],
    ['posiciones', posiciones, 'id_posicion'],
    ['activos', activos, 'id_activo'],
    ['tipos_evento', tiposEvento, 'id_tipo_evento'],
    ['jugadores', jugadores, 'id_jugador'],
    ['partidos', partidos, 'id_partido'],
    ['eventos', eventos, 'id_evento'],
  ];

  console.log('🚀 Migrando tablas a Supabase...');
  for (const [table, rows, conflictCol] of plan) {
    await upsertInBatches(table, rows, conflictCol);
    const { count, error } = await supabase.from(table).select('*', { count: 'exact', head: true });
    if (error) throw new Error(`Error verificando conteo en ${table}: ${error.message}`);
    console.log(`  ✅ ${table.padEnd(18)} Excel: ${String(rows.length).padStart(4)} | Supabase: ${String(count).padStart(4)}`);
  }

  console.log('\n🎉 ¡Migración completada sin errores!');
}

main().catch((err) => {
  console.error('\n❌ Falló la migración:', err.message);
  process.exit(1);
});
