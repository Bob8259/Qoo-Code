import path from "path"
import fs from "fs/promises"

import { type ClineSayTool, DEFAULT_WRITE_DELAY_MS } from "@roo-code/types"
import { TelemetryService } from "@roo-code/telemetry"

import { getReadablePath } from "../../utils/path"
import { isPathOutsideWorkspace } from "../../utils/pathUtils"
import { Task } from "../task/Task"
import { formatResponse } from "../prompts/responses"
import { fileExistsAtPath } from "../../utils/fs"
import { RecordSource } from "../context-tracking/FileContextTrackerTypes"
import { unescapeHtmlEntities } from "../../utils/text-normalization"
import { EXPERIMENT_IDS, experiments } from "../../shared/experiments"
import { computeDiffStats, sanitizeUnifiedDiff } from "../diff/stats"
import type { DiffResult, ToolUse } from "../../shared/tools"

import { BaseTool, ToolCallbacks } from "./BaseTool"

type ApplyDiffParams = import("../../shared/tools").NativeToolArgs["apply_diff"]

const DETAILED_APPLY_DIFF_FAILURES = 5
const MAX_DETAILED_FAILURE_CHARACTERS = 4000
const MAX_SUMMARY_FAILURE_CHARACTERS = 200
const MAX_ABBREVIATED_FAILURES = 50

export class ApplyDiffTool extends BaseTool<"apply_diff"> {
	readonly name = "apply_diff" as const

