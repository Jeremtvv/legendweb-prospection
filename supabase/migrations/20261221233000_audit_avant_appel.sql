-- L'audit est fait avant l'appel (demande de Jerem et Kylian, 21/12/2026).
-- Appels du jour : même liste, avec le site et son audit, pour voir quelles entreprises sont prêtes à appeler.
create or replace view public.liste_du_jour with (security_invoker = true) as
select id, nom, metier, ville, code_postal, telephone, statut, prochain_appel, essais_sans_reponse, cree_le,
       case when statut in ('a_rappeler', 'interesse', 'audit_envoye', 'rendez_vous') then 1
            when statut = 'pas_de_reponse' then 2
            else 3 end as rang,
       (case when domaine is not null then 2 else 0 end)
       + (case when donnees -> 'site' ->> 'mobile' = 'false' then 2 else 0 end)
       + (case when donnees -> 'site' ->> 'https' = 'false' then 2 else 0 end)
       + (case when donnees -> 'site' -> 'vitesse' ->> 'score_mobile' ~ '^[0-4]?[0-9](\.[0-9]+)?$' then 1 else 0 end)
       + (case when coalesce(donnees -> 'registre' ->> 'tranche_effectif_salarie', 'NN') in ('NN', '00') then 0 else 1 end)
       + (case when left(donnees -> 'registre' ->> 'date_creation', 10) < to_char(now() - interval '2 years', 'YYYY-MM-DD') then 1 else 0 end)
       as priorite,
       domaine, donnees -> 'site' as site
  from public.prospects p
 where telephone is not null and canal = 'telephone'
   and (statut = 'a_appeler'
        or (statut in ('a_rappeler', 'pas_de_reponse', 'interesse', 'audit_envoye', 'rendez_vous')
            and prochain_appel < (((now() at time zone 'Europe/Paris')::date + 1)::timestamp at time zone 'Europe/Paris')))
   and not exists (select 1 from public.opposition o
                    where o.siren = p.siren or o.telephone = p.telephone or o.domaine = p.domaine)
   and retire_le is null
   and not (partage_le is not null and (reserve_jusqu_au is null or reserve_jusqu_au <= now()))
   and not public.pris_par_un_autre(id);
