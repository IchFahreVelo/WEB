// Tests für die Prozesslogik (Statusautomat, Rollen, Frist, Ampel, Erfassen/Löschen).
// Start: npm test (oder node --test). Nutzt nur den eingebauten Test-Runner von Node.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STATUS, STATUS_LISTE, ROLLEN, UEBERGAENGE, AKTIONEN, AMPEL } from "../js/konstanten.js";
import {
  pruefeUebergang, wechsleStatus, berechneAmpel, berechneSchulungsfrist, darfVersandSehen,
  loescheKampagne, erfasseVersand, darfVersandAendern, wandleTestdatenUm, pruefeDatenstand,
  erfasseKampagne, naechsteId,
} from "../js/prozess.js";

const JETZT = new Date(2026, 10, 22, 10, 30); // 22.11.2026 10:30
const KV = { rolle: ROLLEN.KV, identitaet: "" };

/**
 * Kleiner Datenstand mit einer Kampagne und einem Versand im gewünschten Status.
 * @param {string} status
 * @returns {object}
 */
function beispielDaten(status) {
  return {
    kampagnen: [{ id: 1, bezeichnung: "Test", schwierigkeitsgrad: "Mittel", versanddatum: "2026-11-01", schulungsfristTage: 14, schulungsaufwandMinuten: 30 }],
    versaende: [{
      id: 1, kampagneId: 1, mitarbeiterName: "Anna Test", mitarbeiterEmail: "anna@beispiel.ch",
      abteilung: "Verkauf", status, klickDatum: status === STATUS.VERSENDET ? null : "2026-11-10", verlauf: [],
    }],
  };
}

test("Zustandsdiagramm: genau die 4 Übergänge sind erlaubt, alle anderen Kombinationen werden abgelehnt", () => {
  let erlaubt = 0;
  for (const status of STATUS_LISTE) {
    for (const uebergang of UEBERGAENGE) {
      for (const rolle of Object.values(ROLLEN)) {
        const versand = { status };
        const sollErlaubtSein = status === uebergang.von && rolle === uebergang.rolle;
        if (sollErlaubtSein) {
          assert.equal(pruefeUebergang(versand, uebergang.aktion, rolle), uebergang);
          erlaubt += 1;
        } else {
          assert.throws(() => pruefeUebergang(versand, uebergang.aktion, rolle), Error, `${status} / ${uebergang.aktion} / ${rolle}`);
        }
      }
    }
  }
  assert.equal(erlaubt, 4);
});

test("Beispiele unzulässiger Übergänge aus der Spezifikation", () => {
  assert.throws(() => pruefeUebergang({ status: STATUS.GEKLICKT }, AKTIONEN.MAIL_MELDEN, ROLLEN.MA), /nur im Status «Versendet»/);
  assert.throws(() => pruefeUebergang({ status: STATUS.VERSENDET }, AKTIONEN.SCHULUNG_ZUWEISEN, ROLLEN.TL), /nur im Status «Geklickt»/);
  assert.throws(() => pruefeUebergang({ status: STATUS.GEMELDET }, AKTIONEN.KLICK_ERFASSEN, ROLLEN.KV), /Endzustand/);
  assert.throws(() => pruefeUebergang({ status: STATUS.SCHULUNG_ABGESCHLOSSEN }, AKTIONEN.SCHULUNG_ABSCHLIESSEN, ROLLEN.MA), /Endzustand/);
});

test("Klick erfassen setzt Klickdatum und Verlauf, das Original bleibt unverändert (US-03)", () => {
  const vorher = beispielDaten(STATUS.VERSENDET);
  const nachher = wechsleStatus(vorher, 1, AKTIONEN.KLICK_ERFASSEN, KV, JETZT);
  const versand = nachher.versaende[0];
  assert.equal(versand.status, STATUS.GEKLICKT);
  assert.equal(versand.klickDatum, "2026-11-22");
  assert.deepEqual(versand.verlauf.at(-1), { zeitpunkt: "2026-11-22T10:30", rolle: ROLLEN.KV, statusAlt: STATUS.VERSENDET, statusNeu: STATUS.GEKLICKT });
  assert.equal(vorher.versaende[0].status, STATUS.VERSENDET);
  assert.equal(vorher.versaende[0].verlauf.length, 0);
});

test("Schulung zuweisen lässt das Klickdatum unverändert (US-07 AK2)", () => {
  const tl = { rolle: ROLLEN.TL, identitaet: "Verkauf" };
  const nachher = wechsleStatus(beispielDaten(STATUS.GEKLICKT), 1, AKTIONEN.SCHULUNG_ZUWEISEN, tl, JETZT);
  assert.equal(nachher.versaende[0].status, STATUS.SCHULUNG_ZUGEWIESEN);
  assert.equal(nachher.versaende[0].klickDatum, "2026-11-10");
});

test("TL einer anderen Abteilung und andere MA dürfen den Versand weder sehen noch ändern (U2.3)", () => {
  const versand = beispielDaten(STATUS.GEKLICKT).versaende[0];
  assert.equal(darfVersandSehen(versand, { rolle: ROLLEN.TL, identitaet: "Verkauf" }), true);
  assert.equal(darfVersandSehen(versand, { rolle: ROLLEN.TL, identitaet: "Einkauf" }), false);
  assert.equal(darfVersandSehen(versand, { rolle: ROLLEN.MA, identitaet: "ANNA@beispiel.ch" }), true);
  assert.equal(darfVersandSehen(versand, { rolle: ROLLEN.MA, identitaet: "bruno@beispiel.ch" }), false);
  const fremdeTl = { rolle: ROLLEN.TL, identitaet: "Einkauf" };
  assert.throws(() => wechsleStatus(beispielDaten(STATUS.GEKLICKT), 1, AKTIONEN.SCHULUNG_ZUWEISEN, fremdeTl, JETZT));
});

