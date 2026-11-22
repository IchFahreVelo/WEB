// Gemeinsame Steuerung aller Seiten: Daten laden mit Lade- und Fehlerzustand,
// Rollenwahl in der Kopfzeile, Button «Testdaten neu laden» in der Fusszeile.
// Dieses Modul verdrahtet nur und ruft die anderen Module auf. Es enthält
// selbst kein fetch, kein localStorage und keine Fachregeln.

import { ladeTestdaten, laden, speichern } from "./datenzugriff.js";
import { wandleTestdatenUm, pruefeDatenstand } from "./prozess.js";
import {
  ladeSitzung, speichereSitzung, normalisiereSitzung,
  identitaetsOptionen, identitaetsBeschriftung, beschreibeSitzung,
} from "./rolle.js";
import { renderKopfzeile, setzeSichtbar, zeigeMeldung, bestaetige } from "./darstellung.js";

/**
 * Holt die Daten: zuerst aus dem localStorage, beim allerersten Start aus den Testdaten.
 * @param {Date} jetzt
 * @returns {Promise<object>}
 * @throws {Error} wenn weder gespeicherte Daten noch Testdaten gelesen werden können
 */
async function holeDaten(jetzt) {
  const gespeichert = laden();
  if (gespeichert !== null) {
    pruefeDatenstand(gespeichert);
    return gespeichert;
  }
  const roh = await ladeTestdaten();
  const daten = wandleTestdatenUm(roh, jetzt);
  speichern(daten);
  return daten;
}

/**
 * Lädt die Daten und zeigt währenddessen «Daten werden geladen …» (U3.5).
 * Bei einem Fehler erscheint eine verständliche Meldung statt eines Absturzes (U4.5).
 * @param {HTMLElement} ladeAnzeige
 * @param {HTMLElement} meldung
 * @returns {Promise<object|null>} die Daten oder null bei einem Fehler
 */
export async function ladeDatenMitAnzeige(ladeAnzeige, meldung) {
  ladeAnzeige.textContent = "Daten werden geladen …";
  setzeSichtbar(ladeAnzeige, true);
  try {
    const daten = await holeDaten(new Date());
    setzeSichtbar(ladeAnzeige, false);
    return daten;
  } catch (fehler) {
    ladeAnzeige.textContent = "Es sind keine Daten verfügbar.";
    zeigeMeldung(meldung, fehler.message, "fehler");
    return null;
  }
}

/**
 * Sucht die Elemente der Kopfzeile (auf jeder Seite gleich).
 * @returns {{rolle: HTMLSelectElement, identitaet: HTMLSelectElement, identitaetFeld: HTMLElement, identitaetLabel: HTMLElement}}
 */
function holeKopfzeile() {
  return {
    rolle: document.querySelector("#rolle"),
    identitaet: document.querySelector("#identitaet"),
    identitaetFeld: document.querySelector("#identitaet-feld"),
    identitaetLabel: document.querySelector("#identitaet-label"),
  };
}

/**
 * Bereitet die Sitzung für die geladenen Daten vor und zeigt sie in der Kopfzeile.
 * @param {object|null} daten
 * @param {{rolle: string, identitaet: string}} sitzung
 * @returns {{rolle: string, identitaet: string}} gültige Sitzung
 */
export function zeigeSitzung(daten, sitzung) {
  const gueltig = normalisiereSitzung(daten, sitzung);
  speichereSitzung(gueltig);
  const optionen = identitaetsOptionen(daten, gueltig.rolle);
  renderKopfzeile(holeKopfzeile(), gueltig, optionen, identitaetsBeschriftung(gueltig.rolle));
  return gueltig;
}

/**
 * Startet die Kopfzeile: liest die gespeicherte Rolle und meldet jeden Wechsel.
 * @param {() => object|null} gibDaten liefert den aktuellen Datenstand
 * @param {HTMLElement} meldung
 * @param {(sitzung: {rolle: string, identitaet: string}) => void} beiWechsel
 * @returns {{rolle: string, identitaet: string}} Sitzung beim Start
 */
export function richteKopfzeileEin(gibDaten, meldung, beiWechsel) {
  const kopf = holeKopfzeile();
  const wechsle = (identitaet) => {
    const sitzung = zeigeSitzung(gibDaten(), { rolle: kopf.rolle.value, identitaet });
    zeigeMeldung(meldung, `Ansicht gewechselt: ${beschreibeSitzung(sitzung)}.`, "info");
    beiWechsel(sitzung);
  };
  kopf.rolle.addEventListener("change", () => wechsle(""));
  kopf.identitaet.addEventListener("change", () => wechsle(kopf.identitaet.value));
  return zeigeSitzung(gibDaten(), ladeSitzung());
}

/**
 * Button «Testdaten neu laden» in der Fusszeile (A14). Fragt vorher nach,
 * weil alle eigenen Änderungen verloren gehen.
 * @param {HTMLElement} meldung
 * @param {(daten: object) => void} nachLaden erhält den neuen Datenstand
 */
export function richteTestdatenButtonEin(meldung, nachLaden) {
  const button = document.querySelector("#testdaten-laden");
  const dialog = document.querySelector("#testdaten-dialog");
  button.addEventListener("click", async () => {
    const frage = "Alle eigenen Änderungen gehen verloren. Testdaten wirklich neu laden?";
    if (!(await bestaetige(dialog, frage))) {
      zeigeMeldung(meldung, "Die Testdaten wurden nicht neu geladen.", "info");
      return;
    }
    button.disabled = true;
    try {
      nachLaden(await ersetzeDurchTestdaten());
      zeigeMeldung(meldung, "Die Testdaten wurden neu geladen.", "erfolg");
    } catch (fehler) {
      zeigeMeldung(meldung, fehler.message, "fehler");
    } finally {
      button.disabled = false;
    }
  });
}

/**
 * Lädt die Testdaten, speichert sie und blendet eine alte Meldung
 * «keine Daten verfügbar» aus.
 * @returns {Promise<object>} neuer Datenstand
 * @throws {Error} wenn Laden oder Speichern fehlschlägt
 */
async function ersetzeDurchTestdaten() {
  const daten = wandleTestdatenUm(await ladeTestdaten(), new Date());
  speichern(daten);
  const ladeAnzeige = document.querySelector("#ladezustand");
  if (ladeAnzeige !== null) {
    setzeSichtbar(ladeAnzeige, false);
  }
  return daten;
}
