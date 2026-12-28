import { FormulaireMotDePasse } from "./formulaire";

export default function MotDePassePage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="page">
        <section className="carte-verte w-full max-w-[640px] self-center">
          <h1>Mon mot de passe</h1>
          <p className="text-lg leading-normal text-encre-douce">
            Choisis-le une fois. Ensuite, tu te connectes avec ton email et ce mot de passe.
          </p>
          <FormulaireMotDePasse />
        </section>
      </main>
    </div>
  );
}
