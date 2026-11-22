// Auswertung: NUR Berechnungen auf Anzeigezeilen (filtern, sortieren, Kennzahlen, CSV).
// Kein DOM, kein Speicher. Eine Anzeigezeile ist ein Versand mit kampagne,
// schulungsfrist und ampel (siehe erstelleAnzeigezeilen in prozess.js).

import { STATUS, AMPEL } from "./konstanten.js";

/**
 * Zählt ein Status als Klick? Der Klick bleibt auch nach Zuweisung und
 * Abschluss der Schulung in der Klickquote (US-12 AK2).
 * @param {string} status
 * @returns {boolean}
 */
export function hatGeklickt(status) {
  return status === STATUS.GEKLICKT
    || status === STATUS.SCHULUNG_ZUGEWIESEN
    || status === STATUS.SCHULUNG_ABGESCHLOSSEN;
}

/**
 * Ist die Schulung noch offen (geklickt, aber nicht abgeschlossen)?
 * @param {string} status
 * @returns {boolean}
 */
export function istSchulungOffen(status) {
  return status === STATUS.GEKLICKT || status === STATUS.SCHULUNG_ZUGEWIESEN;
}

/**
 * Kombinierter Filter nach Suchtext, Status und Ampel (U3.3, US-08).
 * Leere Filterwerte bedeuten «alle».
 * @param {object[]} zeilen
 * @param {{suche: string, status: string, ampel: string}} filter
 * @returns {object[]}
 */
export function filtereVersaende(zeilen, filter) {
  const suche = filter.suche.trim().toLowerCase();
  return zeilen.filter((zeile) => {
    const passtSuche = suche === ""
      || zeile.mitarbeiterName.toLowerCase().includes(suche)
      || zeile.mitarbeiterEmail.toLowerCase().includes(suche);
    const passtStatus = filter.status === "" || zeile.status === filter.status;
    const passtAmpel = filter.ampel === "" || zeile.ampel === filter.ampel;
    return passtSuche && passtStatus && passtAmpel;
  });
}

/**
 * Vergleicht zwei Fristen. Zeilen ohne Frist kommen immer ans Ende.
 * @param {string|null} a
 * @param {string|null} b
 * @param {number} richtung 1 aufsteigend, -1 absteigend
 * @returns {number}
 */
function vergleicheFrist(a, b, richtung) {
  if (a === b) {
    return 0;
  }
  if (a === null) {
    return 1;
  }
  if (b === null) {
    return -1;
  }
  return a.localeCompare(b) * richtung;
}

/**
 * Sortiert eine Kopie der Zeilen (das Original bleibt unverändert).
 * @param {object[]} zeilen
 * @param {string} sortierung "frist-auf", "frist-ab", "name-auf" oder "name-ab"
 * @returns {object[]}
 */
export function sortiereVersaende(zeilen, sortierung) {
  const kopie = [...zeilen];
  if (sortierung === "frist-auf" || sortierung === "frist-ab") {
    const richtung = sortierung === "frist-auf" ? 1 : -1;
    kopie.sort((a, b) => vergleicheFrist(a.schulungsfrist, b.schulungsfrist, richtung)
      || a.mitarbeiterName.localeCompare(b.mitarbeiterName, "de"));
  } else {
    const richtung = sortierung === "name-ab" ? -1 : 1;
    kopie.sort((a, b) => a.mitarbeiterName.localeCompare(b.mitarbeiterName, "de") * richtung);
  }
  return kopie;
}

/**
 * Kennzahlen aus Anzeigezeilen (US-04 AK1, US-05). Gilt für eine Kampagne
 * oder für alle Versände zusammen. Ohne Versände ist die Klickquote 0 (US-04 AK2).
 * @param {object[]} zeilen
 * @returns {{versendet: number, geklickt: number, klickquote: number, gemeldet: number,
 *   offeneSchulungen: number, aufwandStunden: number, ueberfaellig: number}}
 */
export function berechneKennzahlen(zeilen) {
  const versendet = zeilen.length;
  const geklickt = zeilen.filter((zeile) => hatGeklickt(zeile.status)).length;
  const gemeldet = zeilen.filter((zeile) => zeile.status === STATUS.GEMELDET).length;
  const offen = zeilen.filter((zeile) => istSchulungOffen(zeile.status));
  const aufwandMinuten = offen.reduce((summe, zeile) => summe + zeile.kampagne.schulungsaufwandMinuten, 0);
  const ueberfaellig = zeilen.filter((zeile) => zeile.ampel === AMPEL.ROT).length;
  const klickquote = versendet === 0 ? 0 : (geklickt * 100) / versendet;
  return {
    versendet,
    geklickt,
    klickquote,
    gemeldet,
    offeneSchulungen: offen.length,
    aufwandStunden: aufwandMinuten / 60,
    ueberfaellig,
  };
}

/**
 * Formatiert eine Prozentzahl mit einer Nachkommastelle, z. B. "33.3 %".
 * @param {number} wert
 * @returns {string}
 */
export function formatiereProzent(wert) {
  return `${wert.toFixed(1)} %`;
}

/**
 * Zugewiesene Schulungen einer Person (US-11), früheste Frist zuerst.
 * @param {object[]} zeilen bereits auf die Person gefiltert
 * @returns {object[]}
 */
export function zugewieseneSchulungen(zeilen) {
  const schulungen = zeilen.filter((zeile) => zeile.status === STATUS.SCHULUNG_ZUGEWIESEN);
  return sortiereVersaende(schulungen, "frist-auf");
}

/**
 * Setzt einen CSV-Wert in Anführungszeichen und verdoppelt innere Anführungszeichen.
 * @param {string|null} wert
 * @returns {string}
 */
function csvWert(wert) {
  const text = String(wert ?? "");
  return `"${text.replaceAll("\"", "\"\"")}"`;
}

/**
 * Erstellt eine CSV-Datei der überfälligen Schulungen (US-09), Trennzeichen Semikolon
 * wie bei Excel in der Schweiz.
 * @param {object[]} zeilen
 * @returns {{text: string, anzahl: number}}
 */
export function erstelleCsvUeberfaellig(zeilen) {
  const ueberfaellig = zeilen.filter((zeile) => zeile.ampel === AMPEL.ROT);
  const kopf = ["Name", "E-Mail", "Abteilung", "Kampagne", "Klickdatum", "Schulungsfrist", "Status"];
  const datenzeilen = ueberfaellig.map((zeile) => [
    zeile.mitarbeiterName, zeile.mitarbeiterEmail, zeile.abteilung, zeile.kampagne.bezeichnung,
    zeile.klickDatum, zeile.schulungsfrist, zeile.status,
  ]);
  const zeilenText = [kopf, ...datenzeilen].map((werte) => werte.map(csvWert).join(";"));
  return { text: zeilenText.join("\r\n"), anzahl: ueberfaellig.length };
}
