// Steuerung von kampagnen.html: Kampagnen erfassen, bearbeiten, löschen (US-01),
// Kennzahlen pro Kampagne (US-04) und über alle Kampagnen (US-05). Nur für KV.

import { ROLLEN, STATUS, SCHWIERIGKEITSGRADE } from "./konstanten.js";
import { datumAlsText } from "./datum.js";
import { speichern } from "./datenzugriff.js";
import {
  erfasseKampagne, aktualisiereKampagne, loescheKampagne, erstelleAnzeigezeilen,
} from "./prozess.js";
import { validiereKampagne, hatFehler } from "./validierung.js";
import { berechneKennzahlen, formatiereProzent } from "./auswertung.js";
import {
  renderKampagnenliste, renderKennzahlen, fuelleAuswahl, setzeSichtbar, zeigeMeldung,
  zeigeFeldfehler, leereFeldfehler, bestaetige,
} from "./darstellung.js";
import {
  ladeDatenMitAnzeige, richteKopfzeileEin, richteTestdatenButtonEin, zeigeSitzung,
} from "./seite-gemeinsam.js";

const zustand = {
  daten: null,
  sitzung: null,
  bearbeiteId: null, // ID der Kampagne im Formular, null = neue Kampagne
  speichert: false, // Schutz gegen doppeltes Absenden (U4.3)
};

const elemente = {
  meldung: document.querySelector("#meldung"),
  ladezustand: document.querySelector("#ladezustand"),
  keinZugriff: document.querySelector("#kein-zugriff"),
  kvBereich: document.querySelector("#kv-bereich"),
  gesamt: document.querySelector("#gesamt-kennzahlen"),
  formular: document.querySelector("#kampagne-formular"),
  formularTitel: document.querySelector("#titel-formular"),
  speichernButton: document.querySelector("#kampagne-speichern"),
  abbrechenButton: document.querySelector("#kampagne-abbrechen"),
  liste: document.querySelector("#kampagnen-liste"),
  leer: document.querySelector("#kampagnen-leer"),
  loeschenDialog: document.querySelector("#loeschen-dialog"),
};

/**
 * Kennzahlen mit fertig formatierten Texten für die Anzeige.
 * @param {object[]} versaende
 * @returns {object}
 */
function kennzahlenVon(versaende) {
  const zeilen = erstelleAnzeigezeilen(zustand.daten, versaende, new Date());
  const kennzahlen = berechneKennzahlen(zeilen);
  return {
    ...kennzahlen,
    klickquoteText: formatiereProzent(kennzahlen.klickquote),
    aufwandText: `${kennzahlen.aufwandStunden.toFixed(1)} h`,
  };
}

/**
 * Gesamtauswertung über alle Kampagnen (US-05).
 */
function renderGesamt() {
  const gesamt = kennzahlenVon(zustand.daten.versaende);
  renderKennzahlen(elemente.gesamt, [
    { titel: STATUS.VERSENDET, wert: String(gesamt.versendet) },
    { titel: STATUS.GEKLICKT, wert: String(gesamt.geklickt) },
    { titel: "Gesamtklickquote", wert: gesamt.klickquoteText },
    { titel: STATUS.GEMELDET, wert: String(gesamt.gemeldet) },
    { titel: "Offene Schulungen", wert: String(gesamt.offeneSchulungen) },
    { titel: "Aufwand offen", wert: gesamt.aufwandText },
  ]);
}

/**
 * Zeichnet die Seite neu. Andere Rollen sehen nur einen Hinweis (U2.3).
 */
