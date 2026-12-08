-- Étape 2 : tables de base et file de tâches (copiée de Legend Web, sans organisations ni sites).
-- Accès : seuls les membres de la table `equipe` (Jerem et l'associé) lisent et écrivent.
-- Le worker passe par la clé secrète (rôle service_role), qui ignore la RLS.

-- Équipe ---------------------------------------------------------------------------------------

create table public.equipe (
  email text primary key check (email = lower(email)),
  nom text,
  cree_le timestamptz not null default now()
);

-- Vrai si la personne connectée fait partie de l'équipe.
create function public.est_membre()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.equipe where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- Recherches -----------------------------------------------------------------------------------

create table public.recherches (
  id uuid primary key default gen_random_uuid(),
  metier text not null,
  code_naf text,
  ville text not null,
  code_insee text,
  code_postal text,
  rayon_km integer not null default 0 check (rayon_km >= 0),
  source text not null default 'recherche_entreprises',
  statut text not null default 'en_attente' check (statut in ('en_attente', 'en_cours', 'terminee', 'echouee')),
  nb_trouves integer not null default 0,
  nb_nouveaux integer not null default 0,
  nb_connus integer not null default 0,
  cout numeric(10, 4) not null default 0,
  auteur_id uuid references auth.users (id) on delete set null,
  auteur_email text,
  cree_le timestamptz not null default now()
);

create index recherches_zone_idx on public.recherches (metier, code_insee, cree_le desc);

-- Prospects (une entreprise, reconnue par SIREN, identifiant Google, domaine ou téléphone) ------

create table public.prospects (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  siren text check (siren ~ '^[0-9]{9}$'),
  siret text check (siret ~ '^[0-9]{14}$'),
  place_id text,
  domaine text,
  telephone text,
  adresse text,
  code_postal text,
  ville text,
  code_insee text,
  code_naf text,
  metier text,
  statut text not null default 'a_appeler' check (statut in (
    'a_appeler', 'pas_de_reponse', 'a_rappeler', 'interesse', 'audit_envoye',
    'rendez_vous', 'client', 'refus', 'hors_cible', 'ne_plus_contacter')),
  -- Faits collectés, chacun avec sa source et sa date : { "cle": { "valeur": …, "source": …, "date": … } }
  donnees jsonb not null default '{}'::jsonb,
  cree_par uuid references auth.users (id) on delete set null,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);

create unique index prospects_siren_idx on public.prospects (siren) where siren is not null;
create unique index prospects_place_id_idx on public.prospects (place_id) where place_id is not null;
create index prospects_domaine_idx on public.prospects (domaine) where domaine is not null;
create index prospects_telephone_idx on public.prospects (telephone) where telephone is not null;
create index prospects_statut_idx on public.prospects (statut, ville);

-- Lien recherche ↔ prospect : qui a été trouvé par quelle recherche, et s'il était nouveau.
create table public.recherches_prospects (
  recherche_id uuid not null references public.recherches (id) on delete cascade,
  prospect_id uuid not null references public.prospects (id) on delete cascade,
  nouveau boolean not null default true,
  primary key (recherche_id, prospect_id)
);

create index recherches_prospects_prospect_idx on public.recherches_prospects (prospect_id);

-- Appels ---------------------------------------------------------------------------------------

create table public.appels (
  id bigint generated always as identity primary key,
  prospect_id uuid not null references public.prospects (id) on delete cascade,
  resultat text not null check (resultat in (
    'pas_de_reponse', 'a_rappeler', 'interesse', 'audit_envoye',
    'rendez_vous', 'client', 'refus', 'hors_cible', 'ne_plus_contacter')),
  note text,
  rappel_le timestamptz,
  auteur_id uuid references auth.users (id) on delete set null,
  auteur_email text,
  cree_le timestamptz not null default now()
);

create index appels_prospect_idx on public.appels (prospect_id, cree_le desc);

-- Opposition (« ne plus contacter ») : gardée même si le prospect est supprimé, pour bloquer
-- l'entreprise si elle réapparaît dans une recherche.
create table public.opposition (
  id bigint generated always as identity primary key,
  siren text,
  telephone text,
  domaine text,
  email text,
  raison text,
  auteur_id uuid references auth.users (id) on delete set null,
  cree_le timestamptz not null default now(),
  check (coalesce(siren, telephone, domaine, email) is not null)
);

create index opposition_siren_idx on public.opposition (siren) where siren is not null;
create index opposition_telephone_idx on public.opposition (telephone) where telephone is not null;
create index opposition_domaine_idx on public.opposition (domaine) where domaine is not null;

-- File de tâches (copie de Legend Web) ---------------------------------------------------------

create table public.taches (
  id bigint generated always as identity primary key,
  type text not null check (type in ('test')),
  statut text not null default 'en_attente' check (statut in ('en_attente', 'en_cours', 'terminee', 'echouee', 'annulee')),
  priorite integer not null default 100,
  recherche_id uuid references public.recherches (id) on delete cascade,
  prospect_id uuid references public.prospects (id) on delete cascade,
  parametres jsonb not null default '{}'::jsonb,
  -- Avancement affiché à l'écran : { "fait": 120, "total": 300, "etape": "…" }
  progression jsonb not null default '{}'::jsonb,
  resultat jsonb,
  erreur text,
  tentatives integer not null default 0,
  max_tentatives integer not null default 3,
  executer_apres timestamptz not null default now(),
  prise_par text,
  prise_le timestamptz,
  terminee_le timestamptz,
  cree_par uuid references auth.users (id) on delete set null,
  cree_le timestamptz not null default now()
);

create index taches_a_prendre_idx on public.taches (priorite, executer_apres) where statut = 'en_attente';
create index taches_recentes_idx on public.taches (cree_le desc);

-- Workers en vie : chaque worker signale sa présence toutes les 30 secondes.
create table public.workers (
  nom text primary key,
  vu_le timestamptz not null default now(),
  demarre_le timestamptz not null default now(),
  infos jsonb not null default '{}'::jsonb
);

create function public.prendre_tache(worker text, types text[])
returns setof public.taches
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.taches;
begin
  -- Une tâche restée « en cours » plus de 2 heures (worker arrêté) repart en file.
  update public.taches set statut = 'en_attente', prise_par = null
   where statut = 'en_cours' and prise_le < now() - interval '2 hours' and tentatives < max_tentatives;
  update public.taches set statut = 'echouee', erreur = coalesce(erreur, 'Abandonnée après plusieurs essais'), terminee_le = now()
   where statut = 'en_cours' and prise_le < now() - interval '2 hours' and tentatives >= max_tentatives;

  select * into t from public.taches
   where statut = 'en_attente' and executer_apres <= now() and type = any (types)
   order by priorite, executer_apres, id
   for update skip locked
   limit 1;
  if t.id is null then
    return;
  end if;
  update public.taches set statut = 'en_cours', prise_par = worker, prise_le = now(), tentatives = tentatives + 1
   where id = t.id returning * into t;
  return next t;
end;
$$;

create function public.avancer_tache(tache bigint, progression_ jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.taches set progression = progression_ where id = tache and statut = 'en_cours';
$$;

-- Fin d'une tâche. En cas d'échec, nouvel essai plus tard (5, puis 25 minutes), sauf si définitif.
create function public.terminer_tache(tache bigint, ok boolean, resultat_ jsonb default null, erreur_ text default null, definitif boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.taches;
begin
  select * into t from public.taches where id = tache for update;
  if t.id is null then
    return;
  end if;
  if ok then
    update public.taches set statut = 'terminee', resultat = resultat_, erreur = null, terminee_le = now() where id = tache;
  elsif definitif or t.tentatives >= t.max_tentatives then
    update public.taches set statut = 'echouee', resultat = resultat_, erreur = erreur_, terminee_le = now() where id = tache;
  else
    update public.taches set statut = 'en_attente', erreur = erreur_, prise_par = null,
      executer_apres = now() + (interval '5 minutes' * power(5, t.tentatives - 1))
     where id = tache;
  end if;
end;
$$;

create function public.signaler_worker(worker text, infos_ jsonb default '{}'::jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.workers (nom, vu_le, infos) values (worker, now(), infos_)
  on conflict (nom) do update set vu_le = now(), infos = excluded.infos;
$$;

-- Lancée depuis la page « État » par un membre : met une tâche test en file.
create function public.lancer_tache_test()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  id_ bigint;
begin
  if not public.est_membre() then
    raise exception 'Accès refusé';
  end if;
  insert into public.taches (type, priorite, cree_par, parametres)
  values ('test', 10, auth.uid(), jsonb_build_object('demande_par', auth.jwt() ->> 'email'))
  returning id into id_;
  return id_;
end;
$$;

revoke execute on function public.prendre_tache(text, text[]) from public, anon, authenticated;
revoke execute on function public.avancer_tache(bigint, jsonb) from public, anon, authenticated;
revoke execute on function public.terminer_tache(bigint, boolean, jsonb, text, boolean) from public, anon, authenticated;
revoke execute on function public.signaler_worker(text, jsonb) from public, anon, authenticated;
grant execute on function public.prendre_tache(text, text[]) to service_role;
grant execute on function public.avancer_tache(bigint, jsonb) to service_role;
grant execute on function public.terminer_tache(bigint, boolean, jsonb, text, boolean) to service_role;
grant execute on function public.signaler_worker(text, jsonb) to service_role;
revoke execute on function public.lancer_tache_test() from public, anon;
grant execute on function public.lancer_tache_test() to authenticated;
revoke execute on function public.est_membre() from public, anon;
grant execute on function public.est_membre() to authenticated;

-- Règles d'accès (RLS) -------------------------------------------------------------------------

alter table public.equipe enable row level security;
alter table public.recherches enable row level security;
alter table public.prospects enable row level security;
alter table public.recherches_prospects enable row level security;
alter table public.appels enable row level security;
alter table public.opposition enable row level security;
alter table public.taches enable row level security;
alter table public.workers enable row level security;

create policy "equipe : lecture" on public.equipe for select to authenticated using ((select public.est_membre()));

create policy "recherches : membres" on public.recherches for all to authenticated
  using ((select public.est_membre())) with check ((select public.est_membre()));
create policy "prospects : membres" on public.prospects for all to authenticated
  using ((select public.est_membre())) with check ((select public.est_membre()));
create policy "liens : membres" on public.recherches_prospects for all to authenticated
  using ((select public.est_membre())) with check ((select public.est_membre()));
create policy "appels : membres" on public.appels for all to authenticated
  using ((select public.est_membre())) with check ((select public.est_membre()));
create policy "opposition : membres" on public.opposition for all to authenticated
  using ((select public.est_membre())) with check ((select public.est_membre()));

-- Tâches et workers : lecture seule pour les membres (les tâches se créent par fonction).
create policy "taches : lecture" on public.taches for select to authenticated using ((select public.est_membre()));
create policy "workers : lecture" on public.workers for select to authenticated using ((select public.est_membre()));
