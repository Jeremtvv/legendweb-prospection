-- Demande de Jérémy (29/12/2026) : seuls les propriétaires (Jérémy et Kylian) nomment un responsable, coupent ou
-- rendent son accès, ou le repassent appelant. Un autre responsable ne le peut pas, même en parlant directement à la base.
-- À appliquer AVANT la mise en ligne du code.

alter table public.equipe add column proprietaire boolean not null default false;

-- Les responsables actifs aujourd'hui sont Jérémy et Kylian (vérifié avant d'appliquer).
-- Ensuite, un propriétaire ne s'ajoute ou ne se retire que dans Supabase.
update public.equipe set proprietaire = true where role = 'admin' and actif;

create function public.est_proprietaire() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.est_admin()
     and exists (select 1 from public.equipe e where e.compte_id = auth.uid() and e.proprietaire);
$$;
revoke execute on function public.est_proprietaire() from public, anon;
grant execute on function public.est_proprietaire() to authenticated;

-- Pas « security definer » : current_user dit si la demande vient d'une personne connectée au site.
-- Supabase, le robot et les fonctions de la base (première connexion, objectif…) passent.
create function public.proteger_responsables() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if new.proprietaire is distinct from (case when tg_op = 'UPDATE' then old.proprietaire else false end) then
    raise exception 'Les propriétaires se choisissent dans Supabase' using errcode = '42501';
  end if;
  if new.role = 'admin' or (tg_op = 'UPDATE' and old.role = 'admin') then
    if not public.est_proprietaire() then
      raise exception 'Seuls les propriétaires gèrent les responsables' using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and old.compte_id = auth.uid()
       and (new.role, new.actif, new.email, new.compte_id) is distinct from (old.role, old.actif, old.email, old.compte_id) then
      raise exception 'Personne ne change son propre accès' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.proteger_responsables() from public, anon, authenticated;

create trigger proteger_responsables before insert or update on public.equipe
  for each row execute function public.proteger_responsables();
