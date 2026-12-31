import type { EffectiveToolPolicy } from "../tools/effective-tool-policy"

/**
 * Builds the tool-use bullets that follow the `# Tool use` intro.
 *
 * The list_files example, ask guidance, read_file rule, and MCP rule are each
 * emitted only when the matching tool is in the request's effective tool policy.
 *
 * @param policy The request's effective tool policy.
 */
export function getToolUseGuidelinesSection(policy: EffectiveToolPolicy): string {
	const listExample = policy.tools.has("list_files")
		? " For example using the list_files tool is more effective than running a command like `ls` in the terminal."
		: ""
	const askStep = policy.tools.has("ask_followup_question")
		? "ask the user to provide the missing parameters using the ask_followup_question tool"
		: "state your assumptions and proceed with the best available value"

	const guidelines: string[] = [
		`Assess what information you already have and what you need to proceed. Choose the most appropriate tool for the current step.${listExample}`,
		"Each tool use must be informed by previous results. Do not assume the outcome of any tool use.",
		"Wait for the result of each tool use before proceeding.",
		`Before calling a tool, confirm you have every required parameter. If a required parameter is missing, ${askStep}.`,
	]

	if (policy.tools.has("ask_followup_question")) {
		guidelines.push(
			"You are only allowed to ask the user questions using the ask_followup_question tool. Use it only when you need details that the available tools cannot provide, and provide 2-4 specific, actionable suggestions.",
		)
	} else {
		guidelines.push(
			"Provide your best-effort result and state your assumptions; the user may respond with feedback after completion.",
		)
	}

	if (policy.tools.has("read_file")) {
		guidelines.push(
			"The user may provide a file's contents directly in their message, in which case you shouldn't use the read_file tool to get the file contents again since you already have it.",
		)
	}

	if (policy.hasMcpGroup && (policy.hasMcpTools || policy.hasMcpResources)) {
		guidelines.push("MCP operations should be used one at a time. Wait for the result before the next operation.")
	}

	return `- ${guidelines.join("\n- ")}`
}
