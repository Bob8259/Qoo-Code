import { distance } from "fastest-levenshtein"

export type LineEnding = "\r\n" | "\n"

export type MatchTier = "exact" | "trailing-whitespace" | "escaped-line-endings"

export interface LiteralReplaceOptions {
	/** Replace every non-overlapping occurrence instead of requiring one unique match. */
	replaceAll?: boolean
	/** Path shown in failure diagnostics. */
	filePath?: string
	/** Maximum number of candidate blocks shown in diagnostics. Defaults to 3. */
	maxCandidates?: number
}

export interface MismatchCandidate {
	startLine: number
	endLine: number
	similarity: number
	lineEndingDiffers: boolean
	trailingWhitespaceDiffLines: number[]
	indentationDiffLines: number[]
}

export interface MismatchDiagnostics {
	fileLineEnding: LineEnding
	fileHasCrlf: boolean
	fileHasLf: boolean
	oldStringHasCrlf: boolean
	oldStringHasLf: boolean
	oldStringHasLiteralEscapedCrlf: boolean
	oldStringLineCount: number
	candidates: MismatchCandidate[]
}

export type LiteralReplaceResult =
	| {
			success: true
			/** File content with the original dominant line ending restored. */
			content: string
			replacements: number
			tier: MatchTier
	  }
	| {
			success: false
			reason: "identical" | "no-match" | "multiple-matches"
			count: number
			/** 1-based line numbers of the first few matches. */
			matchLines: number[]
			error: string
			diagnostics?: MismatchDiagnostics
	  }

const MAX_DIAGNOSTIC_CANDIDATES = 3
const MIN_CANDIDATE_SIMILARITY = 0.2
const MAX_SCAN_STARTS = 12
const MAX_SCAN_TOKENS = 30
const MAX_ANCHOR_OCCURRENCES = 100
const MAX_MATCH_LINES = 10
const MAX_LINES_IN_MESSAGE = 5
const MAX_SIMILARITY_CHARS = 8000
const TRAILING_HORIZONTAL_WS = /[ \t]+$/
const LEADING_HORIZONTAL_WS = /^[\t ]+/

/**
 * Detect the file's dominant line ending. CRLF wins only when it is strictly
 * more common than bare LF, so a single stray CRLF does not convert a whole LF file.
 */
export function detectDominantLineEnding(content: string): LineEnding {
	let crlf = 0
	let lf = 0

	for (let i = 0; i < content.length; i++) {
		if (content.charCodeAt(i) === 10) {
			if (i > 0 && content.charCodeAt(i - 1) === 13) {
				crlf++
			} else {
				lf++
			}
		}
	}

	return crlf > lf ? "\r\n" : "\n"
}

export function normalizeLineEndings(text: string): string {
	return text.replace(/\r\n/g, "\n")
}

export function restoreLineEndings(contentLF: string, eol: LineEnding): string {
	return eol === "\r\n" ? contentLF.replace(/\n/g, "\r\n") : contentLF
}

export function hasLiteralEscapedCrlf(text: string): boolean {
	return text.includes("\\r\\n")
}

/**
 * Turn literal backslash-r backslash-n sequences into real line breaks.
 * Callers must only use this after exact matching failed, so code or tests that
 * legitimately contain the escape text are not rewritten.
 */
export function unescapeLiteralCrlf(text: string): string {
	return text.replace(/\\r\\n/g, "\n")
}

interface StrippedText {
	text: string
	map: number[]
}

/**
 * Remove trailing horizontal whitespace from every line while keeping a map
 * from stripped-string offsets back to original offsets.
 */
function stripTrailingHorizontalWhitespace(text: string): StrippedText {
	let result = ""
	const map: number[] = []
	let index = 0

	while (index < text.length) {
		const char = text[index]

		if (char === " " || char === "\t") {
			let end = index + 1
			while (end < text.length && (text[end] === " " || text[end] === "\t")) {
				end++
			}
			if (end === text.length || text[end] === "\n") {
				index = end
				continue
			}
		}

		result += char
		map.push(index)
		index++
	}

	map.push(text.length)
	return { text: result, map }
}

