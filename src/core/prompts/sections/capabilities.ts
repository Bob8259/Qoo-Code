import type { EffectiveToolPolicy } from "../tools/effective-tool-policy"

/**
 * Builds the CAPABILITIES section of the system prompt (`# Capabilities`).
 *
 * Every capability claim is emitted only when its tool is in the request's
 * effective tool policy (the single source of truth shared by prompt
 * generation, API tool construction, runtime validation, and preview). This
 * keeps the prose consistent with what the model can actually call for the mode.
 *
 * @param policy The request's effective tool policy.
 */
export function getCapabilitiesSection(policy: EffectiveToolPolicy): string {
	const tools = policy.tools
	const hasEditTool = tools.has("write_to_file") || tools.has("apply_diff") || tools.has("edit")

	const clauses: string[] = []
	if (tools.has("execute_command")) {
		clauses.push("execute CLI commands on the user's computer")
	}
	if (tools.has("list_files")) {
		clauses.push("list files")
	}
	if (tools.has("codebase_search")) {
		clauses.push("semantically search the codebase")
	}
	if (tools.has("search_files")) {
		clauses.push("regex search")
	}
	if (tools.has("read_file")) {
		clauses.push("read files")
	}
	if (hasEditTool) {
		clauses.push("write and edit files")
	}

	const capabilitySentence =
		clauses.length > 0
			? `You have access to tools that let you ${clauses.join(", ")}.`
			: "You have access to a limited set of tools for this mode; only the tools you are provided may be called."

	const editRestrictionSuffix =
		hasEditTool && policy.editRestriction
			? ` (in this mode only files matching '${policy.editRestriction.fileRegex}' can be edited${
					policy.editRestriction.description ? ` — ${policy.editRestriction.description}` : ""
				})`
			: ""

	const bullets: string[] = []

	if (tools.has("list_files")) {
		bullets.push(
			"If you need to explore directories outside the workspace, you can use the list_files tool. Pass `true` for `recursive` to list nested files.",
		)
	}

	if (tools.has("execute_command")) {
		bullets.push(
			"You can use the execute_command tool to run CLI commands. Prefer commands over one-off scripts, and explain what each command does.",
		)
	}

	if (policy.hasMcpGroup && (policy.hasMcpTools || policy.hasMcpResources)) {
		bullets.push("MCP servers can provide additional tools and resources available to this mode.")
	}

	const body = bullets.length > 0 ? `\n${bullets.map((bullet) => `- ${bullet}`).join("\n")}` : ""

	return `# Capabilities
${capabilitySentence}${editRestrictionSuffix}${body}`
}
