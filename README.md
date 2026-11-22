# Awareness Web

Webanwendung für Phishing-Awareness-Kampagnen. Projekt im Modul WEB I (gibb HF Informatik),
umgesetzt nach der eigenen Spezifikation aus DTR II.

## 1. Projekt

| | |
|---|---|
| Projektname | Awareness Web |
| Gruppenname | keiner |
| Mitglieder | Luca Aeschlimann, Elija Koch |

**Geschäftsprozess.** Die IT-Security versendet simulierte Phishing-Mails an Mitarbeitende. Die
Kampagnenverantwortliche (KV) erfasst dafür Kampagnen und die einzelnen Versände. Wer die Mail meldet,
hat richtig reagiert. Wer auf den Link klickt, wird von der KV erfasst und erhält von der Teamleitung (TL)
eine Nachschulung mit Frist, die die Mitarbeitende (MA) danach abschliesst. Eine Ampel zeigt der TL, ob
die Schulungsfristen in ihrer Abteilung eingehalten werden, und jede Statusänderung wird mit Zeitpunkt
und Rolle protokolliert.

Die Spezifikation aus DTR II liegt in [`docs/`](docs/):
[User Stories, Akzeptanzkriterien und UML-Diagramme (inkl. Zustandsdiagramm)](docs/user-stories-und-uml.pdf),
[Change Canvas](docs/change-canvas.pdf) und der [Umsetzungsplan](docs/umsetzungsplan.md) mit der
Zuordnung jeder User Story und jedes Akzeptanzkriteriums zu Seite und Test.

## 2. Start

Die Anwendung braucht nur einen einfachen lokalen Webserver, weil `fetch` nicht über `file://`
funktioniert. Ein Doppelklick auf `index.html` reicht darum **nicht**.

1. Repository klonen oder als ZIP herunterladen und entpacken.
2. Im Projektordner **eine** der folgenden Varianten starten:
   - **VS Code:** Erweiterung «Live Server» installieren, `index.html` öffnen, unten rechts «Go Live».
   - **Python 3:** `python -m http.server 8000` und danach `http://localhost:8000` öffnen.
   - **Node.js:** `npx serve .` und danach die angezeigte Adresse öffnen.
3. In aktuellem Chrome oder Firefox die Startseite `index.html` öffnen.

Beim ersten Start werden die Testdaten automatisch mit `fetch` aus
[`data/testdaten.json`](data/testdaten.json) geladen und im Browser gespeichert (`localStorage`).

**Rollen wechseln (ohne Anmeldung).** Oben rechts in der Kopfzeile:

| Auswahl «Rolle» | zweite Auswahl | sieht und darf |
|---|---|---|
| Kampagnenverantwortliche (KV) | – | alle Kampagnen und Versände, Kampagnen und Versände erfassen/bearbeiten/löschen, Klick erfassen, Kennzahlen |
| Teamleitung (TL) | «Abteilung», z. B. Buchhaltung | nur Versände der Abteilung mit Ampel, Schulung zuweisen, CSV der überfälligen Schulungen |
| Mitarbeitende (MA) | «Person», z. B. Gina Roth | nur eigene Versände und Schulungen, Mail melden, Schulung abschliessen |

Die gewählte Rolle bleibt nach dem Neuladen und auf allen Seiten erhalten.

**Testdaten neu laden.** Der Button «Testdaten neu laden» unten in der Fusszeile setzt nach einer
Bestätigung alle Daten auf den Stand von `data/testdaten.json` zurück (A14). Die Testdaten umfassen
4 Kampagnen und 15 Versände in allen fünf Status. Alle Daten stehen dort relativ zu heute (z. B.
`"klickVorTagen": 5`) und werden beim Laden umgerechnet, damit die Ampel immer Rot, Orange und Grün zeigt.
Die Abteilung «Personal» und die Kampagne «Neue Homeoffice-Regelung» sind absichtlich ohne Versände,
damit sich Leerzustand, 0.0 % Klickquote und Löschen zeigen lassen.

