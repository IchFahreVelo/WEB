// Prozesslogik: Statusautomat, Rollenrechte, Frist und Ampel, Erfassen/Bearbeiten/Löschen.
// NUR Fachlogik: kein DOM, kein localStorage, kein fetch. Die aktuelle Zeit kommt als
// Parameter "jetzt" (Date). Jede Änderung liefert ein NEUES Datenobjekt (Spread),
// das Original bleibt unverändert. Entspricht dem AwarenessService aus dem PRG-Projekt.

import {
  STATUS, STATUS_LISTE, ENDZUSTAENDE, ROLLEN, UEBERGAENGE, AMPEL, AMPEL_WARNTAGE,
} from "./konstanten.js";
import { addiereTage, datumAlsText, tageZwischen, zeitpunktAlsText } from "./datum.js";

// ---------------------------------------------------------------- Suchen

/**
 * Nächste freie ID: höchste vorhandene ID plus 1.
 * @param {{id: number}[]} liste
 * @returns {number}
 */
export function naechsteId(liste) {
  const hoechsteId = liste.reduce((max, eintrag) => Math.max(max, eintrag.id), 0);
  return hoechsteId + 1;
}

/**
 * Sucht eine Kampagne über ihre ID.
 * @param {{kampagnen: object[]}} daten
 * @param {number} id
 * @returns {object|undefined}
 */
export function findeKampagne(daten, id) {
  return daten.kampagnen.find((kampagne) => kampagne.id === id);
}

/**
 * Sucht einen Versand über seine ID.
 * @param {{versaende: object[]}} daten
 * @param {number} id
 * @returns {object|undefined}
 */
export function findeVersand(daten, id) {
  return daten.versaende.find((versand) => versand.id === id);
}

/**
 * Zählt die Versände einer Kampagne.
 * @param {{versaende: object[]}} daten
 * @param {number} kampagneId
 * @returns {number}
 */
export function zaehleVersaende(daten, kampagneId) {
  return daten.versaende.filter((versand) => versand.kampagneId === kampagneId).length;
}

// ---------------------------------------------------------------- Rollen und Sicht

/**
 * Wirft einen Fehler, wenn die Rolle nicht die erwartete ist.
 * @param {string} rolle aktuelle Rolle
 * @param {string} erwartet Rolle aus ROLLEN
 * @param {string} taetigkeit z. B. "Kampagnen erfassen"
 * @throws {Error}
 */
export function pruefeRolle(rolle, erwartet, taetigkeit) {
  if (rolle !== erwartet) {
    throw new Error(`${taetigkeit} darf nur die Rolle ${erwartet}.`);
  }
}

/**
 * Darf diese Sitzung den Versand sehen? KV sieht alles, TL nur die eigene
 * Abteilung (US-06 AK1), MA nur die eigenen Versände (US-11 AK1).
 * @param {object} versand
 * @param {{rolle: string, identitaet: string}} sitzung identitaet = Abteilung (TL) bzw. E-Mail (MA)
 * @returns {boolean}
 */
export function darfVersandSehen(versand, sitzung) {
  if (sitzung.rolle === ROLLEN.KV) {
    return true;
  }
  if (sitzung.rolle === ROLLEN.TL) {
    return versand.abteilung === sitzung.identitaet;
  }
  if (sitzung.rolle === ROLLEN.MA) {
    return normalisiereEmail(versand.mitarbeiterEmail) === normalisiereEmail(sitzung.identitaet);
  }
  return false;
}

/**
 * Nur die Versände, die diese Sitzung sehen darf.
 * @param {object[]} versaende
 * @param {{rolle: string, identitaet: string}} sitzung
 * @returns {object[]}
 */
export function sichtbareVersaende(versaende, sitzung) {
  return versaende.filter((versand) => darfVersandSehen(versand, sitzung));
}

// ---------------------------------------------------------------- Statusautomat

/**
 * Ist der Status ein Endzustand (Gemeldet, SchulungAbgeschlossen)?
 * @param {string} status
 * @returns {boolean}
 */
export function istEndzustand(status) {
  return ENDZUSTAENDE.includes(status);
}

/**
 * Alle Übergänge, die eine Rolle grundsätzlich auslösen kann (für die Buttons).
 * @param {string} rolle
 * @returns {object[]} Einträge aus UEBERGAENGE
 */
export function uebergaengeDerRolle(rolle) {
  return UEBERGAENGE.filter((uebergang) => uebergang.rolle === rolle);
}

