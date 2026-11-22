// Validierung: NUR Regeln. Jede Funktion bekommt die Rohwerte aus dem Formular
// (Texte) und liefert ein Objekt { feldname: "Fehlermeldung" }. Ein leeres Objekt
// heisst: alles gültig. Kein DOM, kein Speicher (U4.1, U4.2).

import { SCHWIERIGKEITSGRADE, ABTEILUNGEN } from "./konstanten.js";
import { istGueltigesDatum, tageZwischen } from "./datum.js";
import { findeKampagne, istEmailDoppelt } from "./prozess.js";

// ---------------------------------------------------------------- Einzelne Regeln (wiederverwendbar, U5.4)

/**
 * Ist ein Feld leer (auch nur Leerzeichen)?
 * @param {unknown} wert
 * @returns {boolean}
 */
export function istLeer(wert) {
  return String(wert ?? "").trim() === "";
}

/**
 * Pflichtfeld mit Text.
 * @param {string} wert
 * @param {string} meldung Meldung, wenn das Feld leer ist
 * @returns {string|null} Fehlermeldung oder null
 */
export function pruefePflicht(wert, meldung) {
  return istLeer(wert) ? meldung : null;
}

/**
 * Ganze Zahl grösser als 0, z. B. Fristtage oder Minuten (US-01 AK2).
 * @param {string} wert
 * @param {string} bezeichnung z. B. "die Schulungsfrist"
 * @returns {string|null}
 */
export function pruefeGanzzahlGroesserNull(wert, bezeichnung) {
  if (istLeer(wert)) {
    return `Bitte ${bezeichnung} eingeben.`;
  }
  const zahl = Number(wert);
  if (!Number.isInteger(zahl)) {
    return `Bitte für ${bezeichnung} eine ganze Zahl eingeben.`;
  }
  if (zahl <= 0) {
    return `Der Wert für ${bezeichnung} muss grösser als 0 sein.`;
  }
  return null;
}

/**
 * Wert muss aus einer festen Liste stammen.
 * @param {string} wert
 * @param {readonly string[]} erlaubt
 * @param {string} meldung
 * @returns {string|null}
 */
export function pruefeAuswahl(wert, erlaubt, meldung) {
  return erlaubt.includes(wert) ? null : meldung;
}

/**
 * Gültiges Datum, das nicht in der Zukunft liegt (US-01 AK2).
 * @param {string} wert Datum "yyyy-MM-dd"
 * @param {string} heute Datum "yyyy-MM-dd"
 * @returns {string|null}
 */
export function pruefeDatumNichtInZukunft(wert, heute) {
  if (istLeer(wert)) {
    return "Bitte ein Versanddatum wählen.";
  }
  if (!istGueltigesDatum(wert)) {
    return "Bitte ein gültiges Datum eingeben.";
  }
  if (tageZwischen(heute, wert) > 0) {
    return "Das Versanddatum darf nicht in der Zukunft liegen.";
  }
  return null;
}

/**
 * E-Mail ist Pflicht und braucht ein «@» mit Text davor und danach (US-02 AK1).
 * @param {string} wert
 * @returns {string|null}
 */
export function pruefeEmail(wert) {
  if (istLeer(wert)) {
    return "Bitte eine E-Mail-Adresse eingeben.";
  }
  if (!/^[^\s@]+@[^\s@]+$/.test(wert.trim())) {
    return "Bitte eine gültige E-Mail-Adresse mit «@» eingeben, z. B. vorname.name@beispiel.ch.";
  }
  return null;
}

/**
 * Trägt eine Meldung ins Fehlerobjekt ein, wenn es eine gibt.
 * @param {Object<string, string>} fehler
 * @param {string} feld
 * @param {string|null} meldung
 */
function merke(fehler, feld, meldung) {
  if (meldung !== null) {
    fehler[feld] = meldung;
  }
}

/**
 * Gibt es mindestens einen Fehler?
 * @param {Object<string, string>} fehler
 * @returns {boolean}
 */
export function hatFehler(fehler) {
  return Object.keys(fehler).length > 0;
}

// ---------------------------------------------------------------- Formulare

/**
 * Prüft das Kampagnenformular (US-01 AK1, AK2).
 * @param {{bezeichnung: string, schwierigkeitsgrad: string, versanddatum: string,
 *   schulungsfristTage: string, schulungsaufwandMinuten: string}} eingabe Rohwerte
 * @param {string} heute Datum "yyyy-MM-dd"
 * @returns {Object<string, string>} Fehler pro Feld
 */
export function validiereKampagne(eingabe, heute) {
  const fehler = {};
  merke(fehler, "bezeichnung", pruefePflicht(eingabe.bezeichnung, "Bitte eine Bezeichnung eingeben."));
  merke(fehler, "schwierigkeitsgrad",
    pruefeAuswahl(eingabe.schwierigkeitsgrad, SCHWIERIGKEITSGRADE, "Bitte einen Schwierigkeitsgrad wählen."));
  merke(fehler, "versanddatum", pruefeDatumNichtInZukunft(eingabe.versanddatum, heute));
  merke(fehler, "schulungsfristTage", pruefeGanzzahlGroesserNull(eingabe.schulungsfristTage, "die Schulungsfrist (Tage)"));
  merke(fehler, "schulungsaufwandMinuten",
    pruefeGanzzahlGroesserNull(eingabe.schulungsaufwandMinuten, "den Schulungsaufwand (Minuten)"));
  return fehler;
}

/**
 * Prüft das Versandformular (US-02 AK1, AK3).
 * @param {{kampagneId: string, mitarbeiterName: string, mitarbeiterEmail: string, abteilung: string}} eingabe Rohwerte
 * @param {object} daten aktueller Datenstand (für Kampagne und Duplikatprüfung)
 * @param {number|null} ausserId ID des bearbeiteten Versands, sonst null
 * @returns {Object<string, string>} Fehler pro Feld
 */
export function validiereVersand(eingabe, daten, ausserId) {
  const fehler = {};
  const kampagneId = Number(eingabe.kampagneId);
  const kampagneGibtEs = !istLeer(eingabe.kampagneId) && findeKampagne(daten, kampagneId) !== undefined;
  merke(fehler, "kampagneId", kampagneGibtEs ? null : "Bitte eine Kampagne wählen.");
  merke(fehler, "mitarbeiterName", pruefePflicht(eingabe.mitarbeiterName, "Bitte den Namen eingeben."));
  merke(fehler, "mitarbeiterEmail", pruefeEmail(eingabe.mitarbeiterEmail));
  merke(fehler, "abteilung", pruefeAuswahl(eingabe.abteilung, ABTEILUNGEN, "Bitte eine Abteilung wählen."));
  const emailGeprueft = kampagneGibtEs && fehler.mitarbeiterEmail === undefined;
  if (emailGeprueft && istEmailDoppelt(daten.versaende, kampagneId, eingabe.mitarbeiterEmail, ausserId)) {
    fehler.mitarbeiterEmail = "Diese E-Mail-Adresse ist in dieser Kampagne bereits erfasst.";
  }
  return fehler;
}
