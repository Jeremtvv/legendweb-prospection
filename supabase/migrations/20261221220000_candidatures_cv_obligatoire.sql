-- Une fois le formulaire avec CV en ligne : on ne peut plus postuler sans passer par lui.
revoke execute on function public.postuler(text, text, text, text, text, text, text, text, text, text) from anon, authenticated;
