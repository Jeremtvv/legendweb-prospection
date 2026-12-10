-- Un appelant ne relance l'analyse que d'un site de ses propres prospects (les admins : tous).
create or replace function public.analyser_site(prospect_ uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.est_membre() then
    raise exception 'Accès refusé';
  end if;
  if not public.est_admin() and prospect_ not in (select public.mes_prospects()) then
    raise exception 'Ce prospect ne fait pas partie des tiens';
  end if;
  if not exists (select 1 from public.prospects where id = prospect_ and domaine is not null) then
    raise exception 'Aucun site sur cette fiche';
  end if;
  perform public.mettre_analyse_site(prospect_, auth.uid());
end;
$$;
