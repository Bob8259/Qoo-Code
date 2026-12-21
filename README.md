# Qoo Code

> Your AI development team in your editor, with a focus on precision and simplicity.

Qoo Code is a fork of [Zoo Code](https://github.com/Zoo-Code-Org/Zoo-Code), which continues the work of [Roo Code](https://github.com/RooCodeInc/Roo-Code). We thank both projects and their communities for their contributions.

## Why Qoo Code?

The author keeps an eggplant plush toy on their desk. In Chinese, eggplant is **茄子** (qié zi); the first character, **茄**, starts with Q in pinyin. The name Qoo Code comes from that plush and also honors Roo Code and Zoo Code.

## The Qoo Code Philosophy: Less is More

Qoo Code aims to keep prompts and context clear and focused. It gives users control over their workflow and favors explicit instructions over unnecessary prompt noise. Use a project-level [AGENTS.md](./AGENTS.md), or an equivalent rules file, to describe how the agent should work, what it should avoid, and how the repository is organized. Review the agent's work and choose approval settings that fit your needs.

### Key Enhancements

- **Structured context condensation:** The default condensation prompt asks for a structured Markdown summary of the task, constraints, progress, decisions, and next steps. Its design is adapted from [OpenCode](https://github.com/anomalyco/opencode). You can enter `/condense` in chat to request condensation of the current conversation.
- **Focused prompts:** Environment details omit visible editor files and automatic workspace file listings. Open tabs and other enabled context remain available. The agent can list files when needed.
- **Language and modes:** Prompts do not impose a default response language. An explicitly saved language preference still applies. Built-in modes use concise instructions, and you can customize them.
- **Queued messages and steering:** Queue messages while a task runs, or steer the task with a queued message. Queued feedback can also be delivered at completion instead of accepting the completion result.
- **OS notifications:** The extension can send system notifications when a task completes or asks a follow-up question, subject to the operating system and notification availability.
- **Previous user-message navigation:** Navigate to earlier user messages in the current task from the chat view.
- **Literal file edits:** The native `apply_diff` tool uses literal search and replacement for an existing file. See the example below.

## Edit an Existing File

The native `apply_diff` tool replaces literal text in one existing file. Supply `file_path`, a non-empty `old_string`, and `new_string`. The match must be unique unless `replace_all` is `true`. Use an empty `new_string` to delete a match. Text, whitespace, and line endings must match exactly. Remove line-number prefixes from text copied from `read_file`.

```json
{
	"file_path": "src/example.ts",
	"old_string": "const enabled = false",
	"new_string": "const enabled = true",
	"replace_all": false
}
```

Existing calls in task history that use the older `path` and `diff` marker format remain supported.

## Local Setup and Development

1. Clone the repository:

    ```sh
    git clone https://github.com/Bob8259/Qoo-Code.git
    ```

2. Install dependencies:

    ```sh
    pnpm install
    ```

3. Open the repository in VS Code and press `F5`, or select **Run > Start Debugging**, to open an Extension Development Host with the extension running.

## Why Changes Are Not Submitted Upstream to Zoo Code

Qoo Code remains a fork because its product direction and prompt and context choices can differ from Zoo Code's plans and interfaces. Zoo Code also has its own review priorities and backlog. Changes developed with AI assistance need suitable human review and tests before they can meet another project's contribution standards. This repository can serve as a reference for maintainers who want to evaluate or reimplement an idea with appropriate tests and alignment.

## Languages

The following pages retain selected translated material from the Zoo Code documentation. They have not yet been fully updated to match this Qoo README; use this English page for the current Qoo description.

- [Català](locales/ca/README.md)
- [Deutsch](locales/de/README.md)
- [Español](locales/es/README.md)
- [Français](locales/fr/README.md)
- [हिंदी](locales/hi/README.md)
- [Bahasa Indonesia](locales/id/README.md)
- [Italiano](locales/it/README.md)
- [日本語](locales/ja/README.md)
- [한국어](locales/ko/README.md)
- [Nederlands](locales/nl/README.md)
- [Polski](locales/pl/README.md)
- [Português (BR)](locales/pt-BR/README.md)
- [Русский](locales/ru/README.md)
- [Türkçe](locales/tr/README.md)
- [Tiếng Việt](locales/vi/README.md)
- [简体中文](locales/zh-CN/README.md)
- [繁體中文](locales/zh-TW/README.md)

## License

[Apache 2.0 © 2026 Qoo Code](./LICENSE)
