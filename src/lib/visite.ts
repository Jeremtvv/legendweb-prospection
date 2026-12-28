// Le cookie qui dit « déjà signalé » pendant une visite. Un peu moins de dix minutes : dans la base, une connexion
// se ferme après dix minutes sans signe, et le cookie doit toujours être parti quand la suivante s'ouvre.
export const VISITE = { nom: "visite", secondes: 570 };
