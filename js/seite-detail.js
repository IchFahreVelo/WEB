// Steuerung von detail.html?id=…: Angaben, Statusaktionen je Rolle und Status,
// Statusverlauf, Bearbeiten/Löschen für KV (US-03, US-07, US-10, US-12, US-13).
// Unzulässige Übergänge werden zweifach verhindert (U2.2): Die Oberfläche zeigt
// den Button deaktiviert, und wechsleStatus in prozess.js wirft einen Fehler.

import { speichern } from "./datenzugriff.js";
import {
  findeVersand, darfVersandSehen, darfVersandAendern, erstelleAnzeigezeilen,
  uebergaengeDerRolle, istUebergangMoeglich, istEndzustand, wechsleStatus, loescheVersand,
} from "./prozess.js";
import {
  renderAngaben, renderAktionen, renderVerlauf, erstelleBadge, erstelleAmpel,
  erstelleButton, erstelleButtonLink, setzeSichtbar, zeigeMeldung, bestaetige,
} from "./darstellung.js";
import {
  ladeDatenMitAnzeige, richteKopfzeileEin, richteTestdatenButtonEin, zeigeSitzung,
} from "./seite-gemeinsam.js";

const zustand = {
  daten: null,
  sitzung: null,
  versandId: leseIdAusAdresse(),
  arbeitet: false, // Schutz gegen doppelten Klick auf eine Aktion
};

const elemente = {
  meldung: document.querySelector("#meldung"),
  ladezustand: document.querySelector("#ladezustand"),
  keinZugriff: document.querySelector("#kein-zugriff"),
  bereich: document.querySelector("#detail-bereich"),
  untertitel: document.querySelector("#detail-untertitel"),
  angaben: document.querySelector("#angaben"),
  aktionen: document.querySelector("#aktionen"),
  aktionenHinweis: document.querySelector("#aktionen-hinweis"),
  verlauf: document.querySelector("#verlauf"),
  loeschenDialog: document.querySelector("#loeschen-dialog"),
};

/**
 * Liest die ID aus der Adresse, z. B. detail.html?id=3.
 * @returns {number|null}
 */
function leseIdAusAdresse() {
  const id = new URLSearchParams(window.location.search).get("id");
  return id === null ? null : Number(id);
}

/**
 * Anzeigezeile des Versands oder null, wenn er fehlt oder nicht zur Ansicht gehört.
 * @returns {object|null}
 */
function aktuelleZeile() {
  const versand = findeVersand(zustand.daten, zustand.versandId);
  if (versand === undefined || !darfVersandSehen(versand, zustand.sitzung)) {
    return null;
  }
  return erstelleAnzeigezeilen(zustand.daten, [versand], new Date())[0];
}

/**
 * Zeigt statt der Details einen Hinweis.
 * @param {string} text
 */
function zeigeHinweis(text) {
  elemente.keinZugriff.textContent = text;
  setzeSichtbar(elemente.keinZugriff, true);
  setzeSichtbar(elemente.bereich, false);
}

/**
 * Angaben zum Versand (US-11 AK2: Kampagne, Klickdatum und Frist).
 * @param {object} zeile
 */
function renderDaten(zeile) {
  renderAngaben(elemente.angaben, [
    { titel: "Name", wert: zeile.mitarbeiterName },
    { titel: "E-Mail", wert: zeile.mitarbeiterEmail },
    { titel: "Abteilung", wert: zeile.abteilung },
    { titel: "Kampagne", wert: zeile.kampagne.bezeichnung },
    { titel: "Versanddatum", wert: zeile.kampagne.versanddatum },
    { titel: "Status", wert: erstelleBadge(zeile.status) },
    { titel: "Klickdatum", wert: zeile.klickDatum },
    { titel: "Schulungsfrist", wert: zeile.schulungsfrist },
    { titel: "Ampel", wert: erstelleAmpel(zeile.ampel) },
  ]);
}

/**
 * Erklärt, warum keine Aktion möglich ist (sichtbare Rückmeldung statt stummer Buttons).
 * @param {object} zeile
 * @param {object[]} uebergaenge Übergänge der aktuellen Rolle
 * @returns {string}
 */
function hinweisZuAktionen(zeile, uebergaenge) {
  if (istEndzustand(zeile.status)) {
    return `«${zeile.status}» ist ein Endzustand. Keine weiteren Aktionen möglich.`;
  }
  if (uebergaenge.some((uebergang) => istUebergangMoeglich(zeile, uebergang))) {
    return "";
  }
  const saetze = uebergaenge.map((uebergang) => `«${uebergang.text}» ist nur im Status «${uebergang.von}» möglich.`);
  return `${saetze.join(" ")} Der Versand ist im Status «${zeile.status}».`;
}