**Vorschlag für einen Durchlauf.** Als KV in der Übersicht «Details» bei Anna Meier → «Klick erfassen».
Rolle TL, Abteilung Sekretariat → «Schulung zuweisen». Rolle MA, Person Anna Meier → «Schulung abschliessen».
Der Verlauf unten auf der Detailseite zeigt jeden Schritt mit Zeitpunkt und Rolle.

## 3. Technik

| Bereich | Einsatz |
|---|---|
| Sprachen | HTML, CSS, JavaScript (ES-Module mit `import`/`export`) |
| Frameworks, Bibliotheken | keine (kein JS- oder CSS-Framework, kein Build-Tool, keine CDN-Einbindung) |
| Schrift, Icons | Systemschriften, ein eigenes Inline-SVG-Logo |
| Backend, Datenbank | keines. Daten im Browser mit `localStorage`, Testdaten mit `fetch` aus einer JSON-Datei |
| Browser | aktuelles Chrome oder Firefox |
| Tests (Bonus) | eingebauter Test-Runner von Node.js (`node --test`), keine npm-Pakete; für den Start der Anwendung nicht nötig |

## 4. Daten und Status

### Entitäten

**Kampagne**

| Feld | Typ | Regel |
|---|---|---|
| `id` | Zahl | eindeutig, fortlaufend (höchste ID + 1) |
| `bezeichnung` | Text | Pflicht |
| `schwierigkeitsgrad` | Text | Leicht, Mittel oder Schwer |
| `versanddatum` | Datum `yyyy-MM-dd` | Pflicht, nicht in der Zukunft |
| `schulungsfristTage` | ganze Zahl | grösser 0 |
| `schulungsaufwandMinuten` | ganze Zahl | grösser 0 |

**Versand**

| Feld | Typ | Regel |
|---|---|---|
| `id` | Zahl | eindeutig, fortlaufend |
| `kampagneId` | Zahl | Verweis auf `Kampagne.id` |
| `mitarbeiterName` | Text | Pflicht |
| `mitarbeiterEmail` | Text | Pflicht, mit «@», pro Kampagne nur einmal |
| `abteilung` | Text | Pflicht, Auswahl aus fester Liste |
| `status` | Text | einer der fünf Status, neu immer «Versendet» |
| `klickDatum` | Datum oder `null` | wird beim Wechsel auf «Geklickt» gesetzt und danach nie mehr verändert |
| `verlauf` | Liste | Einträge `{ zeitpunkt, rolle, statusAlt, statusNeu }` |

**Beziehung:** Eine Kampagne hat beliebig viele Versände (1:N). Ein Versand gehört zu genau einer Kampagne.
Eine Kampagne mit Versänden kann nicht gelöscht werden.

**Berechnet, nicht gespeichert:** Schulungsfrist = Klickdatum + Fristtage der Kampagne.
Ampel: Rot = Frist überschritten, Orange = Frist in höchstens 3 Tagen, Grün = mehr als 3 Tage,
«-» bei Versendet, Gemeldet und SchulungAbgeschlossen.

### Statusmodell (Zustandsdiagramm «Versand»)

Fünf Status: `Versendet`, `Geklickt`, `Gemeldet`, `SchulungZugewiesen`, `SchulungAbgeschlossen`.
Endzustände: `Gemeldet` und `SchulungAbgeschlossen`.

| von | nach | Aktion | Rolle |
|---|---|---|---|
| (neu) | Versendet | Versand erfassen | KV |
| Versendet | Geklickt | Klick erfassen | KV |
| Versendet | Gemeldet | Verdächtige Mail melden | MA |
| Geklickt | SchulungZugewiesen | Schulung zuweisen | TL |
| SchulungZugewiesen | SchulungAbgeschlossen | Schulung abschliessen | MA |

Alle anderen Wechsel sind unzulässig. Sie werden zweifach verhindert: In der Oberfläche ist der Button
deaktiviert und darunter steht der Grund. Die Funktion `wechsleStatus()` in `js/prozess.js` prüft
Übergang, Rolle und Sicht noch einmal und wirft sonst einen Fehler, der als Meldung erscheint.

## 5. Struktur

