import { Entete } from "@/components/entete";
import { FormulaireMotDePasse } from "./formulaire";

export default function MotDePassePage() {
  return (
    <div className="flex flex-1 flex-col">
      <Entete />
      <main className="flex flex-1 items-start justify-center p-8">
        <div className="w-full max-w-md rounded-2xl border border-neutral-200 p-8 shadow-sm">
          <h1 className="text-2xl font-semibold">Mon mot de passe</h1>
          <p className="mt-2 text-neutral-600">
            Choisis ton mot de passe. Ensuite, tu te connectes avec ton email et ce mot de passe, sans email à
            ouvrir.
          </p>
          <FormulaireMotDePasse />
        </div>
      </main>
    </div>
  );
}