test("Schulungsfrist = Klickdatum + Fristtage (US-03 AK2)", () => {
  const daten = beispielDaten(STATUS.GEKLICKT);
  assert.equal(berechneSchulungsfrist(daten.versaende[0], daten.kampagnen[0]), "2026-11-24");
  assert.equal(berechneSchulungsfrist({ klickDatum: null }, daten.kampagnen[0]), null);
});

test("Ampel: Rot, Orange bis 3 Tage, Grün, «-» ohne offene Schulung (US-06 AK2)", () => {
  const heute = "2026-11-22";
  assert.equal(berechneAmpel("2026-11-21", heute, STATUS.GEKLICKT), AMPEL.ROT);
  assert.equal(berechneAmpel("2026-11-22", heute, STATUS.GEKLICKT), AMPEL.ORANGE);
  assert.equal(berechneAmpel("2026-11-25", heute, STATUS.SCHULUNG_ZUGEWIESEN), AMPEL.ORANGE);
  assert.equal(berechneAmpel("2026-11-26", heute, STATUS.SCHULUNG_ZUGEWIESEN), AMPEL.GRUEN);
  assert.equal(berechneAmpel("2026-11-21", heute, STATUS.SCHULUNG_ABGESCHLOSSEN), AMPEL.KEINE);
  assert.equal(berechneAmpel(null, heute, STATUS.VERSENDET), AMPEL.KEINE);
  assert.equal(berechneAmpel(null, heute, STATUS.GEMELDET), AMPEL.KEINE);
});

test("Kampagne mit Versänden kann nicht gelöscht werden, Meldung nennt die Anzahl (US-01 AK3)", () => {
  const daten = beispielDaten(STATUS.VERSENDET);
  assert.throws(() => loescheKampagne(daten, 1, ROLLEN.KV), /1 Versand ist ihr zugeordnet/);
  const ohneVersaende = { ...daten, versaende: [] };
  assert.equal(loescheKampagne(ohneVersaende, 1, ROLLEN.KV).kampagnen.length, 0);
  assert.throws(() => loescheKampagne(ohneVersaende, 1, ROLLEN.TL), /nur die Rolle KV/);
});

test("Neuer Versand startet in «Versendet», doppelte E-Mail wird abgelehnt (US-02 AK2, AK3)", () => {
  const daten = beispielDaten(STATUS.GEKLICKT);
  const eingabe = { kampagneId: 1, mitarbeiterName: " Bruno ", mitarbeiterEmail: "bruno@beispiel.ch", abteilung: "Einkauf" };
  const neu = erfasseVersand(daten, eingabe, ROLLEN.KV, JETZT).versaende.at(-1);
  assert.equal(neu.id, 2);
  assert.equal(neu.status, STATUS.VERSENDET);
  assert.equal(neu.mitarbeiterName, "Bruno");
  assert.equal(neu.verlauf[0].statusAlt, null);
  const doppelt = { ...eingabe, mitarbeiterEmail: " ANNA@Beispiel.ch " };
  assert.throws(() => erfasseVersand(daten, doppelt, ROLLEN.KV, JETZT), /bereits erfasst/);
  assert.throws(() => erfasseVersand(daten, eingabe, ROLLEN.MA, JETZT), /nur die Rolle KV/);
});

test("Versand ändern nur durch KV und nur im Status «Versendet»", () => {
  assert.equal(darfVersandAendern({ status: STATUS.VERSENDET }, ROLLEN.KV), true);
  assert.equal(darfVersandAendern({ status: STATUS.GEKLICKT }, ROLLEN.KV), false);
  assert.equal(darfVersandAendern({ status: STATUS.VERSENDET }, ROLLEN.TL), false);
});

test("IDs sind fortlaufend: höchste ID + 1", () => {
  assert.equal(naechsteId([]), 1);
  assert.equal(naechsteId([{ id: 3 }, { id: 7 }, { id: 5 }]), 8);
  const daten = erfasseKampagne({ kampagnen: [{ id: 4 }], versaende: [] }, { bezeichnung: "Neu" }, ROLLEN.KV);
  assert.equal(daten.kampagnen.at(-1).id, 5);
});

test("Testdaten: mind. 10 Versände, alle Status, Verlauf passt zum Zustandsdiagramm (A14)", () => {
  const roh = JSON.parse(readFileSync(new URL("../data/testdaten.json", import.meta.url), "utf8"));
  const daten = wandleTestdatenUm(roh, JETZT);
  assert.ok(daten.versaende.length >= 10);
  assert.deepEqual(new Set(daten.versaende.map((versand) => versand.status)), new Set(STATUS_LISTE));
  assert.doesNotThrow(() => pruefeDatenstand(daten));
  for (const versand of daten.versaende) {
    let status = null;
    for (const eintrag of versand.verlauf) {
      assert.equal(eintrag.statusAlt, status, `Versand ${versand.id}`);
      const passt = status === null || UEBERGAENGE.some((u) => u.von === status && u.nach === eintrag.statusNeu && u.rolle === eintrag.rolle);
      assert.ok(passt, `Versand ${versand.id}: ${status} → ${eintrag.statusNeu}`);
      status = eintrag.statusNeu;
    }
    assert.equal(status, versand.status, `Versand ${versand.id}`);
  }
});

test("Unpassende gespeicherte Daten werden erkannt (U4.5)", () => {
  const daten = beispielDaten(STATUS.VERSENDET);
  const kaputt = { ...daten, versaende: [{ ...daten.versaende[0], kampagneId: 99 }] };
  assert.throws(() => pruefeDatenstand(kaputt), /passen nicht zusammen/);
});