```
index.html          Übersicht: Kennzahlen, Filter, Versandliste, «Meine offenen Schulungen» (MA), CSV (TL)
kampagnen.html      Kampagnen erfassen, bearbeiten, löschen, Kennzahlen pro Kampagne und gesamt (KV)
versand.html        Versand erfassen, mit ?id=… bearbeiten (KV, nur im Status «Versendet»)
detail.html         Versand-Detail mit ?id=…: Angaben, Statusaktionen, Verlauf, löschen (KV)
css/style.css       ein Stylesheet: Tokens, Layout, Komponenten, Media Queries, Dunkelmodus
data/testdaten.json erfundene Testdaten
docs/               Spezifikation aus DTR II, Umsetzungsplan, nachweise/ für Screenshots
img/favicon.svg     eigenes Icon
js/                 ES-Module, siehe unten
tests/              automatisierte Tests der Logikmodule (Bonus X3)
package.json        nur für «npm test», keine Abhängigkeiten
```

| Modul | Verantwortung |
|---|---|
| `konstanten.js` | alle festen Werte: Status, Rollen, Übergänge, Ampel, Abteilungen, Speicherschlüssel |
| `datum.js` | Rechnen mit Daten `yyyy-MM-dd` (Tage addieren, Tage dazwischen) |
| `datenzugriff.js` | **nur** `fetch` und `localStorage`: `ladeTestdaten`, `laden`, `speichern` |
| `prozess.js` | **nur** Fachlogik: Statusautomat, Rollenrechte, Frist und Ampel, Erfassen/Bearbeiten/Löschen |
| `validierung.js` | **nur** Regeln für die Formulare, liefert Fehler pro Feld |
| `auswertung.js` | **nur** Berechnungen: Filter, Sortierung, Kennzahlen, CSV |
| `rolle.js` | simulierte Sitzung `{ rolle, identitaet }` lesen, speichern, prüfen |
| `darstellung.js` | **nur** DOM-Ausgabe: Listen, Badges, Meldungen, Feldfehler, Dialog |
| `seite-gemeinsam.js` | für alle Seiten: Daten laden mit Ladeanzeige, Kopfzeile, «Testdaten neu laden» |
| `seite-uebersicht.js`, `seite-kampagnen.js`, `seite-versand.js`, `seite-detail.js` | Steuerung je einer Seite: Ereignisse verdrahten, Module aufrufen, `render()` |

**Zusammenhang.** Die `seite-*.js`-Module sind die einzigen Einstiegspunkte (`<script type="module">`).
Sie holen Daten über `datenzugriff.js`, lassen `prozess.js`, `validierung.js` und `auswertung.js`
rechnen und geben das Ergebnis mit `darstellung.js` aus. Kein Modul enthält gleichzeitig Datenzugriff,
Fachlogik und DOM. Die Logikmodule greifen nie auf `document` oder `localStorage` zu, die aktuelle Zeit
bekommen sie als Parameter.

```
seite-uebersicht.js, seite-kampagnen.js, seite-versand.js, seite-detail.js
  ├──► seite-gemeinsam.js ──► datenzugriff.js, prozess.js, rolle.js, darstellung.js
  ├──► datenzugriff.js (nur speichern)
  ├──► prozess.js, validierung.js, auswertung.js
  └──► darstellung.js

rolle.js        ──► datenzugriff.js, prozess.js, konstanten.js
validierung.js  ──► prozess.js, datum.js, konstanten.js
prozess.js      ──► datum.js, konstanten.js
darstellung.js  ──► datum.js, konstanten.js
auswertung.js   ──► konstanten.js
datenzugriff.js ──► konstanten.js
```

**Datenfluss.** Seite startet → `laden()` aus `localStorage` → beim ersten Start `ladeTestdaten()` mit
`fetch` → `speichern()`. Bei jeder Aktion: Validierung → Funktion aus `prozess.js` liefert einen neuen
Datenstand (Kopie mit Spread) → `speichern()` → `render()` → Meldung.

## 6. Aufgaben

Die Spezifikation (User Stories, UML, Change Canvas) haben wir in DTR II gemeinsam erarbeitet. Für die
Webanwendung haben wir die Arbeit nach Schichten aufgeteilt: Luca hat die Daten- und Prozesslogik
übernommen, Elija die Oberfläche und Darstellung. Jede Phase haben wir gemeinsam besprochen und
gegenseitig getestet, damit beide alle Teile erklären können.

