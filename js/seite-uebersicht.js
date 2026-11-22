// Steuerung von index.html: Übersicht der Versände je nach Rolle,
// kombinierte Filter, Sortierung, Kennzahlen, «Meine Schulungen» und CSV-Export.
// Ablauf wie im Unterricht: Ereignis → Zustand ändern → render().

import { ROLLEN, STATUS, STATUS_LISTE, AMPEL_LISTE, AMPEL } from "./konstanten.js";
import { sichtbareVersaende, erstelleAnzeigezeilen } from "./prozess.js";
import {
  filtereVersaende, sortiereVersaende, berechneKennzahlen, formatiereProzent,
  zugewieseneSchulungen, erstelleCsvUeberfaellig,
} from "./auswertung.js";
import {
  renderVersandliste, renderSchulungen, renderKennzahlen, fuelleAuswahl,
  setzeSichtbar, zeigeMeldung, bieteDownloadAn,
} from "./darstellung.js";
import {
  ladeDatenMitAnzeige, richteKopfzeileEin, richteTestdatenButtonEin, zeigeSitzung,
} from "./seite-gemeinsam.js";
import { beschreibeSitzung } from "./rolle.js";

// Zustand der Seite: eine Quelle der Wahrheit
const zustand = {
  daten: null,
  sitzung: null,
};

const elemente = {
  meldung: document.querySelector("#meldung"),
  ladezustand: document.querySelector("#ladezustand"),
  ansichtText: document.querySelector("#ansicht-text"),
  kennzahlen: document.querySelector("#kennzahlen"),
  filter: document.querySelector("#filter"),
  filterStatus: document.querySelector("#filter-status"),
  filterAmpel: document.querySelector("#filter-ampel"),
  trefferzahl: document.querySelector("#trefferzahl"),
  liste: document.querySelector("#versand-liste"),
  leer: document.querySelector("#versand-leer"),
  schulungenBereich: document.querySelector("#bereich-schulungen"),
  schulungenListe: document.querySelector("#schulungen-liste"),
  schulungenLeer: document.querySelector("#schulungen-leer"),
  csvButton: document.querySelector("#csv-export"),
};

/**
 * Füllt die Auswahllisten der Filter aus den Konstanten.
 */
function fuelleFilter() {
  const status = STATUS_LISTE.map((wert) => ({ wert, text: wert }));
  const ampeln = AMPEL_LISTE.map((wert) => ({ wert, text: wert === AMPEL.KEINE ? "Keine Ampel (-)" : wert }));
  fuelleAuswahl(elemente.filterStatus, status, true);
  fuelleAuswahl(elemente.filterAmpel, ampeln, true);
}

/**
 * Liest die aktuellen Filterwerte aus dem Formular.
 * @returns {{suche: string, status: string, ampel: string, sortierung: string}}
 */
function leseFilter() {
  const felder = elemente.filter.elements;
  return {
    suche: felder.suche.value,
    status: felder.status.value,
    ampel: felder.ampel.value,
    sortierung: felder.sortierung.value,
  };
}

/**
 * Text für eine leere Liste, passend zu Rolle und Filter (U4.4, US-06 AK3).
 * @param {number} anzahlOhneFilter
 * @returns {string}
 */
function leerText(anzahlOhneFilter) {
  if (anzahlOhneFilter > 0) {
    return "Keine Versände passen zu den Filtern. Wählen Sie «Filter zurücksetzen».";
  }
  if (zustand.sitzung.rolle === ROLLEN.TL) {
    return "In Ihrer Abteilung sind noch keine Versände erfasst";
  }
  if (zustand.sitzung.rolle === ROLLEN.MA) {
    return "Für Sie sind keine Versände vorhanden.";
  }
  return "Noch keine Versände erfasst. Erfassen Sie den ersten über «Versand erfassen».";
}

/**
 * Kennzahlen der sichtbaren Versände als Kacheln (U3.4, US-05).
 * @param {object[]} zeilen
 */
