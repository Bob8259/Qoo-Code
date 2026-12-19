# Qoo Code

Qoo Code is a fork of [Zoo Code](https://github.com/Zoo-Code-Org/Zoo-Code), which builds on [Roo Code](https://github.com/RooCodeInc/Roo-Code). This page retains selected translated information from Zoo Code. For the current Qoo features and setup, see the [English README](../../README.md).

## Wat kan Qoo Code voor JOU doen?

- Genereer code vanuit natuurlijke taalomschrijvingen
- Aanpassen met Modi: Code, Architect, Vraag, Debug en Aangepaste Modi
- Refactor & debug bestaande code
- Schrijf & update documentatie
- Beantwoord vragen over je codebase
- Automatiseer repetitieve taken
- Gebruik MCP Servers

## Modi

Qoo Code past zich aan jouw werkwijze aan, niet andersom:

- Code Modus: dagelijks coderen, bewerkingen en bestandsoperaties
- Architect Modus: plan systemen, specificaties en migraties
- Vraag Modus: snelle antwoorden, uitleg en documenten
- Debug Modus: spoor problemen op, voeg logs toe, isoleer de oorzaak
- Aangepaste Modi: bouw gespecialiseerde modi voor je team of workflow

Meer info: [Modi gebruiken](https://docs.zoocode.dev/basic-usage/using-modes) • [Aangepaste modi](https://docs.zoocode.dev/advanced-usage/custom-modes)

## Lokale setup & ontwikkeling

1. **Kloon** de repo:

```sh
git clone https://github.com/Bob8259/Qoo-Code.git
```

2. **Installeer afhankelijkheden**:

```sh
pnpm install
```

3. **Voer de extensie uit**:

Er zijn verschillende manieren om de Qoo Code-extensie uit te voeren:

### Ontwikkelmodus (F5)

Gebruik voor actieve ontwikkeling de ingebouwde foutopsporing van VSCode:

Druk op `F5` (of ga naar **Uitvoeren** → **Foutopsporing starten**) in VSCode. Dit opent een nieuw VSCode-venster waarin de Qoo Code-extensie wordt uitgevoerd.

- Voer na de webview-build **Developer: Reload Webviews** uit om de wijzigingen te zien.
- Wijzigingen in de kernextensie worden ook automatisch hot-herladen.

## License

[Apache 2.0 © 2026 Qoo Code](../../LICENSE)
