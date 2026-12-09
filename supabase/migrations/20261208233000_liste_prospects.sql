-- Étape 6 : liste des prospects.
-- Valeurs proposées dans les filtres (métiers et villes présents), avec le nombre de prospects.
create view public.prospects_filtres with (security_invoker = true) as
select 'metier'::text as champ, metier as valeur, count(*)::integer as nombre
  from public.prospects where metier is not null group by metier
union all
select 'ville'::text, ville, count(*)::integer
  from public.prospects where ville is not null group by ville;

grant select on public.prospects_filtres to authenticated, service_role;

create index prospects_metier_idx on public.prospects (metier);
create index prospects_recents_idx on public.prospects (cree_le desc);
