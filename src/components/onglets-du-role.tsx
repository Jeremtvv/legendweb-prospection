import { connection } from "next/server";
import { OngletsTrouver } from "@/components/onglets";
import { monProfil } from "@/lib/profil";

// Les onglets de « Trouver », selon le rôle de la personne connectée.
export async function OngletsDuRole() {
  await connection();
  return <OngletsTrouver admin={(await monProfil())?.role === "admin"} />;
}
