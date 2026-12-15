'use client';

import { useState } from 'react';
import { getSupabase, uploadRivalLogo } from '@/lib/supabase';
import type { AdminCatalogs } from '@/lib/types';
import { TeamLogo } from '../TeamLogo';

const inputCls =
  'w-full min-h-[38px] rounded-lg border border-[var(--line)] bg-white px-2.5 py-1.5 text-sm text-[var(--ink)]';
const labelCls = 'grid gap-1 text-xs font-semibold text-[var(--muted)]';

interface EntityFormProps {
  catalogs: AdminCatalogs;
  onSaved: () => Promise<void>;
}

// ============================================================================
// NUEVO RIVAL (CON ESCUDO)
// ============================================================================
export function NewRivalForm({ onSaved }: EntityFormProps) {
  const [nombre, setNombre] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ text: string; ok: boolean } | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    setFile(f);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(f ? URL.createObjectURL(f) : null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = nombre.trim();
    if (!clean) return;
    setSaving(true);
    setStatus(null);
    try {
      const supabase = getSupabase();
      const { data: nextId, error: idErr } = await supabase.rpc('next_prefixed_id', {
        p_table: 'rivales',
        p_column: 'id_rival',
        p_prefix: 'RIV-',
        p_pad: 3,
      });
      if (idErr) throw idErr;

      let logoUrl: string | null = null;
      if (file) {
        logoUrl = await uploadRivalLogo(String(nextId), file);
      }

      const { error } = await supabase.from('rivales').insert({
        id_rival: String(nextId),
        nombre: clean,
        logo_url: logoUrl,
      });
      if (error) throw error;

      setNombre('');
      setFile(null);
      if (preview) URL.revokeObjectURL(preview);
      setPreview(null);
      setStatus({ text: '¡Rival guardado con éxito!', ok: true });
      await onSaved();
    } catch (err) {
      setStatus({ text: err instanceof Error ? err.message : 'Error guardando rival.', ok: false });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        <label className={labelCls}>
          Nombre del Rival *
          <input
            type="text"
            required
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej. Caleuche"
            className={inputCls}
          />
        </label>

        <label className={labelCls}>
          Escudo (opcional — PNG, JPG, WebP o SVG)
          <div className="flex items-center gap-3">
            <TeamLogo name={nombre || '?'} logoUrl={preview} size="lg" />
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              onChange={handleFileChange}
              className="text-xs text-[var(--muted)] file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-[var(--line)] file:bg-white file:text-[var(--ink)] file:font-semibold"
            />
          </div>
        </label>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className="min-h-[40px] rounded-lg bg-[var(--blue)] text-white font-extrabold text-sm px-5 disabled:opacity-60"
        >
          {saving ? 'Guardando...' : 'Agregar rival'}
        </button>
        {status && (
          <span
            className="text-[13px] font-semibold"
            style={{ color: status.ok ? 'var(--green)' : 'var(--red)' }}
          >
            {status.text}
          </span>
        )}
      </div>
    </form>
  );
}

// ============================================================================
// EDITAR RIVAL (CON ESCUDO)
// ============================================================================
export function EditRivalForm({ catalogs, onSaved }: EntityFormProps) {
  const [selectedId, setSelectedId] = useState('');
  const [nombre, setNombre] = useState('');
  const [currentLogo, setCurrentLogo] = useState<string | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ text: string; ok: boolean } | null>(null);

  const handleSelect = (id: string) => {
    setSelectedId(id);
    setStatus(null);
    setFile(null);
    setRemoveLogo(false);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    const rival = catalogs.rivales.find((r) => r.id_rival === id);
    if (rival) {
      setNombre(rival.nombre);
      setCurrentLogo(rival.logo_url);
    } else {
      setNombre('');
      setCurrentLogo(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    setFile(f);
    setRemoveLogo(false);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(f ? URL.createObjectURL(f) : null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !nombre.trim()) return;
    setSaving(true);
    setStatus(null);
    try {
      const supabase = getSupabase();
      let logoUrl = removeLogo ? null : currentLogo;
      if (file) {
        logoUrl = await uploadRivalLogo(selectedId, file);
      }

      const { error } = await supabase
        .from('rivales')
        .update({ nombre: nombre.trim(), logo_url: logoUrl })
        .eq('id_rival', selectedId);
      if (error) throw error;

      setStatus({ text: '¡Rival actualizado con éxito!', ok: true });
      setCurrentLogo(logoUrl);
      setFile(null);
      setRemoveLogo(false);
      if (preview) URL.revokeObjectURL(preview);
      setPreview(null);
      await onSaved();
    } catch (err) {
      setStatus({
        text: err instanceof Error ? err.message : 'Error actualizando rival.',
        ok: false,
      });
    } finally {
      setSaving(false);
    }
  };

  const shownLogo = preview || (removeLogo ? null : currentLogo);

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="max-w-md">
        <label className={labelCls}>
          Seleccionar Rival a Editar
          <select
            required
            value={selectedId}
            onChange={(e) => handleSelect(e.target.value)}
            className={inputCls}
          >
            <option value="">Seleccione rival...</option>
            {catalogs.rivales.map((r) => (
              <option key={r.id_rival} value={r.id_rival}>
                {r.nombre}
              </option>
            ))}
          </select>
        </label>
      </div>

      {selectedId && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <label className={labelCls}>
              Nombre del Rival *
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className={inputCls}
              />
            </label>

            <div className={labelCls}>
              <span>Escudo del equipo</span>
              <div className="flex flex-wrap items-center gap-3">
                <TeamLogo name={nombre || '?'} logoUrl={shownLogo} size="lg" />
                <div className="space-y-1.5">
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={handleFileChange}
                    className="block text-xs text-[var(--muted)] file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-[var(--line)] file:bg-white file:text-[var(--ink)] file:font-semibold"
                  />
                  {shownLogo && (
                    <button
                      type="button"
                      onClick={() => {
                        setFile(null);
                        if (preview) URL.revokeObjectURL(preview);
                        setPreview(null);
                        setRemoveLogo(true);
                      }}
                      className="text-xs font-bold text-[var(--red)] hover:underline"
                    >
                      Quitar escudo
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] rounded-lg bg-[var(--blue)] text-white font-extrabold text-sm px-5 disabled:opacity-60"
            >
              {saving ? 'Actualizando...' : 'Actualizar rival'}
            </button>
            {status && (
              <span
                className="text-[13px] font-semibold"
                style={{ color: status.ok ? 'var(--green)' : 'var(--red)' }}
              >
                {status.text}
              </span>
            )}
          </div>
        </>
      )}
    </form>
  );
}

