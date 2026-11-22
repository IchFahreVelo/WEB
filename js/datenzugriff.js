// Datenzugriff: NUR fetch und localStorage.
// Keine Fachregeln, kein DOM. Jeder Fehler wird als Error mit einer
// verständlichen Meldung weitergegeben, die Seite zeigt ihn dann an (U4.5).

import { STORAGE_KEYS, TESTDATEN_URL } from "./konstanten.js";

/**
 * Lädt die Testdaten mit fetch aus data/testdaten.json (U3.5).
 * @returns {Promise<{kampagnen: object[], versaende: object[]}>} Rohdaten mit relativen Tagen
 * @throws {Error} wenn die Datei fehlt, der Server nicht erreichbar ist oder das Format nicht stimmt
 */
export async function ladeTestdaten() {
  let response;
  try {
    response = await fetch(TESTDATEN_URL);
  } catch {
    throw new Error("Die Testdaten konnten nicht geladen werden. Ist der Webserver erreichbar? Die Seite muss über einen lokalen Webserver laufen, nicht über file://.");
  }
  if (!response.ok) {
    throw new Error(`Die Testdaten konnten nicht geladen werden (Status ${response.status}). Fehlt die Datei data/testdaten.json?`);
  }
  let daten;
  try {
    daten = await response.json();
  } catch {
    throw new Error("Die Datei data/testdaten.json enthält kein gültiges JSON.");
  }
  if (!hatGueltigesFormat(daten)) {
    throw new Error("Die Testdaten haben ein unerwartetes Format (kampagnen und versaende fehlen).");
  }
  return daten;
}

/**
 * Prüft die Grundform der Daten: ein Objekt mit den Listen kampagnen und versaende.
 * @param {unknown} daten
 * @returns {boolean}
 */
function hatGueltigesFormat(daten) {
  return daten !== null
    && typeof daten === "object"
    && Array.isArray(daten.kampagnen)
    && Array.isArray(daten.versaende);
}

/**
 * Liest einen Eintrag aus dem localStorage.
 * @param {string} schluessel
 * @returns {string|null}
 * @throws {Error} wenn der Browser-Speicher gesperrt ist
 */
function leseSpeicher(schluessel) {
  try {
    return localStorage.getItem(schluessel);
  } catch {
    throw new Error("Der Browser-Speicher (localStorage) ist nicht verfügbar. Bitte Cookies und Websitedaten für diese Seite erlauben.");
  }
}

/**
 * Lädt den gespeicherten Datenstand aus dem localStorage.
 * @returns {{kampagnen: object[], versaende: object[]}|null} null beim allerersten Start
 * @throws {Error} wenn der gespeicherte Inhalt kein gültiges JSON ist oder der Speicher gesperrt ist
 */
export function laden() {
  const text = leseSpeicher(STORAGE_KEYS.DATEN);
  if (text === null) {
    return null;
  }
  let daten;
  try {
    daten = JSON.parse(text);
  } catch {
    throw new Error("Die gespeicherten Daten sind beschädigt. Bitte «Testdaten neu laden» wählen.");
  }
  if (!hatGueltigesFormat(daten)) {
    throw new Error("Die gespeicherten Daten sind unvollständig. Bitte «Testdaten neu laden» wählen.");
  }
  return daten;
}

/**
 * Speichert den ganzen Datenstand im localStorage (nach jeder Änderung, vor render).
 * @param {{kampagnen: object[], versaende: object[]}} daten
 * @throws {Error} wenn der Speicher voll oder gesperrt ist
 */
export function speichern(daten) {
  try {
    localStorage.setItem(STORAGE_KEYS.DATEN, JSON.stringify(daten));
  } catch {
    throw new Error("Die Daten konnten nicht gespeichert werden. Der Browser-Speicher ist voll oder gesperrt.");
  }
}

/**
 * Liest eine Einstellung (z. B. die gewählte Rolle). Fehler werden ignoriert,
 * weil eine Einstellung nicht wichtig genug für eine Fehlermeldung ist.
 * @param {string} schluessel Wert aus STORAGE_KEYS
 * @returns {string|null}
 */
export function ladeEinstellung(schluessel) {
  try {
    return localStorage.getItem(schluessel);
  } catch {
    return null;
  }
}

/**
 * Speichert eine Einstellung (z. B. die gewählte Rolle).
 * @param {string} schluessel Wert aus STORAGE_KEYS
 * @param {string} wert
 * @returns {boolean} true, wenn gespeichert
 */
export function speichereEinstellung(schluessel, wert) {
  try {
    localStorage.setItem(schluessel, wert);
    return true;
  } catch {
    return false;
  }
}