/**
 * Buttons für Bearbeiten und Löschen, nur KV und nur im Status «Versendet».
 * @param {object} zeile
 * @returns {HTMLElement[]}
 */
function erstelleKvButtons(zeile) {
  if (!darfVersandAendern(zeile, zustand.sitzung.rolle)) {
    return [];
  }
  return [
    erstelleButtonLink("Bearbeiten", `./versand.html?id=${zeile.id}`),
    erstelleButton("Löschen", ["button", "button--gefahr"], () => loesche(zeile)),
  ];
}

/**
 * Alle Statusaktionen der Rolle. Nicht mögliche sind deaktiviert (US-03 AK1).
 * @param {object} zeile
 */
function renderAktionsbereich(zeile) {
  const uebergaenge = uebergaengeDerRolle(zustand.sitzung.rolle);
  const buttons = uebergaenge.map((uebergang) => {
    const button = erstelleButton(uebergang.text, ["button", "button--primaer"], () => fuehreAus(uebergang));
    button.disabled = !istUebergangMoeglich(zeile, uebergang);
    return button;
  });
  renderAktionen(elemente.aktionen, [...buttons, ...erstelleKvButtons(zeile)]);
  elemente.aktionenHinweis.textContent = hinweisZuAktionen(zeile, uebergaenge);
}

/**
 * Zeichnet die ganze Seite neu.
 */
function render() {
  if (zustand.daten === null) {
    return;
  }
  const zeile = aktuelleZeile();
  if (zeile === null) {
    zeigeHinweis("Dieser Versand existiert nicht oder gehört nicht zu Ihrer Ansicht. Wählen Sie einen Versand in der Übersicht.");
    return;
  }
  setzeSichtbar(elemente.keinZugriff, false);
  setzeSichtbar(elemente.bereich, true);
  elemente.untertitel.textContent = `${zeile.mitarbeiterName} · ${zeile.kampagne.bezeichnung}`;
  renderDaten(zeile);
  renderAktionsbereich(zeile);
  renderVerlauf(elemente.verlauf, zeile.verlauf);
}

/**
 * Führt einen Statuswechsel aus: Logik prüft, speichern, render, Rückmeldung.
 * @param {object} uebergang Eintrag aus UEBERGAENGE
 */
function fuehreAus(uebergang) {
  if (zustand.arbeitet) {
    return;
  }
  zustand.arbeitet = true;
  try {
    const neueDaten = wechsleStatus(zustand.daten, zustand.versandId, uebergang.aktion, zustand.sitzung, new Date());
    speichern(neueDaten);
    zustand.daten = neueDaten;
    render();
    zeigeMeldung(elemente.meldung, uebergang.bestaetigung, "erfolg");
  } catch (fehler) {
    zeigeMeldung(elemente.meldung, fehler.message, "fehler");
  } finally {
    zustand.arbeitet = false;
    // Der geklickte Button wurde neu gezeichnet, darum den Fokus auf die Rückmeldung setzen
    elemente.meldung.focus();
  }
}

/**
 * Löscht den Versand nach Bestätigung (nur KV, nur «Versendet»).
 * @param {object} zeile
 */
async function loesche(zeile) {
  try {
    const neueDaten = loescheVersand(zustand.daten, zeile.id, zustand.sitzung.rolle);
    const frage = `Der Versand an ${zeile.mitarbeiterName} (${zeile.kampagne.bezeichnung}) wird endgültig gelöscht.`;
    if (!(await bestaetige(elemente.loeschenDialog, frage))) {
      zeigeMeldung(elemente.meldung, "Löschen abgebrochen.", "info");
      return;
    }
    speichern(neueDaten);
    zustand.daten = neueDaten;
    zeigeHinweis("Der Versand wurde gelöscht. Über «Zur Übersicht» geht es zurück zur Liste.");
    zeigeMeldung(elemente.meldung, `Der Versand an ${zeile.mitarbeiterName} wurde gelöscht.`, "erfolg");
  } catch (fehler) {
    zeigeMeldung(elemente.meldung, fehler.message, "fehler");
  }
}

/**
 * Startet die Seite.
 */
async function starte() {
  zustand.daten = await ladeDatenMitAnzeige(elemente.ladezustand, elemente.meldung);
  zustand.sitzung = richteKopfzeileEin(() => zustand.daten, elemente.meldung, (sitzung) => {
    zustand.sitzung = sitzung;
    render();
  });
  richteTestdatenButtonEin(elemente.meldung, (daten) => {
    zustand.daten = daten;
    zustand.sitzung = zeigeSitzung(daten, zustand.sitzung);
    render();
  });
  if (zustand.versandId === null && zustand.daten !== null) {
    zeigeHinweis("Es wurde kein Versand gewählt. Öffnen Sie einen Versand über «Details» in der Übersicht.");
    return;
  }
  render();
}

starte();
