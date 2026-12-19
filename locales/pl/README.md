# Qoo Code

Qoo Code is a fork of [Zoo Code](https://github.com/Zoo-Code-Org/Zoo-Code), which builds on [Roo Code](https://github.com/RooCodeInc/Roo-Code). This page retains selected translated information from Zoo Code. For the current Qoo features and setup, see the [English README](../../README.md).

## Co Qoo Code może zrobić dla CIEBIE?

- Generowanie kodu z opisów w języku naturalnym
- Dostosuj się za pomocą trybów: Kod, Architekt, Zapytaj, Debugowanie i Tryby niestandardowe
- Refaktoryzacja i debugowanie istniejącego kodu
- Pisanie i aktualizowanie dokumentacji
- Odpowiadanie na pytania dotyczące Twojej bazy kodu
- Automatyzacja powtarzalnych zadań
- Wykorzystanie serwerów MCP

## Tryby

Qoo Code dostosowuje się do Twojego sposobu pracy, a nie odwrotnie:

- Tryb Kod: codzienne kodowanie, edycje i operacje na plikach
- Tryb Architekt: planowanie systemów, specyfikacji i migracji
- Tryb Zapytaj: szybkie odpowiedzi, wyjaśnienia i dokumenty
- Tryb Debugowanie: śledzenie problemów, dodawanie logów, izolowanie przyczyn źródłowych
- Tryby niestandardowe: buduj specjalistyczne tryby dla swojego zespołu lub przepływu pracy

Więcej: [Korzystanie z trybów](https://docs.zoocode.dev/basic-usage/using-modes) • [Tryby niestandardowe](https://docs.zoocode.dev/advanced-usage/custom-modes)

## Konfiguracja lokalna i programowanie

1. **Sklonuj** repozytorium:

```sh
git clone https://github.com/Bob8259/Qoo-Code.git
```

2. **Zainstaluj zależności**:

```sh
pnpm install
```

3. **Uruchom rozszerzenie**:

Istnieje kilka sposobów na uruchomienie rozszerzenia Qoo Code:

### Tryb deweloperski (F5)

Do aktywnego programowania użyj wbudowanego debugowania VSCode:

Naciśnij `F5` (lub przejdź do **Uruchom** → **Rozpocznij debugowanie**) w VSCode. Otworzy to nowe okno VSCode z uruchomionym rozszerzeniem Qoo Code.

- Po zakończeniu kompilacji widoku internetowego uruchom **Developer: Reload Webviews**, aby zobaczyć zmiany.
- Zmiany w rdzeniu rozszerzenia również zostaną automatycznie przeładowane na gorąco.

## License

[Apache 2.0 © 2026 Qoo Code](../../LICENSE)
