// Ce qu'on envoie à quelqu'un de l'équipe pour qu'il entre sur le site : première fois, ou mot de passe oublié.
// Il demande lui-même son lien : il ne marche que dans le navigateur qui l'a demandé.
export const messageConnexion = (nom: string, email: string, origine: string) => `Bonjour ${nom.split(" ")[0]},

Voici comment entrer sur l'espace Legend Web, pour une première connexion ou un mot de passe oublié :

1. Ouvre cette page : ${origine}/login#premiere-fois
2. Tape ton adresse email : ${email}
3. Ouvre le lien reçu par email, dans le même navigateur, et choisis ton mot de passe.

Legend Web`;
