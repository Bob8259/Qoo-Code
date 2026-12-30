// npx vitest run core/tools/__tests__/applyDiffTool.outsideWorkspace.spec.ts

import fs from "fs/promises"
import path from "path"

import type { ClineSayTool } from "@roo-code/types"

import type { ToolUse } from "../../../shared/tools"
import { isPathOutsideWorkspace } from "../../../utils/pathUtils"
import { fileExistsAtPath } from "../../../utils/fs"
import { checkAutoApproval } from "../../auto-approval"
import { baseState } from "../../auto-approval/__tests__/fixtures"
import type { Task } from "../../task/Task"
import type { ToolCallbacks } from "../BaseTool"
import { applyDiffTool } from "../ApplyDiffTool"

vi.mock("@roo-code/telemetry", () => ({
	TelemetryService: { instance: { captureDiffApplicationError: vi.fn() } },
}))

vi.mock("fs/promises", () => ({
	default: {
		readFile: vi.fn(),
		// ApplyDiffTool stats around its own read to capture the version token its guarded publish
		// consumes, so the fs double has to carry a stat. Rejecting keeps the fixture honest about
		// the case the code already tolerates: no stat, no token, publish unguarded-by-token.
		stat: vi
			.fn()
			.mockRejectedValue(Object.assign(new Error("ENOENT: no such file or directory"), { code: "ENOENT" })),
	},
}))

vi.mock("../../../utils/fs", () => ({
	fileExistsAtPath: vi.fn().mockResolvedValue(true),
}))

vi.mock("../../../utils/path", () => ({
	getReadablePath: vi.fn((_cwd: string, relPath?: string) => relPath ?? ""),
}))

vi.mock("../../../utils/pathUtils", () => ({
	isPathOutsideWorkspace: vi.fn(),
}))

vi.mock("../../prompts/responses", () => ({
	formatResponse: {
		toolError: vi.fn((message: string) => `Error: ${message}`),
		rooIgnoreError: vi.fn((filePath: string) => `Access denied: ${filePath}`),
		createPrettyPatch: vi.fn(() => "mock-diff"),
	},
}))

vi.mock("../../diff/stats", () => ({
	sanitizeUnifiedDiff: vi.fn((diff: string) => diff),
	computeDiffStats: vi.fn(() => ({ additions: 1, deletions: 1 })),
}))

vi.mock("vscode", () => ({
	window: { showWarningMessage: vi.fn() },
	env: { openExternal: vi.fn() },
	Uri: { parse: vi.fn() },
	workspace: {
		get workspaceFolders() {
			return [{ uri: { fsPath: path.resolve(CWD) } }]
		},
	},
}))

const CWD = "/workspace"
const INSIDE_PATH = "src/index.ts"
const OUTSIDE_PATH = "/home/me/.zshrc"
const DIFF = "<<<<<<< SEARCH\nold\n=======\nnew\n>>>>>>> REPLACE"

const cases = [
	{ name: "a file outside the workspace", relPath: OUTSIDE_PATH, isOutside: true },
	{ name: "a file inside the workspace", relPath: INSIDE_PATH, isOutside: false },
]

const approvalPaths = [
	{ name: "diff view", preventFocusDisruption: false },
	{ name: "preventFocusDisruption", preventFocusDisruption: true },
]

