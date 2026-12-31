import { z } from "zod"

/**
 * Client identity presets for provider request headers.
 *
 * Some relays and gateways route requests, cache prompts, or enable features
 * based on the client identity headers (User-Agent and attribution headers).
 * A preset lets the user send the same headers as a known client instead of
 * Qoo Code's defaults. Custom Headers always merge on top and override any
 * matching preset header.
 */
export const REQUEST_HEADER_PRESETS = {
	opencode: {
		label: "OpenCode",
		headers: {
			"User-Agent": "opencode/latest/2.7.0/cli",
			"HTTP-Referer": "https://opencode.ai/",
			"X-Title": "opencode",
			"x-opencode-client": "cli",
		},
	},
	"deepseek-harness": {
		label: "DeepSeek Harness",
		headers: {
			"User-Agent": "deepseek-harness/0.2.1 (+https://github.com/deepseek-ai/deepseek-harness)",
		},
	},
	"zoo-code": {
		label: "Z Code",
		headers: {
			"User-Agent": "ZooCode/3.104.1",
			"HTTP-Referer": "https://github.com/Zoo-Code-Org/Zoo-Code",
			"X-Title": "Zoo Code",
		},
	},
	"claude-code": {
		label: "Claude Code",
		headers: {
			"User-Agent": "claude-cli/2.1.296 (external, sdk-cli)",
		},
	},
	codex: {
		label: "Codex",
		headers: {
			"User-Agent": "codex_cli_rs/0.162.1",
		},
	},
} as const satisfies Record<string, { label: string; headers: Record<string, string> }>

export type RequestHeaderPresetKey = keyof typeof REQUEST_HEADER_PRESETS

export const requestHeaderPresetIds = [
	"qoo",
	"opencode",
	"deepseek-harness",
	"zoo-code",
	"claude-code",
	"codex",
	"custom",
] as const

export const requestHeaderPresetSchema = z.enum(requestHeaderPresetIds)

export type RequestHeaderPreset = z.infer<typeof requestHeaderPresetSchema>

export const DEFAULT_REQUEST_HEADER_PRESET: RequestHeaderPreset = "qoo"

export function isRequestHeaderPresetKey(preset: RequestHeaderPreset): preset is RequestHeaderPresetKey {
	return preset in REQUEST_HEADER_PRESETS
}
