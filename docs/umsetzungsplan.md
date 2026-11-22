# Umsetzungsplan Awareness Web (Phase 0)

Grundlage: `docs/user-stories-und-uml.pdf` (User Stories, Use Case, Aktivität, Zustand, Sequenz)
und `docs/change-canvas.pdf`. Erstellt am 22.11.2026 vor der Umsetzung.

**Stand Umsetzung (Phase 7):** Alle 8 Must-Stories, alle 4 Should-Stories und die Could-Story US-09
(CSV) sind umgesetzt und im Browser getestet. Die Seitenaufteilung entspricht Abschnitt 5. Die Tabelle
in Abschnitt 6 ist die Testanleitung für die Stichproben (U1.3–U1.5). Abweichungen stehen im README
unter «Abweichungen».

## 1. Geschäftsprozess

Die IT-Security versendet simulierte Phishing-Mails an Mitarbeitende. Die Kampagnenverantwortliche
(KV) erfasst Kampagnen und die Versände an die einzelnen Personen. Wer meldet, hat richtig reagiert
(Endzustand «Gemeldet»). Wer klickt, wird von der KV erfasst. Danach weist die Teamleitung (TL) eine
Nachschulung mit Frist zu, und die Mitarbeitende (MA) schliesst sie ab. Eine Ampel zeigt der TL, ob
Schulungsfristen eingehalten werden, und jede Statusänderung wird mit Zeitpunkt und Rolle protokolliert.

## 2. Rollen und Rechte

Rollenwechsel ohne Anmeldung über eine Auswahl in der Kopfzeile (gemäss Spezifikation).

| Rolle | sieht | erfassen | bearbeiten | löschen | Statusaktionen |
|---|---|---|---|---|---|
| KV Kampagnenverantwortliche | alle Kampagnen und alle Versände, Kennzahlen | Kampagne, Versand | Kampagne (Versand: offene Frage F5) | Kampagne ohne Versände (Versand: F5) | Klick erfassen |
| TL Teamleitung | nur Versände der eigenen Abteilung, mit Ampel | – | – | – | Schulung zuweisen |
| MA Mitarbeitende | nur eigene Versände und eigene Schulungen | – | – | – | Mail melden, Schulung abschliessen |

## 3. Status und Übergänge (Zustandsdiagramm «Versand»)

Status: `Versendet`, `Geklickt`, `Gemeldet`, `SchulungZugewiesen`, `SchulungAbgeschlossen`.
Endzustände: `Gemeldet`, `SchulungAbgeschlossen`.

| von | nach | Ereignis / Aktion | Rolle | User Story |
|---|---|---|---|---|
| (Start) | Versendet | Versand erfassen | KV | US-02 |
| Versendet | Geklickt | Klick erfassen | KV | US-03 |
| Versendet | Gemeldet | Mail melden | MA | US-10 |
| Geklickt | SchulungZugewiesen | Schulung zuweisen | TL | US-07 |
| SchulungZugewiesen | SchulungAbgeschlossen | Schulung abschliessen | MA | US-12 |

Alle anderen Wechsel sind unzulässig (z. B. Geklickt → Gemeldet, Versendet → SchulungZugewiesen).
Sie werden in der Oberfläche (Button nicht angeboten bzw. deaktiviert) **und** in der Logik
(`prozess.js` wirft einen `Error`) verhindert.

## 4. Entitäten

### Kampagne
| Feld | Typ | Pflicht | Regel |
|---|---|---|---|
| id | Zahl | ja | eindeutig, fortlaufend |
| bezeichnung | Text | ja | nicht leer |
| schwierigkeitsgrad | Text | ja | Leicht, Mittel oder Schwer |
| versanddatum | Datum yyyy-MM-dd | ja | nicht in der Zukunft (US-01 AK2) |
| schulungsfristTage | ganze Zahl | ja | grösser 0 (US-01 AK2) |
| schulungsaufwandMinuten | ganze Zahl | ja | grösser 0 (US-01 AK2) |

### Versand
| Feld | Typ | Pflicht | Regel |
|---|---|---|---|
| id | Zahl | ja | eindeutig, fortlaufend |
| kampagneId | Zahl | ja | verweist auf Kampagne (1:N) |
| mitarbeiterName | Text | ja | nicht leer (US-02 AK1) |
| mitarbeiterEmail | Text | ja | enthält «@», Feld `type="email"`, pro Kampagne eindeutig (US-02 AK1, AK3) |
| abteilung | Text | wählbar | Auswahl aus fester Liste (US-02 AK1, siehe F6) |
| status | Text | ja | neuer Versand immer «Versendet» (US-02 AK2) |
| klickDatum | Datum oder null | – | wird beim Klick auf heute gesetzt, danach nie verändert (US-03 AK2) |
| verlauf | Liste | ja | Einträge `{ zeitpunkt, rolle, statusAlt, statusNeu }` (US-03/07/12 AK3, U2.4) |

