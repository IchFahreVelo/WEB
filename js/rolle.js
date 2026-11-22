// Rolle und Identität der simulierten Sitzung (ohne Anmeldung, gemäss Spezifikation).
// Die Sitzung ist ein Objekt { rolle, identitaet }:
//   KV: identitaet ist leer
//   TL: identitaet ist die Abteilung
//   MA: identitaet ist die E-Mail der Person
// Gespeichert wird über datenzugriff.js, die Anzeige macht darstellung.js.

import { ROLLEN, ROLLEN_TEXT, ABTEILUNGEN, STORAGE_KEYS } from "./konstanten.js";
import { ladeEinstellung, speichereEinstellung } from "./datenzugriff.js";
import { normalisiereEmail } from "./prozess.js";

/**
 * Liest die zuletzt gewählte Sitzung. Standard ist die Rolle KV.
 * @returns {{rolle: string, identitaet: string}}
 */
export function ladeSitzung() {
  const gespeicherteRolle = ladeEinstellung(STORAGE_KEYS.ROLLE);
  const rolle = Object.values(ROLLEN).includes(gespeicherteRolle) ? gespeicherteRolle : ROLLEN.KV;
  const identitaet = ladeEinstellung(STORAGE_KEYS.IDENTITAET) ?? "";
  return { rolle, identitaet };
}

/**
 * Speichert die Sitzung, damit sie nach F5 und auf allen Seiten gilt.
 * @param {{rolle: string, identitaet: string}} sitzung
 */
export function speichereSitzung(sitzung) {
  speichereEinstellung(STORAGE_KEYS.ROLLE, sitzung.rolle);
  speichereEinstellung(STORAGE_KEYS.IDENTITAET, sitzung.identitaet);
}

/**
 * Alle Personen aus den Versänden, je E-Mail nur einmal, nach Name sortiert.
 * @param {{versaende: object[]}} daten
 * @returns {{wert: string, text: string}[]}
 */
function personenOptionen(daten) {
  const personen = [];
  for (const versand of daten.versaende) {
    const email = normalisiereEmail(versand.mitarbeiterEmail);
    const bekannt = personen.some((person) => person.wert === email);
    if (!bekannt) {
      personen.push({ wert: email, text: `${versand.mitarbeiterName} (${email})` });
    }
  }
  return personen.toSorted((a, b) => a.text.localeCompare(b.text, "de"));
}

/**
 * Auswahl für die zweite Liste in der Kopfzeile: Abteilungen (TL) oder Personen (MA).
 * @param {object|null} daten null, wenn keine Daten geladen werden konnten
 * @param {string} rolle
 * @returns {{wert: string, text: string}[]} leer bei KV
 */
export function identitaetsOptionen(daten, rolle) {
  if (rolle === ROLLEN.TL) {
    return ABTEILUNGEN.map((abteilung) => ({ wert: abteilung, text: abteilung }));
  }
  if (rolle === ROLLEN.MA && daten !== null) {
    return personenOptionen(daten);
  }
  return [];
}

/**
 * Sorgt dafür, dass die Identität zur Rolle passt. Ist sie ungültig, wird die
 * erste mögliche gewählt (z. B. nach dem Wechsel von KV zu TL).
 * @param {object|null} daten
 * @param {{rolle: string, identitaet: string}} sitzung
 * @returns {{rolle: string, identitaet: string}} neue Sitzung
 */
export function normalisiereSitzung(daten, sitzung) {
  const optionen = identitaetsOptionen(daten, sitzung.rolle);
  if (optionen.length === 0) {
    return { rolle: sitzung.rolle, identitaet: "" };
  }
  const gueltig = optionen.some((option) => option.wert === sitzung.identitaet);
  return { rolle: sitzung.rolle, identitaet: gueltig ? sitzung.identitaet : optionen[0].wert };
}

/**
 * Beschriftung der zweiten Auswahl in der Kopfzeile.
 * @param {string} rolle
 * @returns {string}
 */
export function identitaetsBeschriftung(rolle) {
  return rolle === ROLLEN.TL ? "Abteilung" : "Person";
}

/**
 * Satz, der beschreibt, wessen Ansicht gerade gezeigt wird.
 * @param {{rolle: string, identitaet: string}} sitzung
 * @returns {string}
 */
export function beschreibeSitzung(sitzung) {
  if (sitzung.rolle === ROLLEN.TL) {
    return `${ROLLEN_TEXT[sitzung.rolle]}, Abteilung ${sitzung.identitaet}`;
  }
  if (sitzung.rolle === ROLLEN.MA) {
    return `${ROLLEN_TEXT[sitzung.rolle]}, ${sitzung.identitaet}`;
  }
  return ROLLEN_TEXT[sitzung.rolle];
}
