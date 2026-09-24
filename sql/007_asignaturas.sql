-- Reemplaza el syllabus unico por profesor (profesores.perfil_semestre /
-- syllabus_nombre) por una lista de asignaturas: cada profesor puede hacer
-- clases en varias asignaturas distintas (distinto programa, nivel,
-- dificultad), asi que cada una necesita su propio syllabus y perfil de
-- semestre extraido por IA, no uno solo por cuenta.
-- Las columnas viejas en profesores se dejan intactas (no se usan mas, pero
-- no se pierden datos ya subidos). Correr esto en Supabase -> SQL Editor.

create table if not exists asignaturas (
  id uuid primary key default gen_random_uuid(),
  profesor_id uuid not null references profesores (id) on delete cascade,
  nombre text not null,
  perfil_semestre text,
  syllabus_nombre text,
  syllabus_actualizado_en timestamptz,
  creado_en timestamptz not null default now()
);

create index if not exists idx_asignaturas_profesor on asignaturas (profesor_id);

alter table casos add column if not exists asignatura_id uuid references asignaturas (id) on delete set null;
