-- Équipe → Connexions : quand chacun utilise l'outil, et les actions importantes de chacun.
-- Seuls les responsables lisent ces deux tables. Personne ne les écrit directement : la base les remplit.
-- Les lignes de plus de six mois sont effacées.

create table public.connexions (
  id bigint generated always as identity primary key,
  email text not null,
  debut timestamptz not null default now(),
  vu_le timestamptz not null default now()
);
create index connexions_email on public.connexions (email, debut desc);

create table public.journal (
  id bigint generated always as identity primary key,
  email text not null,
  action text not null,
  cible text,
  montant numeric(10, 2),
  cree_le timestamptz not null default now()
);
create index journal_email on public.journal (email, cree_le desc);

alter table public.connexions enable row level security;
alter table public.journal enable row level security;
revoke all on public.connexions, public.journal from anon, authenticated;
grant select on public.connexions, public.journal to authenticated;
grant all on public.connexions, public.journal to service_role;
create policy "connexions : admins lisent" on public.connexions
  for select to authenticated using ((select public.est_admin()));
create policy "journal : admins lisent" on public.journal
  for select to authenticated using ((select public.est_admin()));

-- Le site l'appelle chaque minute tant que la personne se sert de l'outil. Après dix minutes sans signe,
-- la connexion est finie et la suivante en ouvre une nouvelle.
create function public.signaler_presence() returns void
language plpgsql security definer set search_path = '' as $$
declare
  moi text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not public.est_membre() then
    return;
  end if;
  -- Deux onglets en même temps n'ouvrent pas deux connexions.
  perform pg_advisory_xact_lock(hashtext('connexions:' || moi));
  update public.connexions set vu_le = now()
   where id = (select c.id from public.connexions c where c.email = moi order by c.debut desc limit 1)
     and vu_le > now() - interval '10 minutes';
  if not found then
    insert into public.connexions (email) values (moi);
    delete from public.connexions where vu_le < now() - interval '6 months';
    delete from public.journal where cree_le < now() - interval '6 months';
  end if;
end;
$$;
revoke execute on function public.signaler_presence() from public, anon;
grant execute on function public.signaler_presence() to authenticated;

-- Écrit une ligne au nom de la personne connectée. Le programme de fond, sans adresse, n'est pas suivi.
create function public.noter_action(action_ text, cible_ text, montant_ numeric default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  moi text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if moi <> '' then
    insert into public.journal (email, action, cible, montant) values (moi, action_, left(cible_, 200), montant_);
  end if;
end;
$$;
revoke execute on function public.noter_action(text, text, numeric) from public, anon, authenticated;

-- Les fichiers de clients téléchargés : seule action que le site signale lui-même.
create function public.noter_export() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.est_membre() then
    perform public.noter_action('export_clients', null);
  end if;
end;
$$;
revoke execute on function public.noter_export() from public, anon;
grant execute on function public.noter_export() to authenticated;

-- Les actions suivies, table par table. Un souci dans le journal n'empêche jamais l'action elle-même.
create function public.suivre_action() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  nom_ text;
begin
  case tg_table_name
    when 'relais' then
      select p.nom into nom_ from public.prospects p where p.id = new.prospect_id;
      perform public.noter_action('prospect_transmis', nom_);
    when 'contrats' then
      select p.nom into nom_ from public.prospects p where p.id = new.prospect_id;
      if tg_op = 'INSERT' then
        perform public.noter_action('contrat_signe', nom_);
      elsif old.resilie_le is null and new.resilie_le is not null then
        perform public.noter_action('contrat_resilie', nom_);
      end if;
    when 'versements' then
      select e.nom into nom_ from public.equipe e where e.email = lower(new.appelant_email);
      perform public.noter_action('virement_confirme', coalesce(nom_, new.appelant_email), new.montant);
    when 'demandes_versement' then
      perform public.noter_action('versement_demande', null, new.montant);
    when 'facturation' then
      if new.iban is not null and (tg_op = 'INSERT' or new.iban is distinct from old.iban) then
        perform public.noter_action('iban_modifie', null);
      end if;
    when 'equipe' then
      nom_ := coalesce(new.nom, new.email);
      if tg_op = 'INSERT' then
        perform public.noter_action('membre_ajoute', nom_);
      else
        if new.actif is distinct from old.actif then
          perform public.noter_action(case when new.actif then 'acces_rendu' else 'acces_coupe' end, nom_);
        elsif new.fin_contrat is distinct from old.fin_contrat then
          perform public.noter_action('fin_contrat', nom_);
        end if;
        if new.role is distinct from old.role then
          perform public.noter_action('role_modifie', nom_);
        end if;
      end if;
    when 'plans' then
      if tg_op = 'DELETE' then
        perform public.noter_action('tarif_supprime', old.nom);
      elsif tg_op = 'INSERT'
        or (new.nom, new.prix_mensuel, new.commission_premier_mois, new.commission_mensuelle, new.actif)
           is distinct from (old.nom, old.prix_mensuel, old.commission_premier_mois, old.commission_mensuelle, old.actif) then
        perform public.noter_action('tarif_modifie', new.nom);
      end if;
    when 'paliers' then
      if tg_op = 'DELETE' then
        perform public.noter_action('bonus_supprime', old.clients || ' clients');
      elsif tg_op = 'INSERT' or (new.clients, new.bonus) is distinct from (old.clients, old.bonus) then
        perform public.noter_action('bonus_modifie', new.clients || ' clients');
      end if;
    when 'emails_prospection' then
      if new.statut = 'envoye' and old.statut is distinct from 'envoye' then
        perform public.noter_action('email_envoye', new.destinataire);
      end if;
    else null;
  end case;
  return null;
exception when others then
  raise warning 'Journal : % sur %', sqlerrm, tg_table_name;
  return null;
end;
$$;
revoke execute on function public.suivre_action() from public, anon, authenticated;

create trigger suivre_action after insert on public.relais for each row execute function public.suivre_action();
create trigger suivre_action after insert or update of resilie_le on public.contrats for each row execute function public.suivre_action();
create trigger suivre_action after insert on public.versements for each row execute function public.suivre_action();
create trigger suivre_action after insert on public.demandes_versement for each row execute function public.suivre_action();
create trigger suivre_action after insert or update of iban on public.facturation for each row execute function public.suivre_action();
create trigger suivre_action after insert or update on public.equipe for each row execute function public.suivre_action();
create trigger suivre_action after insert or update or delete on public.plans for each row execute function public.suivre_action();
create trigger suivre_action after insert or update or delete on public.paliers for each row execute function public.suivre_action();
create trigger suivre_action after update of statut on public.emails_prospection for each row execute function public.suivre_action();

-- Une recherche sur vingt métiers est une seule action, pas vingt.
create function public.suivre_recherches() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  n integer;
  metier_ text;
  ville_ text;
begin
  select count(*), min(metier), min(ville) into n, metier_, ville_ from nouvelles;
  if n > 0 then
    perform public.noter_action('recherche_lancee', case when n = 1 then metier_ else n || ' métiers' end || ' à ' || ville_);
  end if;
  return null;
exception when others then
  raise warning 'Journal : % sur recherches', sqlerrm;
  return null;
end;
$$;
revoke execute on function public.suivre_recherches() from public, anon, authenticated;
create trigger suivre_recherches after insert on public.recherches
  referencing new table as nouvelles for each statement execute function public.suivre_recherches();