function countOccurrences(haystack: string, needle: string): number {
	if (!needle) return 0

	let count = 0
	let index = haystack.indexOf(needle)
	while (index !== -1) {
		count++
		index = haystack.indexOf(needle, index + 1)
	}
	return count
}

function lineNumberAt(text: string, index: number): number {
	let line = 1
	for (let i = 0; i < index && i < text.length; i++) {
		if (text.charCodeAt(i) === 10) {
			line++
		}
	}
	return line
}

function collectMatchLines(haystack: string, needle: string): number[] {
	const lines: number[] = []
	if (!needle) return lines

	let index = haystack.indexOf(needle)
	while (index !== -1 && lines.length < MAX_MATCH_LINES) {
		lines.push(lineNumberAt(haystack, index))
		index = haystack.indexOf(needle, index + 1)
	}
	return lines
}

function findMappedMatches(stripped: StrippedText, needle: string): Array<{ start: number; end: number }> {
	const matches: Array<{ start: number; end: number }> = []
	if (!needle) return matches

	let from = 0
	while (from <= stripped.text.length - needle.length) {
		const index = stripped.text.indexOf(needle, from)
		if (index === -1) break
		matches.push({
			start: stripped.map[index],
			end: stripped.map[index + needle.length],
		})
		from = index + needle.length
	}
	return matches
}

function replaceMappedMatches(
	content: string,
	matches: Array<{ start: number; end: number }>,
	replacement: string,
): string {
	let result = ""
	let cursor = 0

	for (const match of matches) {
		result += content.slice(cursor, match.start) + replacement
		cursor = match.end
	}
	result += content.slice(cursor)
	return result
}

export function formatMatchLocation(matchLines: number[], count: number): string {
	if (matchLines.length === 0) return ""
	const shown = matchLines.slice(0, MAX_LINES_IN_MESSAGE)
	const suffix = count > shown.length ? ", ..." : ""
	return ` (lines ${shown.join(", ")}${suffix})`
}

function normalizeLineForSimilarity(line: string): string {
	return line.replace(/\s+/g, " ").trim()
}

function calculateBlockSimilarity(a: string, b: string): number {
	if (a === b) return 1
	if (!a || !b) return 0

	const left = a.length > MAX_SIMILARITY_CHARS ? a.slice(0, MAX_SIMILARITY_CHARS) : a
	const right = b.length > MAX_SIMILARITY_CHARS ? b.slice(0, MAX_SIMILARITY_CHARS) : b
	const maxLength = Math.max(left.length, right.length)
	return Math.max(0, 1 - distance(left, right) / maxLength)
}

function splitSearchLines(oldLF: string): string[] {
	if (!oldLF) return []
	const lines = oldLF.split("\n")
	if (lines.length > 1 && lines[lines.length - 1] === "") {
		lines.pop()
	}
	return lines
}

function lineEndingStylesDiffer(content: string, oldString: string): boolean {
	const fileHasLineBreaks = content.includes("\n")
	const oldHasLineBreaks = oldString.includes("\n")
	if (!fileHasLineBreaks || !oldHasLineBreaks) return false
	return detectDominantLineEnding(content) !== detectDominantLineEnding(oldString)
}

