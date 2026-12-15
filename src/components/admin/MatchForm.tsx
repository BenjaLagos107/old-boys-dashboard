'use client';

import { useEffect, useMemo, useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { parseWhatsappRoster } from '@/lib/whatsapp-parser';
import type { AdminCatalogs } from '@/lib/types';

interface MatchFormProps {
  mode: 'create' | 'edit';
  catalogs: AdminCatalogs;
  onSaved: () => Promise<void>;
}

interface PendingMatchPayload {
  id_partido?: string;
  fecha: string;
  id_competencia: string;
  id_cancha: string;
  id_categoria: string;
  id_rival: string;
  id_fase: string;
  g_favor: number;
  g_contra: number;
  id_estado: string;
  citaciones: string[];
  goles: string[];
  rojas: string[];
  autogoles: string[];
  rivalNombre: string;
}

const inputCls =
  'w-full min-h-[38px] rounded-lg border border-[var(--line)] bg-white px-2.5 py-1.5 text-sm text-[var(--ink)]';
const labelCls = 'grid gap-1 text-xs font-semibold text-[var(--muted)]';

export function MatchForm({ mode, catalogs, onSaved }: MatchFormProps) {
  const [selectedMatchId, setSelectedMatchId] = useState('');
  const [whatsappText, setWhatsappText] = useState('');
  const [whatsappStatus, setWhatsappStatus] = useState<{ text: string; color: string } | null>(
    null
  );
  const [whatsappNotFound, setWhatsappNotFound] = useState<string[]>([]);

  const [fecha, setFecha] = useState('');
  const [compName, setCompName] = useState('');
  const [canchaName, setCanchaName] = useState('');
  const [catName, setCatName] = useState('');
  const [rivalName, setRivalName] = useState('');
  const [faseName, setFaseName] = useState('');
  const [gf, setGf] = useState(0);
  const [gc, setGc] = useState(0);
  const [woFavor, setWoFavor] = useState(false);
  const [woContra, setWoContra] = useState(false);

  const [playerSearch, setPlayerSearch] = useState('');
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);
  const [golesIds, setGolesIds] = useState<string[]>([]);
  const [rojasPick, setRojasPick] = useState('');
  const [selectedRojasIds, setSelectedRojasIds] = useState<string[]>([]);
  const [autoPick, setAutoPick] = useState('');
  const [selectedAutoIds, setSelectedAutoIds] = useState<string[]>([]);

  const [status, setStatus] = useState<{ text: string; type: 'ok' | 'err' | 'info' } | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingMatchPayload | null>(null);

  const jugadoresMap = useMemo(
    () =>
      new Map(
        catalogs.jugadores.map((j) => [j.id_jugador, `${j.nombre} ${j.apellido || ''}`.trim()])
      ),
    [catalogs.jugadores]
  );

  const sortedMatches = useMemo(() => {
    const rivalsById = new Map(catalogs.rivales.map((r) => [r.id_rival, r.nombre]));
    return [...catalogs.partidos]
      .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))
      .map((m) => ({
        ...m,
        label: `${m.fecha} - vs ${m.id_rival ? rivalsById.get(m.id_rival) || 'Desconocido' : 'Desconocido'}`,
      }));
  }, [catalogs.partidos, catalogs.rivales]);

  const effectiveGf = woFavor || woContra ? 0 : Math.max(0, gf);

  useEffect(() => {
    setGolesIds((prev) => {
      if (effectiveGf === 0) return [];
      const next = Array.from({ length: effectiveGf }, (_, i) => prev[i] || '');
      return next.map((id) => (id && selectedPlayerIds.includes(id) ? id : ''));
    });
  }, [effectiveGf, selectedPlayerIds]);

  const resetForm = () => {
    setSelectedMatchId('');
    setWhatsappText('');
    setWhatsappStatus(null);
    setWhatsappNotFound([]);
    setFecha('');
    setCompName('');
    setCanchaName('');
    setCatName('');
    setRivalName('');
    setFaseName('');
    setGf(0);
    setGc(0);
    setWoFavor(false);
    setWoContra(false);
    setPlayerSearch('');
    setSelectedPlayerIds([]);
    setGolesIds([]);
    setRojasPick('');
    setSelectedRojasIds([]);
    setAutoPick('');
    setSelectedAutoIds([]);
  };

  const handleSelectEditMatch = (matchId: string) => {
    setSelectedMatchId(matchId);
    setStatus(null);
    if (!matchId) {
      resetForm();
      return;
    }

    const m = catalogs.partidos.find((p) => p.id_partido === matchId);
    if (!m) return;

    setFecha(m.fecha || '');
    setCompName(
      catalogs.competencias.find((c) => c.id_competencia === m.id_competencia)?.nombre || ''
    );
    setCanchaName(catalogs.canchas.find((c) => c.id_cancha === m.id_cancha)?.nombre || '');
    setCatName(catalogs.categorias.find((c) => c.id_categoria === m.id_categoria)?.nombre || '');
    setRivalName(catalogs.rivales.find((r) => r.id_rival === m.id_rival)?.nombre || '');
    setFaseName(catalogs.fases.find((f) => f.id_fase === m.id_fase)?.fase || '');
    setGf(m.g_favor || 0);
    setGc(m.g_contra || 0);
    setWoFavor(m.id_estado === 'EST-002');
    setWoContra(m.id_estado === 'EST-003');

    let idGol = '';
    let idCit = '';
    let idRoja = '';
    let idAuto = '';
    for (const te of catalogs.tiposEvento) {
      const n = (te.evento || '').toLowerCase();
      if (n === 'gol') idGol = te.id_tipo_evento;
      if (n.includes('citacion') || n.includes('citación')) idCit = te.id_tipo_evento;
      if (n.includes('roja') || n.includes('expulsión')) idRoja = te.id_tipo_evento;
      if (n.includes('autogol')) idAuto = te.id_tipo_evento;
    }

    const mEvents = catalogs.eventos.filter((ev) => ev.id_partido === m.id_partido);
    const cit: string[] = [];
    const gol: string[] = [];
    const roj: string[] = [];
    const aut: string[] = [];

    for (const ev of mEvents) {
      if (ev.id_tipo_evento === idCit && !cit.includes(ev.id_jugador)) cit.push(ev.id_jugador);
      if (ev.id_tipo_evento === idGol) gol.push(ev.id_jugador);
      if (ev.id_tipo_evento === idRoja && !roj.includes(ev.id_jugador)) roj.push(ev.id_jugador);
      if (ev.id_tipo_evento === idAuto && !aut.includes(ev.id_jugador)) aut.push(ev.id_jugador);
    }

    setSelectedPlayerIds(cit);
    setSelectedRojasIds(roj);
    setSelectedAutoIds(aut);
    setGolesIds(gol);
    setStatus({ text: 'Eventos pre-cargados. Puedes modificarlos si lo deseas.', type: 'info' });
  };

  const handleCompetitionChange = (val: string) => {
    setCompName(val);
    if (mode !== 'create') return;
    const comp = catalogs.competencias.find(
      (c) => c.nombre.toLowerCase() === val.trim().toLowerCase()
    );
    if (!comp) return;
    setCompName(comp.nombre);
    if (comp.id_cancha) {
      const cancha = catalogs.canchas.find((c) => c.id_cancha === comp.id_cancha);
      if (cancha) setCanchaName(cancha.nombre);
    }
    if (comp.id_categoria) {
      const cat = catalogs.categorias.find((c) => c.id_categoria === comp.id_categoria);
      if (cat) setCatName(cat.nombre);
    }
  };

  const handleProcessWhatsapp = () => {
    if (!whatsappText.trim()) {
      setWhatsappStatus({ text: '⚠️ Pega un texto primero.', color: 'var(--red)' });
      return;
    }
    const parsed = parseWhatsappRoster(whatsappText, catalogs);
    if (parsed.date) setFecha(parsed.date);
    if (parsed.rivalName) setRivalName(parsed.rivalName);
    if (parsed.competitionName) handleCompetitionChange(parsed.competitionName);

    if (parsed.matchedPlayerIds.length > 0 || parsed.notFoundPlayers.length > 0) {
      setSelectedPlayerIds(parsed.matchedPlayerIds);
      setSelectedRojasIds((prev) => prev.filter((id) => parsed.matchedPlayerIds.includes(id)));
      setSelectedAutoIds((prev) => prev.filter((id) => parsed.matchedPlayerIds.includes(id)));
    }
    setWhatsappNotFound(parsed.notFoundPlayers);

    if (parsed.notFoundPlayers.length > 0) {
      setWhatsappStatus({
        text: '✅ ¡Lista procesada con advertencias!',
        color: 'var(--green)',
      });
    } else if (parsed.matchedPlayerIds.length > 0) {
      setWhatsappStatus({
        text: `✅ ¡Éxito! ${parsed.matchedPlayerIds.length} jugadores detectados.`,
        color: 'var(--green)',
      });
    } else {
      setWhatsappStatus({ text: '❌ No se detectaron jugadores.', color: 'var(--red)' });
    }
  };

  const handleAddPlayer = () => {
    const q = playerSearch.trim().toLowerCase();
    if (!q) return;
    const found = catalogs.jugadores.find(
      (j) => `${j.nombre} ${j.apellido || ''}`.trim().toLowerCase() === q
    );
    if (!found) {
      alert('Jugador no encontrado en la base de datos.');
      return;
    }
    if (!selectedPlayerIds.includes(found.id_jugador)) {
      setSelectedPlayerIds((prev) => [...prev, found.id_jugador]);
    }
    setPlayerSearch('');
  };

  const handleRemovePlayer = (id: string) => {
    setSelectedPlayerIds((prev) => prev.filter((p) => p !== id));
    setSelectedRojasIds((prev) => prev.filter((p) => p !== id));
    setSelectedAutoIds((prev) => prev.filter((p) => p !== id));
  };

  const handleClearPlayers = () => {
    setSelectedPlayerIds([]);
    setSelectedRojasIds([]);
    setSelectedAutoIds([]);
    setGolesIds([]);
    setWhatsappNotFound([]);
  };

  const buildPayload = (): PendingMatchPayload | null => {
    const comp = catalogs.competencias.find(
      (c) => c.nombre.toLowerCase() === compName.trim().toLowerCase()
    );
    const cancha = catalogs.canchas.find(
      (c) => c.nombre.toLowerCase() === canchaName.trim().toLowerCase()
    );
    const cat = catalogs.categorias.find(
      (c) => c.nombre.toLowerCase() === catName.trim().toLowerCase()
    );
    const rival = catalogs.rivales.find(
      (r) => r.nombre.toLowerCase() === rivalName.trim().toLowerCase()
    );
    const fase = catalogs.fases.find(
      (f) => f.fase.toLowerCase() === faseName.trim().toLowerCase()
    );

    const missing: string[] = [];
    if (!comp) missing.push('Competencia');
    if (!cancha) missing.push('Cancha');
    if (!cat) missing.push('Categoría');
    if (!rival) missing.push('Rival');
    if (!fase) missing.push('Fase');

    if (missing.length > 0) {
      alert(
        `Los siguientes campos contienen nombres que no existen en la base de datos:\n${missing.join(
          '\n'
        )}\n\nPor favor, selecciona opciones válidas de la lista.`
      );
      return null;
    }

    const id_estado = woFavor ? 'EST-002' : woContra ? 'EST-003' : 'EST-001';

    return {
      id_partido: mode === 'edit' ? selectedMatchId : undefined,
      fecha,
      id_competencia: comp!.id_competencia,
      id_cancha: cancha!.id_cancha,
      id_categoria: cat!.id_categoria,
      id_rival: rival!.id_rival,
      id_fase: fase!.id_fase,
      g_favor: id_estado !== 'EST-001' ? 0 : gf,
      g_contra: id_estado !== 'EST-001' ? 0 : gc,
      id_estado,
      citaciones: selectedPlayerIds,
      goles: golesIds.filter(Boolean),
      rojas: selectedRojasIds,
      autogoles: selectedAutoIds,
      rivalNombre: rival!.nombre,
    };
  };

  const persistPayload = async (payload: PendingMatchPayload) => {
    setSaving(true);
    setStatus(null);
    try {
      const supabase = getSupabase();
      if (mode === 'create') {
        const { error } = await supabase.rpc('register_match_transaction', {
          p_fecha: payload.fecha,
          p_id_competencia: payload.id_competencia,
          p_id_cancha: payload.id_cancha,
          p_id_categoria: payload.id_categoria,
          p_id_rival: payload.id_rival,
          p_id_fase: payload.id_fase,
          p_g_favor: payload.g_favor,
          p_g_contra: payload.g_contra,
          p_id_estado: payload.id_estado,
          p_citaciones: payload.citaciones,
          p_goles: payload.goles,
          p_rojas: payload.rojas,
          p_autogoles: payload.autogoles,
        });
        if (error) throw error;
        setPendingConfirm(null);
        resetForm();
        setStatus({ text: '¡Partido y eventos guardados con éxito!', type: 'ok' });
      } else {
        const { error } = await supabase.rpc('update_match_transaction', {
          p_id_partido: payload.id_partido,
          p_fecha: payload.fecha,
          p_id_competencia: payload.id_competencia,
          p_id_cancha: payload.id_cancha,
          p_id_categoria: payload.id_categoria,
          p_id_rival: payload.id_rival,
          p_id_fase: payload.id_fase,
          p_g_favor: payload.g_favor,
          p_g_contra: payload.g_contra,
          p_id_estado: payload.id_estado,
          p_citaciones: payload.citaciones,
          p_goles: payload.goles,
          p_rojas: payload.rojas,
          p_autogoles: payload.autogoles,
        });
        if (error) throw error;
        resetForm();
        setStatus({ text: '¡Partido actualizado con éxito!', type: 'ok' });
      }
      await onSaved();
    } catch (err) {
      setStatus({
        text: err instanceof Error ? err.message : 'Error guardando partido.',
        type: 'err',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = buildPayload();
    if (!payload) return;

    if (mode === 'create') {
      setPendingConfirm(payload);
    } else {
      await persistPayload(payload);
    }
  };

  const showFields = mode === 'create' || Boolean(selectedMatchId);
  const dlPrefix = mode === 'create' ? 'new' : 'edit';

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'edit' && (
          <div className="max-w-md">
            <label className={labelCls}>
              Seleccionar Partido a Editar
              <select
                value={selectedMatchId}
                onChange={(e) => handleSelectEditMatch(e.target.value)}
                required
                className={inputCls}
              >
                <option value="">Seleccione partido...</option>
                {sortedMatches.map((m) => (
                  <option key={m.id_partido} value={m.id_partido}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {mode === 'create' && (
          <div className="bg-[#e8f4fd] p-3.5 rounded-lg border border-[#b6d4fe]">
            <h4 className="m-0 mb-2 text-[var(--blue)] text-[15px] font-bold flex items-center gap-2">
              <span>📱</span> Pegar Nómina de WhatsApp
            </h4>
            <textarea
              rows={4}
              value={whatsappText}
              onChange={(e) => setWhatsappText(e.target.value)}
              placeholder="Pega aquí el mensaje de WhatsApp..."
              className="w-full rounded-md border border-[#b6d4fe] bg-white p-2.5 text-sm text-[var(--ink)] resize-y"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5">
              <button
                type="button"
                onClick={handleProcessWhatsapp}
                className="rounded-md bg-[var(--blue)] text-white px-4 py-2 text-sm font-semibold hover:opacity-95"
              >
                Procesar Nómina
              </button>
              {whatsappStatus && (
                <span
                  className="text-[13px] font-bold"
                  style={{ color: whatsappStatus.color }}
                >
                  {whatsappStatus.text}
                </span>
              )}
            </div>
          </div>
        )}

        {showFields && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className={labelCls}>
                Fecha
                <input
                  type="date"
                  required
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  className={inputCls}
                />
              </label>

              <label className={labelCls}>
                Competencia
                <input
                  list={`${dlPrefix}-comp-list`}
                  value={compName}
                  onChange={(e) => handleCompetitionChange(e.target.value)}
                  placeholder="Seleccione o escriba..."
                  autoComplete="off"
                  required
                  className={inputCls}
                />
                <datalist id={`${dlPrefix}-comp-list`}>
                  {catalogs.competencias.map((c) => (
                    <option key={c.id_competencia} value={c.nombre} />
                  ))}
                </datalist>
              </label>

              <label className={labelCls}>
                Cancha
                <input
                  list={`${dlPrefix}-cancha-list`}
                  value={canchaName}
                  onChange={(e) => setCanchaName(e.target.value)}
                  placeholder="Seleccione o escriba..."
                  autoComplete="off"
                  required
                  className={inputCls}
                />
                <datalist id={`${dlPrefix}-cancha-list`}>
                  {catalogs.canchas.map((c) => (
                    <option key={c.id_cancha} value={c.nombre} />
                  ))}
                </datalist>
              </label>

              <label className={labelCls}>
                Categoría
                <input
                  list={`${dlPrefix}-cat-list`}
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Seleccione o escriba..."
                  autoComplete="off"
                  required
                  className={inputCls}
                />
                <datalist id={`${dlPrefix}-cat-list`}>
                  {catalogs.categorias.map((c) => (
                    <option key={c.id_categoria} value={c.nombre} />
                  ))}
                </datalist>
              </label>

              <label className={labelCls}>
                Rival
                <input
                  list={`${dlPrefix}-rival-list`}
                  value={rivalName}
                  onChange={(e) => setRivalName(e.target.value)}
                  placeholder="Seleccione o escriba..."
                  autoComplete="off"
                  required
                  className={inputCls}
                />
                <datalist id={`${dlPrefix}-rival-list`}>
                  {catalogs.rivales.map((r) => (
                    <option key={r.id_rival} value={r.nombre} />
                  ))}
                </datalist>
              </label>

              <label className={labelCls}>
                Fase
                <input
                  list={`${dlPrefix}-fase-list`}
                  value={faseName}
                  onChange={(e) => setFaseName(e.target.value)}
                  placeholder="Seleccione o escriba..."
                  autoComplete="off"
                  required
                  className={inputCls}
                />
                <datalist id={`${dlPrefix}-fase-list`}>
                  {catalogs.fases.map((f) => (
                    <option key={f.id_fase} value={f.fase} />
                  ))}
                </datalist>
              </label>

              <label className={labelCls}>
                Goles Favor (GF)
                <input
                  type="number"
                  min={0}
                  required
                  value={gf}
                  onChange={(e) => setGf(parseInt(e.target.value, 10) || 0)}
                  className={inputCls}
                />
              </label>

              <label className={labelCls}>
                Goles Contra (GC)
                <input
                  type="number"
                  min={0}
                  required
                  value={gc}
                  onChange={(e) => setGc(parseInt(e.target.value, 10) || 0)}
                  className={inputCls}
                />
              </label>
            </div>

            {/* Walkovers */}
            <div className="flex flex-wrap gap-6 bg-[#f4f8fb] p-3 rounded-lg border border-[#e3ecf3]">
              <label className="inline-flex items-center gap-2 text-sm text-[var(--ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={woFavor}
                  onChange={(e) => {
                    setWoFavor(e.target.checked);
                    if (e.target.checked) setWoContra(false);
                  }}
                />
                Walkover a Favor (3-0)
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-[var(--ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={woContra}
                  onChange={(e) => {
                    setWoContra(e.target.checked);
                    if (e.target.checked) setWoFavor(false);
                  }}
                />
                Walkover en Contra (0-3)
              </label>
            </div>

            {/* Jugadores Citados */}
            <div>
              <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                Jugadores Citados
              </label>
              <div className="flex gap-2.5 mb-2.5">
                <input
                  type="text"
                  list={`${dlPrefix}-player-list`}
                  value={playerSearch}
                  onChange={(e) => setPlayerSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddPlayer();
                    }
                  }}
                  placeholder="Escribe y selecciona el nombre..."
                  className={inputCls}
                />
                <datalist id={`${dlPrefix}-player-list`}>
                  {catalogs.jugadores.map((j) => (
                    <option
                      key={j.id_jugador}
                      value={`${j.nombre} ${j.apellido || ''}`.trim()}
                    />
                  ))}
                </datalist>
                <button
                  type="button"
                  onClick={handleAddPlayer}
                  className="px-5 rounded-lg border border-[var(--blue)] bg-white text-[var(--blue)] font-semibold text-sm shrink-0 hover:bg-[#f0f7fc]"
                >
                  Añadir
                </button>
              </div>

              {whatsappNotFound.length > 0 && (
                <div className="text-[13px] font-bold text-[var(--amber)] mb-2">
                  ⚠️ Faltaron ({whatsappNotFound.length}) que no están en la BD:{' '}
                  {whatsappNotFound.join(', ')}
                </div>
              )}

              <div className="flex flex-wrap gap-2 p-2.5 bg-[#f4f8fb] border border-[var(--line)] rounded-lg min-h-[50px]">
                {selectedPlayerIds.length === 0 ? (
                  <span className="text-[13px] italic text-[var(--muted)]">
                    Ningún jugador añadido aún...
                  </span>
                ) : (
                  selectedPlayerIds.map((id) => (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1.5 bg-[var(--blue)] text-white px-2.5 py-1 rounded-full text-[13px] font-medium"
                    >
                      {jugadoresMap.get(id) || id}
                      <button
                        type="button"
                        onClick={() => handleRemovePlayer(id)}
                        className="font-bold opacity-80 hover:opacity-100 leading-none"
                        aria-label="Quitar jugador"
                      >
                        ×
                      </button>
                    </span>
                  ))
                )}
              </div>

              {/* Limpiar Todos al final de la lista, solo visible si hay jugadores */}
              {selectedPlayerIds.length > 0 && (
                <div className="flex justify-end mt-2">
                  <button
                    type="button"
                    onClick={handleClearPlayers}
                    className="bg-[#fff5f5] border border-[#f1c6c2] rounded-md text-[var(--red)] text-xs font-bold px-3 py-1.5 hover:bg-[#fde9e8]"
                  >
                    Limpiar Todos
                  </button>
                </div>
              )}
            </div>

            {/* Goleadores */}
            {effectiveGf > 0 && (
              <div className="bg-[#f4f8fb] p-3 rounded-lg border border-[#e3ecf3]">
                <h4 className="m-0 mb-2.5 font-bold text-sm text-[var(--ink)]">
                  Goleadores (Basado en GF)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {Array.from({ length: effectiveGf }).map((_, idx) => (
                    <label key={idx} className={labelCls}>
                      Gol {idx + 1}
                      <select
                        required
                        value={golesIds[idx] || ''}
                        onChange={(e) => {
                          const v = e.target.value;
                          setGolesIds((prev) => {
                            const next = [...prev];
                            next[idx] = v;
                            return next;
                          });
                        }}
                        className={inputCls}
                      >
                        <option value="">Seleccione jugador...</option>
                        {selectedPlayerIds.map((pid) => (
                          <option key={pid} value={pid}>
                            {jugadoresMap.get(pid) || pid}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Tarjetas Rojas y Autogoles */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                  Tarjetas Rojas
                </label>
                <div className="flex gap-2 mb-2">
                  <select
                    value={rojasPick}
                    onChange={(e) => setRojasPick(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">Seleccione jugador citado...</option>
                    {selectedPlayerIds.map((pid) => (
                      <option key={pid} value={pid}>
                        {jugadoresMap.get(pid) || pid}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (rojasPick && !selectedRojasIds.includes(rojasPick)) {
                        setSelectedRojasIds((prev) => [...prev, rojasPick]);
                      }
                      setRojasPick('');
                    }}
                    className="px-4 rounded-lg border border-[var(--red)] bg-white text-[var(--red)] font-semibold text-sm shrink-0"
                  >
                    Añadir
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 p-2.5 bg-[#fff5f5] border border-[var(--red)] rounded-lg min-h-[46px]">
                  {selectedRojasIds.length === 0 ? (
                    <span className="text-[13px] italic text-[var(--muted)]">
                      Ninguna tarjeta roja...
                    </span>
                  ) : (
                    selectedRojasIds.map((pid) => (
                      <span
                        key={pid}
                        className="inline-flex items-center gap-1.5 bg-[#dc3545] text-white px-2.5 py-1 rounded-full text-[13px] font-medium"
                      >
                        {jugadoresMap.get(pid) || pid}
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedRojasIds((prev) => prev.filter((x) => x !== pid))
                          }
                          className="font-bold opacity-80 hover:opacity-100"
                        >
                          ×
                        </button>
                      </span>
                    ))
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                  Autogoles (Anotados por nuestro equipo)
                </label>
                <div className="flex gap-2 mb-2">
                  <select
                    value={autoPick}
                    onChange={(e) => setAutoPick(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">Seleccione jugador citado...</option>
                    {selectedPlayerIds.map((pid) => (
                      <option key={pid} value={pid}>
                        {jugadoresMap.get(pid) || pid}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (autoPick && !selectedAutoIds.includes(autoPick)) {
                        setSelectedAutoIds((prev) => [...prev, autoPick]);
                      }
                      setAutoPick('');
                    }}
                    className="px-4 rounded-lg border border-[var(--amber)] bg-white text-[var(--amber)] font-semibold text-sm shrink-0"
                  >
                    Añadir
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 p-2.5 bg-[#fffcf5] border border-[var(--amber)] rounded-lg min-h-[46px]">
                  {selectedAutoIds.length === 0 ? (
                    <span className="text-[13px] italic text-[var(--muted)]">
                      Ningún autogol...
                    </span>
                  ) : (
                    selectedAutoIds.map((pid) => (
                      <span
                        key={pid}
                        className="inline-flex items-center gap-1.5 bg-[var(--amber)] text-white px-2.5 py-1 rounded-full text-[13px] font-medium"
                      >
                        {jugadoresMap.get(pid) || pid}
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedAutoIds((prev) => prev.filter((x) => x !== pid))
                          }
                          className="font-bold opacity-80 hover:opacity-100"
                        >
                          ×
                        </button>
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="min-h-[40px] rounded-lg bg-[var(--blue)] text-white font-extrabold text-sm px-5 disabled:opacity-60"
              >
                {saving
                  ? mode === 'create'
                    ? 'Guardando...'
                    : 'Actualizando...'
                  : mode === 'create'
                  ? 'Agregar partido y eventos'
                  : 'Actualizar partido y eventos'}
              </button>
              {status && (
                <span
                  className="text-[13px] font-semibold"
                  style={{
                    color:
                      status.type === 'ok'
                        ? 'var(--green)'
                        : status.type === 'err'
                        ? 'var(--red)'
                        : 'var(--blue)',
                  }}
                >
                  {status.text}
                </span>
              )}
            </div>
          </>
        )}
      </form>

      {/* Modal de confirmación para Nuevo Partido */}
      {pendingConfirm && (
        <div className="fixed inset-0 z-[10001] grid place-items-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md bg-white rounded-xl border border-[var(--line)] shadow-2xl p-5">
            <div className="border-b border-slate-100 pb-3 mb-3">
              <h3 className="text-lg font-extrabold text-[var(--blue)]">Confirmar Partido</h3>
              <p className="text-xs text-[var(--muted)] mt-0.5">
                Revisa la información antes de guardarla en Supabase.
              </p>
            </div>
            <div className="space-y-1.5 text-sm text-[var(--ink)] mb-5">
              <p>
                <strong>Fecha:</strong> {pendingConfirm.fecha}
              </p>
              <p>
                <strong>Rival:</strong> {pendingConfirm.rivalNombre}
              </p>
              <p>
                <strong>Marcador:</strong> {pendingConfirm.g_favor} - {pendingConfirm.g_contra}
              </p>
              <p>
                <strong>Citados:</strong> {pendingConfirm.citaciones.length} jugador(es)
              </p>
              {pendingConfirm.goles.length > 0 && (
                <p>
                  <strong>Goles ({pendingConfirm.goles.length}):</strong>{' '}
                  {pendingConfirm.goles.map((id) => jugadoresMap.get(id) || id).join(', ')}
                </p>
              )}
              {pendingConfirm.rojas.length > 0 && (
                <p>
                  <strong>Tarjetas Rojas:</strong>{' '}
                  {pendingConfirm.rojas.map((id) => jugadoresMap.get(id) || id).join(', ')}
                </p>
              )}
              {pendingConfirm.autogoles.length > 0 && (
                <p>
                  <strong>Autogoles:</strong>{' '}
                  {pendingConfirm.autogoles.map((id) => jugadoresMap.get(id) || id).join(', ')}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                disabled={saving}
                onClick={() => setPendingConfirm(null)}
                className="rounded-lg border border-[var(--blue)] bg-[#f4f8fb] text-[var(--blue)] px-4 py-2 text-sm font-semibold"
              >
                Volver a Editar
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => persistPayload(pendingConfirm)}
                className="rounded-lg bg-[var(--blue)] text-white px-4 py-2 text-sm font-bold disabled:opacity-60"
              >
                {saving ? 'Guardando...' : 'Confirmar y Subir'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