	async execute(params: ApplyDiffParams, task: Task, callbacks: ToolCallbacks): Promise<void> {
		const { askApproval, handleError, pushToolResult } = callbacks
		const allowedKeys = ["path", "diff", "file_path", "old_string", "new_string", "replace_all"]
		if (Object.keys(params).some((key) => !allowedKeys.includes(key))) {
			task.recordToolError("apply_diff")
			pushToolResult(formatResponse.toolError("Unknown apply_diff parameter."))
			return
		}
		const legacy = "path" in params || "diff" in params
		const literal =
			"file_path" in params || "old_string" in params || "new_string" in params || "replace_all" in params
		if (legacy && literal) {
			task.recordToolError("apply_diff")
			pushToolResult(formatResponse.toolError("Do not mix legacy and literal apply_diff parameters."))
			return
		}
		const relPath = legacy ? params.path : params.file_path
		let diffContent = legacy ? params.diff : undefined

		if (typeof diffContent === "string" && diffContent && !task.api.getModel().id.includes("claude")) {
			diffContent = unescapeHtmlEntities(diffContent)
		}

		try {
			if (!legacy) {
				if (
					typeof params.file_path !== "string" ||
					!params.file_path ||
					typeof params.old_string !== "string" ||
					!params.old_string ||
					typeof params.new_string !== "string" ||
					(params.replace_all !== undefined && typeof params.replace_all !== "boolean")
				) {
					task.consecutiveMistakeCount++
					task.recordToolError("apply_diff")
					pushToolResult(
						formatResponse.toolError(
							"Provide file_path, a non-empty old_string, new_string, and an optional Boolean replace_all.",
						),
					)
					return
				}
				if (
					params.old_string.replace(/\r\n/g, "\n") === params.new_string.replace(/\r\n/g, "\n")
				) {
					task.recordToolError("apply_diff")
					pushToolResult(formatResponse.toolError("old_string and new_string must be different."))
					return
				}
			} else if (typeof relPath !== "string" || typeof diffContent !== "string") {
				task.recordToolError("apply_diff")
				pushToolResult(formatResponse.toolError("Legacy apply_diff requires string path and diff parameters."))
				return
			}
			if (!relPath) {
				task.consecutiveMistakeCount++
				task.recordToolError("apply_diff")
				pushToolResult(await task.sayAndCreateMissingParamError("apply_diff", "path"))
				return
			}

			if (legacy && !diffContent) {
				task.consecutiveMistakeCount++
				task.recordToolError("apply_diff")
				pushToolResult(await task.sayAndCreateMissingParamError("apply_diff", "diff"))
				return
			}

			const accessAllowed = task.rooIgnoreController?.validateAccess(relPath)

			if (!accessAllowed) {
				await task.say("rooignore_error", relPath)
				pushToolResult(formatResponse.rooIgnoreError(relPath))
				return
			}

			const absolutePath = path.resolve(task.cwd, relPath)
			const fileExists = await fileExistsAtPath(absolutePath)

			if (!fileExists) {
				task.consecutiveMistakeCount++
				task.recordToolError("apply_diff")
				const formattedError = `File does not exist at path: ${absolutePath}\n\n<error_details>\nThe specified file could not be found. Please verify the file path and try again.\n</error_details>`
				await task.say("error", formattedError)
				task.didToolFailInCurrentTurn = true
				pushToolResult(formattedError)
				return
			}

			const originalContent: string = await fs.readFile(absolutePath, "utf-8")

			let diffResult: DiffResult
			if (legacy && diffContent !== undefined) {
				diffResult = (await task.diffStrategy?.applyDiff(
					originalContent,
					diffContent,
					parseInt(diffContent.match(/:start_line:(\d+)/)?.[1] ?? ""),
				)) ?? { success: false, error: "No diff strategy available" }
			} else if (typeof params.old_string === "string" && typeof params.new_string === "string") {
				const lineEnding = originalContent.includes("\r\n") ? "\r\n" : "\n"
				const contentLF = originalContent.replace(/\r\n/g, "\n")
				const oldStringLF = params.old_string.replace(/\r\n/g, "\n")
				const newStringLF = params.new_string.replace(/\r\n/g, "\n")
				const pieces = contentLF.split(oldStringLF)
				let count = 0
				let position = contentLF.indexOf(oldStringLF)
				while (position !== -1) {
					count++
					position = contentLF.indexOf(oldStringLF, position + 1)
				}
				const content = pieces.join(newStringLF)
				diffResult =
					count === 0
						? { success: false, error: "No exact match found for old_string." }
						: count > 1 && !params.replace_all
							? {
									success: false,
									error: `Found ${count} matches. Provide more context or set replace_all to true.`,
								}
							: {
									success: true,
									content: lineEnding === "\n" ? content : content.replace(/\n/g, "\r\n"),
								}
			} else {
				return
			}

			if (!diffResult.success) {
				task.consecutiveMistakeCount++
				const currentCount = (task.consecutiveMistakeCountForApplyDiff.get(relPath) || 0) + 1
				task.consecutiveMistakeCountForApplyDiff.set(relPath, currentCount)
				let formattedError = ""
				TelemetryService.instance.captureDiffApplicationError(task.taskId, currentCount)

				if (diffResult.failParts && diffResult.failParts.length > 0) {
					const failedParts = diffResult.failParts.filter((part) => !part.success)
					const summary =
						failedParts.length > 1
							? `${failedParts.length} diff blocks failed to apply. Fix the failures below before retrying.\n\n`
							: ""

					formattedError = `Unable to apply diff to file: ${absolutePath}\n\n<error_details>\n${summary}${this.formatFailedParts(failedParts)}\n</error_details>`
				} else {
					// `details` may carry search/best-match file text, so it is never forwarded.
					formattedError = `Unable to apply diff to file: ${absolutePath}\n\n<error_details>\n${this.truncate(
						diffResult.error ?? "Unknown apply_diff failure",
						MAX_DETAILED_FAILURE_CHARACTERS,
					)}\n</error_details>`
				}

				if (currentCount >= 2) {
					await task.say("diff_error", formattedError)
				}

				task.recordToolError("apply_diff", formattedError)

				pushToolResult(formattedError)
				return
			}

			task.consecutiveMistakeCount = 0
			task.consecutiveMistakeCountForApplyDiff.delete(relPath)

			// Generate backend-unified diff for display in chat/webview
			const unifiedPatchRaw = formatResponse.createPrettyPatch(relPath, originalContent, diffResult.content)
			const unifiedPatch = sanitizeUnifiedDiff(unifiedPatchRaw)
			const diffStats = computeDiffStats(unifiedPatch) || undefined

			// Check if preventFocusDisruption experiment is enabled
			const provider = task.providerRef.deref()
			const state = await provider?.getState()
			const diagnosticsEnabled = state?.diagnosticsEnabled ?? true
			const writeDelayMs = state?.writeDelayMs ?? DEFAULT_WRITE_DELAY_MS
			const isPreventFocusDisruptionEnabled = experiments.isEnabled(
				state?.experiments ?? {},
				EXPERIMENT_IDS.PREVENT_FOCUS_DISRUPTION,
			)

			// Check if file is write-protected
			const isWriteProtected = task.rooProtectedController?.isWriteProtected(relPath) || false
			const isOutsideWorkspace = isPathOutsideWorkspace(absolutePath)

			const sharedMessageProps: ClineSayTool = {
				tool: "appliedDiff",
				path: getReadablePath(task.cwd, relPath),
				diff: diffContent,
				isOutsideWorkspace,
			}

			if (isPreventFocusDisruptionEnabled) {
				// Direct file write without diff view
				const completeMessage = JSON.stringify({
					...sharedMessageProps,
					diff: diffContent,
					content: unifiedPatch,
					originalContent,
					diffStats,
					isProtected: isWriteProtected,
				} satisfies ClineSayTool)

				let toolProgressStatus

				if (legacy && diffContent !== undefined && task.diffStrategy && task.diffStrategy.getProgressStatus) {
					const block: ToolUse<"apply_diff"> = {
						type: "tool_use",
						name: "apply_diff",
						params: { path: relPath, diff: diffContent },
						partial: false,
					}
					toolProgressStatus = task.diffStrategy.getProgressStatus(block, diffResult)
				}

				const didApprove = await askApproval("tool", completeMessage, toolProgressStatus, isWriteProtected)

				if (!didApprove) {
					return
				}

				// Save directly without showing diff view or opening the file
				task.diffViewProvider.editType = "modify"
				task.diffViewProvider.originalContent = originalContent
				await task.diffViewProvider.saveDirectly(
					relPath,
					diffResult.content,
					false,
					diagnosticsEnabled,
					writeDelayMs,
				)
			} else {
				// Original behavior with diff view
				// Show diff view before asking for approval
				task.diffViewProvider.editType = "modify"
				await task.diffViewProvider.open(relPath)
				await task.diffViewProvider.update(diffResult.content, true, !legacy)
				task.diffViewProvider.scrollToFirstDiff()

				const completeMessage = JSON.stringify({
					...sharedMessageProps,
					diff: diffContent,
					content: unifiedPatch,
					originalContent,
					diffStats,
					isProtected: isWriteProtected,
				} satisfies ClineSayTool)

				let toolProgressStatus

				if (legacy && diffContent !== undefined && task.diffStrategy && task.diffStrategy.getProgressStatus) {
					const block: ToolUse<"apply_diff"> = {
						type: "tool_use",
						name: "apply_diff",
						params: { path: relPath, diff: diffContent },
						partial: false,
					}
					toolProgressStatus = task.diffStrategy.getProgressStatus(block, diffResult)
				}

				const didApprove = await askApproval("tool", completeMessage, toolProgressStatus, isWriteProtected)

				if (!didApprove) {
					await task.diffViewProvider.revertChanges()
					return
				}

				// Call saveChanges to update the DiffViewProvider properties
				await task.diffViewProvider.saveChanges(diagnosticsEnabled, writeDelayMs)
			}

			// Track file edit operation
			if (relPath) {
				await task.fileContextTracker.trackFileContext(relPath, "roo_edited" as RecordSource)
			}

			// Used to determine if we should wait for busy terminal to update before sending api request
			task.didEditFile = true

			// Prefer the parser's count: truncation repair can split inline markers into extra blocks.
			const searchBlocks =
				diffResult.blockCount ?? (diffContent?.match(/^<<<<<<< SEARCH>?[^\S\r\n]*\r?$/gm) || []).length
			const unappliedParts = diffResult.failParts?.filter((part) => !part.success) ?? []
			let partFailHint = ""

			if (unappliedParts.length > 0) {
				const appliedBlocks = Math.max(0, searchBlocks - unappliedParts.length)
				partFailHint =
					`Applied ${appliedBlocks} of ${searchBlocks} diff blocks to ${absolutePath}. ` +
					`The other ${unappliedParts.length} did NOT apply. ` +
					`Inspect the saved file before retrying, since an earlier block may already contain the intended change. ` +
					`Then resend ONLY the failed blocks that are still needed; the blocks that already applied will no longer match.\n\n` +
					`<error_details>\n${this.formatFailedParts(unappliedParts)}\n</error_details>\n\n`
			}

			// Get the formatted response message
			const message = await task.diffViewProvider.pushToolWriteResult(task, task.cwd, !fileExists)

			// Check for single SEARCH/REPLACE block warning
			const singleBlockNotice =
				legacy && searchBlocks === 1
					? "\n<notice>Making multiple related changes in a single apply_diff is more efficient. If other changes are needed in this file, please include them as additional SEARCH/REPLACE blocks.</notice>"
					: ""

			if (partFailHint) {
				pushToolResult(partFailHint + message + singleBlockNotice)
			} else {
				pushToolResult(message + singleBlockNotice)
			}

			await task.diffViewProvider.reset()
			this.resetPartialState()

			return
		} catch (error) {
			await handleError("applying diff", error as Error)
			await task.diffViewProvider.reset()
			this.resetPartialState()
			return
		}
	}

