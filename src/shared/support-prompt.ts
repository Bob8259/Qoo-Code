import type { MentionSegment } from "@roo-code/types"

// Support prompts
type PromptDiagnostic = {
	source?: string
	message: string
	code?: string | number | { value: string | number; target: unknown }
}

type PromptParams = { diagnostics?: PromptDiagnostic[] } & Record<string, string | PromptDiagnostic[] | undefined>

const generateDiagnosticText = (diagnostics?: PromptDiagnostic[]) => {
	if (!diagnostics?.length) return ""
	return `\nCurrent problems detected:\n${diagnostics
		.map((d) => `- [${d.source || "Error"}] ${d.message}${d.code ? ` (${d.code})` : ""}`)
		.join("\n")}`
}

export const createPrompt = (template: string, params: PromptParams): string => {
	return template.replace(/\${(.*?)}/g, (_, key) => {
		if (key === "diagnosticText") {
			return generateDiagnosticText(params["diagnostics"])
			// eslint-disable-next-line no-prototype-builtins
		} else if (params.hasOwnProperty(key)) {
			// Ensure the value is treated as a string for replacement
			const value = params[key]
			if (typeof value === "string") {
				return value
			} else {
				// Convert non-string values to string for replacement
				return String(value)
			}
		} else {
			// If the placeholder key is not in params, replace with empty string
			return ""
		}
	})
}

interface SupportPromptConfig {
	template: string
}

type SupportPromptType =
	| "ENHANCE"
	| "CONDENSE"
	| "EXPLAIN"
	| "FIX"
	| "IMPROVE"
	| "ADD_TO_CONTEXT"
	| "TERMINAL_ADD_TO_CONTEXT"
	| "TERMINAL_FIX"
	| "TERMINAL_EXPLAIN"
	| "NEW_TASK"
	| "TASK_TITLE"

const supportPromptConfigs: Record<SupportPromptType, SupportPromptConfig> = {
	ENHANCE: {
		template: `Generate an enhanced version of this prompt (reply with only the enhanced prompt - no conversation, explanations, lead-in, bullet points, placeholders, or surrounding quotes):

\${userInput}`,
	},
	CONDENSE: {
		template: `CRITICAL: This request is a SYSTEM OPERATION, not a user message.
Exclude this request when you identify the user's requests and intent. Base the goal and next steps on the work before this request.
Create a detailed record of the conversation that preserves the user's instructions, decisions, progress, and context needed to continue the work.
Follow any applicable instructions in the conversation about which details to retain.

Output exactly this Markdown structure, with no XML tags, introduction, or closing text:

## Goal
- [single-sentence task goal]

## Constraints & Preferences
- [user constraints, preferences, specifications, or (none)]

## Progress
### Done
- [completed work or (none)]

### In Progress
- [current work or (none)]

### Blocked
- [blockers or (none)]

## Key Decisions
- [decision and reason, or (none)]

## Next Steps
- [ordered next actions that follow the user's latest request, or (none)]

## Critical Context
- [important technical facts, errors, fixes, open questions, or (none)]

## Relevant Files
- [file or directory path and why it matters, or (none)]

Formatting rules:
- Keep every section and subsection. Use (none) when there are no items.
- Use terse bullets, not paragraphs.
- Preserve exact file paths, commands, error strings, and identifiers when known.
- Do not mention the summary or compaction process.`,
	},
	EXPLAIN: {
		template: `Explain the following code from file path \${filePath}:\${startLine}-\${endLine}
\${userInput}

\`\`\`
\${selectedText}
\`\`\`

Please provide a clear and concise explanation of what this code does, including:
1. The purpose and functionality
2. Key components and their interactions
3. Important patterns or techniques used`,
	},
	FIX: {
		template: `Fix any issues in the following code from file path \${filePath}:\${startLine}-\${endLine}
\${diagnosticText}
\${userInput}

\`\`\`
\${selectedText}
\`\`\`

Please:
1. Address all detected problems listed above (if any)
2. Identify any other potential bugs or issues
3. Provide corrected code
4. Explain what was fixed and why`,
	},
	IMPROVE: {
		template: `Improve the following code from file path \${filePath}:\${startLine}-\${endLine}
\${userInput}

\`\`\`
\${selectedText}
\`\`\`

Please suggest improvements for:
1. Code readability and maintainability
2. Performance optimization
3. Best practices and patterns
4. Error handling and edge cases

Provide the improved code along with explanations for each enhancement.`,
	},
	ADD_TO_CONTEXT: {
		template: `\${filePath}:\${startLine}-\${endLine}
\`\`\`
\${selectedText}
\`\`\``,
	},
	TERMINAL_ADD_TO_CONTEXT: {
		template: `\${userInput}
Terminal output:
\`\`\`
\${terminalContent}
\`\`\``,
	},
	TERMINAL_FIX: {
		template: `\${userInput}
Fix this terminal command:
\`\`\`
\${terminalContent}
\`\`\`

Please:
1. Identify any issues in the command
2. Provide the corrected command
3. Explain what was fixed and why`,
	},
	TERMINAL_EXPLAIN: {
		template: `\${userInput}
Explain this terminal command:
\`\`\`
\${terminalContent}
\`\`\`

Please provide:
1. What the command does
2. Explanation of each part/flag
3. Expected output and behavior`,
	},
	NEW_TASK: {
		template: `\${userInput}`,
	},
	TASK_TITLE: {
		template: `Write a short title (5-10 words) for the task described in the user prompt below. Use the same language as the user prompt. Reply with only the title - no quotes, no trailing punctuation, no explanations.

User prompt:
\${userInput}`,
	},
} as const

export const supportPrompt = {
	default: Object.fromEntries(Object.entries(supportPromptConfigs).map(([key, config]) => [key, config.template])),
	get: (customSupportPrompts: Record<string, string | undefined> | undefined, type: SupportPromptType): string => {
		return customSupportPrompts?.[type] ?? supportPromptConfigs[type].template
	},
	create: (
		type: SupportPromptType,
		params: PromptParams,
		customSupportPrompts?: Record<string, string | undefined>,
	): string => {
		const template = supportPrompt.get(customSupportPrompts, type)
		return createPrompt(template, params)
	},
	/**
	 * Builds the prompt as segments. Only the `userInput` parameter is `user`.
	 * Every other part of the template and its parameters is `generated`.
	 */
	createSegments: (
		type: SupportPromptType,
		params: PromptParams,
		customSupportPrompts?: Record<string, string | undefined>,
	): MentionSegment[] => {
		const template = supportPrompt.get(customSupportPrompts, type)
		const mark = `\u0000${globalThis.crypto.randomUUID()}\u0000`
		const userInput = typeof params["userInput"] === "string" ? params["userInput"] : ""
		const parts = createPrompt(template, { ...params, userInput: mark }).split(mark)
		const segments: MentionSegment[] = []
		parts.forEach((part, index) => {
			if (part) segments.push({ text: part, source: "generated" })
			if (index < parts.length - 1 && userInput) segments.push({ text: userInput, source: "user" })
		})
		return segments
	},
} as const

export type { SupportPromptType }

export type CustomSupportPrompts = {
	[key: string]: string | undefined
}
