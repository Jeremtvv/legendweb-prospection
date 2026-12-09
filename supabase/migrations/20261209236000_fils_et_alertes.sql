-- Conversations par prospect (les messages ont déjà un prospect_id) et alertes de rappel personnelles.

-- Ouvrir la conversation d'un prospect marque comme lus les messages venus de l'autre côté.
create or replace function public.marquer_lus_prospect(prospect_ uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  moi text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if public.est_admin() then
    update public.messages set lu_le = now() where prospect_id = prospect_ and not de_admin and lu_le is null;
  elsif public.est_membre() then
    update public.messages set lu_le = now()
     where prospect_id = prospect_ and lower(appelant_email) = moi and de_admin and lu_le is null;
  end if;
end;
$$;
revoke execute on function public.marquer_lus_prospect(uuid) from public, anon;
grant execute on function public.marquer_lus_prospect(uuid) to authenticated;

-- Alerte « rappeler le … à … » : chacun programme les siennes, sur un prospect qu'il voit.
create table if not exists public.alertes (
  id uuid primary key default gen_random_uuid(),
  prospect_id uuid not null references public.prospects (id) on delete cascade,
  email text not null default lower(auth.jwt() ->> 'email'),
  le timestamptz not null,
  note text,
  faite_le timestamptz,
  cree_le timestamptz not null default now()
);
create index if not exists alertes_email on public.alertes (lower(email), le) where faite_le is null;

alter table public.alertes enable row level security;
grant select, insert, update, delete on public.alertes to authenticated;
create policy "alertes : les siennes" on public.alertes for all to authenticated
  using ((select public.est_membre()) and lower(email) = lower(coalesce((select auth.jwt()) ->> 'email', '')))
  with check (
    (select public.est_membre())
    and lower(email) = lower(coalesce((select auth.jwt()) ->> 'email', ''))
    and ((select public.est_admin()) or prospect_id in (select public.mes_prospects()))
  );