// ============================================================================
// NUEVO / EDITAR JUGADOR
// ============================================================================
export function PlayerForm({
  mode,
  catalogs,
  onSaved,
}: EntityFormProps & { mode: 'create' | 'edit' }) {
  const [selectedId, setSelectedId] = useState('');
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [nacimiento, setNacimiento] = useState('');
  const [idPosicion, setIdPosicion] = useState('');
  const [apodo, setApodo] = useState('');
  const [idActivo, setIdActivo] = useState('ACT-001');
  const [generacion, setGeneracion] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ text: string; ok: boolean } | null>(null);

  const handleSelect = (id: string) => {
    setSelectedId(id);
    setStatus(null);
    const j = catalogs.jugadores.find((x) => x.id_jugador === id);
    if (!j) return;
    setNombre(j.nombre || '');
    setApellido(j.apellido || '');
    setNacimiento(j.nacimiento || '');
    setIdPosicion(j.id_posicion || '');
    setApodo(j.apodo || '');
    setIdActivo(j.id_activo || '');
    setGeneracion(j.generacion !== null && j.generacion !== undefined ? String(j.generacion) : '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return;
    setSaving(true);
    setStatus(null);
    try {
      const supabase = getSupabase();
      const fields = {
        nombre: nombre.trim(),
        apellido: apellido.trim(),
        nacimiento: nacimiento || null,
        id_posicion: idPosicion || null,
        apodo: apodo.trim() || null,
        id_activo: idActivo || null,
        generacion: generacion ? parseInt(generacion, 10) : null,
      };

      if (mode === 'create') {
        const { data: nextId, error: idErr } = await supabase.rpc('next_prefixed_id', {
          p_table: 'jugadores',
          p_column: 'id_jugador',
          p_prefix: 'JUG-',
          p_pad: 3,
        });
        if (idErr) throw idErr;
        const { error } = await supabase
          .from('jugadores')
          .insert({ id_jugador: String(nextId), ...fields });
        if (error) throw error;
        setNombre('');
        setApellido('');
        setNacimiento('');
        setIdPosicion('');
        setApodo('');
        setIdActivo('ACT-001');
        setGeneracion('');
        setStatus({ text: '¡Jugador guardado con éxito!', ok: true });
      } else {
        const { error } = await supabase
          .from('jugadores')
          .update(fields)
          .eq('id_jugador', selectedId);
        if (error) throw error;
        setStatus({ text: '¡Jugador actualizado con éxito!', ok: true });
      }
      await onSaved();
    } catch (err) {
      setStatus({
        text: err instanceof Error ? err.message : 'Error guardando jugador.',
        ok: false,
      });
    } finally {
      setSaving(false);
    }
  };

  const showFields = mode === 'create' || Boolean(selectedId);

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {mode === 'edit' && (
        <div className="max-w-md">
          <label className={labelCls}>
            Seleccionar Jugador a Editar
            <select
              required
              value={selectedId}
              onChange={(e) => handleSelect(e.target.value)}
              className={inputCls}
            >
              <option value="">Seleccione jugador...</option>
              {catalogs.jugadores.map((j) => (
                <option key={j.id_jugador} value={j.id_jugador}>
                  {j.nombre} {j.apellido}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {showFields && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className={labelCls}>
              Nombre *
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. Juan"
                className={inputCls}
              />
            </label>
            <label className={labelCls}>
              Apellido *
              <input
                type="text"
                required
                value={apellido}
                onChange={(e) => setApellido(e.target.value)}
                placeholder="Ej. Perez"
                className={inputCls}
              />
            </label>
            <label className={labelCls}>
              Nacimiento
              <input
                type="date"
                value={nacimiento}
                onChange={(e) => setNacimiento(e.target.value)}
                className={inputCls}
              />
            </label>
            <label className={labelCls}>
              Posición
              <select
                value={idPosicion}
                onChange={(e) => setIdPosicion(e.target.value)}
                className={inputCls}
              >
                <option value="">Seleccione...</option>
                {catalogs.posiciones.map((p) => (
                  <option key={p.id_posicion} value={p.id_posicion}>
                    {p.posicion}
                  </option>
                ))}
              </select>
            </label>
            <label className={labelCls}>
              Apodo
              <input
                type="text"
                value={apodo}
                onChange={(e) => setApodo(e.target.value)}
                placeholder="Ej. Juanito"
                className={inputCls}
              />
            </label>
            <label className={labelCls}>
              Activo
              <select
                value={idActivo}
                onChange={(e) => setIdActivo(e.target.value)}
                className={inputCls}
              >
                <option value="">Seleccione...</option>
                {catalogs.activos.map((a) => (
                  <option key={a.id_activo} value={a.id_activo}>
                    {a.activo}
                  </option>
                ))}
              </select>
            </label>
            <label className={labelCls}>
              Generación
              <input
                type="number"
                value={generacion}
                onChange={(e) => setGeneracion(e.target.value)}
                placeholder="Ej. 2015"
                className={inputCls}
              />
            </label>
          </div>

          <div className="flex items-center gap-3">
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
                ? 'Agregar jugador'
                : 'Actualizar jugador'}
            </button>
            {status && (
              <span
                className="text-[13px] font-semibold"
                style={{ color: status.ok ? 'var(--green)' : 'var(--red)' }}
              >
                {status.text}
              </span>
            )}
          </div>
        </>
      )}
    </form>
  );
}

// ============================================================================
// NUEVA / EDITAR FASE
// ============================================================================
export function PhaseForm({
  mode,
  catalogs,
  onSaved,
}: EntityFormProps & { mode: 'create' | 'edit' }) {
  const [selectedId, setSelectedId] = useState('');
  const [fase, setFase] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ text: string; ok: boolean } | null>(null);

  const handleSelect = (id: string) => {
    setSelectedId(id);
    setStatus(null);
    const f = catalogs.fases.find((x) => x.id_fase === id);
    setFase(f ? f.fase : '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = fase.trim();
    if (!clean) return;
    setSaving(true);
    setStatus(null);
    try {
      const supabase = getSupabase();
      if (mode === 'create') {
        const { data: nextId, error: idErr } = await supabase.rpc('next_prefixed_id', {
          p_table: 'fases',
          p_column: 'id_fase',
          p_prefix: 'FAS-',
          p_pad: 3,
        });
        if (idErr) throw idErr;
        const { error } = await supabase.from('fases').insert({
          id_fase: String(nextId),
          fase: clean,
        });
        if (error) throw error;
        setFase('');
        setStatus({ text: '¡Fase guardada con éxito!', ok: true });
      } else {
        const { error } = await supabase
          .from('fases')
          .update({ fase: clean })
          .eq('id_fase', selectedId);
        if (error) throw error;
        setStatus({ text: '¡Fase actualizada con éxito!', ok: true });
      }
      await onSaved();
    } catch (err) {
      setStatus({
        text: err instanceof Error ? err.message : 'Error guardando fase.',
        ok: false,
      });
    } finally {
      setSaving(false);
    }
  };

  const showFields = mode === 'create' || Boolean(selectedId);

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {mode === 'edit' && (
        <div className="max-w-md">
          <label className={labelCls}>
            Seleccionar Fase a Editar
            <select
              required
              value={selectedId}
              onChange={(e) => handleSelect(e.target.value)}
              className={inputCls}
            >
              <option value="">Seleccione fase...</option>
              {catalogs.fases.map((f) => (
                <option key={f.id_fase} value={f.id_fase}>
                  {f.fase}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {showFields && (
        <>
          <div className="max-w-md">
            <label className={labelCls}>
              Nombre de la Fase *
              <input
                type="text"
                required
                value={fase}
                onChange={(e) => setFase(e.target.value)}
                placeholder="Ej. Fase de Grupos"
                className={inputCls}
              />
            </label>
          </div>
          <div className="flex items-center gap-3">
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
                ? 'Agregar fase'
                : 'Actualizar fase'}
            </button>
            {status && (
              <span
                className="text-[13px] font-semibold"
                style={{ color: status.ok ? 'var(--green)' : 'var(--red)' }}
              >
                {status.text}
              </span>
            )}
          </div>
        </>
      )}
    </form>
  );
}
