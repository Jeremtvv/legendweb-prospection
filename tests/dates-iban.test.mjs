import assert from "node:assert/strict";
import { test } from "node:test";
import { dansDesMois, jourDeParis, lundiDeParis } from "../src/lib/heure.ts";
import { ibanValide } from "../src/lib/iban.ts";

test("le jour et la semaine suivent l'heure de Paris", () => {
  assert.equal(jourDeParis(new Date("2026-12-21T23:30:00Z")), "2026-12-22");
  assert.equal(lundiDeParis(new Date("2026-12-20T23:30:00Z")), "2026-12-20T23:00:00.000Z"); // déjà lundi à Paris
  assert.equal(lundiDeParis(new Date("2026-12-20T22:30:00Z")), "2026-12-13T23:00:00.000Z"); // encore dimanche
  assert.equal(lundiDeParis(new Date("2026-07-15T10:00:00Z")), "2026-07-12T22:00:00.000Z"); // heure d'été
});

test("le délai pour repostuler ne déborde pas en fin de mois", () => {
  assert.equal(dansDesMois(3, new Date("2026-11-30T12:00:00Z")), "2027-02-28");
  assert.equal(dansDesMois(1, new Date("2026-12-21T12:00:00Z")), "2027-01-21");
});

test("un IBAN avec une faute de frappe est refusé", () => {
  assert.equal(ibanValide("FR7630006000011234567890189"), true);
  assert.equal(ibanValide("DE89370400440532013000"), true);
  assert.equal(ibanValide("FR7630006000011234567890188"), false);
  assert.equal(ibanValide("FR763000600001123456789018"), false);
  assert.equal(ibanValide("N'IMPORTEQUOI"), false);
});
