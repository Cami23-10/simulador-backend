-- Esquema inicial para Supabase (Etapa 2).
-- Correr esto en Supabase -> SQL Editor -> New query.
-- Diseñado para crecer: hoy solo tú usas el sistema (Etapa 3, piloto en tu
-- institución); institución/profesores/multi-tenant queda listo para cuando
-- se venda a otras universidades (Etapa 4 en adelante), sin rehacer el modelo.

create extension if not exists "pgcrypto";

-- Cada universidad/departamento que compre el producto.
create table if not exists instituciones (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  creado_en timestamptz not null default now()
);

-- Cuenta de profesor/a, ligada a una institución. Usa Supabase Auth
-- (auth.users) para login; esta tabla solo guarda el perfil.
-- perfil_semestre: resumen (extraído por IA) del syllabus subido una sola
-- vez en /perfil, reutilizado en cada caso que genera sin volver a pedirlo.
create table if not exists profesores (
  id uuid primary key references auth.users (id) on delete cascade,
  institucion_id uuid references instituciones (id) on delete set null,
  nombre text,
  perfil_semestre text,
  syllabus_nombre text,
  syllabus_actualizado_en timestamptz,
  creado_en timestamptz not null default now()
);

-- Caso generado por la IA. Para modos ramificados (estandar/extendido) SOLO
-- trae patient + node1 -el resto de los nodos se genera en vivo, distinto
-- para cada partida, ver sesion_estado-. Para modo consulta trae patient +
-- guion (oculto). Tal cual lo arma generar-caso.js.
create table if not exists casos (
  id uuid primary key default gen_random_uuid(),
  profesor_id uuid references profesores (id) on delete set null,
  form jsonb not null,   -- input del formulario (tema, RA, modo, etc.)
  data jsonb not null,   -- patient + node1 (+ bibliografia) o patient + guion
  creado_en timestamptz not null default now()
);

-- Un caso "activado" para una clase puntual: código corto + expiración.
-- El acceso de estudiantes es SIEMPRE vía este código, nunca con cuenta.
create table if not exists sesiones_vivo (
  id uuid primary key default gen_random_uuid(),
  caso_id uuid not null references casos (id) on delete cascade,
  codigo text not null unique,
  estado text not null default 'activa' check (estado in ('activa', 'cerrada')),
  expira_en timestamptz not null,
  creado_en timestamptz not null default now()
);

-- Progreso de un/a estudiante dentro de una sesión, SOLO si eligió guardarlo.
-- device_token es un id anónimo generado en el navegador del estudiante
-- (no requiere cuenta ni datos personales).
create table if not exists progreso_estudiante (
  id uuid primary key default gen_random_uuid(),
  sesion_id uuid not null references sesiones_vivo (id) on delete cascade,
  device_token text not null,
  nodo_actual int not null default 0,
  puntaje int not null default 0,
  respuestas jsonb not null default '[]',
  actualizado_en timestamptz not null default now(),
  unique (sesion_id, device_token)
);

-- Estado de UNA partida (sesion_id + device_token): los nodos que YA se le
-- generaron a ese/a estudiante puntual, con tier/feedback/points completos
-- (nunca se manda tal cual al navegador). Existe siempre que se juega en
-- modo dinamico -es infraestructura del juego, no depende de si eligio
-- "guardar mi progreso" (eso sigue siendo solo progreso_estudiante)-.
create table if not exists sesion_estado (
  id uuid primary key default gen_random_uuid(),
  sesion_id uuid not null references sesiones_vivo (id) on delete cascade,
  device_token text not null,
  nodos jsonb not null default '[]',
  actualizado_en timestamptz not null default now(),
  unique (sesion_id, device_token)
);

create index if not exists idx_sesiones_codigo on sesiones_vivo (codigo);
create index if not exists idx_progreso_sesion on progreso_estudiante (sesion_id);
create index if not exists idx_sesion_estado_sesion on sesion_estado (sesion_id);
