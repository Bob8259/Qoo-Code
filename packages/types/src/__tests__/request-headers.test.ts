import { describe, expect, it } from "vitest"

import {
	DEFAULT_REQUEST_HEADER_PRESET,
	REQUEST_HEADER_PRESETS,
	isRequestHeaderPresetKey,
	requestHeaderPresetIds,
	requestHeaderPresetSchema,
} from "../providers/request-headers.js"

describe("request header presets", () => {
	it("defaults to the Qoo Code preset", () => {
		expect(DEFAULT_REQUEST_HEADER_PRESET).toBe("qoo")
		expect(requestHeaderPresetSchema.parse("qoo")).toBe("qoo")
	})

	it("defines a User-Agent header for every client preset", () => {
		for (const [preset, definition] of Object.entries(REQUEST_HEADER_PRESETS)) {
			expect(definition.headers["User-Agent"], preset).toBeTruthy()
		}
	})

	it("lists every client preset id in the schema", () => {
		const clientPresetIds = requestHeaderPresetIds.filter((id) => id !== "qoo" && id !== "custom")
		expect(clientPresetIds.sort()).toEqual(Object.keys(REQUEST_HEADER_PRESETS).sort())
		for (const id of requestHeaderPresetIds) {
			expect(requestHeaderPresetSchema.safeParse(id).success).toBe(true)
		}
		expect(isRequestHeaderPresetKey("opencode")).toBe(true)
		expect(isRequestHeaderPresetKey("qoo")).toBe(false)
		expect(isRequestHeaderPresetKey("custom")).toBe(false)
	})

	it("includes the requested common client options", () => {
		expect(REQUEST_HEADER_PRESETS.opencode.headers["User-Agent"]).toMatch(/^opencode\//)
		expect(REQUEST_HEADER_PRESETS["deepseek-harness"].headers["User-Agent"]).toMatch(/^deepseek-harness\//)
		expect(REQUEST_HEADER_PRESETS["zoo-code"].headers["User-Agent"]).toMatch(/^ZooCode\//)
	})
})