/**
 * Ist dieser Übergang im aktuellen Status des Versands erlaubt?
 * @param {object} versand
 * @param {object} uebergang Eintrag aus UEBERGAENGE
 * @returns {boolean}
 */
export function istUebergangMoeglich(versand, uebergang) {
  return versand.status === uebergang.von;
}

/**
 * Prüft einen Statuswechsel nach Zustandsdiagramm und Rolle.
 * @param {object} versand
 * @param {string} aktion Wert aus AKTIONEN
 * @param {string} rolle
 * @returns {object} der passende Eintrag aus UEBERGAENGE
 * @throws {Error} bei unbekannter Aktion, Endzustand, falschem Status oder falscher Rolle
 */
export function pruefeUebergang(versand, aktion, rolle) {
  const uebergang = UEBERGAENGE.find((eintrag) => eintrag.aktion === aktion);
  if (uebergang === undefined) {
    throw new Error("Diese Aktion gibt es nicht.");
  }
  if (istEndzustand(versand.status)) {
    throw new Error(`«${versand.status}» ist ein Endzustand. Ein weiterer Statuswechsel ist nicht erlaubt.`);
  }
  if (!istUebergangMoeglich(versand, uebergang)) {
    throw new Error(`«${uebergang.text}» ist nur im Status «${uebergang.von}» möglich. Der Versand ist im Status «${versand.status}».`);
  }
  pruefeRolle(rolle, uebergang.rolle, `«${uebergang.text}»`);
  return uebergang;
}

/**
 * Erstellt einen Eintrag für den Statusverlauf (U2.4).
 * @param {string|null} statusAlt null beim Erfassen
 * @param {string} statusNeu
 * @param {string} rolle
 * @param {Date} jetzt
 * @returns {{zeitpunkt: string, rolle: string, statusAlt: string|null, statusNeu: string}}
 */
export function erstelleVerlaufseintrag(statusAlt, statusNeu, rolle, jetzt) {
  return { zeitpunkt: zeitpunktAlsText(jetzt), rolle, statusAlt, statusNeu };
}

/**
 * Ersetzt einen Versand im Datenstand durch eine neue Version.
 * @param {{versaende: object[]}} daten
 * @param {object} neuerVersand
 * @returns {object} neuer Datenstand
 */
function ersetzeVersand(daten, neuerVersand) {
  const versaende = daten.versaende.map((versand) => (versand.id === neuerVersand.id ? neuerVersand : versand));
  return { ...daten, versaende };
}

/**
 * Führt einen Statuswechsel aus (US-03, US-07, US-10, US-12).
 * @param {object} daten aktueller Datenstand
 * @param {number} versandId
 * @param {string} aktion Wert aus AKTIONEN
 * @param {{rolle: string, identitaet: string}} sitzung
 * @param {Date} jetzt
 * @returns {object} neuer Datenstand
 * @throws {Error} wenn der Versand fehlt, nicht sichtbar ist oder der Übergang unzulässig ist
 */
export function wechsleStatus(daten, versandId, aktion, sitzung, jetzt) {
  const versand = findeVersand(daten, versandId);
  if (versand === undefined || !darfVersandSehen(versand, sitzung)) {
    throw new Error("Der Versand wurde nicht gefunden oder gehört nicht zu Ihrer Ansicht.");
  }
  const uebergang = pruefeUebergang(versand, aktion, sitzung.rolle);
  // Das Klickdatum wird nur beim Wechsel auf Geklickt gesetzt und danach nie mehr verändert (US-03 AK2).
  const klickDatum = uebergang.nach === STATUS.GEKLICKT ? datumAlsText(jetzt) : versand.klickDatum;
  const eintrag = erstelleVerlaufseintrag(versand.status, uebergang.nach, sitzung.rolle, jetzt);
  const neuerVersand = {
    ...versand,
    status: uebergang.nach,
    klickDatum,
    verlauf: [...versand.verlauf, eintrag],
  };
  return ersetzeVersand(daten, neuerVersand);
}

// ---------------------------------------------------------------- Frist und Ampel

/**
 * Schulungsfrist = Klickdatum + Fristtage der Kampagne (US-03 AK2).
 * @param {object} versand
 * @param {object} kampagne
 * @returns {string|null} Datum "yyyy-MM-dd" oder null ohne Klick
 */
export function berechneSchulungsfrist(versand, kampagne) {
  if (versand.klickDatum === null) {
    return null;
  }
  return addiereTage(versand.klickDatum, kampagne.schulungsfristTage);
}

