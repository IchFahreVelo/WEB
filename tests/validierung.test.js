// Tests für die Formularvalidierung (US-01 AK1/AK2, US-02 AK1/AK3, U4.1, U4.2).

import { test } from "node:test";
import assert from "node:assert/strict";
import { validiereKampagne, validiereVersand, pruefeGanzzahlGroesserNull, pruefeEmail, hatFehler } from "../js/validierung.js";

const HEUTE = "2026-11-22";

const GUELTIGE_KAMPAGNE = {
  bezeichnung: "Paketdienst",
  schwierigkeitsgrad: "Mittel",
  versanddatum: "2026-11-20",
  schulungsfristTage: "14",
  schulungsaufwandMinuten: "20",
};

const DATEN = {
  kampagnen: [{ id: 1 }],
  versaende: [{ id: 1, kampagneId: 1, mitarbeiterEmail: "anna@beispiel.ch" }],
};

const GUELTIGER_VERSAND = {
  kampagneId: "1",
  mitarbeiterName: "Bruno Test",
  mitarbeiterEmail: "bruno@beispiel.ch",
  abteilung: "Einkauf",
};

test("Gültige Kampagne hat keine Fehler", () => {
  assert.deepEqual(validiereKampagne(GUELTIGE_KAMPAGNE, HEUTE), {});
});

test("Leere Kampagne: jedes Pflichtfeld hat eine Meldung (US-01 AK1)", () => {
  const leer = { bezeichnung: " ", schwierigkeitsgrad: "", versanddatum: "", schulungsfristTage: "", schulungsaufwandMinuten: "" };
  const fehler = validiereKampagne(leer, HEUTE);
  assert.deepEqual(Object.keys(fehler).sort(), Object.keys(GUELTIGE_KAMPAGNE).sort());
  assert.equal(hatFehler(fehler), true);
});

test("Versanddatum in der Zukunft, Frist 0 und negativer Aufwand werden abgelehnt (US-01 AK2)", () => {
  const falsch = { ...GUELTIGE_KAMPAGNE, versanddatum: "2026-11-23", schulungsfristTage: "0", schulungsaufwandMinuten: "-5" };
  const fehler = validiereKampagne(falsch, HEUTE);
  assert.match(fehler.versanddatum, /Zukunft/);
  assert.match(fehler.schulungsfristTage, /grösser als 0/);
  assert.match(fehler.schulungsaufwandMinuten, /grösser als 0/);
  assert.equal(validiereKampagne({ ...GUELTIGE_KAMPAGNE, versanddatum: HEUTE }, HEUTE).versanddatum, undefined);
});

test("Ganze Zahlen: Komma und Text werden abgelehnt", () => {
  assert.match(pruefeGanzzahlGroesserNull("2.5", "die Frist"), /ganze Zahl/);
  assert.match(pruefeGanzzahlGroesserNull("abc", "die Frist"), /ganze Zahl/);
  assert.equal(pruefeGanzzahlGroesserNull(" 7 ", "die Frist"), null);
});

test("Ungültiges Datum und unbekannter Schwierigkeitsgrad", () => {
  const fehler = validiereKampagne({ ...GUELTIGE_KAMPAGNE, versanddatum: "2026-02-30", schwierigkeitsgrad: "Extrem" }, HEUTE);
  assert.match(fehler.versanddatum, /gültiges Datum/);
  assert.match(fehler.schwierigkeitsgrad, /wählen/);
});

test("E-Mail braucht ein «@» mit Text davor und danach (US-02 AK1)", () => {
  assert.match(pruefeEmail(""), /eingeben/);
  assert.match(pruefeEmail("anna.beispiel.ch"), /«@»/);
  assert.match(pruefeEmail("@beispiel.ch"), /«@»/);
  assert.equal(pruefeEmail("anna@beispiel.ch"), null);
});

test("Gültiger Versand hat keine Fehler", () => {
  assert.deepEqual(validiereVersand(GUELTIGER_VERSAND, DATEN, null), {});
});

test("Doppelte E-Mail in derselben Kampagne wird beim Feld gemeldet (US-02 AK3)", () => {
  const doppelt = { ...GUELTIGER_VERSAND, mitarbeiterEmail: "Anna@Beispiel.ch" };
  assert.match(validiereVersand(doppelt, DATEN, null).mitarbeiterEmail, /bereits erfasst/);
  // Beim Bearbeiten des eigenen Versands ist die eigene E-Mail kein Duplikat
  assert.deepEqual(validiereVersand(doppelt, DATEN, 1), {});
});

test("Versand ohne Kampagne, Name und Abteilung", () => {
  const fehler = validiereVersand({ kampagneId: "", mitarbeiterName: "", mitarbeiterEmail: "x@y", abteilung: "" }, DATEN, null);
  assert.deepEqual(Object.keys(fehler).sort(), ["abteilung", "kampagneId", "mitarbeiterName"]);
  assert.match(validiereVersand({ ...GUELTIGER_VERSAND, kampagneId: "99" }, DATEN, null).kampagneId, /Kampagne wählen/);
});
