-- Les nouveaux projets Supabase ne donnent plus de droits automatiques sur les tables :
-- on les accorde explicitement. La RLS (membres de `equipe`) filtre ensuite les lignes.
grant select on public.equipe, public.taches, public.workers to authenticated;
grant select, insert, update, delete on public.recherches, public.prospects, public.recherches_prospects, public.appels, public.opposition to authenticated;
grant all on public.equipe, public.recherches, public.prospects, public.recherches_prospects, public.appels, public.opposition, public.taches, public.workers to service_role;
