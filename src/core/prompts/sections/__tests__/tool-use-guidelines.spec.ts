import { getToolUseGuidelinesSection } from "../tool-use-guidelines"
import type { EffectiveToolPolicy } from "../../tools/effective-tool-policy"

/** Build a policy advertising `tools` as logically available. */
function policyFor(tools: string[], extra: Partial<EffectiveToolPolicy> = {}): EffectiveToolPolicy {
	return {
		tools: new Set(tools),
		hasMcpGroup: false,
		hasMcpTools: false,
		hasMcpResources: false,
		...extra,
	}
}

describe("getToolUseGuidelinesSection", () => {
	it("includes concise OpenCode-style bullets", () => {
		const guidelines = getToolUseGuidelinesSection(policyFor(["list_files"]))

		expect(guidelines).toContain("- Assess what information you already have")
		expect(guidelines).toContain("- Each tool use must be informed by previous results")
		expect(guidelines).toContain("- Wait for the result of each tool use before proceeding.")
		expect(guidelines).toContain("- Before calling a tool, confirm you have every required parameter")
	})

	it("does not require per-tool confirmation prose", () => {
		const guidelines = getToolUseGuidelinesSection(policyFor(["list_files"]))

		expect(guidelines).not.toContain("After each tool use, the user will respond with the result")
		expect(guidelines).not.toContain("<actual_tool_name>")
	})

	it("omits the list_files example when list_files is absent", () => {
		const guidelines = getToolUseGuidelinesSection(policyFor([]))

		expect(guidelines).not.toContain("the list_files tool is more effective than running a command like `ls`")
	})

	it("includes the list_files example when list_files is present", () => {
		const guidelines = getToolUseGuidelinesSection(policyFor(["list_files"]))

		expect(guidelines).toContain(
			"Choose the most appropriate tool for the current step. For example using the list_files tool is more effective than running a command like `ls` in the terminal.",
		)
	})

	it("uses ask_followup_question guidance when the tool is advertised", () => {
		const guidelines = getToolUseGuidelinesSection(policyFor(["ask_followup_question"]))

		expect(guidelines).toContain(
			"ask the user to provide the missing parameters using the ask_followup_question tool",
		)
		expect(guidelines).toContain(
			"You are only allowed to ask the user questions using the ask_followup_question tool",
		)
	})

	it("uses best-effort phrasing when ask_followup_question is absent", () => {
		const guidelines = getToolUseGuidelinesSection(policyFor([]))

		expect(guidelines).toContain("state your assumptions and proceed with the best available value")
		expect(guidelines).toContain("Provide your best-effort result and state your assumptions")
		expect(guidelines).not.toContain("ask_followup_question")
	})

	it("includes the read_file rule only when read_file is present", () => {
		expect(getToolUseGuidelinesSection(policyFor(["read_file"]))).toContain(
			"The user may provide a file's contents directly",
		)
		expect(getToolUseGuidelinesSection(policyFor(["list_files"]))).not.toContain(
			"The user may provide a file's contents directly",
		)
	})

	it("emits the MCP usage rule only when MCP is effectively available", () => {
		const mcpRule = "MCP operations should be used one at a time"

		expect(getToolUseGuidelinesSection(policyFor([], { hasMcpGroup: true, hasMcpTools: true }))).toContain(mcpRule)
		expect(getToolUseGuidelinesSection(policyFor([], { hasMcpGroup: true, hasMcpResources: true }))).toContain(
			mcpRule,
		)
		expect(getToolUseGuidelinesSection(policyFor([], { hasMcpGroup: true }))).not.toContain(mcpRule)
		expect(getToolUseGuidelinesSection(policyFor([], { hasMcpTools: true, hasMcpResources: true }))).not.toContain(
			mcpRule,
		)
	})
})