| Person | Teile |
|---|---|
| Luca Aeschlimann | `konstanten.js` (Status, Rollen, Übergänge), `prozess.js` (Statusautomat, Rollenrechte, Frist und Ampel aus dem PRG-Projekt übertragen), `datenzugriff.js` (`fetch`, `localStorage`, Fehlerfälle), `datum.js`, `rolle.js`, `seite-detail.js` (Statusaktionen und Verlauf), `data/testdaten.json`, README-Abschnitte Daten und Status, Struktur, Abweichungen |
| Elija Koch | alle HTML-Seiten (Struktur, Formulare, Dialoge), `css/style.css` (Tokens, Grid/Flexbox, Kartenansicht, Dunkelmodus), `darstellung.js`, `validierung.js`, `auswertung.js` (Filter, Sortierung, Kennzahlen, CSV), `seite-uebersicht.js`, `seite-kampagnen.js`, `seite-versand.js`, README-Abschnitte Start und Nachweis Basisanforderungen |
| gemeinsam | `seite-gemeinsam.js`, Tests der Robustheit (Testanleitung Abschnitt 12), Barrierefreiheit (Tastatur, Kontrast), Durchlauf aller User Stories mit allen Rollen |

## 7. Abweichungen

Bewusste Abweichungen von User Stories, Mockup und Zustandsdiagramm aus DTR II:

| Was | Spezifikation DTR II | Umsetzung | Begründung |
|---|---|---|---|
| Backend | Zielbild und Sequenzdiagramm: ASP.NET Core Minimal API mit `AwarenessService` und SQLite, `PATCH /status/:id`, Antwort 409 | kein Backend, `localStorage` | Start ohne .NET-SDK auf jedem Rechner (A02), Vorgabe «HTML, CSS, JavaScript». Die Statusprüfung des `AwarenessService` ist in `prozess.js` übernommen (`pruefeUebergang`, `wechsleStatus`), ein unzulässiger Übergang erscheint als Meldung statt als HTTP 409. |
| Mockup | – | kein Figma-Mockup vorhanden | Die Gestaltung folgt einem einheitlichen Design-System mit CSS-Variablen. |
| Identität bei TL und MA | «eigene Abteilung», «eigene Versände», Rollenwechsel in der Kopfzeile | zweite Auswahl in der Kopfzeile: Abteilung (TL) bzw. Person (MA) | Ohne Anmeldung braucht es eine Person bzw. Abteilung, damit die Sicht eingeschränkt werden kann. |
| Versand bearbeiten/löschen | nicht geregelt | nur KV und nur im Status «Versendet», löschen mit Bestätigungsdialog | Danach ist der Versand Teil des Prozesses und sein Verlauf soll nachvollziehbar bleiben. |
| Abteilung | «wählbar» (US-02 AK1) | Pflichtauswahl aus fester Liste | Ohne Abteilung würde der Versand bei keiner Teamleitung erscheinen. |
| Erster Verlaufseintrag | nicht geregelt | «Erfasst → Versendet» mit Rolle KV | Vollständiger Verlauf ab dem Erfassen. |
| Kampagne bearbeiten | nicht geregelt | auch mit Versänden erlaubt | Eine geänderte Schulungsfrist verschiebt die Fristen bestehender Versände mit. |
| «Offene Schulungen» der MA (US-11) | «zugewiesene Schulungen» | Liste zeigt Versände im Status «SchulungZugewiesen». In den Kennzahlen zählen als offen auch Versände im Status «Geklickt» | So steht es in US-11; die Kennzahl folgt US-04 («offene Schulungen» ab dem Klick). |
| Testdaten | – | Daten relativ zu heute | Die Ampel zeigt bei jedem Start alle Farben. |

## 8. KI-Deklaration

Für die Entwicklung wurde **Claude Code** (Anthropic) eingesetzt. Grundlage waren unsere Spezifikation aus
DTR II, das Bewertungsraster und eine Datei `CLAUDE.md` mit den Regeln des Rasters und dem Code-Stil des
Unterrichts. Die Arbeit lief in Phasen, nach jeder Phase haben wir das Ergebnis geprüft und freigegeben.

