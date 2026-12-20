import manifest from "../../package.json"
import { Package } from "../package"
import { getCommand, getCodeActionCommand, getTerminalCommand } from "../../utils/commands"

describe("Qoo extension identity", () => {
	it("keeps commands, views, menus, and configuration in the runtime namespace", () => {
		expect(`${Package.publisher}.${Package.name}`).toBe("QooCodeLocal.zoo-code")
		expect(Package.namespace).toBe("qoo-code")
		expect(Package.name).toBe(manifest.name)
		const contributions = manifest.contributes
		const commands = contributions.commands.map(({ command }) => command)
		expect(commands).toHaveLength(22)
		expect(new Set(commands).size).toBe(commands.length)
		expect(commands.every((command) => command.startsWith(`${Package.namespace}.`))).toBe(true)
		expect(commands).toContain(getCommand("newTask"))
		expect(commands).toContain(getCodeActionCommand("explainCode"))
		expect(commands).toContain(getTerminalCommand("terminalFixCommand"))
		expect(contributions.viewsContainers.activitybar[0].id).toBe(`${Package.namespace}-ActivityBar`)
		expect(contributions.views["qoo-code-ActivityBar"][0].id).toBe(`${Package.namespace}.SidebarProvider`)
		expect(Object.keys(contributions.configuration.properties).every((key) => key.startsWith(`${Package.namespace}.`))).toBe(true)
		expect(JSON.stringify(contributions.menus)).not.toContain("zoo-code")
		expect(contributions.submenus.every(({ id }) => id.startsWith(`${Package.namespace}.`))).toBe(true)
		expect(contributions.keybindings).toEqual([])
	})
})
