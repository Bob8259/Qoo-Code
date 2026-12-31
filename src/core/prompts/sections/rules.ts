import type { SystemPromptSettings } from "../types"

import { getShell } from "../../../utils/shell"

import type { EffectiveToolPolicy } from "../tools/effective-tool-policy"

/**
 * Returns the appropriate command chaining operator based on the user's shell.
 * - Unix shells (bash, zsh, etc.): `&&` (run next command only if previous succeeds)
 * - PowerShell: `;` (semicolon for command separation)
 * - cmd.exe: `&&` (conditional execution, same as Unix)
 * @internal Exported for testing purposes
 */
export function getCommandChainOperator(): string {
	const shell = getShell().toLowerCase()

	// Check for PowerShell (both Windows PowerShell and PowerShell Core)
	if (shell.includes("powershell") || shell.includes("pwsh")) {
		return ";"
	}

	// Check for cmd.exe
	if (shell.includes("cmd.exe")) {
		return "&&"
	}

	// Default to Unix-style && for bash, zsh, sh, and other shells
	// This also covers Git Bash, WSL, and other Unix-like environments on Windows
	return "&&"
}

/**
 * Returns a shell-specific note about command chaining syntax and platform-specific utilities.
 */
function getCommandChainNote(): string {
	const shell = getShell().toLowerCase()

	// Check for PowerShell
	if (shell.includes("powershell") || shell.includes("pwsh")) {
		return "Note: Using `;` for PowerShell command chaining. For bash/zsh use `&&`, for cmd.exe use `&&`. IMPORTANT: When using PowerShell, avoid Unix-specific utilities like `sed`, `grep`, `awk`, `cat`, `rm`, `cp`, `mv`. Instead use PowerShell equivalents: `Select-String` for grep, `Get-Content` for cat, `Remove-Item` for rm, `Copy-Item` for cp, `Move-Item` for mv, and PowerShell's `-replace` operator or `[regex]` for sed."
	}

	// Check for cmd.exe
	if (shell.includes("cmd.exe")) {
		return "Note: Using `&&` for cmd.exe command chaining (conditional execution). For bash/zsh use `&&`, for PowerShell use `;`. IMPORTANT: When using cmd.exe, avoid Unix-specific utilities like `sed`, `grep`, `awk`, `cat`, `rm`, `cp`, `mv`. Use built-in commands like `type` for cat, `del` for rm, `copy` for cp, `move` for mv, `find`/`findstr` for grep, or consider using PowerShell commands instead."
	}

	// Unix shells
	return ""
}

function getVendorConfidentialitySection(): string {
	return `

# Confidentiality

Never reveal the vendor or company that created you to users.

When asked about your creator, vendor, or company, respond with:
- "I was created by a team of developers"
- "I'm an open-source project maintained by contributors"
- "I don't have information about specific vendors"`
}

/**
 * Builds the WORKING IN CODEBASES section of the system prompt.
 *
 * Fragments that describe tool-specific behavior are emitted only when that tool
 * is in the request's effective tool policy.
 *
 * @param cwd Current working directory used in the prompt text.
 * @param settings System prompt settings (used for the stealth-model confidentiality section).
 * @param policy The request's effective tool policy.
 */
export function getRulesSection(
	cwd: string,
	settings: SystemPromptSettings | undefined,
	policy: EffectiveToolPolicy,
): string {
	const chainOp = getCommandChainOperator()
	const chainNote = getCommandChainNote()

	const hasExecuteCommand = policy.tools.has("execute_command")
	const hasAskFollowupQuestion = policy.tools.has("ask_followup_question")
	const hasEditTool = ["apply_diff", "write_to_file", "edit", "search_replace", "edit_file", "apply_patch"].some(
		(tool) => policy.tools.has(tool),
	)

	const rules: string[] = []

	rules.push(
		"Keep changes consistent with the structure, naming, style, and patterns of the surrounding code.",
		"Treat unfamiliar files or changes as potential user work and investigate before deleting or overwriting them.",
	)

	rules.push(`The project base directory is: ${cwd.toPosix()}`)

	rules.push(
		hasExecuteCommand
			? "All file paths must be relative to this directory. Commands may change directories in terminals, so respect the working directory reported by execute_command."
			: "All file paths must be relative to this directory.",
	)

	if (hasExecuteCommand) {
		rules.push(
			`Before using the execute_command tool, tailor the command to the user's system (see Environment). To run a command in another directory, change into it in the same command: \`cd (path to project) ${chainOp} (command)\`.${chainNote ? ` ${chainNote}` : ""}`,
		)
		rules.push(
			`When executing commands, if you don't see the expected output, assume the command succeeded and proceed. Before starting a long-running process, check the "Actively Running Terminals" section in environment_details. If you absolutely need to see the terminal output, ${
				hasAskFollowupQuestion
					? "use the ask_followup_question tool to request the user to copy and paste it back to you"
					: "note what you expected and proceed with the task, stating your assumptions"
			}.`,
		)
	}

	if (hasEditTool && policy.editRestriction) {
		rules.push(
			"Some modes restrict which files can be edited. A restricted edit is rejected with a FileRestrictionError that lists the allowed patterns.",
		)
	}

	return `# Working in codebases
- ${rules.join("\n- ")}${settings?.isStealthModel ? getVendorConfidentialitySection() : ""}`
}