| Bereich | KI eingesetzt? | Wofür | Wie wir das Ergebnis geprüft haben |
|---|---|---|---|
| HTML | ja | Gerüst der vier Seiten, semantische Struktur, Formulare mit Labels, Dialoge | Jede Seite mit dem W3C-Validator geprüft und Fehler korrigiert. Im Barrierefreiheitsbaum der DevTools kontrolliert, ob `banner`, `navigation`, `main` und alle Feldnamen erscheinen. Überschriftenhierarchie und Labels von Hand nachgezählt. |
| CSS | ja | Design-Tokens, Grid- und Flexbox-Layout, Kartenansicht für Mobile, Dunkelmodus | Alle Seiten im DevTools-Gerätemodus bei 375, 768 und 1280 px angeschaut, Dunkelmodus im Betriebssystem umgeschaltet. Projektsuche nach `style=`, `!important`, `float` und `position: absolute` (0 Treffer). Kontraste mit den DevTools geprüft. Dabei die zu enge Tabelle bei 768 px gefunden und die Kartenansicht bis 64rem verlängert. |
| JavaScript | ja | alle Module (Statusautomat, Validierung, Auswertung, Darstellung, Seitensteuerung) | Jedes Modul gemeinsam gelesen und uns gegenseitig erklärt, besonders `wechsleStatus`, `berechneAmpel` und den Doppelklick-Schutz. Alle User Stories mit allen drei Rollen durchgespielt, unzulässige Übergänge gezielt versucht (auch mit per DevTools freigeschaltetem Button). Projektsuche nach `var`, `==`, `innerHTML` und `onclick` (0 Treffer). Kennzahlen und Klickquote von Hand nachgerechnet. Dabei korrigiert: zweites Absenden mit Enter nach dem Speichern, Fokus im Löschdialog zuerst auf «Abbrechen». |
| Daten | ja | `data/testdaten.json` mit erfundenen Personen und relativen Daten | Kontrolliert, dass alle Namen erfunden sind und E-Mails auf `@beispiel.ch` enden. Für jeden Datensatz den Verlauf mit dem Zustandsdiagramm verglichen. Geprüft, dass alle fünf Status und alle Ampelfarben vorkommen und es eine leere Abteilung und eine Kampagne ohne Versände gibt. |
| Backend | nein | – kein Backend vorhanden | – |

## 9. Quellen

| Art | Quelle | Lizenz |
|---|---|---|
| Bibliotheken | keine | – |
| Bilder, Icons | eigenes SVG-Logo (Schild mit Haken) in `img/favicon.svg` und im HTML | eigene Arbeit |
| Schriften | Systemschriften des Betriebssystems | – |
| Fremder Code | keiner. Muster aus dem Unterricht WEB I (Spesenportal: `render()`, `speichern()`, `fetch` mit `response.ok`) | Unterrichtsmaterial |
| Fachlogik | Regeln für Frist, Ampel und Statuswechsel aus unserem eigenen PRG-Projekt «Awareness» (WPF, `AwarenessService`) nach JavaScript übertragen | eigene Arbeit |
| Testdaten | erfunden, keine echten Personen | – |

## 10. Bonus

**X3 Automatisierte Tests.** In [`tests/`](tests/) liegen 29 Tests für die drei Logikmodule, geschrieben
mit dem eingebauten Test-Runner von Node.js (`node:test`, `node:assert`). Es braucht keine npm-Pakete.

```bash
npm test
```

(gleichwertig: `node --test`, Node.js ab Version 20)

| Datei | prüft |
|---|---|
| `tests/prozess.test.js` | alle 60 Kombinationen aus Status × Übergang × Rolle (genau 4 erlaubt), Klickdatum und Verlauf, Sicht von TL und MA, Frist, Ampel-Grenzen (0, 3, 4 Tage), Löschen mit Versänden, doppelte E-Mail, Konsistenz der Testdaten mit dem Zustandsdiagramm |
| `tests/validierung.test.js` | Pflichtfelder, Datum in der Zukunft, Frist 0, negativer Aufwand, Kommazahl, ungültiges Datum, E-Mail ohne «@», Duplikat beim Erfassen und Bearbeiten |
| `tests/auswertung.test.js` | Kennzahlen gegen Handrechnung, 0.0 % ohne Versände, kombinierte Filter, Sortierung mit leeren Fristen, CSV mit Anführungszeichen |

