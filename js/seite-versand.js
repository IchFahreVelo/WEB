// Steuerung von versand.html: Versand erfassen (US-02) und bearbeiten (?id=…).
// Nur für KV. Bearbeiten ist nur im Status «Versendet» möglich (Entscheid F5).

import { ROLLEN, STATUS, ABTEILUNGEN } from "./konstanten.js";
import { speichern } from "./datenzugriff.js";
import { erfasseVersand, aktualisiereVersand, findeVersand, darfVersandAendern } from "./prozess.js";
import { validiereVersand, hatFehler } from "./validierung.js";
import {
  fuelleAuswahl, setzeSichtbar, zeigeMeldung, zeigeFeldfehler, leereFeldfehler,
} from "./darstellung.js";
import {
  ladeDatenMitAnzeige, richteKopfzeileEin, richteTestdatenButtonEin, zeigeSitzung,
} from "./seite-gemeinsam.js";

const zustand = {
  daten: null,
  sitzung: null,
  bearbeiteId: leseIdAusAdresse(), // null = neuer Versand
  speichert: false, // Schutz gegen doppeltes Absenden (U4.3)
};

const elemente = {
  meldung: document.querySelector("#meldung"),
  ladezustand: document.querySelector("#ladezustand"),
  keinZugriff: document.querySelector("#kein-zugriff"),
  kvBereich: document.querySelector("#kv-bereich"),
  seitentitel: document.querySelector("#seitentitel"),
  formular: document.querySelector("#versand-formular"),
  speichernButton: document.querySelector("#versand-speichern"),
};

/**
 * Liest die ID aus der Adresse, z. B. versand.html?id=3.
 * @returns {number|null}
 */
function leseIdAusAdresse() {
  const id = new URLSearchParams(window.location.search).get("id");
  return id === null ? null : Number(id);
}

/**
 * Grund, warum das Formular nicht gezeigt wird, oder null, wenn alles passt.
 * @returns {string|null}
 */
function grundOhneFormular() {
  if (zustand.sitzung.rolle !== ROLLEN.KV) {
    return "Versände erfassen und bearbeiten darf nur die Rolle Kampagnenverantwortliche (KV). Wechseln Sie die Rolle in der Kopfzeile.";
  }
  if (zustand.daten === null || zustand.bearbeiteId === null) {
    return null;
  }
  const versand = findeVersand(zustand.daten, zustand.bearbeiteId);
  if (versand === undefined) {
    return "Diesen Versand gibt es nicht (mehr). Zurück zur Übersicht und einen anderen wählen.";
  }
  if (!darfVersandAendern(versand, zustand.sitzung.rolle)) {
    return `Dieser Versand ist im Status «${versand.status}» und kann nicht mehr bearbeitet werden. Bearbeiten ist nur im Status «${STATUS.VERSENDET}» möglich.`;
  }
  return null;
}

/**
 * Zeigt Formular oder Hinweis, je nach Rolle und Versand (U2.3).
 */
function render() {
  const grund = grundOhneFormular();
  elemente.keinZugriff.textContent = grund ?? "";
  setzeSichtbar(elemente.keinZugriff, grund !== null);
  setzeSichtbar(elemente.kvBereich, grund === null && zustand.daten !== null);
}

/**
 * Füllt die Auswahllisten Kampagne und Abteilung.
 */
function fuelleAuswahllisten() {
  const felder = elemente.formular.elements;
  const kampagnen = zustand.daten.kampagnen
    .toSorted((a, b) => b.versanddatum.localeCompare(a.versanddatum))
    .map((kampagne) => ({ wert: String(kampagne.id), text: `${kampagne.bezeichnung} (${kampagne.versanddatum})` }));
  fuelleAuswahl(felder.kampagneId, kampagnen, true);
  fuelleAuswahl(felder.abteilung, ABTEILUNGEN.map((abteilung) => ({ wert: abteilung, text: abteilung })), true);
}

/**
 * Bearbeiten: Werte des Versands ins Formular übernehmen.
 */
function fuelleFormularZumBearbeiten() {
  const versand = findeVersand(zustand.daten, zustand.bearbeiteId);
  if (versand === undefined) {
    return;
  }
  const felder = elemente.formular.elements;
  felder.kampagneId.value = String(versand.kampagneId);
  felder.mitarbeiterName.value = versand.mitarbeiterName;
  felder.mitarbeiterEmail.value = versand.mitarbeiterEmail;
  felder.abteilung.value = versand.abteilung;
  elemente.seitentitel.textContent = "Versand bearbeiten";
  document.title = "Versand bearbeiten – Awareness Web";
}

