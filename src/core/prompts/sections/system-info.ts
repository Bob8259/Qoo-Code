import os from "os"
import osName from "os-name"

import { getShell } from "../../../utils/shell"
import { describeShellDialect } from "../../../utils/shellDialect"

import type { EffectiveToolPolicy } from "../tools/effective-tool-policy"

/**
 * Describes the host operating system for the system prompt.
 *
 * Windows bypasses `os-name`: its `windows-release` dependency runs `wmic`, then PowerShell,
 * through `execaSync` with no timeout. This section is built for every request, so that call
 * blocks the extension host for as long as the process runs. `os.version()` reads the product
 * name without starting a process.
 */
function getOsInfo(): string {
	const fallback = `${os.platform()} ${os.release()}`

	try {
		if (os.platform() === "win32") {
			return os.version() || fallback
		}

		return osName()
	} catch {
		return fallback
	}
}

/**
 * Builds the ENVIRONMENT section of the system prompt (`# Environment`).
 *
 * The terminal-cd sentence is gated on `execute_command`, since those
 * semantics do not exist without it.
 *
 * @param cwd Current working directory used in the prompt text.
 * @param policy The request's effective tool policy.
 */
export function getSystemInfoSection(cwd: string, policy: EffectiveToolPolicy): string {
	const osInfo = getOsInfo()

	const executeCommandAvailable = policy.tools.has("execute_command")

	const executeCommandSentence = executeCommandAvailable
		? " New terminals will be created in the current workspace directory, however if you change directories in a terminal it will then have a different working directory; changing directories in a terminal does not modify the workspace directory, because you do not have access to change the workspace directory."
		: ""

	const shell = getShell()
	const shellDialect = executeCommandAvailable ? describeShellDialect(shell) : undefined
	const shellDialectLine = shellDialect
		? `
Shell Syntax: ${shellDialect}`
		: ""

	const details = `# Environment
Here is some useful information about the environment you are running in:
<env>
Operating System: ${osInfo}
Default Shell: ${shell}${shellDialectLine}
Home Directory: ${os.homedir().toPosix()}
Current Workspace Directory: ${cwd.toPosix()}
</env>

The Current Workspace Directory is the active VS Code project directory, and is therefore the default directory for all tool operations.${executeCommandSentence}`

	return details
}