/**
 * Ampel für eine offene Schulung (US-06 AK2): Rot = Frist überschritten,
 * Orange = Frist in höchstens 3 Tagen, Grün = mehr als 3 Tage.
 * Ohne offene Schulung (Versendet, Gemeldet, SchulungAbgeschlossen) gibt es keine Ampel.
 * @param {string|null} frist Datum "yyyy-MM-dd"
 * @param {string} heute Datum "yyyy-MM-dd"
 * @param {string} status
 * @returns {string} Wert aus AMPEL
 */
export function berechneAmpel(frist, heute, status) {
  const hatOffeneSchulung = status === STATUS.GEKLICKT || status === STATUS.SCHULUNG_ZUGEWIESEN;
  if (!hatOffeneSchulung || frist === null) {
    return AMPEL.KEINE;
  }
  const restTage = tageZwischen(heute, frist);
  if (restTage < 0) {
    return AMPEL.ROT;
  }
  if (restTage <= AMPEL_WARNTAGE) {
    return AMPEL.ORANGE;
  }
  return AMPEL.GRUEN;
}

/**
 * Ergänzt jeden Versand um Kampagne, Schulungsfrist und Ampel (Anzeigezeilen).
 * Diese Werte werden berechnet und nie gespeichert.
 * @param {object} daten
 * @param {object[]} versaende Auswahl aus daten.versaende
 * @param {Date} jetzt
 * @returns {object[]}
 */
export function erstelleAnzeigezeilen(daten, versaende, jetzt) {
  const heute = datumAlsText(jetzt);
  return versaende.map((versand) => {
    const kampagne = findeKampagne(daten, versand.kampagneId);
    const schulungsfrist = berechneSchulungsfrist(versand, kampagne);
    const ampel = berechneAmpel(schulungsfrist, heute, versand.status);
    return { ...versand, kampagne, schulungsfrist, ampel };
  });
}

// ---------------------------------------------------------------- Kampagnen

/**
 * Übernimmt nur die bekannten Felder einer Kampagne aus einer Eingabe.
 * @param {object} eingabe
 * @returns {object}
 */
function kampagnenFelder(eingabe) {
  const { bezeichnung, schwierigkeitsgrad, versanddatum, schulungsfristTage, schulungsaufwandMinuten } = eingabe;
  return { bezeichnung, schwierigkeitsgrad, versanddatum, schulungsfristTage, schulungsaufwandMinuten };
}

/**
 * Erfasst eine neue Kampagne (US-01). Die Eingabe ist bereits validiert.
 * @param {object} daten
 * @param {object} eingabe
 * @param {string} rolle
 * @returns {object} neuer Datenstand
 * @throws {Error} wenn die Rolle nicht KV ist
 */
export function erfasseKampagne(daten, eingabe, rolle) {
  pruefeRolle(rolle, ROLLEN.KV, "Kampagnen erfassen");
  const kampagne = { id: naechsteId(daten.kampagnen), ...kampagnenFelder(eingabe) };
  return { ...daten, kampagnen: [...daten.kampagnen, kampagne] };
}

/**
 * Bearbeitet eine Kampagne (US-01). Auch mit Versänden erlaubt (Entscheid F10).
 * @param {object} daten
 * @param {number} id
 * @param {object} eingabe
 * @param {string} rolle
 * @returns {object} neuer Datenstand
 * @throws {Error} wenn die Rolle nicht KV ist oder die Kampagne fehlt
 */
export function aktualisiereKampagne(daten, id, eingabe, rolle) {
  pruefeRolle(rolle, ROLLEN.KV, "Kampagnen bearbeiten");
  if (findeKampagne(daten, id) === undefined) {
    throw new Error("Die Kampagne wurde nicht gefunden.");
  }
  const kampagnen = daten.kampagnen.map((kampagne) => (kampagne.id === id ? { id, ...kampagnenFelder(eingabe) } : kampagne));
  return { ...daten, kampagnen };
}

/**
 * Löscht eine Kampagne ohne Versände (US-01 AK3).
 * @param {object} daten
 * @param {number} id
 * @param {string} rolle
 * @returns {object} neuer Datenstand
 * @throws {Error} wenn die Rolle nicht KV ist oder noch Versände zugeordnet sind (Meldung nennt die Anzahl)
 */
