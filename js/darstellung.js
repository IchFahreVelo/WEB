// Darstellung: NUR DOM-Ausgabe. Keine Fachregeln, kein Speicher, kein fetch.
// Muster aus dem Unterricht: Container leeren (replaceChildren), pro Datensatz
// createElement, Werte nur mit textContent (nie HTML-Text einsetzen, G4.5), appendChild.

import { STATUS, STATUS_KLASSE, AMPEL_KLASSE } from "./konstanten.js";
import { formatiereZeitpunkt } from "./datum.js";

const MELDUNGS_KLASSEN = ["meldung--erfolg", "meldung--fehler", "meldung--warnung"];

// ---------------------------------------------------------------- Allgemein

/**
 * Blendet ein Element ein oder aus (über das hidden-Attribut, nicht über style).
 * @param {HTMLElement} element
 * @param {boolean} sichtbar
 */
export function setzeSichtbar(element, sichtbar) {
  element.hidden = !sichtbar;
}

/**
 * Zeigt eine Rückmeldung in der Meldungszone (role="status", G5.5).
 * @param {HTMLElement} element
 * @param {string} text
 * @param {"erfolg"|"fehler"|"warnung"|"info"} art
 */
export function zeigeMeldung(element, text, art) {
  element.classList.remove(...MELDUNGS_KLASSEN);
  if (art !== "info") {
    element.classList.add(`meldung--${art}`);
  }
  element.textContent = text;
}

/**
 * Leert die Meldungszone (leere Meldungen blendet das CSS aus).
 * @param {HTMLElement} element
 */
export function leereMeldung(element) {
  element.textContent = "";
}

/**
 * Füllt eine Auswahlliste neu. Die erste Option (z. B. «Alle Status») kann bleiben.
 * @param {HTMLSelectElement} select
 * @param {{wert: string, text: string}[]} optionen
 * @param {boolean} ersteBehalten
 */
export function fuelleAuswahl(select, optionen, ersteBehalten) {
  const erste = ersteBehalten ? select.options[0] : null;
  select.replaceChildren();
  if (erste !== null) {
    select.appendChild(erste);
  }
  for (const option of optionen) {
    const element = document.createElement("option");
    element.value = option.wert;
    element.textContent = option.text;
    select.appendChild(element);
  }
}

/**
 * Blendet alle Elemente mit data-nur-rolle aus, die nicht zur Rolle passen
 * (z. B. Navigation zu Kampagnen nur für KV).
 * @param {string} rolle
 */
export function zeigeNurFuerRolle(rolle) {
  for (const element of document.querySelectorAll("[data-nur-rolle]")) {
    setzeSichtbar(element, element.dataset.nurRolle === rolle);
  }
}

/**
 * Fragt mit einem <dialog> nach einer Bestätigung (Tastatur: Tab, Enter, Escape).
 * @param {HTMLDialogElement} dialog enthält ein form method="dialog" mit Buttons value="ja"/"nein"
 * @param {string} text Frage im Dialog
 * @returns {Promise<boolean>} true bei «ja»
 */
export function bestaetige(dialog, text) {
  dialog.querySelector("p").textContent = text;
  dialog.returnValue = "nein";
  dialog.showModal();
  return new Promise((resolve) => {
    dialog.addEventListener("close", () => resolve(dialog.returnValue === "ja"), { once: true });
  });
}

/**
 * Bietet einen Text als Datei zum Herunterladen an (CSV-Export).
 * @param {string} text
 * @param {string} dateiname
 */
export function bieteDownloadAn(text, dateiname) {
  // ﻿ am Anfang, damit Excel die Umlaute richtig liest.
  const datei = new Blob(["﻿", text], { type: "text/csv;charset=utf-8" });
  const adresse = URL.createObjectURL(datei);
  const link = document.createElement("a");
  link.href = adresse;
  link.download = dateiname;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(adresse);
}

/**
 * Zeigt die Sitzung in der Kopfzeile: Rolle, zweite Auswahl (Abteilung oder Person)
 * und die Navigation passend zur Rolle.
 * @param {{rolle: HTMLSelectElement, identitaet: HTMLSelectElement, identitaetFeld: HTMLElement, identitaetLabel: HTMLElement}} kopf
 * @param {{rolle: string, identitaet: string}} sitzung
 * @param {{wert: string, text: string}[]} optionen leer bei KV
 * @param {string} beschriftung «Abteilung» oder «Person»
 */
