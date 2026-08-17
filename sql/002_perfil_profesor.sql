-- Etapa 2.5: login de profesora + syllabus guardado una sola vez en su
-- perfil, en vez de subirlo cada vez que genera un caso.
-- Correr esto en Supabase -> SQL Editor -> New query (proyecto ya tiene
-- schema.sql corrido antes).

alter table profesores
  add column if not exists perfil_semestre text,
  add column if not exists syllabus_nombre text,
  add column if not exists syllabus_actualizado_en timestamptz;