describe("ApplyDiffTool isOutsideWorkspace", () => {
	let askApproval: ReturnType<typeof vi.fn<ToolCallbacks["askApproval"]>>

	function createTask(preventFocusDisruption = false): Task {
		const task = {
			cwd: CWD,
			consecutiveMistakeCount: 0,
			consecutiveMistakeCountForApplyDiff: new Map<string, number>(),
			didEditFile: false,
			api: { getModel: () => ({ id: "claude-test" }) },
			rooIgnoreController: { validateAccess: vi.fn().mockReturnValue(true) },
			rooProtectedController: { isWriteProtected: vi.fn().mockReturnValue(false) },
			providerRef: {
				deref: vi.fn().mockReturnValue({
					getState: vi.fn().mockResolvedValue({
						diagnosticsEnabled: false,
						writeDelayMs: 0,
						experiments: { preventFocusDisruption },
					}),
				}),
			},
			diffStrategy: {
				getName: () => "test",
				applyDiff: vi.fn().mockResolvedValue({ success: true, content: "new\n" }),
			},
			diffViewProvider: {
				editType: undefined,
				originalContent: "",
				open: vi.fn().mockImplementation(async function () {
					// The real open() re-reads the file and records that text as the save baseline; ApplyDiffTool
					// compares that baseline against its own read and fails closed when they differ, so the
					// double has to emulate the re-read instead of a no-op.
					task.diffViewProvider.originalContent = "old\n"
				}),
				update: vi.fn().mockResolvedValue(undefined),
				reset: vi.fn().mockResolvedValue(undefined),
				revertChanges: vi.fn().mockResolvedValue(undefined),
				saveChanges: vi.fn().mockResolvedValue(undefined),
				saveDirectly: vi.fn().mockResolvedValue(undefined),
				scrollToFirstDiff: vi.fn(),
				pushToolWriteResult: vi.fn().mockResolvedValue("Changes successfully applied."),
			},
			fileContextTracker: { trackFileContext: vi.fn().mockResolvedValue(undefined) },
			say: vi.fn().mockResolvedValue(undefined),
			ask: vi.fn().mockResolvedValue(undefined),
			recordToolError: vi.fn(),
			processQueuedMessages: vi.fn(),
			sayAndCreateMissingParamError: vi.fn().mockResolvedValue("Missing param error"),
		}
		// The double provides only the Task members that ApplyDiffTool.execute and handlePartial read.
		return task as unknown as Task
	}

	async function runExecute(relPath: string, isOutside: boolean, preventFocusDisruption = false): Promise<string> {
		vi.mocked(isPathOutsideWorkspace).mockReturnValue(isOutside)

		await applyDiffTool.execute({ path: relPath, diff: DIFF }, createTask(preventFocusDisruption), {
			askApproval,
			handleError: vi.fn().mockResolvedValue(undefined),
			pushToolResult: vi.fn(),
			toolCallId: "tool-call-1",
		})

		expect(askApproval).toHaveBeenCalledTimes(1)
		return String(askApproval.mock.calls[0][1])
	}

	beforeEach(() => {
		vi.clearAllMocks()
		vi.mocked(isPathOutsideWorkspace).mockReset()
		applyDiffTool.resetPartialState()
		vi.mocked(fs.readFile).mockResolvedValue("old\n")
		askApproval = vi.fn<ToolCallbacks["askApproval"]>().mockResolvedValue(true)
	})

	it.each([
		{ content: "old\r\nend\r\n", old: "old", replacement: "$&", expected: "$&\r\nend\r\n" },
		{ content: "<<<<<<<" + " SEARCH\n", old: "<<<<<<<" + " SEARCH", replacement: "done", expected: "done\n" },
		{ content: "a.* a.*\n", old: "a.*", replacement: "", expected: " \n", replaceAll: true },
		{
			content: "first\r\nsecond\r\nthird\r\n",
			old: "first\nsecond",
			replacement: "updated\nsecond",
			expected: "updated\r\nsecond\r\nthird\r\n",
		},
		{
			content: "first\nsecond\nthird\n",
			old: "first\r\nsecond",
			replacement: "updated\r\nsecond",
			expected: "updated\nsecond\nthird\n",
		},
		{
			content: "old\r\nold\r\n",
			old: "old",
			replacement: "new",
			expected: "new\r\nnew\r\n",
			replaceAll: true,
		},
	])(
		"applies literal replacement and preserves file content",
		async ({ content, old, replacement, expected, replaceAll }) => {
			vi.mocked(fs.readFile).mockResolvedValue(content)
			const task = createTask()
			await applyDiffTool.execute(
				{ file_path: INSIDE_PATH, old_string: old, new_string: replacement, replace_all: replaceAll },
				task,
				{
					askApproval,
					handleError: vi.fn(),
					pushToolResult: vi.fn(),
					toolCallId: "test",
				},
			)
			expect(task.diffViewProvider.update).toHaveBeenCalledWith(expected, true, true)
			expect(askApproval).toHaveBeenCalledOnce()
			expect(task.fileContextTracker.trackFileContext).toHaveBeenCalled()
		},
	)

	it("ignores trailing horizontal whitespace and preserves CRLF", async () => {
		vi.mocked(fs.readFile).mockResolvedValue("first   \r\nsecond\t\r\n")
		const task = createTask()
		await applyDiffTool.execute(
			{ file_path: INSIDE_PATH, old_string: "first\nsecond", new_string: "updated\nsecond" },
			task,
			{
				askApproval,
				handleError: vi.fn(),
				pushToolResult: vi.fn(),
				toolCallId: "test",
			},
		)

		expect(task.diffViewProvider.update).toHaveBeenCalledWith("updated\r\nsecond\r\n", true, true)
		expect(askApproval).toHaveBeenCalledOnce()
	})

	it("rejects ambiguous trailing-whitespace matches and honors replace_all", async () => {
		vi.mocked(fs.readFile).mockResolvedValue("a  \nb\na\t\nb\n")
		const pushToolResult = vi.fn()
		await applyDiffTool.execute({ file_path: INSIDE_PATH, old_string: "a\nb", new_string: "x" }, createTask(), {
			askApproval,
			handleError: vi.fn(),
			pushToolResult,
			toolCallId: "test",
		})

		expect(askApproval).not.toHaveBeenCalled()
		const rejectedOutput = String(pushToolResult.mock.calls[0][0])
		expect(rejectedOutput).toContain("Found 2 matches")
		expect(rejectedOutput).toContain("replace_all")

		const task = createTask()
		await applyDiffTool.execute(
			{ file_path: INSIDE_PATH, old_string: "a\nb", new_string: "x", replace_all: true },
			task,
			{
				askApproval,
				handleError: vi.fn(),
				pushToolResult: vi.fn(),
				toolCallId: "test",
			},
		)

		expect(task.diffViewProvider.update).toHaveBeenCalledWith("x\nx\n", true, true)
	})

	it("returns actionable diagnostics for a literal mismatch", async () => {
		vi.mocked(fs.readFile).mockResolvedValue("const SECRET_VALUE = 1\r\nconst other = 2\r\nconst third = 3\r\n")
		const pushToolResult = vi.fn()
		const task = createTask()
		await applyDiffTool.execute(
			{
				file_path: INSIDE_PATH,
				old_string: "const SECRET_VALUE = 1\nconst other = 9\nconst third = 3",
				new_string: "x",
			},
			task,
			{
				askApproval,
				handleError: vi.fn(),
				pushToolResult,
				toolCallId: "test",
			},
		)

		expect(askApproval).not.toHaveBeenCalled()
		expect(task.didToolFailInCurrentTurn).toBe(true)
		const output = String(pushToolResult.mock.calls[0][0])
		expect(output).toContain("No match found for old_string")
		expect(output).toContain("Line endings differ: file uses CRLF, old_string uses LF")
		expect(output).toContain("Closest candidate blocks")
		expect(output).toContain("Lines 1-3")
		expect(output).toContain("% similar")
		expect(output).toContain("Use read_file")
		expect(output).toContain("use write_to_file instead")
		expect(output).not.toContain("SECRET_VALUE")
	})

	it.each([
		{ old: "old", replacement: "new", content: "old old" },
		{ old: "aa", replacement: "x", content: "aaa" },
		{ old: "missing", replacement: "new", content: "old" },
		{ old: "", replacement: "new", content: "old" },
		{ old: "old", replacement: "old", content: "old" },
		{ old: "first\nsecond", replacement: "first\r\nsecond", content: "first\r\nsecond" },
	])("rejects invalid or ambiguous literal replacements", async ({ old, replacement, content }) => {
		vi.mocked(fs.readFile).mockResolvedValue(content)
		const task = createTask()
		const pushToolResult = vi.fn()
		await applyDiffTool.execute({ file_path: INSIDE_PATH, old_string: old, new_string: replacement }, task, {
			askApproval,
			handleError: vi.fn(),
			pushToolResult,
			toolCallId: "test",
		})
		expect(askApproval).not.toHaveBeenCalled()
		expect(pushToolResult).toHaveBeenCalled()
	})

	it.each([
		{ path: INSIDE_PATH, diff: DIFF, file_path: INSIDE_PATH },
		{ file_path: INSIDE_PATH, old_string: "old", new_string: "new", extra: true },
		{ path: INSIDE_PATH },
	])("rejects mixed or malformed arguments before approval", async (params) => {
		const task = createTask()
		const pushToolResult = vi.fn()
		// Exercise malformed runtime input that the static native argument type excludes.
		await applyDiffTool.execute(params as unknown as Parameters<typeof applyDiffTool.execute>[0], task, {
			askApproval,
			handleError: vi.fn(),
			pushToolResult,
			toolCallId: "test",
		})
		expect(pushToolResult).toHaveBeenCalled()
		expect(askApproval).not.toHaveBeenCalled()
		expect(task.diffViewProvider.open).not.toHaveBeenCalled()
	})

	it("does not create a missing file", async () => {
		vi.mocked(fileExistsAtPath).mockResolvedValueOnce(false)
		const task = createTask()
		await applyDiffTool.execute({ file_path: INSIDE_PATH, old_string: "old", new_string: "new" }, task, {
			askApproval,
			handleError: vi.fn(),
			pushToolResult: vi.fn(),
			toolCallId: "test",
		})
		expect(askApproval).not.toHaveBeenCalled()
		expect(task.diffViewProvider.open).not.toHaveBeenCalled()
	})

	it("reverts a rejected literal edit", async () => {
		askApproval.mockResolvedValue(false)
		const task = createTask()
		await applyDiffTool.execute({ file_path: INSIDE_PATH, old_string: "old", new_string: "new" }, task, {
			askApproval,
			handleError: vi.fn(),
			pushToolResult: vi.fn(),
			toolCallId: "test",
		})
		expect(task.diffViewProvider.revertChanges).toHaveBeenCalled()
		expect(task.diffViewProvider.saveChanges).not.toHaveBeenCalled()
	})

	describe.each(approvalPaths)("approval payload ($name)", ({ preventFocusDisruption }) => {
		it.each(cases)("reports isOutsideWorkspace for $name", async ({ relPath, isOutside }) => {
			const payload = JSON.parse(await runExecute(relPath, isOutside, preventFocusDisruption)) as ClineSayTool

			expect(isPathOutsideWorkspace).toHaveBeenCalledWith(path.resolve(CWD, relPath))
			expect(payload.tool).toBe("appliedDiff")
			expect(payload.isOutsideWorkspace).toBe(isOutside)
		})
	})

	it.each(cases)("reports isOutsideWorkspace in the partial preview for $name", async ({ relPath, isOutside }) => {
		vi.mocked(isPathOutsideWorkspace).mockReturnValue(isOutside)
		const task = createTask()
		const block: ToolUse<"apply_diff"> = {
			type: "tool_use",
			name: "apply_diff",
			params: { path: relPath, diff: DIFF },
			partial: true,
		}

		// The first call records the path; the second call sees it stable and asks.
		await applyDiffTool.handlePartial(task, block)
		await applyDiffTool.handlePartial(task, block)

		expect(task.ask).toHaveBeenCalledTimes(1)
		const payload = JSON.parse(String(vi.mocked(task.ask).mock.calls[0][1])) as ClineSayTool
		expect(isPathOutsideWorkspace).toHaveBeenCalledWith(path.resolve(CWD, relPath))
		expect(payload.isOutsideWorkspace).toBe(isOutside)
	})

	describe("with the real workspace check", () => {
		it.each([
			{
				name: "a ../ path that resolves outside",
				relPath: "../outside/config.json",
				isOutside: true,
				expected: "ask",
			},
			{ name: "a path inside", relPath: "src/index.ts", isOutside: false, expected: "approve" },
		])("marks $name the workspace and returns $expected", async ({ relPath, isOutside, expected }) => {
			const actual = await vi.importActual<typeof import("../../../utils/pathUtils")>("../../../utils/pathUtils")
			vi.mocked(isPathOutsideWorkspace).mockImplementation(actual.isPathOutsideWorkspace)

			await applyDiffTool.execute({ path: relPath, diff: DIFF }, createTask(), {
				askApproval,
				handleError: vi.fn().mockResolvedValue(undefined),
				pushToolResult: vi.fn(),
				toolCallId: "tool-call-1",
			})

			const text = String(askApproval.mock.calls[0][1])
			const payload = JSON.parse(text) as ClineSayTool
			expect(payload.isOutsideWorkspace).toBe(isOutside)

			const result = await checkAutoApproval({
				state: { ...baseState, alwaysAllowWrite: true },
				cwd: CWD,
				ask: "tool",
				text,
			})
			expect(result).toEqual({ decision: expected })
		})
	})

	describe("auto-approval decision with alwaysAllowWrite on", () => {
		it.each([
			{ ...cases[0], allowOutside: false, expected: "ask" },
			{ ...cases[0], allowOutside: true, expected: "approve" },
			{ ...cases[1], allowOutside: false, expected: "approve" },
		])(
			"returns $expected for $name when alwaysAllowWriteOutsideWorkspace is $allowOutside",
			async ({ relPath, isOutside, allowOutside, expected }) => {
				const text = await runExecute(relPath, isOutside)

				const result = await checkAutoApproval({
					state: {
						...baseState,
						alwaysAllowWrite: true,
						alwaysAllowWriteOutsideWorkspace: allowOutside,
					},
					cwd: CWD,
					ask: "tool",
					text,
				})

				expect(result).toEqual({ decision: expected })
			},
		)
	})
})
