-- Étape 4 : chaque recherche crée une tâche « recherche » ; le worker interroge l'API Recherche
-- d'entreprises et range les entreprises trouvées avec enregistrer_entreprises().

alter table public.taches drop constraint taches_type_check;
alter table public.taches add constraint taches_type_check check (type in ('test', 'recherche'));

alter table public.recherches add column erreur text;
alter table public.recherches add column terminee_le timestamptz;

create function public.creer_tache_recherche()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.taches (type, priorite, recherche_id, cree_par)
  values ('recherche', 50, new.id, new.auteur_id);
  return new;
end;
$$;

create trigger recherches_tache
after insert on public.recherches
for each row execute function public.creer_tache_recherche();

-- Range un paquet d'entreprises trouvées par une recherche. Une entreprise déjà connue (même SIREN)
-- n'est pas recréée : ses données du registre sont rafraîchies. Renvoie les compteurs du paquet.
create function public.enregistrer_entreprises(recherche_ uuid, entreprises jsonb)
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
  lie integer;
begin
  trouves := 0; nouveaux := 0; connus := 0;
  select * into r from public.recherches where id = recherche_;
  if r.id is null then
    raise exception 'Recherche introuvable';
  end if;

  for e in select * from jsonb_array_elements(entreprises) loop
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

    insert into public.recherches_prospects (recherche_id, prospect_id, nouveau)
    values (recherche_, p_id, est_nouveau)
    on conflict do nothing;
    get diagnostics lie = row_count;

    -- Déjà lié à cette recherche (paquet rejoué) : on ne compte pas deux fois.
    if lie > 0 then
      trouves := trouves + 1;
      if est_nouveau then nouveaux := nouveaux + 1; else connus := connus + 1; end if;
    end if;
  end loop;

  update public.recherches
     set nb_trouves = nb_trouves + trouves, nb_nouveaux = nb_nouveaux + nouveaux, nb_connus = nb_connus + connus
   where id = recherche_;
  return next;
end;
$$;

revoke execute on function public.enregistrer_entreprises(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.enregistrer_entreprises(uuid, jsonb) to service_role;
revoke execute on function public.creer_tache_recherche() from public, anon, authenticated;
