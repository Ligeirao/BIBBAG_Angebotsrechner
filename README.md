# BIBBAG Angebotsrechner (Prototyp)

Web-App, die aus einer oder mehreren Positionen (je Modell, Farbe, Menge), Logodruck und Lieferland automatisch ein B2B-Angebot für BIBBAG-Taschen berechnet und als PDF ausgibt. Es gibt drei Ansichten (Kunde, Vertrieb, Admin). Oberfläche und Angebots-PDF gibt es auf Deutsch und Englisch.

Die Berechnung ist deterministisch und läuft im Code (`src/calc.js`). Eine KI schätzt keine Preise.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `index.html` | Gebaute App (eine Datei), wird aus `src/` erzeugt |
| `src/calc.js` | Rechenkern: Mengenstaffel, Druck, Schablonen, Karton und Palette, MwSt., Reverse Charge, Währung, Marge |
| `src/config.js` | Öffentliche Standardkonfiguration: Warenliste, Netto-Listenpreise, Staffeln, Länder, Konditionen |
| `src/app.html` | Oberfläche (Vorlage) |
| `test/test.js` | 33 Testfälle: Rechenbeispiel aus dem Pflichtenheft, Mischbestellung, Grenzfälle 100, 216, 217 und 10'000 Stück, AT-Reverse-Charge, CHF |
| `seed/costs.example.json` | **Fiktive** Einkaufspreise für Tests |
| `src/logo.js`, `assets/bibbag-logo.jpg` | BIBBAG-Logo (eingebettet für App und PDF) |
| `build.py` | Baut `index.html` |

```bash
python3 build.py      # index.html bauen
node test/test.js     # Tests ausführen
```

## Einkaufspreise gehören nicht in dieses Repository

Das Repository ist öffentlich. Echte Herstellkosten deshalb nur lokal in `seed/costs.json` ablegen (steht in `.gitignore`) oder direkt im Adminbereich pflegen. Im Prototyp liegen sie in einem Datenbereich, den nur Editoren lesen können. Im Echtbetrieb muss die Margenberechnung auf dem Server laufen.

## Rechenregeln

- **Mehrere Modelle pro Angebot:** Jede Position hat Modell, Farbe und Menge. Die Mengenstaffel richtet sich standardmäßig nach der Gesamtmenge aller Positionen (umstellbar im Admin auf „Menge je Position“). Mindest- und Höchstmenge gelten für das ganze Angebot. Ein Logo gilt für alle Taschen, Schablonen fallen deshalb einmal pro Angebot an.
- Transport bei Mischbestellungen: Die Kartons je Modell werden anteilig auf Paletten gerechnet, die Summe wird aufgerundet.
- **PDF:** Wird im Browser mit jsPDF erzeugt. Auf einer eigenen Website (z. B. GitHub Pages) startet der Download direkt; in claude.ai braucht er die Freigabe `downloads`.
- Die Basis sind **Netto-Listenpreise** je Artikel, gepflegt im Admin. Die Shop-Preise enthalten MwSt. und sind keine Grundlage für die Kalkulation.
- Taschen: Stückpreis = Listenpreis × (1 − Staffelrabatt − Sonderrabatt), auf Cent bzw. Rappen gerundet, danach × Menge.
- Der Sonderrabatt kann nur vom Vertrieb gesetzt werden und ist im Admin nach oben begrenzt.
- Druck: Druckpreis (nach Mengenstaffel) × Anzahl Farben × Anzahl Positionen × Menge.
- Schablonen: eine je Farbe und Position.
- Transport: Kartons = Menge / Stück pro Karton, aufgerundet. Paletten = Kartons / Kartons pro Palette, aufgerundet. Die Kosten richten sich nach dem Palettenpreis des Lieferlands.
- MwSt. je Land. AT mit UID: Reverse Charge mit 0 %. CH: Umrechnung mit dem Kurs aus dem Admin.
- Unter der Mindestmenge gibt es eine Fehlermeldung, über der Höchstmenge den Hinweis auf eine Individualanfrage.

## Platzhalter, die noch fachlich bestätigt werden müssen

- Rabattstufen: 100 → 20 %, 500 → 25 %, 1'000 → 30 %, 2'500 → 40 %, 5'000 → 50 %
- Netto-Listenpreise = reguläre Shop-Preise / 1,19; 4everyone TPU (BB07) ist inaktiv
- 18 Stück pro Karton und 12 Kartons pro Palette für alle Modelle
- Druck 0,25 € (eine Stufe); Schablone 50 €; Palette 160 € Verkauf
- CHF-Kurs 0,94; Konditionen (30 Tage netto, 4–6 Wochen Lieferzeit, Toleranz 5 %)

## Offene Punkte

1. CH: Lieferung verzollt (DDP)? Hat BIBBAG eine Schweizer MWST-Nummer?
2. Enthalten die Herstellkosten auch Fracht und Zoll bis ins Lager?
3. Paketversand für Kleinmengen, Abholung ohne Transportkosten?
4. Hosting und Login für Vertrieb und Admin im Echtbetrieb
5. Logo und Corporate Design für App und PDF

## Nächste Schritte zum Echtbetrieb

Die App vom Prototyp auf eine eigene Web-App mit Server umstellen: Kalkulations-API, Login mit Rollen, Datenbank für Konfiguration und Angebote, PDF-Erzeugung auf dem Server. `src/calc.js` lässt sich dabei unverändert als Rechenkern weiterverwenden.