function render() {
  const istKv = zustand.sitzung.rolle === ROLLEN.KV;
  setzeSichtbar(elemente.keinZugriff, !istKv);
  setzeSichtbar(elemente.kvBereich, istKv);
  if (!istKv || zustand.daten === null) {
    return;
  }
  renderGesamt();
  const kampagnen = zustand.daten.kampagnen.toSorted((a, b) => b.versanddatum.localeCompare(a.versanddatum));
  const eintraege = kampagnen.map((kampagne) => {
    const versaende = zustand.daten.versaende.filter((versand) => versand.kampagneId === kampagne.id);
    return { kampagne, kennzahlen: kennzahlenVon(versaende) };
  });
  renderKampagnenliste(elemente.liste, eintraege, { beiBearbeiten: starteBearbeiten, beiLoeschen: loesche });
  setzeSichtbar(elemente.leer, kampagnen.length === 0);
}

/**
 * Liest die Rohwerte (Texte) aus dem Formular.
 * @returns {object}
 */
function leseFormular() {
  const felder = elemente.formular.elements;
  return {
    bezeichnung: felder.bezeichnung.value,
    schwierigkeitsgrad: felder.schwierigkeitsgrad.value,
    versanddatum: felder.versanddatum.value,
    schulungsfristTage: felder.schulungsfristTage.value,
    schulungsaufwandMinuten: felder.schulungsaufwandMinuten.value,
  };
}

/**
 * Lädt eine Kampagne ins Formular (Bearbeiten).
 * @param {object} kampagne
 */
function starteBearbeiten(kampagne) {
  const felder = elemente.formular.elements;
  zustand.bearbeiteId = kampagne.id;
  leereFeldfehler(elemente.formular);
  felder.bezeichnung.value = kampagne.bezeichnung;
  felder.schwierigkeitsgrad.value = kampagne.schwierigkeitsgrad;
  felder.versanddatum.value = kampagne.versanddatum;
  felder.schulungsfristTage.value = String(kampagne.schulungsfristTage);
  felder.schulungsaufwandMinuten.value = String(kampagne.schulungsaufwandMinuten);
  elemente.formularTitel.textContent = `Kampagne bearbeiten: ${kampagne.bezeichnung}`;
  setzeSichtbar(elemente.abbrechenButton, true);
  elemente.speichernButton.disabled = false;
  felder.bezeichnung.focus();
  zeigeMeldung(elemente.meldung, `Die Kampagne «${kampagne.bezeichnung}» ist im Formular zum Bearbeiten geöffnet.`, "info");
}

/**
 * Setzt das Formular zurück auf «Neue Kampagne».
 */
function beendeBearbeiten() {
  zustand.bearbeiteId = null;
  elemente.formular.reset();
  leereFeldfehler(elemente.formular);
  elemente.formularTitel.textContent = "Neue Kampagne erfassen";
  setzeSichtbar(elemente.abbrechenButton, false);
}

/**
 * Übernimmt einen neuen Datenstand: speichern, dann render (U2.5).
 * @param {object} neueDaten
 */
function uebernehme(neueDaten) {
  speichern(neueDaten);
  zustand.daten = neueDaten;
  render();
}

/**
 * Speichert das Formular als neue oder geänderte Kampagne.
 * @param {SubmitEvent} event
 */
function speichereFormular(event) {
  event.preventDefault();
  // Gesperrter Button heisst: gerade gespeichert und seither nichts geändert.
  // Auch Enter im Feld löst dann nichts aus (kein doppelter Datensatz).
  if (zustand.speichert || elemente.speichernButton.disabled) {
    return;
  }
  zustand.speichert = true;
  elemente.speichernButton.disabled = true;
  try {
    speichereKampagne(leseFormular());
  } finally {
    zustand.speichert = false;
  }
}

/**
 * Wandelt die geprüften Rohwerte in die richtigen Typen um (Felder liefern immer Text).
 * @param {object} roh
 * @returns {object}
 */
function alsKampagnenEingabe(roh) {
  return {
    ...roh,
    bezeichnung: roh.bezeichnung.trim(),
    schulungsfristTage: Number(roh.schulungsfristTage),
    schulungsaufwandMinuten: Number(roh.schulungsaufwandMinuten),
  };
}

/**
 * Validiert und speichert. Nach Erfolg bleibt der Button gesperrt, bis etwas
 * Neues eingegeben wird (Doppelklick erzeugt keinen zweiten Datensatz).
 * @param {object} roh Rohwerte aus dem Formular
 */
