-- Quita del directorio los equipos inventados (del 90001 al 99999). Los logos se borran aparte, en Storage.
delete from public.solicitudes where (datos->>'numero')::int between 90001 and 99999;
delete from public.directorio where numero between 90001 and 99999;
