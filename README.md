# Old Boys — Dashboard de Estadísticas

Dashboard web de estadísticas históricas de Old Grangonian Club (Old Boys), construido con **Next.js**, **TypeScript**, **Tailwind CSS** y **Supabase** (PostgreSQL + Auth + Storage).

## Desarrollo local

1. **Instalar dependencias:**
   ```bash
   npm install
   ```

2. **Configurar variables de entorno:**
   Copia `.env.local.example` a `.env.local` y completa solo las 2 variables públicas de Supabase:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://ordhesqeeynysipzntff.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<tu-publishable-key>
   ```
   *(No necesitas `SUPABASE_SERVICE_ROLE_KEY` para desarrollo local).*

3. **Levantar servidor local:**
   ```bash
   npm run dev
   ```
   Abre [http://localhost:3000](http://localhost:3000).

## Estructura principal
- `src/components/DashboardApp.tsx` — Shell principal y navegación
- `src/components/DashboardView.tsx` — KPIs, gráficos por año/competencia y rankings
- `src/components/RivalsView.tsx` — Historial y detalle contra rivales (con escudos)
- `src/components/PlayersView.tsx` — Estadísticas y detalle de jugadores
- `src/components/MatchesView.tsx` — Historial filtrable de partidos
- `src/components/AdminModal.tsx` — Modo Admin con Supabase Auth (partidos, rivales + escudos, jugadores, fases y parser de WhatsApp)
- `supabase/schema.sql` — Esquema PostgreSQL, políticas RLS, bucket `escudos` y funciones RPC
