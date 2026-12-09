-- Étape 8 : analyse du site de l'entreprise (CMS, HTTPS, mobile, vitesse, email, agence…).
-- Dès qu'une fiche reçoit un site (saisi à la main, puis Google à l'étape 14), une tâche « site » part
-- dans la file ; le worker range le résultat dans donnees.site avec enregistrer_site().

alter table public.taches drop constraint taches_type_check;
alter table public.taches add constraint taches_type_check check (type in ('test', 'recherche', 'site'));

-- Met une analyse en file pour un prospect, sauf s'il y en a déjà une qui attend ou tourne.
create function public.mettre_analyse_site(prospect_ uuid, demandeur uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.taches where prospect_id = prospect_ and type = 'site'
              and statut in ('en_attente', 'en_cours')) then
    return;
  end if;
  insert into public.taches (type, priorite, prospect_id, cree_par) values ('site', 80, prospect_, demandeur);
end;
$$;

create function public.site_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.domaine is not null and (tg_op = 'INSERT' or new.domaine is distinct from old.domaine) then
    perform public.mettre_analyse_site(new.id, auth.uid());
  end if;
  return new;
end;
$$;

create trigger prospects_site_change after insert or update of domaine on public.prospects
for each row execute function public.site_change();

-- Bouton « Analyser le site » de la fiche.
create function public.analyser_site(prospect_ uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.est_membre() then
    raise exception 'Accès refusé';
  end if;
  if not exists (select 1 from public.prospects where id = prospect_ and domaine is not null) then
    raise exception 'Aucun site sur cette fiche';
  end if;
  perform public.mettre_analyse_site(prospect_, auth.uid());
end;
$$;

-- Résultat du worker. Un téléphone trouvé sur le site remplit la fiche s'il n'y en a pas encore,
-- avec sa source.
create function public.enregistrer_site(prospect_ uuid, site_ jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  tel text := public.normaliser_telephone(site_ -> 'telephones' ->> 0);
begin
  update public.prospects p
     set donnees = p.donnees || jsonb_build_object('site', site_)
       || case when p.telephone is null and tel is not null
               then jsonb_build_object('sources', coalesce(p.donnees -> 'sources', '{}'::jsonb)
                      || jsonb_build_object('telephone', jsonb_build_object(
                           'valeur', tel, 'source', 'Site de l''entreprise', 'url', site_ ->> 'url_telephone',
                           'date', now())))
               else '{}'::jsonb end,
         telephone = coalesce(p.telephone, tel),
         maj_le = now()
   where p.id = prospect_;
end;
$$;

revoke execute on function public.mettre_analyse_site(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.site_change() from public, anon, authenticated;
revoke execute on function public.enregistrer_site(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.enregistrer_site(uuid, jsonb) to service_role;
revoke execute on function public.analyser_site(uuid) from public, anon;
grant execute on function public.analyser_site(uuid) to authenticated;

-- Sites déjà saisis avant cette étape : analysés une première fois.
select public.mettre_analyse_site(id) from public.prospects where domaine is not null;
