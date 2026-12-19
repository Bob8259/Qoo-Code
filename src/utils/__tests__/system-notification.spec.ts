import {
	buildSystemNotificationCommand,
	notifyTaskAttention,
	resetSystemNotificationDeduplication,
	showSystemNotification,
} from "../system-notification"

describe("system notification", () => {
	beforeEach(() => resetSystemNotificationDeduplication())

	it.each([
		["win32", "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe"],
		["darwin", "osascript"],
		["linux", "notify-send"],
	] as const)("builds a command for %s", (platform, expectedFile) => {
		const command = buildSystemNotificationCommand(platform, "Zoo", "Done", "C:\\Windows")

		expect(command?.file).toBe(expectedFile)
		expect(command?.args).toBeDefined()
	})

	it("passes macOS title and message as separate arguments", () => {
		expect(buildSystemNotificationCommand("darwin", "A title", "A message")).toEqual({
			file: "osascript",
			args: ["-e", 'display notification (item 2 of argv) with title (item 1 of argv)', "A title", "A message"],
		})
	})

	it("does not run a command on unsupported platforms", async () => {
		const run = vi.fn().mockResolvedValue(undefined)

		await showSystemNotification({ title: "Zoo", message: "Done" }, { platform: "freebsd", run })

		expect(run).not.toHaveBeenCalled()
	})

	it("swallows command failures", async () => {
		const run = vi.fn().mockRejectedValue(new Error("notify-send unavailable"))

		await expect(
			showSystemNotification({ title: "Zoo", message: "Done" }, { platform: "linux", run }),
		).resolves.toBeUndefined()
	})

	it("suppresses duplicate notification keys", async () => {
		const run = vi.fn().mockResolvedValue(undefined)
		const options = { title: "Zoo", message: "Done", dedupeKey: "task-1:completion" }

		await showSystemNotification(options, { platform: "linux", run })
		await showSystemNotification(options, { platform: "linux", run })

		expect(run).toHaveBeenCalledTimes(1)
	})

	it.each([
		[true, 1],
		[false, 0],
		[undefined, 1],
	] as const)("honors the enabled setting %s", async (enabled, expectedCalls) => {
		const run = vi.fn().mockResolvedValue(undefined)
		const provider = { getState: vi.fn().mockResolvedValue({ notifyOnTaskComplete: enabled }) }

		notifyTaskAttention(
			{ provider, title: "Zoo", message: "Done", dedupeKey: "task-1:attention" },
			{ platform: "linux", run },
		)
		await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(expectedCalls))
	})
})
