-- Ramificación real por nodo: cada partida (sesión + device_token) genera
-- su propio camino con Claude, en el momento. Esta tabla guarda los nodos
-- YA generados para esa partida puntual -con tier/feedback/points
-- completos, es estado tecnico server-side, nunca se manda al navegador tal
-- cual- para poder resolver la siguiente eleccion y para no volver a
-- generar un nodo ya visto si el/la estudiante recarga la pagina.
--
-- A diferencia de progreso_estudiante (que es opt-in, solo para que la
-- profesora revise despues), esta tabla existe siempre que se juega en modo
-- dinamico: es infraestructura del juego, no un dato que dependa de si el
-- estudiante eligio "guardar mi progreso".
-- Correr esto en Supabase -> SQL Editor -> New query.

create table if not exists sesion_estado (
  id uuid primary key default gen_random_uuid(),
  sesion_id uuid not null references sesiones_vivo (id) on delete cascade,
  device_token text not null,
  nodos jsonb not null default '[]',
  actualizado_en timestamptz not null default now(),
  unique (sesion_id, device_token)
);

create index if not exists idx_sesion_estado_sesion on sesion_estado (sesion_id);
