import {
	buildMismatchReport,
	detectDominantLineEnding,
	diagnoseMismatch,
	replaceLiteralString,
} from "../stringReplacement"

describe("stringReplacement", () => {
	describe("detectDominantLineEnding", () => {
		it.each([
			{ content: "a\r\nb\r\n", expected: "\r\n" },
			{ content: "a\nb\n", expected: "\n" },
			{ content: "a\r\nb\nc\n", expected: "\n" },
			{ content: "a\r\nb\r\nc\nd\r\ne\r\n", expected: "\r\n" },
			{ content: "single line", expected: "\n" },
		])("detects $expected for $content", ({ content, expected }) => {
			expect(detectDominantLineEnding(content)).toBe(expected)
		})
	})

	describe("EOL-insensitive matching and EOL-preserving writes", () => {
		it("matches LF old_string in a CRLF file and preserves CRLF", () => {
			const result = replaceLiteralString("first\r\nsecond\r\nthird\r\n", "first\nsecond", "updated\nsecond")

			expect(result).toMatchObject({ success: true, tier: "exact", replacements: 1 })
			expect(result.success && result.content).toBe("updated\r\nsecond\r\nthird\r\n")
		})

		it("matches CRLF old_string in an LF file and preserves LF", () => {
			const result = replaceLiteralString("first\nsecond\nthird\n", "first\r\nsecond", "updated\r\nsecond")

			expect(result).toMatchObject({ success: true, tier: "exact" })
			expect(result.success && result.content).toBe("updated\nsecond\nthird\n")
		})

		it("uses the dominant line ending for mixed files", () => {
			const result = replaceLiteralString("a\r\nb\r\nc\nd\r\ne\r\n", "c\nd", "c\nD")

			expect(result.success && result.content).toBe("a\r\nb\r\nc\r\nD\r\ne\r\n")
		})

		it("handles multi-line markdown code blocks with CRLF and LF", () => {
			const content = "# Title\r\n\r\n```ts\r\nconst a = 1\r\n```\r\n"
			const result = replaceLiteralString(content, "```ts\nconst a = 1\n```", "```ts\nconst a = 2\n```")

			expect(result.success && result.content).toBe("# Title\r\n\r\n```ts\r\nconst a = 2\r\n```\r\n")
		})
	})

	describe("tiered matching", () => {
		it("ignores trailing horizontal whitespace when no exact match exists", () => {
			const result = replaceLiteralString("alpha   \nbeta\t\nomega\n", "alpha\nbeta", "gamma\ndelta")

			expect(result).toMatchObject({ success: true, tier: "trailing-whitespace", replacements: 1 })
			expect(result.success && result.content).toBe("gamma\ndelta\nomega\n")
		})

		it("rejects ambiguous trailing-whitespace matches unless replace_all is true", () => {
			const content = "foo  \nbar\nfoo\t\nbar\n"
			const rejected = replaceLiteralString(content, "foo\nbar", "x")

			expect(rejected).toMatchObject({
				success: false,
				reason: "multiple-matches",
				count: 2,
				matchLines: [1, 3],
			})

			const replaced = replaceLiteralString(content, "foo\nbar", "x", { replaceAll: true })
			expect(replaced.success && replaced.content).toBe("x\nx\n")
		})

		it("does not silently match indentation differences", () => {
			const result = replaceLiteralString("if (x) {\n\treturn 1\n}\n", "if (x) {\n    return 1\n}", "changed")

			expect(result).toMatchObject({ success: false, reason: "no-match" })
			if (!result.success) {
				expect(result.error).toContain("indentation differs on line 2")
				expect(result.error).toContain("Lines 1-3")
			}
		})

		it("tolerates literal escaped \\r\\n artifacts when the literal text is absent", () => {
			const content = 'line1\r\nline2\r\nconst sep = "\\r\\n"\r\n'
			const result = replaceLiteralString(content, "line1\\r\\nline2", "changed\\r\\nline2")

			expect(result).toMatchObject({ success: true, tier: "escaped-line-endings" })
			expect(result.success && result.content).toBe('changed\r\nline2\r\nconst sep = "\\r\\n"\r\n')
		})

		it("keeps legitimate escape sequences literal when an exact match exists", () => {
			const content = 'const sep = "a\\r\\nb";\n'
			const result = replaceLiteralString(content, "a\\r\\nb", "x")

			expect(result).toMatchObject({ success: true, tier: "exact" })
			expect(result.success && result.content).toBe('const sep = "x";\n')
		})

		it("rejects identical strings after normalizing line endings", () => {
			const result = replaceLiteralString("a\nb\n", "a\r\nb", "a\nb")

			expect(result).toMatchObject({ success: false, reason: "identical" })
		})
	})

	describe("mismatch diagnostics", () => {
		it("reports line-ending differences, candidate lines and recovery advice without echoing file text", () => {
			const content = "const SECRET_VALUE = 1\r\nconst other = 2\r\nconst third = 3\r\n"
			const oldString = "const SECRET_VALUE = 1\nconst other = 9\nconst third = 3"
			const result = replaceLiteralString(content, oldString, "x", { filePath: "/workspace/file.ts" })

			expect(result).toMatchObject({ success: false, reason: "no-match" })
			if (result.success) return

			expect(result.error).toContain("No match found for old_string in /workspace/file.ts.")
			expect(result.error).toContain("Line endings differ: file uses CRLF, old_string uses LF")
			expect(result.error).toContain("Closest candidate blocks for old_string (3 lines):")
			expect(result.error).toContain("Lines 1-3")
			expect(result.error).toContain("% similar")
			expect(result.error).toContain("Use read_file")
			expect(result.error).toContain("Do not retry the same old_string unchanged.")
			expect(result.error).toContain("use write_to_file instead")
			expect(result.error).not.toContain("SECRET_VALUE")
		})

		it("reports trailing whitespace and indentation differences on the closest candidate", () => {
			const content = "function f() {\r\n\treturn 1\r\n}\r\nconst x = 2   \r\n"
			const oldString = "function f() {\n    return 1\n}\nconst x = 2"
			const report = buildMismatchReport(content, oldString)

			expect(report.text).toContain("trailing whitespace differs on line 4")
			expect(report.text).toContain("indentation differs on line 2")
			expect(report.diagnostics.candidates[0]).toMatchObject({ startLine: 1, endLine: 4 })
		})

		it("reports when no close candidate block exists", () => {
			const result = replaceLiteralString("alpha\nbeta\n", "zzz yyy xxx", "x")

			expect(result.success).toBe(false)
			if (!result.success) {
				expect(result.error).toContain("No close candidate block was found for old_string (1 line).")
				expect(result.error).toContain("Recovery suggestions:")
			}
		})

		it("flags literal escaped line-break text in diagnostics", () => {
			const diagnostics = diagnoseMismatch("alpha\nbeta\n", "alpha\\r\\nmissing")

			expect(diagnostics.oldStringHasLiteralEscapedCrlf).toBe(true)
		})
	})
})