Berechnet, nicht gespeichert: `schulungsfrist = klickDatum + schulungsfristTage` und `ampel`
(Rot = Frist überschritten, Orange = Frist in ≤ 3 Tagen, Grün = mehr als 3 Tage, «-» bei
Versendet, Gemeldet, SchulungAbgeschlossen). Die Regeln stammen 1:1 aus `AwarenessService`
im PRG-Projekt und werden nach JavaScript übertragen (PRG selbst bleibt unverändert).

## 5. Vorschlag Seiten (ohne Mockup, siehe F3)

| Seite | Inhalt | Rollen |
|---|---|---|
| `index.html` | Versandliste je nach Rolle, Filter Status + Ampel, Sortierung Schulungsfrist, Leerzustände, MA: «Meine Schulungen» | alle |
| `kampagnen.html` | Kampagnenliste, Formular erfassen/bearbeiten, löschen mit `<dialog>`, Kennzahlen pro Kampagne, Gesamtklickquote | KV |
| `versand.html` | Formular Versand erfassen (und ggf. bearbeiten, F5) | KV |
| `detail.html?id=…` | Versanddaten, erlaubte Statusaktionen je Rolle, Statusverlauf | alle (nur Berechtigte) |

## 6. Rückverfolgbarkeit User Stories → Umsetzung → Test

| ID | Prio | Seite / Funktion | So wird jedes AK in der Oberfläche getestet |
|---|---|---|---|
| US-01 | Must | kampagnen.html, `validiereKampagne`, `loescheKampagne` | AK1 Feld leer lassen → Meldung beim Feld. AK2 Datum morgen, Frist 0, Aufwand -5 → je Meldung beim Feld. AK3 Kampagne «Paketbenachrichtigung Q4» löschen → Meldung «… 5 Versände sind ihr zugeordnet». AK4 speichern, F5 → noch da. |
| US-02 | Must | versand.html, `validiereVersand`, `erfasseVersand` | AK1 Name leer, E-Mail ohne «@» → Meldung; Abteilung als Auswahl. AK2 neuer Versand zeigt «Versendet». AK3 gleiche E-Mail in gleicher Kampagne → Meldung. AK4 Doppelklick auf Speichern → nur ein Datensatz. |
| US-03 | Must | detail.html, `wechsleStatus` | AK1 Button nur bei «Versendet» aktiv, sonst deaktiviert; Logik wirft Fehler. AK2 Klickdatum = heute, Frist = Klickdatum + Fristtage, bleibt bei späteren Wechseln gleich. AK3 Verlauf zeigt Zeitpunkt + «KV». |
| US-04 | Should | kampagnen.html, `berechneKennzahlen` | AK1 Versendet, Geklickt, Klickquote 1 Nachkommastelle, Gemeldet, offene Schulungen, Aufwand in Stunden. AK2 Kampagne ohne Versände → 0.0 %. |
| US-05 | Should | kampagnen.html, `berechneKennzahlen` über alle | Gesamtklickquote über alle Versände, von Hand nachrechenbar. |
| US-06 | Must | index.html als TL | AK1 nur eigene Abteilung. AK2 Ampel Rot/Orange/Grün/«-» gemäss Regel. AK3 Abteilung ohne Versände → «In Ihrer Abteilung sind noch keine Versände erfasst». |
| US-07 | Must | detail.html als TL | AK1 nur bei «Geklickt» möglich, aus «Versendet» abgelehnt. AK2 danach «SchulungZugewiesen», Klickdatum unverändert. AK3 Verlauf zeigt «TL». |
| US-08 | Should | index.html, `filtereVersaende`, `sortiereVersaende` | Status + Ampel kombiniert filtern, nach Schulungsfrist auf-/absteigend sortieren. |
| US-09 | Could | index.html als TL (F9) | überfällige Schulungen als CSV herunterladen. |
| US-10 | Must | detail.html als MA | AK1 nur bei «Versendet», nach Klick nicht mehr. AK2 danach kein Wechsel mehr (Hinweis «Keine weiteren Aktionen möglich»). AK3 Meldung «Danke, Ihre Meldung wurde erfasst». |
| US-11 | Must | index.html als MA | AK1 nur eigene Versände. AK2 pro Schulung Kampagne, Klickdatum, Frist im Format yyyy-MM-dd. AK3 ohne offene Schulung → «Sie haben keine offenen Schulungen». |
| US-12 | Must | detail.html als MA | AK1 nur bei «SchulungZugewiesen». AK2 danach «SchulungAbgeschlossen», Ampel «-», Klick zählt weiter in der Klickquote. AK3 Verlauf zeigt «MA». |
| US-13 | Should | detail.html | Verlauf mit Zeitpunkt, Rolle, alt → neu. |

## 7. Mindestumfang

Spezifikation: 13 Stories, 8 Must (je 3–4 AK), 4 Should, 1 Could.
Gruppe mit 2 Personen braucht 5 Must + 3 Should → **erfüllt** (siehe F2, Gruppengrösse bestätigen).
Abdeckung Raster: U3.2 (erfassen/bearbeiten/löschen) über Kampagnen, U3.3 über US-08,
U3.4 über US-04/05, U2.4 über Verlauf, U3.5 über `fetch` der Testdaten.

