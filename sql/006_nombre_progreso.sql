-- El progreso guardado (opt-in) dejó de ser anónimo: si el/la estudiante
-- elige guardarlo, ahora escribe su nombre y apellido, para que la
-- profesora/profesor pueda usarlo como herramienta de evaluación (antes
-- solo quedaba el device_token, sin forma de saber quién era quién).
-- Correr esto en Supabase -> SQL Editor -> New query.

alter table progreso_estudiante
  add column if not exists nombre_estudiante text;
