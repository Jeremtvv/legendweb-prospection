-- Demande de Jérémy (29/12/2026) : un responsable nommé par erreur ne doit pas avoir accès à grand-chose.
-- Les règles « admins » de toutes les tables passent par est_admin() : elle ne dit plus oui qu'à un propriétaire,
-- ou à un responsable à qui on a ouvert l'accès complet. Les autres ont les accès d'un appelant, rien de plus.
-- Pour ouvrir l'accès complet à quelqu'un plus tard (sauf la gestion des responsables), dans Supabase :
--   update public.equipe set acces_complet = true where email = '…';
-- À appliquer AVANT la mise en ligne du code.

alter table public.equipe add column acces_complet boolean not null default false;

create or replace function public.est_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.mon_role() = 'admin', false)
     and exists (select 1 from public.equipe e where e.compte_id = auth.uid() and (e.proprietaire or e.acces_complet));
$$;

-- La même protection qu'avant, qui couvre aussi la nouvelle colonne.
create or replace function public.proteger_responsables() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if (new.proprietaire, new.acces_complet) is distinct from
     (case when tg_op = 'UPDATE' then old.proprietaire else false end, case when tg_op = 'UPDATE' then old.acces_complet else false end) then
    raise exception 'Les propriétaires et l''accès complet se choisissent dans Supabase' using errcode = '42501';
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