## 8. Entscheide (22.11.2026, Luca)

- **F1 → Nur Frontend.** `localStorage` + `fetch` auf `data/testdaten.json`, Statusprüfung in `prozess.js`.
  Das Backend aus Zielbild und Sequenzdiagramm kommt im README unter «Abweichungen».
- **F4 → Zweite Auswahl in der Kopfzeile.** TL wählt eine Abteilung, MA wählt eine Person (E-Mail).
- **F5 → Versand bearbeiten/löschen nur durch KV und nur im Status «Versendet».** Löschen mit
  `<dialog>`, wird als Ergänzung im README dokumentiert.
- **F8 → Testdaten relativ zu heute** (z. B. `klickVorTagen`), beim Laden in echte Daten umgerechnet.

- **F2 → 2 Personen** (Luca Aeschlimann, Elija Koch), kein Gruppenname. Mindestumfang 5 Must + 3 Should erfüllt.
- **F3 → Kein Mockup vorhanden.** Die Gestaltung folgt `CLAUDE.md` Abschnitt 6, Hinweis im README unter «Abweichungen».
- **F6 → Abteilung ist Pflichtauswahl** aus fester Liste.
- **F7 → Ja**, «Versendet» ist der erste Verlaufseintrag (Rolle KV).
- **F9 → US-09 CSV-Export und Tests X3 (`node --test`) werden umgesetzt.** GitHub Pages (X4): Anleitung im
  README, Aktivierung durch die Gruppe (macht das Repository öffentlich).
- **F10 → Kampagne bearbeiten ist auch mit Versänden erlaubt.** Fristen bestehender Versände verschieben sich mit.

Alle Fragen sind beantwortet.

## 9. Offene Fragen und Widersprüche (Ausgangslage)

- **F1 Backend (Widerspruch):** Die Spezifikation beschreibt im Zielbild und im Sequenzdiagramm ein
  C#-Backend (ASP.NET Core Minimal API, `AwarenessService`, SQLite, `PATCH /status/:id`, Antwort 409).
  `CLAUDE.md` legt fest: kein Backend, ausser auf ausdrücklichen Wunsch.
  - Variante A, nur Frontend: `localStorage` + `fetch` auf `data/testdaten.json`. Die Statusprüfung
    liegt in `prozess.js` statt im `AwarenessService`. Das kommt als **Abweichung** ins README (Zielbild,
    Sequenzdiagramm). Startet auf jedem Rechner mit einem einfachen Webserver.
  - Variante B, mit Backend: ASP.NET Core Minimal API mit kopierter Fachlogik aus PRG und SQLite.
    Bringt bis zu 5 Bonuspunkte (X1). Dafür braucht der fremde Rechner das .NET-SDK (A02), und es gibt
    mehr Code, den beide im Fachgespräch erklären müssen.
- **F2 Gruppe:** 2 Personen (Luca Aeschlimann, Elija Koch, Klasse Inf2025a)? Wie lautet der Gruppenname?
- **F3 Mockup:** Gibt es ein Figma-Mockup aus DTR II? Falls ja, bitte als PDF/PNG in `docs/` legen.
  Es bestimmt Seitenaufteilung und Gestaltung.
- **F4 Identität bei TL und MA:** «Eigene Abteilung» bzw. «eigene Versände» braucht eine Person. Vorschlag:
  In der Kopfzeile neben der Rolle eine zweite Auswahl («Abteilung» bei TL, «Person (E-Mail)» bei MA).
- **F5 Versand bearbeiten/löschen:** Die Stories regeln das nicht. Vorschlag: nur KV und nur im Status
  «Versendet» (Name, E-Mail, Abteilung), löschen mit Bestätigungsdialog. Sonst nur Kampagnen-CRUD.
- **F6 Abteilung Pflicht?** US-02 sagt «wählbar». Ohne Abteilung sieht keine TL den Versand.
  Vorschlag: Pflichtauswahl aus fester Liste (Sekretariat, Hausdienst, Informatik, Verkauf,
  Buchhaltung, Einkauf, Schulleitung, Lehrpersonen).
- **F7 Verlauf beim Erfassen:** Soll der Start «Versendet» als erster Verlaufseintrag (Rolle KV)
  erscheinen? Vorschlag: ja.
- **F8 Testdaten und Ampel:** Feste Daten in `testdaten.json` werden mit der Zeit alle «Rot».
  Vorschlag: In der JSON-Datei stehen Tage relativ zu heute (z. B. `"klickVorTagen": 5`), beim Laden
  werden daraus echte Daten berechnet. So zeigt die Ampel bei der Bewertung alle Farben.
- **F9 Could US-09 (CSV)**, Tests (X3) und GitHub Pages (X4): umsetzen oder weglassen?
- **F10 Kampagne bearbeiten mit Versänden:** Eine geänderte Schulungsfrist verschiebt die Fristen
  bestehender Versände. Erlauben (Vorschlag) oder sperren?
