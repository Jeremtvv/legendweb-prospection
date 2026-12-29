// La barre du haut suit la connexion, et un membre connecté n'est pas pris pour un visiteur.
import assert from "node:assert/strict";
import { test } from "node:test";
import { delaiPublic, DELAI_OUTIL } from "../src/lib/delai.ts";
import { barrePerimee } from "../src/lib/pages-publiques.ts";

test("la barre est relue seulement quand elle ne correspond pas à la page", () => {
  for (const p of ["/tableau-de-bord", "/prospects/1", "/factures/1"]) {
    assert.equal(barrePerimee(p, false), true, p);
    assert.equal(barrePerimee(p, true), false, p);
  }
  for (const p of ["/", "/login", "/postuler"]) assert.equal(barrePerimee(p, false), false, p);
  assert.equal(barrePerimee("/login", true), true);
  assert.equal(barrePerimee("/", true), false);
});

test("on attend plus longtemps quand une session est ouverte dans le navigateur", () => {
  assert.equal(delaiPublic([{ name: "sb-abc-auth-token" }]), DELAI_OUTIL);
  assert.equal(delaiPublic([{ name: "sb-abc-auth-token.0" }]), DELAI_OUTIL);
  assert.ok(delaiPublic([]) < DELAI_OUTIL);
  assert.ok(delaiPublic([{ name: "sb-abc-auth-token-code-verifier" }]) < DELAI_OUTIL);
});