function renderAuswertung(zeilen) {
  const kennzahlen = berechneKennzahlen(zeilen);
  renderKennzahlen(elemente.kennzahlen, [
    { titel: "Versände", wert: String(kennzahlen.versendet) },
    { titel: "Klickquote", wert: formatiereProzent(kennzahlen.klickquote) },
    { titel: STATUS.GEMELDET, wert: String(kennzahlen.gemeldet) },
    { titel: "Offene Schulungen", wert: String(kennzahlen.offeneSchulungen) },
    { titel: "Frist überschritten", wert: String(kennzahlen.ueberfaellig) },
  ]);
}

/**
 * Liste mit Filter und Sortierung zeichnen (U3.3, US-08).
 * @param {object[]} zeilen alle sichtbaren Zeilen
 */
function renderListe(zeilen) {
  const filter = leseFilter();
  const gefiltert = filtereVersaende(zeilen, filter);
  const sortiert = sortiereVersaende(gefiltert, filter.sortierung);
  renderVersandliste(elemente.liste, sortiert);
  // Ohne Versände sagt der Leerzustand schon alles, die Trefferzahl bleibt leer
  elemente.trefferzahl.textContent = zeilen.length === 0 ? "" : `${sortiert.length} von ${zeilen.length} Versänden`;
  elemente.leer.textContent = leerText(zeilen.length);
  setzeSichtbar(elemente.leer, sortiert.length === 0);
}

/**
 * «Meine offenen Schulungen» nur für Mitarbeitende (US-11).
 * @param {object[]} zeilen
 */
function renderMeineSchulungen(zeilen) {
  const istMa = zustand.sitzung.rolle === ROLLEN.MA;
  setzeSichtbar(elemente.schulungenBereich, istMa);
  if (!istMa) {
    return;
  }
  const schulungen = zugewieseneSchulungen(zeilen);
  renderSchulungen(elemente.schulungenListe, schulungen);
  setzeSichtbar(elemente.schulungenLeer, schulungen.length === 0);
}

/**
 * Zeichnet die ganze Seite neu aus Daten und Sitzung.
 */
function render() {
  setzeSichtbar(elemente.csvButton, zustand.sitzung.rolle === ROLLEN.TL);
  elemente.ansichtText.textContent = `Ansicht: ${beschreibeSitzung(zustand.sitzung)}`;
  if (zustand.daten === null) {
    return;
  }
  const sichtbar = sichtbareVersaende(zustand.daten.versaende, zustand.sitzung);
  const zeilen = erstelleAnzeigezeilen(zustand.daten, sichtbar, new Date());
  renderAuswertung(zeilen);
  renderListe(zeilen);
  renderMeineSchulungen(zeilen);
}

/**
 * CSV der überfälligen Schulungen der eigenen Abteilung herunterladen (US-09).
 */
function exportiereCsv() {
  const sichtbar = sichtbareVersaende(zustand.daten.versaende, zustand.sitzung);
  const zeilen = erstelleAnzeigezeilen(zustand.daten, sichtbar, new Date());
  const csv = erstelleCsvUeberfaellig(zeilen);
  if (csv.anzahl === 0) {
    zeigeMeldung(elemente.meldung, "Es gibt keine überfälligen Schulungen. Es wurde keine Datei erstellt.", "info");
    return;
  }
  bieteDownloadAn(csv.text, `ueberfaellige-schulungen-${zustand.sitzung.identitaet}.csv`);
  zeigeMeldung(elemente.meldung, `CSV mit ${csv.anzahl} überfälligen Schulungen wurde erstellt.`, "erfolg");
}

/**
 * Verdrahtet Filter, Zurücksetzen und CSV-Button.
 */
function verdrahteEreignisse() {
  elemente.filter.addEventListener("input", render);
  elemente.filter.addEventListener("submit", (event) => event.preventDefault());
  elemente.filter.addEventListener("reset", () => {
    // reset setzt die Felder erst nach diesem Ereignis zurück, darum kurz warten
    setTimeout(() => {
      render();
      zeigeMeldung(elemente.meldung, "Die Filter wurden zurückgesetzt.", "info");
    }, 0);
  });
  elemente.csvButton.addEventListener("click", exportiereCsv);
}

/**
 * Startet die Seite: Daten laden, Kopfzeile und Ereignisse einrichten, zeichnen.
 */
async function starte() {
  fuelleFilter();
  verdrahteEreignisse();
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
  render();
}

starte();