function findTokenOverlapStarts(contentLines: string[], searchLines: string[], maxStart: number): number[] {
	const searchTokens = new Set<string>()
	for (const line of searchLines) {
		for (const match of line.match(/[A-Za-z0-9_$]+/g) ?? []) {
			if (match.length >= 3) {
				searchTokens.add(match)
			}
		}
	}
	if (searchTokens.size === 0) return []

	const tokens = [...searchTokens].sort((a, b) => b.length - a.length).slice(0, MAX_SCAN_TOKENS)
	const tokenSet = new Set(tokens)
	const lineScores = contentLines.map((line) => {
		const words = line.match(/[A-Za-z0-9_$]+/g)
		if (!words) return 0
		let score = 0
		for (const word of words) {
			if (tokenSet.has(word)) {
				score++
			}
		}
		return score
	})

	const windowLength = searchLines.length
	const prefix = new Array<number>(lineScores.length + 1).fill(0)
	for (let i = 0; i < lineScores.length; i++) {
		prefix[i + 1] = prefix[i] + lineScores[i]
	}

	const top: Array<{ start: number; score: number }> = []
	for (let start = 0; start <= maxStart; start++) {
		const score = prefix[start + windowLength] - prefix[start]
		if (score <= 0) continue

		if (top.length < MAX_SCAN_STARTS) {
			top.push({ start, score })
			top.sort((a, b) => b.score - a.score)
		} else if (score > top[top.length - 1].score) {
			top[top.length - 1] = { start, score }
			top.sort((a, b) => b.score - a.score)
		}
	}

	return top.map((entry) => entry.start)
}

function computeLineDiffs(searchLines: string[], candidateLines: string[]) {
	const trailingWhitespaceDiffLines: number[] = []
	const indentationDiffLines: number[] = []
	const lineCount = Math.min(searchLines.length, candidateLines.length)

	for (let i = 0; i < lineCount; i++) {
		const searchLine = searchLines[i]
		const candidateLine = candidateLines[i]
		if (searchLine === candidateLine) continue

		const searchWithoutTrailing = searchLine.replace(TRAILING_HORIZONTAL_WS, "")
		const candidateWithoutTrailing = candidateLine.replace(TRAILING_HORIZONTAL_WS, "")
		if (searchWithoutTrailing === candidateWithoutTrailing) {
			trailingWhitespaceDiffLines.push(i + 1)
		}

		const searchWithoutIndent = searchLine.replace(LEADING_HORIZONTAL_WS, "")
		const candidateWithoutIndent = candidateLine.replace(LEADING_HORIZONTAL_WS, "")
		if (searchWithoutIndent === candidateWithoutIndent) {
			indentationDiffLines.push(i + 1)
		}
	}

	return { trailingWhitespaceDiffLines, indentationDiffLines }
}

function findCandidateBlocks(content: string, oldString: string, maxCandidates: number): MismatchCandidate[] {
	const contentLF = normalizeLineEndings(content)
	const oldLF = normalizeLineEndings(oldString)
	const contentLines = contentLF.split("\n")
	const searchLines = splitSearchLines(oldLF)

	if (searchLines.length === 0 || contentLines.length === 0) return []

	const searchBlock = searchLines.map(normalizeLineForSimilarity).join("\n")
	const maxStart = contentLines.length - searchLines.length
	const candidateStarts = new Set<number>()

	if (maxStart < 0) {
		candidateStarts.add(0)
	} else {
		const contentLineIndex = new Map<string, number[]>()
		contentLines.forEach((line, index) => {
			const key = normalizeLineForSimilarity(line)
			if (!key) return
			const existing = contentLineIndex.get(key)
			if (existing) {
				if (existing.length < MAX_ANCHOR_OCCURRENCES) {
					existing.push(index)
				}
			} else {
				contentLineIndex.set(key, [index])
			}
		})

		const votes = new Map<number, number>()
		searchLines.forEach((line, searchIndex) => {
			const key = normalizeLineForSimilarity(line)
			if (!key) return
			const indices = contentLineIndex.get(key)
			if (!indices) return
			for (const contentIndex of indices) {
				const start = contentIndex - searchIndex
				if (start >= 0 && start <= maxStart) {
					votes.set(start, (votes.get(start) ?? 0) + 1)
				}
			}
		})

		const topVotedStarts = [...votes.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, MAX_SCAN_STARTS)
		for (const [start] of topVotedStarts) {
			candidateStarts.add(start)
		}

		for (const start of findTokenOverlapStarts(contentLines, searchLines, maxStart)) {
			candidateStarts.add(start)
		}
	}

	const lineEndingDiffers = lineEndingStylesDiffer(content, oldString)
	const candidates: MismatchCandidate[] = []

	for (const start of candidateStarts) {
		const windowLines = contentLines.slice(start, start + searchLines.length)
		if (windowLines.length === 0) continue

		const similarity = calculateBlockSimilarity(searchBlock, windowLines.map(normalizeLineForSimilarity).join("\n"))
		const { trailingWhitespaceDiffLines, indentationDiffLines } = computeLineDiffs(searchLines, windowLines)

		candidates.push({
			startLine: start + 1,
			endLine: start + windowLines.length,
			similarity,
			lineEndingDiffers,
			trailingWhitespaceDiffLines,
			indentationDiffLines,
		})
	}

	return candidates
		.filter(
			(candidate) =>
				candidate.similarity >= MIN_CANDIDATE_SIMILARITY ||
				candidate.trailingWhitespaceDiffLines.length > 0 ||
				candidate.indentationDiffLines.length > 0,
		)
		.sort((a, b) => b.similarity - a.similarity || a.startLine - b.startLine)
		.slice(0, maxCandidates)
}

