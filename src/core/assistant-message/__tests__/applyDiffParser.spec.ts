import { NativeToolCallParser } from "../NativeToolCallParser"

describe("apply_diff native arguments", () => {
	it.each([
		{ file_path: "a.txt", old_string: "a", new_string: "", replace_all: false },
		{ file_path: "a.txt", old_string: "a", new_string: "b", replace_all: true },
		{ path: "a.txt", diff: "legacy markers" },
	])("preserves valid calls", (args) => {
		const result = NativeToolCallParser.parseToolCall({
			id: "1",
			name: "apply_diff",
			arguments: JSON.stringify(args),
		})
		expect(result?.type).toBe("tool_use")
		if (result?.type !== "tool_use") throw new Error("Expected a tool call")
		expect(result.nativeArgs).toEqual(args)
	})

	it.each([
		{ file_path: "a.txt", old_string: "a", new_string: "b", replace_all: false },
		{ path: "a.txt", diff: "legacy markers" },
	])("preserves streamed calls", (args) => {
		const scope = {}
		const key = NativeToolCallParser.makeStreamingKey("1", "apply_diff")
		NativeToolCallParser.startStreamingToolCall("1", "apply_diff", scope)
		const json = JSON.stringify(args)
		const partial = NativeToolCallParser.processStreamingChunk(key, json.slice(0, -1), scope)
		expect(partial?.partial).toBe(true)
		NativeToolCallParser.processStreamingChunk(key, json.slice(-1), scope)
		const result = NativeToolCallParser.finalizeStreamingToolCall(key, scope)
		if (result?.type !== "tool_use") throw new Error("Expected a tool call")
		expect(result.nativeArgs).toEqual(args)
	})

	it.each([
		{ file_path: "a.txt", old_string: "a" },
		{ file_path: "a.txt", old_string: 1, new_string: "b" },
		{ file_path: "a.txt", old_string: "a", new_string: "b", replace_all: "false" },
		{ path: "a.txt", diff: "old", file_path: "b.txt", old_string: "a", new_string: "b" },
	])("rejects malformed and mixed calls", (args) => {
		expect(
			NativeToolCallParser.parseToolCall({ id: "1", name: "apply_diff", arguments: JSON.stringify(args) }),
		).toBeNull()
	})
})
