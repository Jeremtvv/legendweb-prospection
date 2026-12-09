-- Commissions des appelants (apporteurs d'affaires).
-- Chaque plan d'abonnement a une commission du 1er mois et une commission mensuelle,
-- versée tant que le client reste abonné. Les montants sont réglés par les admins.

create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  prix_mensuel numeric(10, 2) not null default 0,
  commission_premier_mois numeric(10, 2) not null default 0,
  commission_mensuelle numeric(10, 2) not null default 0,
  actif boolean not null default true,
  ordre int not null default 0,
  cree_le timestamptz not null default now()
);

-- Un client signé, rapporté par un appelant. Les commissions sont recopiées au moment de la
-- signature : changer un plan plus tard ne change pas ce qui est déjà dû.
create table if not exists public.contrats (
  id uuid primary key default gen_random_uuid(),
  prospect_id uuid not null references public.prospects (id) on delete cascade,
  appelant_email text not null,
  plan_id uuid references public.plans (id) on delete set null,
  plan_nom text not null,
  commission_premier_mois numeric(10, 2) not null,
  commission_mensuelle numeric(10, 2) not null,
  signe_le date not null default current_date,
  resilie_le date,
  note text,
  cree_le timestamptz not null default now(),
  cree_par text default (auth.jwt() ->> 'email')
);
create index if not exists contrats_appelant on public.contrats (lower(appelant_email));
create index if not exists contrats_prospect on public.contrats (prospect_id);

-- Ce que les admins ont effectivement versé à un appelant.
create table if not exists public.versements (
  id uuid primary key default gen_random_uuid(),
  appelant_email text not null,
  montant numeric(10, 2) not null check (montant > 0),
  verse_le date not null default current_date,
  note text,
  cree_le timestamptz not null default now(),
  cree_par text default (auth.jwt() ->> 'email')
);
create index if not exists versements_appelant on public.versements (lower(appelant_email));

alter table public.plans enable row level security;
alter table public.contrats enable row level security;
alter table public.versements enable row level security;

grant select, insert, update, delete on public.plans, public.contrats, public.versements to authenticated;

create policy "plans : lecture" on public.plans for select to authenticated using ((select public.est_membre()));
create policy "plans : admins" on public.plans for all to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));

create policy "contrats : admins" on public.contrats for all to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));
create policy "contrats : les siens" on public.contrats for select to authenticated
  using ((select public.est_membre()) and lower(appelant_email) = lower(coalesce((select auth.jwt()) ->> 'email', '')));

create policy "versements : admins" on public.versements for all to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));
create policy "versements : les siens" on public.versements for select to authenticated
  using ((select public.est_membre()) and lower(appelant_email) = lower(coalesce((select auth.jwt()) ->> 'email', '')));

-- Plans de départ (prix de Legend Web), commissions à ajuster par les admins.
insert into public.plans (nom, prix_mensuel, commission_premier_mois, commission_mensuelle, ordre)
select * from (values
  ('Essentiel', 79, 50, 10, 1),
  ('Pro', 199, 120, 25, 2),
  ('Premium', 490, 250, 100, 3)
) v(nom, prix, premier, mensuel, ordre)
where not exists (select 1 from public.plans);