export function diagnoseMismatch(
	content: string,
	oldString: string,
	maxCandidates: number = MAX_DIAGNOSTIC_CANDIDATES,
): MismatchDiagnostics {
	const oldLF = normalizeLineEndings(oldString)
	return {
		fileLineEnding: detectDominantLineEnding(content),
		fileHasCrlf: content.includes("\r\n"),
		fileHasLf: /(?<!\r)\n/.test(content),
		oldStringHasCrlf: oldString.includes("\r\n"),
		oldStringHasLf: /(?<!\r)\n/.test(oldString),
		oldStringHasLiteralEscapedCrlf: hasLiteralEscapedCrlf(oldString),
		oldStringLineCount: splitSearchLines(oldLF).length,
		candidates: findCandidateBlocks(content, oldString, maxCandidates),
	}
}

function formatEndingStyle(hasCrlf: boolean, hasLf: boolean): string {
	if (hasCrlf && hasLf) return "mixed CRLF and LF"
	if (hasCrlf) return "CRLF"
	if (hasLf) return "LF"
	return "no line breaks"
}

function formatLineNumbers(lines: number[]): string {
	const shown = lines.slice(0, MAX_LINES_IN_MESSAGE)
	return `${shown.join(", ")}${lines.length > shown.length ? ", ..." : ""}`
}

