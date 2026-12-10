-- Ces fonctions ne servent qu'aux personnes connectées : les visiteurs n'y ont plus accès.
revoke execute on function public.est_admin() from anon, public;
revoke execute on function public.mes_prospects() from anon, public;
revoke execute on function public.mes_recherches() from anon, public;
grant execute on function public.est_admin() to authenticated;
grant execute on function public.mes_prospects() to authenticated;
grant execute on function public.mes_recherches() to authenticated;
