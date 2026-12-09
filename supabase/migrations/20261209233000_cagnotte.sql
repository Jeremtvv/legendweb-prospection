-- Cagnotte des appelants : ils demandent un versement quand ils veulent, le site prépare leur
-- facture, les admins font le virement puis le marquent « fait ». Aucun argent n'est détenu.

-- Coordonnées de facturation de l'appelant (il les remplit lui-même).
create table if not exists public.facturation (
  email text primary key,
  nom_legal text,
  siret text,
  adresse text,
  iban text,
  maj_le timestamptz not null default now()
);

create table if not exists public.demandes_versement (
  id uuid primary key default gen_random_uuid(),
  appelant_email text not null default lower(auth.jwt() ->> 'email'),
  montant numeric(10, 2) not null check (montant > 0),
  numero text not null,
  facture jsonb not null,
  statut text not null default 'en_attente' check (statut in ('en_attente', 'payee', 'annulee')),
  versement_id uuid references public.versements (id) on delete set null,
  cree_le timestamptz not null default now(),
  traitee_le timestamptz
);
create index if not exists demandes_appelant on public.demandes_versement (lower(appelant_email));

alter table public.facturation enable row level security;
alter table public.demandes_versement enable row level security;
grant select, insert, update on public.facturation, public.demandes_versement to authenticated;

create policy "facturation : admins" on public.facturation for select to authenticated using ((select public.est_admin()));
create policy "facturation : la sienne" on public.facturation for all to authenticated
  using ((select public.est_membre()) and email = lower(coalesce((select auth.jwt()) ->> 'email', '')))
  with check ((select public.est_membre()) and email = lower(coalesce((select auth.jwt()) ->> 'email', '')));

create policy "demandes : admins" on public.demandes_versement for all to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));
create policy "demandes : les siennes (lire)" on public.demandes_versement for select to authenticated
  using ((select public.est_membre()) and lower(appelant_email) = lower(coalesce((select auth.jwt()) ->> 'email', '')));
create policy "demandes : les siennes (demander)" on public.demandes_versement for insert to authenticated
  with check (
    (select public.est_membre())
    and lower(appelant_email) = lower(coalesce((select auth.jwt()) ->> 'email', ''))
    and statut = 'en_attente'
  );
create policy "demandes : les siennes (annuler)" on public.demandes_versement for update to authenticated
  using ((select public.est_membre()) and lower(appelant_email) = lower(coalesce((select auth.jwt()) ->> 'email', '')) and statut = 'en_attente')
  with check (statut = 'annulee');
