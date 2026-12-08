-- Étape 4 (suite).
-- 1. Une recherche rejouée après un échec repart de compteurs à zéro : chaque entreprise du paquet
--    est comptée, et « nouvelle » garde la valeur notée la première fois qu'elle a été liée.
-- 2. Une entreprise inscrite dans la liste d'opposition (SIREN) n'est jamais enregistrée.
create or replace function public.enregistrer_entreprises(recherche_ uuid, entreprises jsonb)
returns table (trouves integer, nouveaux integer, connus integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.recherches;
  e jsonb;
  p_id uuid;
  est_nouveau boolean;
begin
  trouves := 0; nouveaux := 0; connus := 0;
  select * into r from public.recherches where id = recherche_;
  if r.id is null then
    raise exception 'Recherche introuvable';
  end if;

  for e in select * from jsonb_array_elements(entreprises) loop
    continue when exists (select 1 from public.opposition o where o.siren = e ->> 'siren');

    insert into public.prospects as p (nom, siren, siret, adresse, code_postal, ville, code_insee, code_naf, metier, donnees, cree_par)
    values (
      e ->> 'nom', e ->> 'siren', e ->> 'siret', e ->> 'adresse', e ->> 'code_postal', e ->> 'ville',
      e ->> 'code_insee', e ->> 'code_naf', r.metier,
      jsonb_build_object('registre', coalesce(e -> 'registre', '{}'::jsonb)), r.auteur_id
    )
    on conflict (siren) where siren is not null do update
      set donnees = p.donnees || jsonb_build_object('registre', coalesce(excluded.donnees -> 'registre', '{}'::jsonb)),
          maj_le = now()
    returning id, (xmax = 0) into p_id, est_nouveau;

    insert into public.recherches_prospects as rp (recherche_id, prospect_id, nouveau)
    values (recherche_, p_id, est_nouveau)
    on conflict (recherche_id, prospect_id) do update set nouveau = rp.nouveau
    returning rp.nouveau into est_nouveau;

    trouves := trouves + 1;
    if est_nouveau then nouveaux := nouveaux + 1; else connus := connus + 1; end if;
  end loop;

  update public.recherches
     set nb_trouves = nb_trouves + trouves, nb_nouveaux = nb_nouveaux + nouveaux, nb_connus = nb_connus + connus
   where id = recherche_;
  return next;
end;
$$;

revoke execute on function public.enregistrer_entreprises(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.enregistrer_entreprises(uuid, jsonb) to service_role;