export function loescheKampagne(daten, id, rolle) {
  pruefeRolle(rolle, ROLLEN.KV, "Kampagnen löschen");
  const anzahl = zaehleVersaende(daten, id);
  if (anzahl > 0) {
    const wort = anzahl === 1 ? "Versand ist" : "Versände sind";
    throw new Error(`Die Kampagne kann nicht gelöscht werden: ${anzahl} ${wort} ihr zugeordnet.`);
  }
  return { ...daten, kampagnen: daten.kampagnen.filter((kampagne) => kampagne.id !== id) };
}

// ---------------------------------------------------------------- Versände

/**
 * Vereinheitlicht eine E-Mail für Vergleiche (ohne Leerzeichen, klein geschrieben).
 * @param {string} email
 * @returns {string}
 */
export function normalisiereEmail(email) {
  return String(email ?? "").trim().toLowerCase();
}

/**
 * Gibt es diese E-Mail in der Kampagne schon (US-02 AK3)?
 * @param {object[]} versaende
 * @param {number} kampagneId
 * @param {string} email
 * @param {number|null} ausserId ID, die beim Bearbeiten ignoriert wird
 * @returns {boolean}
 */
export function istEmailDoppelt(versaende, kampagneId, email, ausserId) {
  const gesucht = normalisiereEmail(email);
  return versaende.some((versand) => versand.kampagneId === kampagneId
    && versand.id !== ausserId
    && normalisiereEmail(versand.mitarbeiterEmail) === gesucht);
}

/**
 * Darf der Versand bearbeitet oder gelöscht werden? Nur KV und nur im Status
 * «Versendet» (Entscheid F5), danach ist der Versand Teil des Prozesses.
 * @param {object} versand
 * @param {string} rolle
 * @returns {boolean}
 */
export function darfVersandAendern(versand, rolle) {
  return rolle === ROLLEN.KV && versand.status === STATUS.VERSENDET;
}

/**
 * Prüft die Regeln, die auch nach der Formularvalidierung gelten müssen.
 * @param {object} daten
 * @param {object} eingabe
 * @param {number|null} ausserId
 * @throws {Error} wenn die Kampagne fehlt oder die E-Mail doppelt ist
 */
function pruefeVersandEingabe(daten, eingabe, ausserId) {
  if (findeKampagne(daten, eingabe.kampagneId) === undefined) {
    throw new Error("Die gewählte Kampagne gibt es nicht.");
  }
  if (istEmailDoppelt(daten.versaende, eingabe.kampagneId, eingabe.mitarbeiterEmail, ausserId)) {
    throw new Error("Diese E-Mail-Adresse ist in dieser Kampagne bereits erfasst.");
  }
}

/**
 * Erfasst einen Versand (US-02). Ein neuer Versand startet immer im Status
 * «Versendet», der erste Verlaufseintrag stammt von der KV (Entscheid F7).
 * @param {object} daten
 * @param {{kampagneId: number, mitarbeiterName: string, mitarbeiterEmail: string, abteilung: string}} eingabe
 * @param {string} rolle
 * @param {Date} jetzt
 * @returns {object} neuer Datenstand
 * @throws {Error} bei falscher Rolle, fehlender Kampagne oder doppelter E-Mail
 */
export function erfasseVersand(daten, eingabe, rolle, jetzt) {
  pruefeRolle(rolle, ROLLEN.KV, "Versände erfassen");
  pruefeVersandEingabe(daten, eingabe, null);
  const versand = {
    id: naechsteId(daten.versaende),
    kampagneId: eingabe.kampagneId,
    mitarbeiterName: eingabe.mitarbeiterName.trim(),
    mitarbeiterEmail: eingabe.mitarbeiterEmail.trim(),
    abteilung: eingabe.abteilung,
    status: STATUS.VERSENDET,
    klickDatum: null,
    verlauf: [erstelleVerlaufseintrag(null, STATUS.VERSENDET, rolle, jetzt)],
  };
  return { ...daten, versaende: [...daten.versaende, versand] };
}

/**
 * Bearbeitet einen Versand, nur KV und nur im Status «Versendet».
 * @param {object} daten
 * @param {number} id
 * @param {object} eingabe gleiche Felder wie bei erfasseVersand
 * @param {string} rolle
 * @returns {object} neuer Datenstand
 * @throws {Error} wenn der Versand fehlt, nicht mehr änderbar ist oder die E-Mail doppelt ist
 */