	/** Strategy errors are file-content-free diagnostics; `details` may hold file text and is never rendered. */
	private formatFailedParts(failedParts: Extract<DiffResult, { success: false }>[]): string {
		const renderedCount = Math.min(failedParts.length, MAX_ABBREVIATED_FAILURES)
		const sections = failedParts.slice(0, renderedCount).map((failPart, index) => {
			const label = failedParts.length > 1 ? `--- Failure ${index + 1} of ${failedParts.length} ---\n` : ""
			const error = failPart.error ?? "Unknown apply_diff failure"

			if (index >= DETAILED_APPLY_DIFF_FAILURES) {
				const summaryLine = error.split("\n")[0]
				return `${label}${this.truncate(summaryLine, MAX_SUMMARY_FAILURE_CHARACTERS)}`
			}

			return this.truncate(`${label}${error}`, MAX_DETAILED_FAILURE_CHARACTERS)
		})

		const trailers: string[] = []
		const abbreviatedRangeStart = DETAILED_APPLY_DIFF_FAILURES + 1

		if (renderedCount > DETAILED_APPLY_DIFF_FAILURES) {
			trailers.push(
				`(Failures ${abbreviatedRangeStart}-${renderedCount} are shown as a single summary line each; retry those blocks individually for full detail.)`,
			)
		}

		const omitted = failedParts.length - renderedCount

		if (omitted > 0) {
			trailers.push(`(+${omitted} more failures not shown; retry those blocks individually for full detail.)`)
		}

		return [sections.join("\n\n"), ...trailers].join("\n\n")
	}

