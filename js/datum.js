// Hilfsfunktionen für Daten im Format "yyyy-MM-dd".
// Kein DOM, kein Speicher, kein new Date() ohne Parameter: das aktuelle Datum
// wird immer übergeben. Gerechnet wird in UTC, damit die Sommerzeit keinen
// Tag verschluckt.

const MS_PRO_TAG = 24 * 60 * 60 * 1000;

/**
 * Ergänzt eine Zahl auf zwei Stellen, z. B. 7 → "07".
 * @param {number} zahl
 * @returns {string}
 */
function zweistellig(zahl) {
  return String(zahl).padStart(2, "0");
}

/**
 * Wandelt ein Date-Objekt in Text "yyyy-MM-dd" (lokale Zeit).
 * @param {Date} datum
 * @returns {string}
 */
export function datumAlsText(datum) {
  const jahr = datum.getFullYear();
  const monat = zweistellig(datum.getMonth() + 1);
  const tag = zweistellig(datum.getDate());
  return `${jahr}-${monat}-${tag}`;
}

/**
 * Wandelt ein Date-Objekt in einen Zeitpunkt "yyyy-MM-ddTHH:mm" (lokale Zeit).
 * @param {Date} datum
 * @returns {string}
 */
export function zeitpunktAlsText(datum) {
  const stunde = zweistellig(datum.getHours());
  const minute = zweistellig(datum.getMinutes());
  return `${datumAlsText(datum)}T${stunde}:${minute}`;
}

/**
 * Prüft, ob ein Text ein gültiges Datum "yyyy-MM-dd" ist (z. B. kein 31. Februar).
 * @param {string} text
 * @returns {boolean}
 */
export function istGueltigesDatum(text) {
  if (typeof text !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return false;
  }
  const [jahr, monat, tag] = text.split("-").map(Number);
  const datum = new Date(Date.UTC(jahr, monat - 1, tag));
  return datum.getUTCMonth() === monat - 1 && datum.getUTCDate() === tag;
}

/**
 * Wandelt "yyyy-MM-dd" in Millisekunden (UTC-Mitternacht).
 * @param {string} text
 * @returns {number}
 */
function alsMillisekunden(text) {
  const [jahr, monat, tag] = text.split("-").map(Number);
  return Date.UTC(jahr, monat - 1, tag);
}

/**
 * Zählt Tage zu einem Datum dazu (negativ: zurück).
 * @param {string} text Datum "yyyy-MM-dd"
 * @param {number} tage
 * @returns {string} neues Datum "yyyy-MM-dd"
 */
export function addiereTage(text, tage) {
  const neu = new Date(alsMillisekunden(text) + tage * MS_PRO_TAG);
  const monat = zweistellig(neu.getUTCMonth() + 1);
  const tag = zweistellig(neu.getUTCDate());
  return `${neu.getUTCFullYear()}-${monat}-${tag}`;
}

/**
 * Anzahl Tage von einem Datum bis zu einem anderen (negativ, wenn bis vor von liegt).
 * @param {string} von Datum "yyyy-MM-dd"
 * @param {string} bis Datum "yyyy-MM-dd"
 * @returns {number}
 */
export function tageZwischen(von, bis) {
  return Math.round((alsMillisekunden(bis) - alsMillisekunden(von)) / MS_PRO_TAG);
}

/**
 * Macht aus "yyyy-MM-ddTHH:mm" die Anzeige "yyyy-MM-dd HH:mm".
 * @param {string} zeitpunkt
 * @returns {string}
 */
export function formatiereZeitpunkt(zeitpunkt) {
  return zeitpunkt.replace("T", " ");
}
