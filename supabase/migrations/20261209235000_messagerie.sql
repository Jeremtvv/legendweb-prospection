-- Messagerie (pas en direct) entre les admins et chaque appelant : un fil par appelant,
-- un message peut porter sur un prospect précis. lu_le : lu par l'autre côté.
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  appelant_email text not null,
  prospect_id uuid references public.prospects (id) on delete set null,
  auteur_email text not null default lower(auth.jwt() ->> 'email'),
  de_admin boolean not null default false,
  texte text not null check (length(trim(texte)) between 1 and 4000),
  cree_le timestamptz not null default now(),
  lu_le timestamptz
);
create index if not exists messages_fil on public.messages (lower(appelant_email), cree_le);

alter table public.messages enable row level security;
grant select, insert on public.messages to authenticated;
create policy "messages : admins (lire)" on public.messages for select to authenticated using ((select public.est_admin()));
create policy "messages : admins (écrire)" on public.messages for insert to authenticated
  with check ((select public.est_admin()) and de_admin
              and auteur_email = lower(coalesce((select auth.jwt()) ->> 'email', '')));
create policy "messages : son fil (lire)" on public.messages for select to authenticated
  using ((select public.est_membre()) and lower(appelant_email) = lower(coalesce((select auth.jwt()) ->> 'email', '')));
create policy "messages : son fil (écrire)" on public.messages for insert to authenticated
  with check ((select public.est_membre()) and not de_admin
              and lower(appelant_email) = lower(coalesce((select auth.jwt()) ->> 'email', ''))
              and auteur_email = lower(coalesce((select auth.jwt()) ->> 'email', ''))
              and (prospect_id is null or prospect_id in (select public.mes_prospects())));

-- Ouvrir un fil marque comme lus les messages venus de l'autre côté.
create or replace function public.marquer_lus(appelant_ text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  moi text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if public.est_admin() then
    update public.messages set lu_le = now()
     where lower(appelant_email) = lower(appelant_) and not de_admin and lu_le is null;
  elsif public.est_membre() and lower(appelant_) = moi then
    update public.messages set lu_le = now()
     where lower(appelant_email) = moi and de_admin and lu_le is null;
  end if;
end;
$$;
revoke execute on function public.marquer_lus(text) from public, anon;
grant execute on function public.marquer_lus(text) to authenticated;
