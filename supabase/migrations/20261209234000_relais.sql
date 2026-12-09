-- Passage de relais : l'appelant chauffe le prospect puis le transmet aux admins, qui concluent.
-- Le client reste attribué à l'appelant qui l'a trouvé (sa commission).
-- Parcours : appelé → transmis (chaud / à négocier) → à conclure → conclu → signé (ou perdu).

alter table public.prospects drop constraint prospects_statut_check;
alter table public.prospects add constraint prospects_statut_check check (statut in (
  'a_appeler', 'pas_de_reponse', 'a_rappeler', 'interesse', 'audit_envoye', 'rendez_vous',
  'a_conclure', 'conclu', 'client', 'perdu', 'refus', 'hors_cible', 'ne_plus_contacter'));
alter table public.appels drop constraint appels_resultat_check;
alter table public.appels add constraint appels_resultat_check check (resultat in (
  'pas_de_reponse', 'a_rappeler', 'interesse', 'audit_envoye', 'rendez_vous',
  'a_conclure', 'conclu', 'client', 'perdu', 'refus', 'hors_cible', 'ne_plus_contacter'));

create table if not exists public.relais (
  id uuid primary key default gen_random_uuid(),
  prospect_id uuid not null unique references public.prospects (id) on delete cascade,
  appelant_email text not null,
  chaleur text not null check (chaleur in ('chaud', 'a_negocier')),
  pourquoi text not null,   -- pourquoi il est chaud
  resume text not null,     -- ce qui s'est dit pendant l'appel
  convenu text not null,    -- ce qui a été convenu (prochaine étape, prix évoqué…)
  creneau timestamptz,
  etape text not null default 'a_conclure' check (etape in ('a_conclure', 'conclu', 'signe', 'perdu')),
  contrat_id uuid references public.contrats (id) on delete set null,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);
create index if not exists relais_appelant on public.relais (lower(appelant_email));

alter table public.relais enable row level security;
grant select on public.relais to authenticated;
grant insert, update, delete on public.relais to authenticated;
create policy "relais : admins" on public.relais for all to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));
create policy "relais : les siens (lire)" on public.relais for select to authenticated
  using ((select public.est_membre()) and lower(appelant_email) = lower(coalesce((select auth.jwt()) ->> 'email', '')));

-- L'appelant garde l'accès à tout ce qu'il a trouvé, appelé ou transmis.
create or replace function public.mes_prospects() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select rp.prospect_id
  from public.recherches_prospects rp
  join public.recherches r on r.id = rp.recherche_id
  where lower(r.auteur_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  union
  select a.prospect_id from public.appels a
  where lower(a.auteur_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  union
  select x.prospect_id from public.relais x
  where lower(x.appelant_email) = lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

-- Les étapes de conclusion sont réservées aux admins (reprend la version de la liste du jour).
create or replace function public.noter_appel(prospect_ uuid, resultat_ text, note_ text default null,
                                              rappel_le_ timestamptz default null)
returns bigint
language plpgsql
set search_path = ''
as $function$
declare
  p public.prospects;
  id_ bigint;
  essais integer;
begin
  if not public.est_membre() then
    raise exception 'Accès refusé';
  end if;
  if resultat_ in ('a_conclure', 'conclu', 'client', 'perdu') and not public.est_admin() then
    raise exception 'Transmets le prospect : ce sont les admins qui concluent';
  end if;
  select * into p from public.prospects where id = prospect_;
  if p.id is null then
    raise exception 'Prospect introuvable';
  end if;
  if p.statut = 'ne_plus_contacter' then
    raise exception 'Cette entreprise a demandé à ne plus être contactée : blocage définitif';
  end if;

  insert into public.appels (prospect_id, resultat, note, rappel_le, auteur_id, auteur_email)
  values (prospect_, resultat_, nullif(trim(coalesce(note_, '')), ''),
          case when resultat_ = 'a_rappeler' then rappel_le_ end, auth.uid(), auth.jwt() ->> 'email')
  returning id into id_;

  essais := case when resultat_ = 'pas_de_reponse' then p.essais_sans_reponse + 1 else 0 end;
  update public.prospects
     set statut = resultat_,
         essais_sans_reponse = essais,
         canal = case when resultat_ = 'pas_de_reponse' and essais >= 3 then 'email' else 'telephone' end,
         prochain_appel = case
           when resultat_ = 'pas_de_reponse' and essais < 3 then public.jours_ouvres_plus(now(), 2)
           when resultat_ = 'a_rappeler' then coalesce(rappel_le_, public.jours_ouvres_plus(now(), 1))
           else null end,
         maj_le = now()
   where id = prospect_;

  if resultat_ = 'ne_plus_contacter' and coalesce(p.siren, p.telephone, p.domaine) is not null then
    insert into public.opposition (siren, telephone, domaine, raison, auteur_id)
    values (p.siren, p.telephone, p.domaine,
            coalesce('Demandé lors d''un appel : ' || nullif(trim(coalesce(note_, '')), ''), 'Demandé lors d''un appel'),
            auth.uid());
  end if;
  return id_;
end;
$function$;

-- L'appelant transmet un prospect chaud. Refusé s'il est déjà entre les mains d'un autre.
create or replace function public.transmettre(prospect_ uuid, chaleur_ text, pourquoi_ text, resume_ text,
                                              convenu_ text, creneau_ timestamptz default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  moi text := lower(coalesce(auth.jwt() ->> 'email', ''));
  p public.prospects;
  r public.relais;
  id_ uuid;
begin
  if not public.est_membre() then
    raise exception 'Accès refusé';
  end if;
  if not public.est_admin() and prospect_ not in (select public.mes_prospects()) then
    raise exception 'Ce prospect ne fait pas partie des tiens';
  end if;
  if length(trim(coalesce(pourquoi_, ''))) < 3 or length(trim(coalesce(resume_, ''))) < 3
     or length(trim(coalesce(convenu_, ''))) < 3 then
    raise exception 'Remplis les trois parties de la note';
  end if;
  select * into p from public.prospects where id = prospect_;
  if p.id is null then
    raise exception 'Prospect introuvable';
  end if;
  if p.statut in ('ne_plus_contacter', 'client') then
    raise exception 'Ce prospect ne peut pas être transmis';
  end if;
  select * into r from public.relais where prospect_id = prospect_;
  if r.id is not null and r.etape <> 'perdu' and lower(r.appelant_email) <> moi then
    raise exception 'Ce prospect a déjà été transmis par un autre appelant';
  end if;

  insert into public.relais (prospect_id, appelant_email, chaleur, pourquoi, resume, convenu, creneau, etape)
  values (prospect_, moi, chaleur_, trim(pourquoi_), trim(resume_), trim(convenu_), creneau_, 'a_conclure')
  on conflict (prospect_id) do update
    set appelant_email = excluded.appelant_email, chaleur = excluded.chaleur, pourquoi = excluded.pourquoi,
        resume = excluded.resume, convenu = excluded.convenu, creneau = excluded.creneau,
        etape = 'a_conclure', maj_le = now()
  returning id into id_;

  insert into public.appels (prospect_id, resultat, note, auteur_id, auteur_email)
  values (prospect_, 'a_conclure', 'Transmis : ' || trim(pourquoi_), auth.uid(), moi);
  update public.prospects set statut = 'a_conclure', prochain_appel = null, maj_le = now() where id = prospect_;
  return id_;
end;
$$;
revoke execute on function public.transmettre(uuid, text, text, text, text, timestamptz) from public, anon;
grant execute on function public.transmettre(uuid, text, text, text, text, timestamptz) to authenticated;
