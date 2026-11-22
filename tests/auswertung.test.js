// Tests für Filter, Sortierung, Kennzahlen und CSV (U3.3, U3.4, US-04, US-05, US-08, US-09).

import { test } from "node:test";
import assert from "node:assert/strict";
import { STATUS, AMPEL } from "../js/konstanten.js";
import {
  filtereVersaende, sortiereVersaende, berechneKennzahlen, formatiereProzent,
  zugewieseneSchulungen, erstelleCsvUeberfaellig, hatGeklickt,
} from "../js/auswertung.js";

const KAMPAGNE = { bezeichnung: "Test \"Paket\"", schulungsaufwandMinuten: 30 };

/**
 * Anzeigezeile für die Tests.
 * @param {number} id
 * @param {string} name
 * @param {string} status
 * @param {string|null} frist
 * @param {string} ampel
 * @returns {object}
 */
function zeile(id, name, status, frist, ampel) {
  return {
    id, mitarbeiterName: name, mitarbeiterEmail: `${name.toLowerCase()}@beispiel.ch`, abteilung: "Verkauf",
    status, klickDatum: frist === null ? null : "2026-11-01", schulungsfrist: frist, ampel, kampagne: KAMPAGNE,
  };
}

const ZEILEN = [
  zeile(1, "Anna", STATUS.VERSENDET, null, AMPEL.KEINE),
  zeile(2, "Bruno", STATUS.GEKLICKT, "2026-11-20", AMPEL.ROT),
  zeile(3, "Carla", STATUS.GEMELDET, null, AMPEL.KEINE),
  zeile(4, "David", STATUS.SCHULUNG_ZUGEWIESEN, "2026-11-24", AMPEL.ORANGE),
  zeile(5, "Eva", STATUS.SCHULUNG_ABGESCHLOSSEN, "2026-11-10", AMPEL.KEINE),
  zeile(6, "Fritz", STATUS.GEKLICKT, "2026-12-10", AMPEL.GRUEN),
];

test("Kennzahlen stimmen mit der Handrechnung (US-04 AK1)", () => {
  const k = berechneKennzahlen(ZEILEN);
  assert.equal(k.versendet, 6);
  assert.equal(k.geklickt, 4); // Bruno, David, Eva, Fritz: der Klick zählt auch nach dem Abschluss
  assert.equal(formatiereProzent(k.klickquote), "66.7 %");
  assert.equal(k.gemeldet, 1);
  assert.equal(k.offeneSchulungen, 3); // Bruno, David, Fritz
  assert.equal(k.aufwandStunden, 1.5); // 3 × 30 Minuten
  assert.equal(k.ueberfaellig, 1);
});

test("Ohne Versände ist die Klickquote 0.0 % statt eines Fehlers (US-04 AK2)", () => {
  const k = berechneKennzahlen([]);
  assert.equal(formatiereProzent(k.klickquote), "0.0 %");
  assert.equal(k.aufwandStunden, 0);
});

test("Abgeschlossene Schulung zählt weiter als Klick (US-12 AK2)", () => {
  assert.equal(hatGeklickt(STATUS.SCHULUNG_ABGESCHLOSSEN), true);
  assert.equal(hatGeklickt(STATUS.GEMELDET), false);
});

test("Filter nach Status und Ampel kombiniert, plus Suche (U3.3, US-08)", () => {
  const leer = { suche: "", status: "", ampel: "" };
  assert.equal(filtereVersaende(ZEILEN, leer).length, 6);
  assert.deepEqual(filtereVersaende(ZEILEN, { ...leer, status: STATUS.GEKLICKT }).map((z) => z.id), [2, 6]);
  assert.deepEqual(filtereVersaende(ZEILEN, { ...leer, status: STATUS.GEKLICKT, ampel: AMPEL.ROT }).map((z) => z.id), [2]);
  assert.deepEqual(filtereVersaende(ZEILEN, { ...leer, suche: " EVA " }).map((z) => z.id), [5]);
  assert.equal(filtereVersaende(ZEILEN, { ...leer, status: STATUS.GEMELDET, ampel: AMPEL.ROT }).length, 0);
});

test("Sortierung nach Schulungsfrist, Versände ohne Frist ans Ende, Original bleibt (US-08)", () => {
  assert.deepEqual(sortiereVersaende(ZEILEN, "frist-auf").map((z) => z.id), [5, 2, 4, 6, 1, 3]);
  assert.deepEqual(sortiereVersaende(ZEILEN, "frist-ab").map((z) => z.id), [6, 4, 2, 5, 1, 3]);
  assert.deepEqual(sortiereVersaende(ZEILEN, "name-ab").map((z) => z.id), [6, 5, 4, 3, 2, 1]);
  assert.deepEqual(ZEILEN.map((z) => z.id), [1, 2, 3, 4, 5, 6]);
});

test("Meine Schulungen: nur zugewiesene (US-11)", () => {
  assert.deepEqual(zugewieseneSchulungen(ZEILEN).map((z) => z.id), [4]);
});

test("CSV enthält nur überfällige Schulungen, Anführungszeichen sind korrekt (US-09)", () => {
  const csv = erstelleCsvUeberfaellig(ZEILEN);
  const zeilen = csv.text.split("\r\n");
  assert.equal(csv.anzahl, 1);
  assert.equal(zeilen.length, 2);
  assert.match(zeilen[0], /^"Name";"E-Mail"/);
  assert.match(zeilen[1], /^"Bruno";"bruno@beispiel.ch";"Verkauf";"Test ""Paket""";/);
});