function speichereKampagne(roh) {
  const fehler = validiereKampagne(roh, datumAlsText(new Date()));
  if (hatFehler(fehler)) {
    zeigeFeldfehler(elemente.formular, fehler);
    zeigeMeldung(elemente.meldung, "Bitte die markierten Felder korrigieren.", "fehler");
    elemente.speichernButton.disabled = false;
    return;
  }
  const eingabe = alsKampagnenEingabe(roh);
  try {
    const istNeu = zustand.bearbeiteId === null;
    uebernehme(istNeu
      ? erfasseKampagne(zustand.daten, eingabe, zustand.sitzung.rolle)
      : aktualisiereKampagne(zustand.daten, zustand.bearbeiteId, eingabe, zustand.sitzung.rolle));
    beendeBearbeiten();
    zeigeMeldung(elemente.meldung, `Die Kampagne «${eingabe.bezeichnung}» wurde ${istNeu ? "erfasst" : "gespeichert"}.`, "erfolg");
  } catch (fehlerBeimSpeichern) {
    zeigeMeldung(elemente.meldung, fehlerBeimSpeichern.message, "fehler");
    elemente.speichernButton.disabled = false;
  }
}

/**
 * Löscht eine Kampagne nach Bestätigung. Hat sie Versände, lehnt die Logik
 * ab und die Meldung nennt die Anzahl (US-01 AK3).
 * @param {object} kampagne
 */
async function loesche(kampagne) {
  try {
    // Die Logik prüft zuerst; gespeichert wird erst nach dem «Ja» im Dialog.
    const neueDaten = loescheKampagne(zustand.daten, kampagne.id, zustand.sitzung.rolle);
    const frage = `Die Kampagne «${kampagne.bezeichnung}» wird endgültig gelöscht.`;
    if (!(await bestaetige(elemente.loeschenDialog, frage))) {
      zeigeMeldung(elemente.meldung, "Löschen abgebrochen.", "info");
      return;
    }
    uebernehme(neueDaten);
    if (zustand.bearbeiteId === kampagne.id) {
      beendeBearbeiten();
    }
    zeigeMeldung(elemente.meldung, `Die Kampagne «${kampagne.bezeichnung}» wurde gelöscht.`, "erfolg");
  } catch (fehler) {
    zeigeMeldung(elemente.meldung, fehler.message, "fehler");
  }
}

/**
 * Formularereignisse verdrahten.
 */
function verdrahteFormular() {
  const heute = datumAlsText(new Date());
  const datumFeld = elemente.formular.elements.versanddatum;
  datumFeld.max = heute;
  datumFeld.defaultValue = heute;
  elemente.formular.addEventListener("submit", speichereFormular);
  elemente.formular.addEventListener("input", () => {
    elemente.speichernButton.disabled = false;
  });
  elemente.abbrechenButton.addEventListener("click", () => {
    beendeBearbeiten();
    zeigeMeldung(elemente.meldung, "Bearbeiten abgebrochen, nichts wurde geändert.", "info");
  });
}

/**
 * Startet die Seite.
 */
async function starte() {
  const grade = SCHWIERIGKEITSGRADE.map((grad) => ({ wert: grad, text: grad }));
  fuelleAuswahl(elemente.formular.elements.schwierigkeitsgrad, grade, true);
  verdrahteFormular();
  zustand.daten = await ladeDatenMitAnzeige(elemente.ladezustand, elemente.meldung);
  zustand.sitzung = richteKopfzeileEin(() => zustand.daten, elemente.meldung, (sitzung) => {
    zustand.sitzung = sitzung;
    render();
  });
  richteTestdatenButtonEin(elemente.meldung, (daten) => {
    zustand.daten = daten;
    zustand.sitzung = zeigeSitzung(daten, zustand.sitzung);
    beendeBearbeiten();
    render();
  });
  render();
}

starte();
