# Qoo Code

Qoo Code is a fork of [Zoo Code](https://github.com/Zoo-Code-Org/Zoo-Code), which builds on [Roo Code](https://github.com/RooCodeInc/Roo-Code). This page retains selected translated information from Zoo Code. For the current Qoo features and setup, see the [English README](../../README.md).

## Què pot fer Qoo Code per TU?

- Generar codi a partir de descripcions en llenguatge natural
- Adaptar-se amb modes: Codi, Arquitecte, Pregunta, Depuració i Modes personalitzats
- Refactoritzar i depurar codi existent
- Escriure i actualitzar documentació
- Respondre preguntes sobre la teva base de codi
- Automatitzar tasques repetitives
- Utilitzar servidors MCP

## Modes

Qoo Code s'adapta a la teva manera de treballar, no a l'inrevés:

- Mode Codi: codificació diària, edicions i operacions de fitxers
- Mode Arquitecte: planificar sistemes, especificacions i migracions
- Mode Pregunta: respostes ràpides, explicacions i documents
- Mode Depuració: rastrejar problemes, afegir registres, aïllar les causes arrel
- Modes personalitzats: crea modes especialitzats per al teu equip o flux de treball

Més informació: [Ús de Modes](https://docs.zoocode.dev/basic-usage/using-modes) • [Modes personalitzats](https://docs.zoocode.dev/advanced-usage/custom-modes)

## Configuració i desenvolupament local

1. **Clona** el repositori:

```sh
git clone https://github.com/Bob8259/Qoo-Code.git
```

2. **Instal·la les dependències**:

```sh
pnpm install
```

3. **Executa l'extensió**:

Hi ha diverses maneres d'executar l'extensió Qoo Code:

### Mode de desenvolupament (F5)

Per al desenvolupament actiu, utilitza la depuració integrada de VSCode:

Prem `F5` (o ves a **Executa** → **Inicia la depuració**) a VSCode. Això obrirà una nova finestra de VSCode amb l'extensió Qoo Code en funcionament.

- Quan acabi la compilació de la vista web, executa **Developer: Reload Webviews** per veure els canvis.
- Els canvis a l'extensió principal també es recarregaran automàticament.

## License

[Apache 2.0 © 2026 Qoo Code](../../LICENSE)
