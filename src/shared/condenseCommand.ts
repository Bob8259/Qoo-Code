export const CONDENSE_COMMAND_NAME = "condense"
export const CONDENSE_COMMAND_TRIGGER = `/${CONDENSE_COMMAND_NAME}`

export function isCondenseCommand(text: string): boolean {
	return text.trim().toLowerCase() === CONDENSE_COMMAND_TRIGGER
}
