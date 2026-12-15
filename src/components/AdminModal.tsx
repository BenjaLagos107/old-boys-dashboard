'use client';

import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { getSupabase } from '@/lib/supabase';
import type { AdminCatalogs } from '@/lib/types';
import { MatchForm } from './admin/MatchForm';
import { EditRivalForm, NewRivalForm, PhaseForm, PlayerForm } from './admin/EntityForms';

interface AdminModalProps {
  open: boolean;
  onClose: () => void;
  catalogs: AdminCatalogs | null;
  onSaved: () => Promise<void>;
}

type AdminTab =
  | 'match'
  | 'rivals'
  | 'players'
  | 'phases'
  | 'editMatch'
  | 'editRivals'
  | 'editPlayers'
  | 'editPhases';

const ADMIN_TABS: { id: AdminTab; label: string }[] = [
  { id: 'match', label: 'Nuevo partido' },
  { id: 'rivals', label: 'Nuevo Rival' },
  { id: 'players', label: 'Nuevo Jugador' },
  { id: 'phases', label: 'Nueva Fase' },
  { id: 'editMatch', label: 'Editar Partido' },
  { id: 'editRivals', label: 'Editar Rival' },
  { id: 'editPlayers', label: 'Editar Jugador' },
  { id: 'editPhases', label: 'Editar Fase' },
];

export function AdminModal({ open, onClose, catalogs, onSaved }: AdminModalProps) {
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [activeTab, setActiveTab] = useState<AdminTab>('match');

  useEffect(() => {
    const supabase = getSupabase();
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  if (!open) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');
    try {
      const supabase = getSupabase();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setAuthError('Credenciales inválidas. Verifica tu correo y contraseña.');
      } else {
        setPassword('');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Error iniciando sesión.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    const supabase = getSupabase();
    await supabase.auth.signOut();
  };

  return (
    <div
      className="fixed inset-0 z-[10000] grid place-items-center bg-[#101820]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="adminTitle"
    >
      <div className="w-full max-w-[980px] max-h-[calc(100vh-36px)] overflow-y-auto bg-white border border-[var(--line)] rounded-xl shadow-2xl p-5">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2 id="adminTitle" className="text-xl font-extrabold text-[var(--ink)]">
              Modo admin
            </h2>
            {user && (
              <p className="text-xs text-[var(--muted)] mt-0.5">
                Sesión activa: <strong>{user.email}</strong>
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {user && (
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg border border-[var(--line)] bg-[#f7fafb] px-3 py-1.5 text-xs font-bold text-[var(--muted)] hover:text-[var(--red)]"
              >
                Cerrar sesión
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="grid place-items-center w-9 h-9 rounded-lg border border-[var(--line)] bg-[#f7fafb] font-black text-[var(--ink)] hover:bg-slate-100"
            >
              ✕
            </button>
          </div>
        </div>

        {!user ? (
          <form onSubmit={handleLogin} className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
            <label className="grid gap-1 text-xs font-semibold text-[var(--muted)]">
              Email de administrador
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@club.cl"
                className="min-h-[40px] rounded-lg border border-[var(--line)] px-3 text-sm text-[var(--ink)]"
              />
            </label>
            <label className="grid gap-1 text-xs font-semibold text-[var(--muted)]">
              Contraseña
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-h-[40px] rounded-lg border border-[var(--line)] px-3 text-sm text-[var(--ink)]"
              />
            </label>
            <div className="sm:col-span-2 flex items-center gap-3">
              <button
                type="submit"
                disabled={authLoading}
                className="min-h-[40px] rounded-lg bg-[var(--blue)] text-white font-extrabold text-sm px-6 disabled:opacity-60"
              >
                {authLoading ? 'Verificando...' : 'Entrar'}
              </button>
              {authError && <span className="text-[13px] text-[var(--red)]">{authError}</span>}
            </div>
          </form>
        ) : !catalogs ? (
          <p className="text-sm text-[var(--muted)] py-6">Cargando catálogos...</p>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2 border-b border-[var(--line)] pb-3">
              {ADMIN_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-full border px-3.5 py-2 text-xs font-extrabold transition ${
                    activeTab === tab.id
                      ? 'bg-[var(--nav)] text-white border-[var(--nav)]'
                      : 'bg-[#f8fafb] text-[var(--muted)] border-[var(--line)] hover:text-[var(--ink)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === 'match' && (
              <MatchForm mode="create" catalogs={catalogs} onSaved={onSaved} />
            )}
            {activeTab === 'rivals' && <NewRivalForm catalogs={catalogs} onSaved={onSaved} />}
            {activeTab === 'players' && (
              <PlayerForm mode="create" catalogs={catalogs} onSaved={onSaved} />
            )}
            {activeTab === 'phases' && (
              <PhaseForm mode="create" catalogs={catalogs} onSaved={onSaved} />
            )}
            {activeTab === 'editMatch' && (
              <MatchForm mode="edit" catalogs={catalogs} onSaved={onSaved} />
            )}
            {activeTab === 'editRivals' && <EditRivalForm catalogs={catalogs} onSaved={onSaved} />}
            {activeTab === 'editPlayers' && (
              <PlayerForm mode="edit" catalogs={catalogs} onSaved={onSaved} />
            )}
            {activeTab === 'editPhases' && (
              <PhaseForm mode="edit" catalogs={catalogs} onSaved={onSaved} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
