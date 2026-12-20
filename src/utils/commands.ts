import type { CommandId, CodeActionId, TerminalActionId } from "@roo-code/types"

import { Package } from "../shared/package"

export const getCommand = (id: CommandId) => `${Package.namespace}.${id}`

export const getCodeActionCommand = (id: CodeActionId) => `${Package.namespace}.${id}`

export const getTerminalCommand = (id: TerminalActionId) => `${Package.namespace}.${id}`
