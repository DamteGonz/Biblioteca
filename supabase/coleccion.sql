-- Colección: juegos comprados y en qué tienda los tienes. Un juego puede estar en varias tiendas.
create table if not exists public.coleccion (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key          text not null,               -- igdb:123 o local:...
  title        text not null,
  cover        text,
  release_year int,
  tienda       text not null,               -- steam, epic, gog, microsoft, ea, switch_fisico...
  notas        text,
  created_at   timestamptz not null default now(),
  unique (user_id, key, tienda)
);
create index if not exists coleccion_user on public.coleccion (user_id);
alter table public.coleccion enable row level security;
drop policy if exists "dueño lee" on public.coleccion;
drop policy if exists "dueño inserta" on public.coleccion;
drop policy if exists "dueño modifica" on public.coleccion;
drop policy if exists "dueño borra" on public.coleccion;
create policy "dueño lee"      on public.coleccion for select using (user_id = auth.uid());
create policy "dueño inserta"  on public.coleccion for insert with check (user_id = auth.uid());
create policy "dueño modifica" on public.coleccion for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "dueño borra"    on public.coleccion for delete using (user_id = auth.uid());
grant select, insert, update, delete on public.coleccion to authenticated;
revoke all on public.coleccion from anon;
