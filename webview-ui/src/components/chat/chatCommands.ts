import type { Command } from "@roo-code/types"
import {
	CONDENSE_COMMAND_NAME,
	CONDENSE_COMMAND_TRIGGER,
	isCondenseCommand,
} from "@roo/condenseCommand"

export { CONDENSE_COMMAND_NAME, CONDENSE_COMMAND_TRIGGER, isCondenseCommand }

export const CONDENSE_COMMAND: Command = {
	name: CONDENSE_COMMAND_NAME,
	source: "built-in",
	filePath: `<built-in:${CONDENSE_COMMAND_NAME}>`,
	description: "Condense the current conversation context",
}
