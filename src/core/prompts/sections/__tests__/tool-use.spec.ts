import { getSharedToolUseSection } from "../tool-use"
import { markdownFormattingSection } from "../markdown-formatting"

describe("getSharedToolUseSection", () => {
	it("should use the OpenCode-style Tool use heading", () => {
		const section = getSharedToolUseSection()

		expect(section.startsWith("# Tool use\n")).toBe(true)
	})

	it("should include native tool-calling instructions", () => {
		const section = getSharedToolUseSection()

		expect(section).toContain("provider-native tool-calling mechanism")
		expect(section).toContain("Do not include XML markup or examples")
	})

	it("should require at least one tool per assistant response", () => {
		const section = getSharedToolUseSection()

		expect(section).toContain("You must call at least one tool per assistant response")
	})

	it("should NOT include single tool per message restriction", () => {
		const section = getSharedToolUseSection()

		expect(section).not.toContain("You must use exactly one tool call per assistant response")
		expect(section).not.toContain("Do not call zero tools or more than one tool")
	})

	it("should NOT include XML formatting instructions", () => {
		const section = getSharedToolUseSection()

		expect(section).not.toContain("<actual_tool_name>")
		expect(section).not.toContain("</actual_tool_name>")
	})
})

describe("markdownFormattingSection", () => {
	it("uses the OpenCode Harness section with Markdown and parallel tool guidance", () => {
		const section = markdownFormattingSection()

		expect(section.startsWith("# Harness\n")).toBe(true)
		expect(section).toContain("Responses are rendered as GitHub-flavored Markdown.")
		expect(section).toContain("Run independent tool calls in parallel. They run at the same time")
	})
})
