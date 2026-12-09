-- Bonus par paliers : à N clients validés (signés et passés les 14 jours de rétractation),
-- l'appelant reçoit un bonus, une seule fois. Les paliers sont réglés par les admins.
create table if not exists public.paliers (
  id uuid primary key default gen_random_uuid(),
  clients integer not null unique check (clients > 0),
  bonus numeric(10, 2) not null check (bonus > 0),
  cree_le timestamptz not null default now()
);
alter table public.paliers enable row level security;
grant select, insert, update, delete on public.paliers to authenticated;
create policy "paliers : lecture" on public.paliers for select to authenticated using ((select public.est_membre()));
create policy "paliers : admins" on public.paliers for all to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));

insert into public.paliers (clients, bonus) values (10, 50), (25, 150), (50, 400) on conflict do nothing;

-- Bonus obtenus : gardés tels quels même si les paliers changent ensuite.
create table if not exists public.bonus (
  id uuid primary key default gen_random_uuid(),
  appelant_email text not null,
  clients integer not null,
  montant numeric(10, 2) not null,
  obtenu_le date not null default current_date,
  unique (appelant_email, clients)
);
alter table public.bonus enable row level security;
grant select on public.bonus to authenticated;
create policy "bonus : admins" on public.bonus for select to authenticated using ((select public.est_admin()));
create policy "bonus : les siens" on public.bonus for select to authenticated
  using ((select public.est_membre()) and lower(appelant_email) = lower(coalesce((select auth.jwt()) ->> 'email', '')));

-- Crédite les paliers atteints (une seule fois chacun). Appelée à l'affichage de la cagnotte.
create or replace function public.crediter_bonus(appelant_ text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  qui text := lower(trim(appelant_));
  n integer;
begin
  if not (public.est_admin() or (public.est_membre() and qui = lower(coalesce(auth.jwt() ->> 'email', '')))) then
    return;
  end if;
  select count(*) into n from public.contrats c
   where lower(c.appelant_email) = qui
     and c.signe_le + 14 <= current_date
     and (c.resilie_le is null or c.resilie_le >= c.signe_le + 14);
  insert into public.bonus (appelant_email, clients, montant)
  select qui, p.clients, p.bonus from public.paliers p where p.clients <= n
  on conflict (appelant_email, clients) do nothing;
end;
$$;
revoke execute on function public.crediter_bonus(text) from public, anon;
grant execute on function public.crediter_bonus(text) to authenticated;
