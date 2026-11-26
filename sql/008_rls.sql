-- Activa Row Level Security (RLS) en todas las tablas del proyecto.
-- Correr esto en Supabase -> SQL Editor -> New query.
--
-- POR QUE
-- En Supabase, una tabla del esquema `public` SIN RLS queda expuesta a traves
-- de la API REST a quien tenga la clave anon. Esa clave es publica por
-- definicion: viaja al navegador como NEXT_PUBLIC_SUPABASE_ANON_KEY y se lee
-- en el codigo fuente de cualquier pagina. Sin RLS, cualquier estudiante podia
-- consultar directamente:
--   - casos.data          -> tier, feedback y points de TODAS las opciones,
--                            o sea las respuestas correctas antes de responder
--   - casos.data.guion    -> diagnostico y hallazgos clave del modo consulta
--   - caso_rama_cache     -> los mismos nodos ya generados
--   - progreso_estudiante -> nombres y apellidos de quienes guardaron progreso
-- Todo el filtrado que hacen sanitizeNode() y sanitizeCaseForClient() en
-- lib/caseUtils.js quedaba anulado, porque se llegaba a lo mismo por otra via.
--
-- QUE HACE ESTA MIGRACION
-- Activa RLS sin crear ninguna politica. En Postgres eso significa "denegar
-- todo" para los roles anon y authenticated: ninguna fila es visible ni
-- escribible con la clave publica.
--
-- POR QUE NO SE NECESITAN POLITICAS
-- Ninguna pagina consulta tablas desde el navegador. Verificado el 2026-09-24:
-- generador.js, perfil.js, progreso/[codigo].js y login.js solo usan
-- supabase.auth.* (login y lectura de sesion), nunca .from(). Todo el acceso a
-- datos pasa por las API routes de pages/api/, que usan getSupabaseAdmin()
-- (lib/supabase.js) con la clave service_role. Ese rol tiene el atributo
-- BYPASSRLS, asi que las API routes siguen funcionando exactamente igual.
--
-- SI MAS ADELANTE UNA PAGINA NECESITA LEER DIRECTO
-- No desactivar RLS: agregar una politica acotada para ese caso puntual, o
-- -preferible- mover esa lectura a una API route. La regla del proyecto es que
-- el navegador no lee la base de datos directamente.

alter table instituciones        enable row level security;
alter table profesores           enable row level security;
alter table asignaturas          enable row level security;
alter table casos                enable row level security;
alter table sesiones_vivo        enable row level security;
alter table progreso_estudiante  enable row level security;
alter table sesion_estado        enable row level security;
alter table caso_rama_cache      enable row level security;

-- Verificacion: las 8 tablas deben aparecer con rowsecurity = true y
-- politicas = 0. Si alguna queda en false, esa tabla sigue expuesta.
select
  c.relname                                            as tabla,
  c.relrowsecurity                                     as rls_activa,
  (select count(*) from pg_policies p
    where p.schemaname = 'public' and p.tablename = c.relname) as politicas
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
order by c.relname;
