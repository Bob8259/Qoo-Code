import { REQUEST_HEADER_PRESETS } from "@roo-code/types"

import { DEFAULT_HEADERS } from "../constants"
import { resolveRequestHeaders } from "../request-headers"

describe("resolveRequestHeaders", () => {
	it("uses Qoo Code headers by default", () => {
		expect(resolveRequestHeaders({})).toEqual(DEFAULT_HEADERS)
	})

	it("merges custom headers over Qoo Code defaults", () => {
		expect(resolveRequestHeaders({ openAiHeaders: { "X-Custom": "1", "X-Title": "Custom" } })).toEqual({
			...DEFAULT_HEADERS,
			"X-Custom": "1",
			"X-Title": "Custom",
		})
	})

	it.each(["opencode", "deepseek-harness", "zoo-code", "claude-code", "codex"] as const)(
		"uses only the %s preset headers, without Qoo attribution defaults",
		(preset) => {
			const headers = resolveRequestHeaders({ openAiHeaderPreset: preset })

			expect(headers).toEqual(REQUEST_HEADER_PRESETS[preset].headers)
			expect(headers["HTTP-Referer"]).not.toBe(DEFAULT_HEADERS["HTTP-Referer"])
		},
	)

	it("lets custom headers override a preset", () => {
		expect(
			resolveRequestHeaders({
				openAiHeaderPreset: "deepseek-harness",
				openAiHeaders: { "User-Agent": "custom-agent/1.0", "X-Extra": "yes" },
			}),
		).toEqual({
			"User-Agent": "custom-agent/1.0",
			"X-Extra": "yes",
		})
	})

	it("sends only custom headers for the custom preset", () => {
		expect(resolveRequestHeaders({ openAiHeaderPreset: "custom" })).toEqual({})
		expect(resolveRequestHeaders({ openAiHeaderPreset: "custom", openAiHeaders: { "X-Only": "1" } })).toEqual({
			"X-Only": "1",
		})
	})

	it("falls back to Qoo Code headers for an unknown preset", () => {
		expect(
			resolveRequestHeaders({
				openAiHeaderPreset: "unknown" as never,
				openAiHeaders: { "X-Custom": "1" },
			}),
		).toEqual({ ...DEFAULT_HEADERS, "X-Custom": "1" })
	})
})
