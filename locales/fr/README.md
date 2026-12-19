# Qoo Code

Qoo Code is a fork of [Zoo Code](https://github.com/Zoo-Code-Org/Zoo-Code), which builds on [Roo Code](https://github.com/RooCodeInc/Roo-Code). This page retains selected translated information from Zoo Code. For the current Qoo features and setup, see the [English README](../../README.md).

## Que peut faire Qoo Code pour VOUS ?

- Générer du code à partir de descriptions en langage naturel
- S'adapter avec les Modes : Code, Architecte, Demande, Débogage et Modes Personnalisés
- Refactoriser & déboguer du code existant
- Rédiger & mettre à jour la documentation
- Répondre aux questions sur votre base de code
- Automatiser les tâches répétitives
- Utiliser les serveurs MCP

## Modes

Qoo Code s'adapte à votre façon de travailler, pas l'inverse :

- Mode Code : codage quotidien, modifications et opérations sur les fichiers
- Mode Architecte : planifier les systèmes, les spécifications et les migrations
- Mode Demande : réponses rapides, explications et documents
- Mode Débogage : tracer les problèmes, ajouter des journaux, isoler les causes profondes
- Modes Personnalisés : créez des modes spécialisés pour votre équipe ou votre flux de travail

En savoir plus : [Utiliser les Modes](https://docs.zoocode.dev/basic-usage/using-modes) • [Modes personnalisés](https://docs.zoocode.dev/advanced-usage/custom-modes)

## Configuration et développement local

1. **Clonez** le dépôt :

```sh
git clone https://github.com/Bob8259/Qoo-Code.git
```

2. **Installez les dépendances** :

```sh
pnpm install
```

3. **Exécutez l'extension** :

Il existe plusieurs façons d'exécuter l'extension Qoo Code :

### Mode développement (F5)

Pour un développement actif, utilisez le débogage intégré de VSCode :

Appuyez sur `F5` (ou allez dans **Exécuter** → **Démarrer le débogage**) dans VSCode. Cela ouvrira une nouvelle fenêtre VSCode avec l'extension Qoo Code en cours d'exécution.

- Après la compilation de la vue Web, exécutez **Developer: Reload Webviews** pour voir les modifications.
- Les modifications apportées à l'extension principale se rechargeront également à chaud automatiquement.

## License

[Apache 2.0 © 2026 Qoo Code](../../LICENSE)
