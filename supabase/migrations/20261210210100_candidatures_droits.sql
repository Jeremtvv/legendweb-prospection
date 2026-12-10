-- Ce projet n'ouvre pas les nouvelles tables d'office : droits explicites (la RLS filtre ensuite).
grant select, update, delete on public.candidatures to authenticated;
