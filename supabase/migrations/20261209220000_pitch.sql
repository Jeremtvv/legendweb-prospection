-- Étape 9 : pitch d'appel écrit par Claude, gardé dans prospects.donnees.pitch.
create function public.enregistrer_pitch(prospect_ uuid, pitch_ jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not public.est_membre() then
    raise exception 'Accès refusé';
  end if;
  update public.prospects p
     set donnees = p.donnees || jsonb_build_object('pitch', pitch_ || jsonb_build_object('par', auth.jwt() ->> 'email')),
         maj_le = now()
   where p.id = prospect_;
end;
$$;