export function renderKopfzeile(kopf, sitzung, optionen, beschriftung) {
  kopf.rolle.value = sitzung.rolle;
  kopf.identitaetLabel.textContent = beschriftung;
  fuelleAuswahl(kopf.identitaet, optionen, false);
  kopf.identitaet.value = sitzung.identitaet;
  setzeSichtbar(kopf.identitaetFeld, optionen.length > 0);
  zeigeNurFuerRolle(sitzung.rolle);
}

// ---------------------------------------------------------------- Bausteine

/**
 * Status-Badge mit Text und Farbe (Status nie nur über Farbe).
 * @param {string} status
 * @returns {HTMLSpanElement}
 */
export function erstelleBadge(status) {
  const badge = document.createElement("span");
  badge.classList.add("badge", STATUS_KLASSE[status]);
  badge.textContent = status;
  return badge;
}

/**
 * Ampel als farbiger Punkt mit Text.
 * @param {string} ampel Wert aus AMPEL
 * @returns {HTMLSpanElement}
 */
export function erstelleAmpel(ampel) {
  const element = document.createElement("span");
  element.classList.add("ampel", AMPEL_KLASSE[ampel]);
  element.textContent = ampel;
  return element;
}

/**
 * Tabellenzelle mit Spaltenname für die Kartenansicht auf dem Handy.
 * @param {string} spalte Spaltenname (erscheint auf dem Handy vor dem Wert)
 * @param {string|Node} inhalt Text oder fertiges Element
 * @returns {HTMLTableCellElement}
 */
export function erstelleZelle(spalte, inhalt) {
  const zelle = document.createElement("td");
  zelle.dataset.label = spalte;
  if (inhalt instanceof Node) {
    zelle.appendChild(inhalt);
  } else {
    zelle.textContent = inhalt ?? "–";
  }
  return zelle;
}

/**
 * Link zur Detailansicht eines Versands, mit eindeutigem Namen für Screenreader.
 * @param {object} zeile
 * @returns {HTMLAnchorElement}
 */
export function erstelleDetailLink(zeile) {
  const link = document.createElement("a");
  link.href = `./detail.html?id=${zeile.id}`;
  link.textContent = "Details";
  link.setAttribute("aria-label", `Details zum Versand an ${zeile.mitarbeiterName}, ${zeile.kampagne.bezeichnung}`);
  return link;
}

/**
 * Name mit E-Mail darunter.
 * @param {object} zeile
 * @returns {HTMLSpanElement}
 */
function erstellePerson(zeile) {
  const person = document.createElement("span");
  person.classList.add("person");
  const name = document.createElement("strong");
  name.textContent = zeile.mitarbeiterName;
  const email = document.createElement("span");
  email.classList.add("person__email");
  email.textContent = zeile.mitarbeiterEmail;
  person.append(name, email);
  return person;
}

/**
 * Button mit Text, CSS-Klassen und Klick-Handler.
 * @param {string} text sichtbarer Text
 * @param {string[]} klassen z. B. ["button", "button--sekundaer"]
 * @param {() => void} beiKlick
 * @param {string} [beschriftung] genauer Name für Screenreader
 * @returns {HTMLButtonElement}
 */
export function erstelleButton(text, klassen, beiKlick, beschriftung) {
  const button = document.createElement("button");
  button.type = "button";
  button.classList.add(...klassen);
  button.textContent = text;
  if (beschriftung !== undefined) {
    button.setAttribute("aria-label", beschriftung);
  }
  button.addEventListener("click", beiKlick);
  return button;
}

// ---------------------------------------------------------------- Formularfehler

/**
 * Zeigt Fehler direkt beim Feld (U4.2): Text unter dem Feld, aria-invalid,
 * Fokus aufs erste fehlerhafte Feld. Der Fehlertext steht in #fehler-<feldname>.
 * @param {HTMLFormElement} formular
 * @param {Object<string, string>} fehler Meldung pro Feldname
 */
