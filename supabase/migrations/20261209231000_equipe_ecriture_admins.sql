-- Les admins gèrent l'équipe depuis le site (la RLS limite l'écriture aux admins).
grant insert, update on public.equipe to authenticated;