function formatMismatchReport(diagnostics: MismatchDiagnostics): string {
	const lines: string[] = []
	const fileEnding = formatEndingStyle(diagnostics.fileHasCrlf, diagnostics.fileHasLf)
	const oldEnding = formatEndingStyle(diagnostics.oldStringHasCrlf, diagnostics.oldStringHasLf)
	const oldHasLineBreaks = diagnostics.oldStringHasCrlf || diagnostics.oldStringHasLf

	if (!oldHasLineBreaks) {
		lines.push(`Line endings: file uses ${fileEnding}; old_string has no line breaks.`)
	} else if (
		diagnostics.fileHasCrlf !== diagnostics.oldStringHasCrlf ||
		diagnostics.fileHasLf !== diagnostics.oldStringHasLf
	) {
		lines.push(
			`Line endings differ: file uses ${fileEnding}, old_string uses ${oldEnding} (line endings are normalized before matching).`,
		)
	} else {
		lines.push(`Line endings: file and old_string both use ${fileEnding}.`)
	}

	if (diagnostics.oldStringHasLiteralEscapedCrlf) {
		lines.push(
			"old_string contains literal escaped \\r\\n sequences; treating them as line breaks was also tried and did not match.",
		)
	}

	const lineLabel = diagnostics.oldStringLineCount === 1 ? "line" : "lines"
	if (diagnostics.candidates.length > 0) {
		lines.push(`Closest candidate blocks for old_string (${diagnostics.oldStringLineCount} ${lineLabel}):`)
		diagnostics.candidates.forEach((candidate, index) => {
			const differences: string[] = []
			if (candidate.lineEndingDiffers) {
				differences.push("line endings differ")
			}
			if (candidate.trailingWhitespaceDiffLines.length > 0) {
				const diffLineLabel = candidate.trailingWhitespaceDiffLines.length === 1 ? "line" : "lines"
				differences.push(
					`trailing whitespace differs on ${diffLineLabel} ${formatLineNumbers(candidate.trailingWhitespaceDiffLines)}`,
				)
			}
			if (candidate.indentationDiffLines.length > 0) {
				const diffLineLabel = candidate.indentationDiffLines.length === 1 ? "line" : "lines"
				differences.push(
					`indentation differs on ${diffLineLabel} ${formatLineNumbers(candidate.indentationDiffLines)}`,
				)
			}
			const suffix = differences.length > 0 ? `: ${differences.join("; ")}` : ""
			lines.push(
				`  ${index + 1}. Lines ${candidate.startLine}-${candidate.endLine} (${Math.round(candidate.similarity * 100)}% similar)${suffix}`,
			)
		})
	} else {
		lines.push(
			`No close candidate block was found for old_string (${diagnostics.oldStringLineCount} ${lineLabel}).`,
		)
	}

	lines.push(
		"Recovery suggestions:",
		"- Use read_file to check the current file contents, then copy the exact text or use a shorter unique anchor (for example, one distinctive line with 1-2 lines of context).",
		"- Do not retry the same old_string unchanged.",
		"- For a large block or a full-file rewrite, use write_to_file instead.",
	)

	return lines.join("\n")
}

export function buildMismatchReport(
	content: string,
	oldString: string,
	options: { maxCandidates?: number } = {},
): { diagnostics: MismatchDiagnostics; text: string } {
	const diagnostics = diagnoseMismatch(content, oldString, options.maxCandidates)
	return { diagnostics, text: formatMismatchReport(diagnostics) }
}

interface MatchResolution {
	eol: LineEnding
	count: number
	matchLines: number[]
	replacements: number
	replaceAll: boolean
	filePath?: string
	tier: MatchTier
	replace: () => string
}

function resolveMatch(resolution: MatchResolution): LiteralReplaceResult {
	const { count, replaceAll, filePath, matchLines, tier, replacements } = resolution

	if (!replaceAll && count !== 1) {
		const location = formatMatchLocation(matchLines, count)
		const pathSuffix = filePath ? ` in ${filePath}` : ""
		return {
			success: false,
			reason: "multiple-matches",
			count,
			matchLines,
			error:
				`Found ${count} matches of old_string${location}${pathSuffix}. ` +
				`Provide more context to make the match unique, or set replace_all to true.`,
		}
	}

	return {
		success: true,
		content: restoreLineEndings(resolution.replace(), resolution.eol),
		replacements,
		tier,
	}
}

/**
 * Apply a literal string replacement with EOL-insensitive matching and
 * EOL-preserving output.
 *
 * Matching tiers (first match wins):
 * 1. exact match on LF-normalized content
 * 2. trailing horizontal whitespace ignored on each line
 * 3. literal escaped `\r\n` text treated as line breaks, only when the exact
 *    text is not present in the file (double-escaping artifact)
 */