export function zeigeFeldfehler(formular, fehler) {
  leereFeldfehler(formular);
  let erstesFeld = null;
  for (const feld of formular.elements) {
    const meldung = fehler[feld.name];
    if (meldung === undefined) {
      continue;
    }
    feld.setAttribute("aria-invalid", "true");
    formular.querySelector(`#fehler-${feld.name}`).textContent = meldung;
    if (erstesFeld === null) {
      erstesFeld = feld;
    }
  }
  if (erstesFeld !== null) {
    erstesFeld.focus();
  }
}

/**
 * Entfernt alle Fehlermeldungen eines Formulars.
 * @param {HTMLFormElement} formular
 */
export function leereFeldfehler(formular) {
  for (const feld of formular.elements) {
    feld.removeAttribute("aria-invalid");
  }
  for (const text of formular.querySelectorAll(".feld__fehler")) {
    text.textContent = "";
  }
}

// ---------------------------------------------------------------- Render-Funktionen

/**
 * Zeichnet die Kampagnenliste mit Kennzahlen und Buttons (US-01, US-04).
 * @param {HTMLTableSectionElement} tbody
 * @param {{kampagne: object, kennzahlen: object}[]} eintraege
 * @param {{beiBearbeiten: (kampagne: object) => void, beiLoeschen: (kampagne: object) => void}} aktionen
 */
export function renderKampagnenliste(tbody, eintraege, aktionen) {
  tbody.replaceChildren();
  for (const { kampagne, kennzahlen } of eintraege) {
    const tr = document.createElement("tr");
    tr.append(
      erstelleZelle("Kampagne", kampagne.bezeichnung),
      erstelleZelle("Grad", kampagne.schwierigkeitsgrad),
      erstelleZelle("Versanddatum", kampagne.versanddatum),
      erstelleZelle("Frist", `${kampagne.schulungsfristTage} Tage`),
      erstelleZelle(STATUS.VERSENDET, String(kennzahlen.versendet)),
      erstelleZelle(STATUS.GEKLICKT, String(kennzahlen.geklickt)),
      erstelleZelle("Klickquote", kennzahlen.klickquoteText),
      erstelleZelle(STATUS.GEMELDET, String(kennzahlen.gemeldet)),
      erstelleZelle("Offene Schulungen", String(kennzahlen.offeneSchulungen)),
      erstelleZelle("Aufwand", kennzahlen.aufwandText),
      erstelleZelle("Aktionen", erstelleKampagnenButtons(kampagne, aktionen)),
    );
    tbody.appendChild(tr);
  }
}

/**
 * Buttons «Bearbeiten» und «Löschen» für eine Kampagne.
 * @param {object} kampagne
 * @param {{beiBearbeiten: Function, beiLoeschen: Function}} aktionen
 * @returns {HTMLDivElement}
 */
function erstelleKampagnenButtons(kampagne, aktionen) {
  const leiste = document.createElement("div");
  leiste.classList.add("buttonleiste");
  leiste.append(
    erstelleButton("Bearbeiten", ["button", "button--sekundaer", "button--klein"],
      () => aktionen.beiBearbeiten(kampagne), `Kampagne ${kampagne.bezeichnung} bearbeiten`),
    erstelleButton("Löschen", ["button", "button--gefahr", "button--klein"],
      () => aktionen.beiLoeschen(kampagne), `Kampagne ${kampagne.bezeichnung} löschen`),
  );
  return leiste;
}

/**
 * Zeichnet die Versandliste (Tabelle, auf dem Handy Karten).
 * @param {HTMLTableSectionElement} tbody
 * @param {object[]} zeilen Anzeigezeilen
 */
export function renderVersandliste(tbody, zeilen) {
  tbody.replaceChildren();
  for (const zeile of zeilen) {
    const tr = document.createElement("tr");
    tr.append(
      erstelleZelle("Person", erstellePerson(zeile)),
      erstelleZelle("Abteilung", zeile.abteilung),
      erstelleZelle("Kampagne", zeile.kampagne.bezeichnung),
      erstelleZelle("Status", erstelleBadge(zeile.status)),
      erstelleZelle("Klickdatum", zeile.klickDatum),
      erstelleZelle("Schulungsfrist", zeile.schulungsfrist),
      erstelleZelle("Ampel", erstelleAmpel(zeile.ampel)),
      erstelleZelle("Aktion", erstelleDetailLink(zeile)),
    );
    tbody.appendChild(tr);
  }
}

