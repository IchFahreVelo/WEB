// Alle festen Werte der Anwendung an einer Stelle (U5.3).
// Status-Texte, Rollen und Übergänge stehen nur hier, nirgends sonst im JavaScript.

/** Die fünf Status eines Versands, gleiche Begriffe wie im UML-Zustandsdiagramm. */
export const STATUS = Object.freeze({
  VERSENDET: "Versendet",
  GEKLICKT: "Geklickt",
  GEMELDET: "Gemeldet",
  SCHULUNG_ZUGEWIESEN: "SchulungZugewiesen",
  SCHULUNG_ABGESCHLOSSEN: "SchulungAbgeschlossen",
});

/** Reihenfolge für Auswahllisten und Auswertungen. */
export const STATUS_LISTE = Object.freeze([
  STATUS.VERSENDET,
  STATUS.GEKLICKT,
  STATUS.GEMELDET,
  STATUS.SCHULUNG_ZUGEWIESEN,
  STATUS.SCHULUNG_ABGESCHLOSSEN,
]);

/** Endzustände: danach ist kein Statuswechsel mehr möglich. */
export const ENDZUSTAENDE = Object.freeze([STATUS.GEMELDET, STATUS.SCHULUNG_ABGESCHLOSSEN]);

/** CSS-Klasse des Badges pro Status. */
export const STATUS_KLASSE = Object.freeze({
  [STATUS.VERSENDET]: "badge--versendet",
  [STATUS.GEKLICKT]: "badge--geklickt",
  [STATUS.GEMELDET]: "badge--gemeldet",
  [STATUS.SCHULUNG_ZUGEWIESEN]: "badge--zugewiesen",
  [STATUS.SCHULUNG_ABGESCHLOSSEN]: "badge--abgeschlossen",
});

/** Die drei Rollen. Der Rollenwechsel wird in der Kopfzeile simuliert. */
export const ROLLEN = Object.freeze({
  KV: "KV",
  TL: "TL",
  MA: "MA",
});

/** Ausgeschriebene Rollennamen für die Anzeige. */
export const ROLLEN_TEXT = Object.freeze({
  [ROLLEN.KV]: "Kampagnenverantwortliche (KV)",
  [ROLLEN.TL]: "Teamleitung (TL)",
  [ROLLEN.MA]: "Mitarbeitende (MA)",
});

/** Schlüssel der vier Statusaktionen. */
export const AKTIONEN = Object.freeze({
  KLICK_ERFASSEN: "klickErfassen",
  MAIL_MELDEN: "mailMelden",
  SCHULUNG_ZUWEISEN: "schulungZuweisen",
  SCHULUNG_ABSCHLIESSEN: "schulungAbschliessen",
});

/**
 * Die vier zulässigen Übergänge gemäss Zustandsdiagramm.
 * Jeder Übergang gehört zu genau einer Rolle. Alles andere ist unzulässig.
 */
export const UEBERGAENGE = Object.freeze([
  {
    aktion: AKTIONEN.KLICK_ERFASSEN,
    von: STATUS.VERSENDET,
    nach: STATUS.GEKLICKT,
    rolle: ROLLEN.KV,
    text: "Klick erfassen",
    bestaetigung: "Der Klick wurde erfasst. Die Schulungsfrist läuft ab heute.",
  },
  {
    aktion: AKTIONEN.MAIL_MELDEN,
    von: STATUS.VERSENDET,
    nach: STATUS.GEMELDET,
    rolle: ROLLEN.MA,
    text: "Verdächtige Mail melden",
    bestaetigung: "Danke, Ihre Meldung wurde erfasst",
  },
  {
    aktion: AKTIONEN.SCHULUNG_ZUWEISEN,
    von: STATUS.GEKLICKT,
    nach: STATUS.SCHULUNG_ZUGEWIESEN,
    rolle: ROLLEN.TL,
    text: "Schulung zuweisen",
    bestaetigung: "Die Schulung wurde zugewiesen.",
  },
  {
    aktion: AKTIONEN.SCHULUNG_ABSCHLIESSEN,
    von: STATUS.SCHULUNG_ZUGEWIESEN,
    nach: STATUS.SCHULUNG_ABGESCHLOSSEN,
    rolle: ROLLEN.MA,
    text: "Schulung abschliessen",
    bestaetigung: "Die Schulung ist als abgeschlossen bestätigt.",
  },
]);

/** Werte der Ampel für offene Schulungen. */
export const AMPEL = Object.freeze({
  KEINE: "-",
  ROT: "Rot",
  ORANGE: "Orange",
  GRUEN: "Grün",
});

/** Reihenfolge der Ampelwerte für die Filterauswahl. */
export const AMPEL_LISTE = Object.freeze([AMPEL.ROT, AMPEL.ORANGE, AMPEL.GRUEN, AMPEL.KEINE]);

/** CSS-Klasse pro Ampelwert. */
export const AMPEL_KLASSE = Object.freeze({
  [AMPEL.KEINE]: "ampel--keine",
  [AMPEL.ROT]: "ampel--rot",
  [AMPEL.ORANGE]: "ampel--orange",
  [AMPEL.GRUEN]: "ampel--gruen",
});

/** Orange, wenn die Frist in höchstens so vielen Tagen abläuft (US-06 AK2). */
export const AMPEL_WARNTAGE = 3;

/** Auswahl für den Schwierigkeitsgrad einer Kampagne (US-01 AK1). */
export const SCHWIERIGKEITSGRADE = Object.freeze(["Leicht", "Mittel", "Schwer"]);

/** Feste Liste der Abteilungen (Pflichtauswahl beim Versand, Entscheid F6). */
export const ABTEILUNGEN = Object.freeze([
  "Buchhaltung",
  "Einkauf",
  "Hausdienst",
  "Informatik",
  "Lehrpersonen",
  "Personal",
  "Schulleitung",
  "Sekretariat",
  "Verkauf",
]);

/** Schlüssel im Browser-Speicher. */
export const STORAGE_KEYS = Object.freeze({
  DATEN: "awareness-daten",
  ROLLE: "awareness-rolle",
  IDENTITAET: "awareness-identitaet",
});

/** Relativer Pfad zu den Testdaten, funktioniert unter jedem lokalen Webserver. */
export const TESTDATEN_URL = "./data/testdaten.json";