	private truncate(text: string, maxCharacters: number): string {
		if (text.length <= maxCharacters) {
			return text
		}

		const omitted = text.length - maxCharacters

		return `${text.slice(0, maxCharacters)}\n... [truncated; ${omitted} characters omitted — retry this block alone for full detail]`
	}

	override async handlePartial(task: Task, block: ToolUse<"apply_diff">): Promise<void> {
		const relPath: string | undefined = block.params.path ?? block.params.file_path
		const diffContent: string | undefined = block.params.diff

		// Wait for path to stabilize before showing UI (prevents truncated paths)
		if (!this.hasPathStabilized(relPath)) {
			return
		}

		// relPath is guaranteed non-null after hasPathStabilized
		const absolutePath = path.resolve(task.cwd, relPath!)

		const sharedMessageProps: ClineSayTool = {
			tool: "appliedDiff",
			path: getReadablePath(task.cwd, relPath),
			diff: diffContent,
			isOutsideWorkspace: isPathOutsideWorkspace(absolutePath),
		}

		let toolProgressStatus

		if (task.diffStrategy && task.diffStrategy.getProgressStatus) {
			toolProgressStatus = task.diffStrategy.getProgressStatus(block)
		}

		if (toolProgressStatus && Object.keys(toolProgressStatus).length === 0) {
			return
		}

		await task.ask("tool", JSON.stringify(sharedMessageProps), block.partial, toolProgressStatus).catch(() => {})
	}
}

export const applyDiffTool = new ApplyDiffTool()