/**
 * Zeichnet die zugewiesenen Schulungen einer Person (US-11 AK2).
 * @param {HTMLTableSectionElement} tbody
 * @param {object[]} zeilen
 */
export function renderSchulungen(tbody, zeilen) {
  tbody.replaceChildren();
  for (const zeile of zeilen) {
    const tr = document.createElement("tr");
    tr.append(
      erstelleZelle("Kampagne", zeile.kampagne.bezeichnung),
      erstelleZelle("Klickdatum", zeile.klickDatum),
      erstelleZelle("Frist", zeile.schulungsfrist),
      erstelleZelle("Status", erstelleBadge(zeile.status)),
      erstelleZelle("Aktion", erstelleDetailLink(zeile)),
    );
    tbody.appendChild(tr);
  }
}

/**
 * Zeichnet Kennzahlen als Kacheln in eine Definitionsliste.
 * @param {HTMLDListElement} liste
 * @param {{titel: string, wert: string}[]} kacheln
 */
export function renderKennzahlen(liste, kacheln) {
  liste.replaceChildren();
  for (const kachel of kacheln) {
    const gruppe = document.createElement("div");
    gruppe.classList.add("kachel");
    const titel = document.createElement("dt");
    titel.classList.add("kachel__titel");
    titel.textContent = kachel.titel;
    const wert = document.createElement("dd");
    wert.classList.add("kachel__wert");
    wert.textContent = kachel.wert;
    gruppe.append(titel, wert);
    liste.appendChild(gruppe);
  }
}

/**
 * Link, der wie ein Button aussieht (z. B. «Bearbeiten» → andere Seite).
 * @param {string} text
 * @param {string} adresse
 * @returns {HTMLAnchorElement}
 */
export function erstelleButtonLink(text, adresse) {
  const link = document.createElement("a");
  link.classList.add("button", "button--sekundaer");
  link.href = adresse;
  link.textContent = text;
  return link;
}

/**
 * Zeichnet Angaben als Definitionsliste (Begriff und Wert).
 * @param {HTMLDListElement} liste
 * @param {{titel: string, wert: string|Node}[]} angaben
 */
export function renderAngaben(liste, angaben) {
  liste.replaceChildren();
  for (const angabe of angaben) {
    const begriff = document.createElement("dt");
    begriff.textContent = angabe.titel;
    const wert = document.createElement("dd");
    if (angabe.wert instanceof Node) {
      wert.appendChild(angabe.wert);
    } else {
      wert.textContent = angabe.wert ?? "–";
    }
    liste.append(begriff, wert);
  }
}

/**
 * Setzt die fertigen Buttons und Links in die Aktionsleiste.
 * @param {HTMLElement} leiste
 * @param {HTMLElement[]} elemente
 */
export function renderAktionen(leiste, elemente) {
  leiste.replaceChildren(...elemente);
}

/**
 * Zeichnet den Statusverlauf als Liste (U2.4, US-13).
 * @param {HTMLOListElement} liste
 * @param {{zeitpunkt: string, rolle: string, statusAlt: string|null, statusNeu: string}[]} verlauf
 */
export function renderVerlauf(liste, verlauf) {
  liste.replaceChildren();
  for (const eintrag of verlauf) {
    const li = document.createElement("li");
    li.classList.add("verlauf__eintrag");
    const zeit = document.createElement("span");
    zeit.classList.add("verlauf__zeit");
    zeit.textContent = `${formatiereZeitpunkt(eintrag.zeitpunkt)} · Rolle ${eintrag.rolle}`;
    const wechsel = document.createElement("span");
    const vorher = eintrag.statusAlt === null ? "Erfasst" : eintrag.statusAlt;
    wechsel.textContent = `${vorher} → ${eintrag.statusNeu}`;
    li.append(zeit, wechsel);
    liste.appendChild(li);
  }
}
