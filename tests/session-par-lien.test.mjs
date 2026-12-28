// Une session ouverte par le lien reçu par email ne sert qu'à choisir son mot de passe.
import assert from "node:assert/strict";
import { test } from "node:test";
import { motDePasseAChoisir } from "../src/lib/session-par-lien.ts";

test("seule une session ouverte avec un mot de passe donne accès à l'outil", () => {
  for (const method of ["otp", "magiclink", "recovery", "email/signup", "invite"]) {
    assert.equal(motDePasseAChoisir({ amr: [{ method, timestamp: 1 }] }), true, method);
  }
  assert.equal(motDePasseAChoisir({}), true);
  assert.equal(motDePasseAChoisir({ amr: [{ method: "password", timestamp: 1 }] }), false);
  assert.equal(motDePasseAChoisir({ amr: ["password"] }), false);
  assert.equal(motDePasseAChoisir(null), false); // visiteur : la connexion est demandée ailleurs
});