export function replaceLiteralString(
	content: string,
	oldString: string,
	newString: string,
	options: LiteralReplaceOptions = {},
): LiteralReplaceResult {
	const { replaceAll = false, filePath, maxCandidates } = options
	const eol = detectDominantLineEnding(content)
	const contentLF = normalizeLineEndings(content)
	const oldLF = normalizeLineEndings(oldString)
	const newLF = normalizeLineEndings(newString)

	if (!oldLF) {
		const report = buildMismatchReport(content, oldString, { maxCandidates })
		return {
			success: false,
			reason: "no-match",
			count: 0,
			matchLines: [],
			error: `No match found for old_string${filePath ? ` in ${filePath}` : ""}.\n\n${report.text}`,
			diagnostics: report.diagnostics,
		}
	}

	if (oldLF === newLF) {
		return {
			success: false,
			reason: "identical",
			count: 0,
			matchLines: [],
			error: "old_string and new_string are identical after normalizing line endings.",
		}
	}

	// Tier 1: exact match on LF-normalized content.
	const exactCount = countOccurrences(contentLF, oldLF)
	if (exactCount > 0) {
		return resolveMatch({
			eol,
			count: exactCount,
			matchLines: collectMatchLines(contentLF, oldLF),
			replacements: contentLF.split(oldLF).length - 1,
			replaceAll,
			filePath,
			tier: "exact",
			replace: () => contentLF.split(oldLF).join(newLF),
		})
	}

	// Tier 2: ignore trailing horizontal whitespace on lines.
	const strippedContent = stripTrailingHorizontalWhitespace(contentLF)
	const strippedOld = stripTrailingHorizontalWhitespace(oldLF)
	if (strippedOld.text) {
		const wsCount = countOccurrences(strippedContent.text, strippedOld.text)
		if (wsCount > 0) {
			const matches = findMappedMatches(strippedContent, strippedOld.text)
			return resolveMatch({
				eol,
				count: wsCount,
				matchLines: matches.slice(0, MAX_MATCH_LINES).map((match) => lineNumberAt(contentLF, match.start)),
				replacements: matches.length,
				replaceAll,
				filePath,
				tier: "trailing-whitespace",
				replace: () => replaceMappedMatches(contentLF, matches, newLF),
			})
		}
	}

	// Tier 3: tolerate literal escaped \r\n only when the literal text is absent.
	if (hasLiteralEscapedCrlf(oldLF)) {
		const unescapedOldLF = unescapeLiteralCrlf(oldLF)
		const unescapedNewLF = unescapeLiteralCrlf(newLF)

		if (unescapedOldLF && unescapedOldLF !== oldLF) {
			if (unescapedOldLF === unescapedNewLF) {
				return {
					success: false,
					reason: "identical",
					count: 0,
					matchLines: [],
					error: "old_string and new_string are identical after normalizing line endings.",
				}
			}

			const escapedCount = countOccurrences(contentLF, unescapedOldLF)
			if (escapedCount > 0) {
				return resolveMatch({
					eol,
					count: escapedCount,
					matchLines: collectMatchLines(contentLF, unescapedOldLF),
					replacements: contentLF.split(unescapedOldLF).length - 1,
					replaceAll,
					filePath,
					tier: "escaped-line-endings",
					replace: () => contentLF.split(unescapedOldLF).join(unescapedNewLF),
				})
			}

			const unescapedStrippedOld = stripTrailingHorizontalWhitespace(unescapedOldLF)
			if (unescapedStrippedOld.text) {
				const escapedWsCount = countOccurrences(strippedContent.text, unescapedStrippedOld.text)
				if (escapedWsCount > 0) {
					const matches = findMappedMatches(strippedContent, unescapedStrippedOld.text)
					return resolveMatch({
						eol,
						count: escapedWsCount,
						matchLines: matches
							.slice(0, MAX_MATCH_LINES)
							.map((match) => lineNumberAt(contentLF, match.start)),
						replacements: matches.length,
						replaceAll,
						filePath,
						tier: "escaped-line-endings",
						replace: () => replaceMappedMatches(contentLF, matches, unescapedNewLF),
					})
				}
			}
		}
	}

	const report = buildMismatchReport(content, oldString, { maxCandidates })
	return {
		success: false,
		reason: "no-match",
		count: 0,
		matchLines: [],
		error: `No match found for old_string${filePath ? ` in ${filePath}` : ""}.\n\n${report.text}`,
		diagnostics: report.diagnostics,
	}
}