/**
 * Liest die Rohwerte (Texte) aus dem Formular.
 * @returns {object}
 */
function leseFormular() {
  const felder = elemente.formular.elements;
  return {
    kampagneId: felder.kampagneId.value,
    mitarbeiterName: felder.mitarbeiterName.value,
    mitarbeiterEmail: felder.mitarbeiterEmail.value,
    abteilung: felder.abteilung.value,
  };
}

/**
 * Speichert einen neuen oder geänderten Versand im Datenstand.
 * @param {object} eingabe bereits geprüfte Werte
 * @returns {boolean} true bei einem neuen Versand
 */
function speichereVersand(eingabe) {
  const istNeu = zustand.bearbeiteId === null;
  const neueDaten = istNeu
    ? erfasseVersand(zustand.daten, eingabe, zustand.sitzung.rolle, new Date())
    : aktualisiereVersand(zustand.daten, zustand.bearbeiteId, eingabe, zustand.sitzung.rolle);
  speichern(neueDaten);
  zustand.daten = neueDaten;
  return istNeu;
}

/**
 * Nach dem Erfassen: Formular leeren, die Kampagne bleibt für den nächsten Versand gewählt.
 * @param {number} kampagneId
 */
function leereFuerNaechstenVersand(kampagneId) {
  elemente.formular.reset();
  elemente.formular.elements.kampagneId.value = String(kampagneId);
  elemente.formular.elements.mitarbeiterName.focus();
}

/**
 * Validiert und speichert. Nach Erfolg bleibt der Button gesperrt, bis etwas
 * Neues eingegeben wird (Doppelklick erzeugt keinen zweiten Datensatz, US-02 AK4).
 * @param {object} roh Rohwerte aus dem Formular
 */
function pruefeUndSpeichere(roh) {
  const fehler = validiereVersand(roh, zustand.daten, zustand.bearbeiteId);
  if (hatFehler(fehler)) {
    zeigeFeldfehler(elemente.formular, fehler);
    zeigeMeldung(elemente.meldung, "Bitte die markierten Felder korrigieren.", "fehler");
    elemente.speichernButton.disabled = false;
    return;
  }
  const eingabe = { ...roh, kampagneId: Number(roh.kampagneId) };
  try {
    const istNeu = speichereVersand(eingabe);
    leereFeldfehler(elemente.formular);
    if (istNeu) {
      leereFuerNaechstenVersand(eingabe.kampagneId);
    }
    const text = istNeu
      ? `Der Versand an ${eingabe.mitarbeiterName.trim()} wurde erfasst. Status: ${STATUS.VERSENDET}.`
      : "Die Änderungen am Versand wurden gespeichert.";
    zeigeMeldung(elemente.meldung, text, "erfolg");
  } catch (fehlerBeimSpeichern) {
    zeigeMeldung(elemente.meldung, fehlerBeimSpeichern.message, "fehler");
    elemente.speichernButton.disabled = false;
  }
}

/**
 * Formular absenden.
 * @param {SubmitEvent} event
 */
function beimAbsenden(event) {
  event.preventDefault();
  // Gesperrter Button heisst: gerade gespeichert und seither nichts geändert.
  // Auch Enter im Feld löst dann nichts aus (kein doppelter Datensatz).
  if (zustand.speichert || elemente.speichernButton.disabled) {
    return;
  }
  zustand.speichert = true;
  elemente.speichernButton.disabled = true;
  try {
    pruefeUndSpeichere(leseFormular());
  } finally {
    zustand.speichert = false;
  }
}

/**
 * Startet die Seite.
 */
async function starte() {
  elemente.formular.addEventListener("submit", beimAbsenden);
  elemente.formular.addEventListener("input", () => {
    elemente.speichernButton.disabled = false;
  });
  zustand.daten = await ladeDatenMitAnzeige(elemente.ladezustand, elemente.meldung);
  if (zustand.daten !== null) {
    fuelleAuswahllisten();
    fuelleFormularZumBearbeiten();
  }
  zustand.sitzung = richteKopfzeileEin(() => zustand.daten, elemente.meldung, (sitzung) => {
    zustand.sitzung = sitzung;
    render();
  });
  richteTestdatenButtonEin(elemente.meldung, (daten) => {
    zustand.daten = daten;
    zustand.sitzung = zeigeSitzung(daten, zustand.sitzung);
    fuelleAuswahllisten();
    render();
  });
  render();
}

starte();
