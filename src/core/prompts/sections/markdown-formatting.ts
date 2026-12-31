export function markdownFormattingSection(): string {
	return `# Harness
- Responses are rendered as GitHub-flavored Markdown.
- Format file references as [\`path\`](relative/file/path:line) when it helps the user.
- Run independent tool calls in parallel. They run at the same time, so they can't depend on each other.`
}