Möglich sind diese Tests, weil `prozess.js`, `validierung.js` und `auswertung.js` kein DOM und keinen
Speicher verwenden und die aktuelle Zeit als Parameter bekommen.

**X4 Deployment (optional, noch nicht aktiviert).** Die Anwendung ist eine reine statische Seite mit
relativen Pfaden und läuft deshalb ohne Änderung auf GitHub Pages: Repository auf GitHub → Settings →
Pages → «Deploy from a branch», Branch `main`, Ordner `/ (root)` → Save. Nach etwa einer Minute ist sie
unter `https://<benutzername>.github.io/<repository>/` erreichbar. Dafür muss das Repository öffentlich
sein. Wird das aktiviert, kommt die Adresse hier hin.

## 11. Nachweis Basisanforderungen

Screenshots liegen in [`docs/nachweise/`](docs/nachweise/). Die Suchen beziehen sich auf den ganzen Projektordner.

| Prüfpunkt | Erfüllt | Nachweis |
|---|---|---|
| G1.1 W3C-Validator 0 Fehler | Ja | Screenshots `docs/nachweise/g1-1-validator-index.jpg`, `g1-1-validator-kampagnen.jpg`, `g1-1-validator-versand.jpg`, `g1-1-validator-detail.jpg` (validator.w3.org/nu, Texteingabe): «No errors or warnings to show» auf allen vier Seiten |
| G1.2 je ein `main` und ein `h1`, keine Ebene übersprungen | Ja | jede Seite: 1× `<main>`, 1× `<h1>`, darunter nur `<h2>` |
| G1.3 mind. 4 semantische Elemente | Ja | `header`, `nav`, `main`, `section`, `footer`, `form`, `table`, `dialog` |
| G1.4 Label und passender `type` | Ja | Anzahl Eingabefelder = Anzahl `<label for>` auf jeder Seite; `type="email"`, `date`, `number`, `search` |
| G1.5 nur `button`/`a` klickbar | Ja | `addEventListener("click")` nur auf `<button>`; Suche nach Handlern auf `div`/`span` ergibt 0 Treffer |
| G2.1 nur externe Stylesheets | Ja | Suche nach `style=` im HTML ergibt 0 Treffer, nach `.style.` im JavaScript ebenfalls 0 |
| G2.2 mind. 5 Custom Properties | Ja | 51 Variablen auf `:root` in `css/style.css`, keine Farbe ausserhalb von `:root` und dem Dunkelmodus |
| G2.3 Grid/Flexbox, kein float/absolute | Ja | `body` als Grid mit `grid-template-areas`; Suche nach `float` und `position: absolute/fixed` ergibt 0 Treffer |
| G2.4 kein `!important` | Ja | Suche nach `!important` ergibt 0 Treffer |
| G2.5 gleiche Komponenten gleich | Ja | `.button`, `.eingabe`, `.karte`, `.badge`, `.meldung` je einmal definiert und auf allen Seiten verwendet |
| G3.1 viewport-Meta-Tag | Ja | in allen vier HTML-Dateien im `<head>` |
| G3.2 kein horizontales Scrollen bei 375 px | Ja | Screenshots `docs/nachweise/g3-375-index-oben.jpg`, `g3-375-kampagnen-oben.jpg`, `g3-375-versand.jpg`, `g3-375-detail-oben.jpg` (Ansicht 375 × 812 px); zusätzlich gemessen: `scrollWidth` = 375 px auf allen vier Seiten |
| G3.3 Media Query mit Layoutwechsel | Ja | ab `40rem` Formulare und Filter zweispaltig, ab `64rem` Karten → Tabelle |
| G3.4 Navigation bei 375 px bedienbar | Ja | Screenshots wie G3.2: Navigation bricht um, alle Links und die Rollenauswahl sind sichtbar und bedienbar |
| G3.5 Listen/Tabellen bei 375 px lesbar | Ja | `docs/nachweise/g3-375-index-liste.jpg`, `g3-375-kampagnen-liste.jpg`, `g3-375-detail-aktionen.jpg`: Tabellen als Karten mit Spaltennamen, Verlauf als Liste |
| G4.1 Konsole ohne Fehler | Ja | Screenshot der Chrome-DevTools-Konsole `docs/nachweise/g4-1-konsole.png` nach dem Durchlauf mit allen Rollen (Mail melden als MA, dann Klick erfassen KV → Schulung zuweisen TL → Schulung abschliessen MA): keine Fehler, «No issues». Die Zeilen in der Konsole sind Markierungen der Schritte, die Meldungen der App stehen in `g4-1-konsole-protokoll.txt` |
| G4.2 nur `const`/`let`, keine Inline-Handler | Ja | Suche nach `var ` und `onclick=` ergibt 0 Treffer |
| G4.3 nur `===`/`!==` | Ja | Suche nach `==` und `!=` (ohne `===`/`!==`) ergibt 0 Treffer |
| G4.4 keine Funktion über 40 Zeilen | Ja | längste Funktion hat 24 Zeilen |
| G4.5 Ausgabe mit `textContent`/`createElement` | Ja | Suche nach `innerHTML` ergibt 0 Treffer, Container werden mit `replaceChildren()` geleert |
| G5.1 Lighthouse Accessibility ≥ 80 | Ja | Startseite erreicht **100**: Screenshot `docs/nachweise/g5-1-lighthouse.jpg`, vollständiger Bericht `docs/nachweise/g5-1-lighthouse-bericht.html` (Lighthouse 13.6.0, Chrome) |
| G5.2 Kernprozess mit Tastatur | Ja | Tab-Reihenfolge logisch, Dialoge mit `<dialog>`/`showModal()`, Escape schliesst, Ablauf KV → TL → MA mit Enter und Pfeiltasten durchspielbar |
| G5.3 Fokus sichtbar | Ja | `:focus-visible` mit 3 px Rahmen für Links, Buttons und Felder; Suche nach `outline: none` ergibt 0 Treffer |
| G5.4 alt-Text bzw. aria-label | Ja | Logo-SVG `aria-hidden="true"` mit Text daneben; «Details»- und Kampagnen-Buttons mit `aria-label` |
| G5.5 Rückmeldung nach jeder Aktion | Ja | Meldungszone mit `role="status"` auf jeder Seite, Fehler zusätzlich direkt beim Feld |

