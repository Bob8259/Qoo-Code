# Qoo Code

Qoo Code is a fork of [Zoo Code](https://github.com/Zoo-Code-Org/Zoo-Code), which builds on [Roo Code](https://github.com/RooCodeInc/Roo-Code). This page retains selected translated information from Zoo Code. For the current Qoo features and setup, see the [English README](../../README.md).

## Was kann Qoo Code für DICH tun?

- Code aus natürlichsprachlichen Beschreibungen generieren
- Anpassung mit Modi: Code, Architekt, Fragen, Debuggen und benutzerdefinierte Modi
- Bestehenden Code refaktorisieren & debuggen
- Dokumentation schreiben & aktualisieren
- Fragen zu deiner Codebasis beantworten
- Wiederkehrende Aufgaben automatisieren
- MCP-Server nutzen

## Modi

Qoo Code passt sich an deine Arbeitsweise an, nicht umgekehrt:

- Code-Modus: tägliches Codieren, Bearbeitungen und Dateioperationen
- Architekten-Modus: Systeme, Spezifikationen und Migrationen planen
- Fragen-Modus: schnelle Antworten, Erklärungen und Dokumentationen
- Debug-Modus: Probleme aufspüren, Protokolle hinzufügen, Ursachen isolieren
- Benutzerdefinierte Modi: erstelle spezialisierte Modi für dein Team oder deinen Workflow

Mehr erfahren: [Modi verwenden](https://docs.zoocode.dev/basic-usage/using-modes) • [Benutzerdefinierte Modi](https://docs.zoocode.dev/advanced-usage/custom-modes)

## Lokales Setup & Entwicklung

1. **Klone** das Repo:

```sh
git clone https://github.com/Bob8259/Qoo-Code.git
```

2. **Installiere die Abhängigkeiten**:

```sh
pnpm install
```

3. **Führe die Erweiterung aus**:

Es gibt mehrere Möglichkeiten, die Qoo Code-Erweiterung auszuführen:

### Entwicklungsmodus (F5)

Für die aktive Entwicklung verwende das integrierte Debugging von VSCode:

Drücke `F5` (oder gehe zu **Ausführen** → **Debuggen starten**) in VSCode. Dies öffnet ein neues VSCode-Fenster mit der laufenden Qoo Code-Erweiterung.

- Führe nach dem Webview-Build **Developer: Reload Webviews** aus, um die Änderungen zu sehen.
- Änderungen an der Kern-Erweiterung werden ebenfalls automatisch per Hot-Reload neu geladen.

## License

[Apache 2.0 © 2026 Qoo Code](../../LICENSE)
