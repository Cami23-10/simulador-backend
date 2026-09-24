-- Etapa 4: plan y tope de uso por institución (piloto de venta a
-- universidades). Correr en Supabase -> SQL Editor -> New query (proyecto
-- ya tiene schema.sql y 002/003 corridos antes).

alter table instituciones
  add column if not exists plan text,
  add column if not exists tope_docentes int,
  add column if not exists tope_sesiones_mes int;

-- Alta de cada institución piloto: se hace a mano, una vez por cliente.
-- Ejemplo (ajustar nombre y topes según el plan acordado):
--
-- insert into instituciones (nombre, plan, tope_docentes, tope_sesiones_mes)
-- values ('Universidad de Ejemplo', 'piloto', 3, 40);
--
-- Luego, para cada cuenta de profesora/profesor de esa institución (creada
-- en Authentication -> Users), vincularla:
--
-- update profesores set institucion_id = '<id de la institución>'
-- where id = '<id de auth.users>';