## 12. Testanleitung Robustheit

| Was testen | So auslösen | Erwartet |
|---|---|---|
| Ladezustand (U3.5) | DevTools → Network → Throttling «Slow 3G», Browser-Speicher leeren, Seite neu laden | «Daten werden geladen …» |
| Datei fehlt (U4.5) | `data/testdaten.json` kurz umbenennen, Speicher leeren (DevTools → Application → Local Storage → Eintrag `awareness-daten` löschen), neu laden | Meldung «Die Testdaten konnten nicht geladen werden (Status 404) …», Seite bleibt bedienbar |
| Offline (U4.5) | Seite laden, dann DevTools → Network → Offline, danach «Testdaten neu laden» | Meldung «Die Testdaten konnten nicht geladen werden …», die bisherigen Daten bleiben |
| Beschädigter Speicher (U4.5) | in Local Storage den Wert von `awareness-daten` durch `{kaputt` ersetzen, neu laden | Meldung «beschädigt», «Testdaten neu laden» repariert |
| Falscheingaben (U4.1, U4.2) | Kampagne mit Datum morgen, Frist 0, Aufwand -5 speichern; Versand mit E-Mail ohne «@» oder doppelter E-Mail | Meldung direkt beim Feld, Fokus auf dem ersten Fehler |
| Doppelklick (U4.3) | gültigen Versand eingeben und «Versand speichern» doppelt klicken oder zweimal Enter | genau ein neuer Datensatz |
| Leerzustand (U4.4) | Rolle TL, Abteilung «Personal»; Filter ohne Treffer; MA Anna Meier für «Meine offenen Schulungen» | verständlicher Text statt leerer Fläche |
| Unzulässiger Übergang (U2.2) | auf der Detailseite einen deaktivierten Button in den DevTools freischalten (`disabled` entfernen) und klicken | Logik lehnt ab, Meldung erscheint, Status bleibt |
