-- « Virement fait » : noter le versement et marquer la demande payée en une seule opération.
-- Avant, le site le faisait en deux fois : deux responsables qui confirmaient en même temps créaient
-- deux versements pour une seule facture, et la cagnotte de l'appelant baissait deux fois.

-- Rend l'email de l'appelant payé, ou null si la demande n'est plus en attente (déjà notée, ou annulée).
create or replace function public.noter_virement(demande_ uuid) returns text
language plpgsql set search_path = '' as $$
declare
  d public.demandes_versement;
  versement_ uuid;
begin
  if not public.est_admin() then
    raise exception 'Réservé aux responsables';
  end if;
  -- La demande est bloquée jusqu'à la fin : une deuxième confirmation attend ici, puis la trouve déjà payée.
  select * into d from public.demandes_versement
   where id = demande_ and statut = 'en_attente' for update;
  if d.id is null then
    return null;
  end if;
  insert into public.versements (appelant_email, montant, note)
  values (d.appelant_email, d.montant, 'Facture ' || d.numero)
  returning id into versement_;
  update public.demandes_versement
     set statut = 'payee', versement_id = versement_, traitee_le = now()
   where id = d.id;
  return d.appelant_email;
end;
$$;
revoke execute on function public.noter_virement(uuid) from public, anon;
grant execute on function public.noter_virement(uuid) to authenticated;
