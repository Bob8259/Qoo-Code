import {
	DEFAULT_REQUEST_HEADER_PRESET,
	REQUEST_HEADER_PRESETS,
	isRequestHeaderPresetKey,
	type ProviderSettings,
	type RequestHeaderPreset,
} from "@roo-code/types"

import { DEFAULT_HEADERS } from "./constants"

type RequestHeaderSettings = Pick<ProviderSettings, "openAiHeaderPreset" | "openAiHeaders">

/**
 * Resolves the HTTP headers sent to a provider.
 *
 * - "qoo" (default): Qoo Code's attribution headers.
 * - A client preset: that client's identity headers.
 * - "custom": no base headers.
 *
 * Custom Headers (`openAiHeaders`) always merge last and override matching keys.
 */
export function resolveRequestHeaders(settings: RequestHeaderSettings): Record<string, string> {
	const preset: RequestHeaderPreset = settings.openAiHeaderPreset ?? DEFAULT_REQUEST_HEADER_PRESET

	let base: Record<string, string>
	if (preset === "qoo") {
		base = DEFAULT_HEADERS
	} else if (preset === "custom") {
		base = {}
	} else if (isRequestHeaderPresetKey(preset)) {
		base = REQUEST_HEADER_PRESETS[preset].headers
	} else {
		base = DEFAULT_HEADERS
	}

	return { ...base, ...(settings.openAiHeaders || {}) }
}
