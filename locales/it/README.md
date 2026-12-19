# Qoo Code

Qoo Code is a fork of [Zoo Code](https://github.com/Zoo-Code-Org/Zoo-Code), which builds on [Roo Code](https://github.com/RooCodeInc/Roo-Code). This page retains selected translated information from Zoo Code. For the current Qoo features and setup, see the [English README](../../README.md).

## Cosa può fare Qoo Code per TE?

- Generare codice da descrizioni in linguaggio naturale
- Adattarsi con le Modalità: Codice, Architetto, Chiedi, Debug e Modalità Personalizzate
- Refactoring e debug di codice esistente
- Scrivere e aggiornare la documentazione
- Rispondere a domande sulla tua codebase
- Automatizzare attività ripetitive
- Utilizzare server MCP

## Modalità

Qoo Code si adatta al tuo modo di lavorare, non il contrario:

- Modalità Codice: codifica quotidiana, modifiche e operazioni sui file
- Modalità Architetto: pianifica sistemi, specifiche e migrazioni
- Modalità Chiedi: risposte rapide, spiegazioni e documenti
- Modalità Debug: traccia problemi, aggiungi log, isola le cause principali
- Modalità Personalizzate: crea modalità specializzate per il tuo team o flusso di lavoro

Scopri di più: [Usare le Modalità](https://docs.zoocode.dev/basic-usage/using-modes) • [Modalità personalizzate](https://docs.zoocode.dev/advanced-usage/custom-modes)

## Configurazione e sviluppo locale

1. **Clona** il repository:

```sh
git clone https://github.com/Bob8259/Qoo-Code.git
```

2. **Installa le dipendenze**:

```sh
pnpm install
```

3. **Esegui l'estensione**:

Ci sono diversi modi per eseguire l'estensione Qoo Code:

### Modalità di sviluppo (F5)

Per lo sviluppo attivo, usa il debug integrato di VSCode:

Premi `F5` (o vai su **Esegui** → **Avvia debug**) in VSCode. Si aprirà una nuova finestra di VSCode con l'estensione Qoo Code in esecuzione.

- Al termine della compilazione della webview, esegui **Developer: Reload Webviews** per vedere le modifiche.
- Anche le modifiche all'estensione principale verranno ricaricate automaticamente a caldo.

## License

[Apache 2.0 © 2026 Qoo Code](../../LICENSE)