export function aktualisiereVersand(daten, id, eingabe, rolle) {
  const versand = findeVersand(daten, id);
  if (versand === undefined) {
    throw new Error("Der Versand wurde nicht gefunden.");
  }
  if (!darfVersandAendern(versand, rolle)) {
    throw new Error(`Nur die Rolle ${ROLLEN.KV} kann Versände im Status «${STATUS.VERSENDET}» bearbeiten.`);
  }
  pruefeVersandEingabe(daten, eingabe, id);
  const neuerVersand = {
    ...versand,
    kampagneId: eingabe.kampagneId,
    mitarbeiterName: eingabe.mitarbeiterName.trim(),
    mitarbeiterEmail: eingabe.mitarbeiterEmail.trim(),
    abteilung: eingabe.abteilung,
  };
  return ersetzeVersand(daten, neuerVersand);
}

/**
 * Löscht einen Versand, nur KV und nur im Status «Versendet».
 * @param {object} daten
 * @param {number} id
 * @param {string} rolle
 * @returns {object} neuer Datenstand
 * @throws {Error} wenn der Versand fehlt oder nicht mehr gelöscht werden darf
 */
export function loescheVersand(daten, id, rolle) {
  const versand = findeVersand(daten, id);
  if (versand === undefined) {
    throw new Error("Der Versand wurde nicht gefunden.");
  }
  if (!darfVersandAendern(versand, rolle)) {
    throw new Error(`Nur die Rolle ${ROLLEN.KV} kann Versände im Status «${STATUS.VERSENDET}» löschen.`);
  }
  return { ...daten, versaende: daten.versaende.filter((eintrag) => eintrag.id !== id) };
}

// ---------------------------------------------------------------- Prüfung des Datenstands

/**
 * Prüft, ob gespeicherte Daten zusammenpassen: jeder Versand gehört zu einer
 * vorhandenen Kampagne, hat einen gültigen Status und einen Verlauf. So stürzt
 * die Anzeige nicht ab, wenn jemand den Browser-Speicher von Hand verändert (U4.5).
 * @param {{kampagnen: object[], versaende: object[]}} daten
 * @throws {Error} mit verständlicher Meldung, wenn etwas nicht passt
 */
export function pruefeDatenstand(daten) {
  const fehlerhaft = daten.versaende.find((versand) => findeKampagne(daten, versand.kampagneId) === undefined
    || !STATUS_LISTE.includes(versand.status)
    || !Array.isArray(versand.verlauf));
  if (fehlerhaft !== undefined) {
    throw new Error(`Die gespeicherten Daten passen nicht zusammen (Versand ${fehlerhaft.id}). Bitte «Testdaten neu laden» wählen.`);
  }
}

// ---------------------------------------------------------------- Testdaten

/**
 * Rechnet die relativen Tage der Testdaten in echte Daten um (Entscheid F8),
 * damit die Ampel bei jedem Start alle Farben zeigt.
 * @param {{kampagnen: object[], versaende: object[]}} roh Inhalt von testdaten.json
 * @param {Date} jetzt
 * @returns {{kampagnen: object[], versaende: object[]}}
 */
export function wandleTestdatenUm(roh, jetzt) {
  const heute = datumAlsText(jetzt);
  const kampagnen = roh.kampagnen.map((kampagne) => wandleKampagneUm(kampagne, heute));
  const versaende = roh.versaende.map((versand) => wandleVersandUm(versand, heute));
  return { kampagnen, versaende };
}

/**
 * Testdaten: versandVorTagen → versanddatum.
 * @param {object} kampagne
 * @param {string} heute
 * @returns {object}
 */
function wandleKampagneUm(kampagne, heute) {
  const { versandVorTagen, ...rest } = kampagne;
  return { ...rest, versanddatum: addiereTage(heute, -versandVorTagen) };
}

/**
 * Testdaten: klickVorTagen → klickDatum, Verlauf mit echten Zeitpunkten.
 * @param {object} versand
 * @param {string} heute
 * @returns {object}
 */
function wandleVersandUm(versand, heute) {
  const { klickVorTagen, verlauf, ...rest } = versand;
  const klickDatum = klickVorTagen === null ? null : addiereTage(heute, -klickVorTagen);
  const neuerVerlauf = verlauf.map((eintrag) => wandleVerlaufseintragUm(eintrag, heute));
  return { ...rest, klickDatum, verlauf: neuerVerlauf };
}

/**
 * Testdaten: vorTagen + uhrzeit → zeitpunkt "yyyy-MM-ddTHH:mm".
 * @param {object} eintrag
 * @param {string} heute
 * @returns {object}
 */
function wandleVerlaufseintragUm(eintrag, heute) {
  const { vorTagen, uhrzeit, ...rest } = eintrag;
  return { ...rest, zeitpunkt: `${addiereTage(heute, -vorTagen)}T${uhrzeit}` };
}
