-- Cache de ramas generadas por Claude, compartido entre TODAS las partidas
-- de un mismo caso (no por estudiante). El camino se identifica por la
-- secuencia de tiers elegidos (optima/subóptima/riesgosa) hasta ese punto,
-- no por el indice crudo de la opcion (las opciones se mezclan en orden
-- aleatorio en cada generacion). La primera partida que recorre un camino
-- nuevo lo genera y lo guarda aca; cualquier otra partida que recorra
-- EXACTAMENTE el mismo camino en el MISMO caso reutiliza el contenido, sin
-- llamar de nuevo a la API de Claude. Ver pages/api/sesiones/[codigo]/siguiente-nodo.js.
-- Correr esto en Supabase -> SQL Editor -> New query.

create table if not exists caso_rama_cache (
  id uuid primary key default gen_random_uuid(),
  caso_id uuid not null references casos (id) on delete cascade,
  camino text not null,
  contenido jsonb not null,
  creado_en timestamptz not null default now(),
  unique (caso_id, camino)
);

create index if not exists idx_caso_rama_cache_caso on caso_rama_cache (caso_id);
