import { execFile } from "child_process"
import * as path from "path"

import { DEFAULT_NOTIFY_ON_TASK_COMPLETE } from "@roo-code/types"

export interface SystemNotificationOptions {
	title: string
	message: string
	dedupeKey?: string
}

export interface SystemNotificationCommand {
	file: string
	args: string[]
	env?: NodeJS.ProcessEnv
}

export interface SystemNotificationDependencies {
	platform?: NodeJS.Platform
	systemRoot?: string
	run?: (command: SystemNotificationCommand) => Promise<void>
}

export interface AttentionNotificationDependencies extends SystemNotificationDependencies {
	provider?: { getState(): Promise<{ notifyOnTaskComplete?: boolean } | undefined> }
}

const WINDOWS_TOAST_APP_ID =
	"{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe"

const WINDOWS_TOAST_SCRIPT = `
$ErrorActionPreference = 'Stop'
[void][Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
[void][Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom, ContentType = WindowsRuntime]
$template = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02)
$nodes = $template.GetElementsByTagName('text')
[void]$nodes.Item(0).AppendChild($template.CreateTextNode($env:ZOO_NOTIFICATION_TITLE))
[void]$nodes.Item(1).AppendChild($template.CreateTextNode($env:ZOO_NOTIFICATION_MESSAGE))
$toast = New-Object Windows.UI.Notifications.ToastNotification $template
[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($env:ZOO_NOTIFICATION_APP_ID).Show($toast)
`

const MACOS_NOTIFICATION_SCRIPT =
	'display notification (item 2 of argv) with title (item 1 of argv)'

const recentNotificationKeys = new Set<string>()

const windowsPowerShellPath = (systemRoot: string): string =>
	path.join(systemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe")

const defaultRunner = (command: SystemNotificationCommand): Promise<void> =>
	new Promise((resolve, reject) => {
		execFile(
			command.file,
			command.args,
			{ env: { ...process.env, ...command.env }, windowsHide: true },
			(error) => (error ? reject(error) : resolve()),
		)
	})

export function buildSystemNotificationCommand(
	platform: NodeJS.Platform,
	title: string,
	message: string,
	systemRoot = process.env.SystemRoot || "C:\\Windows",
): SystemNotificationCommand | undefined {
	switch (platform) {
		case "win32":
			return {
				file: windowsPowerShellPath(systemRoot),
				args: [
					"-NoProfile",
					"-NonInteractive",
					"-WindowStyle",
					"Hidden",
					"-EncodedCommand",
					Buffer.from(WINDOWS_TOAST_SCRIPT, "utf16le").toString("base64"),
				],
				env: {
					ZOO_NOTIFICATION_TITLE: title,
					ZOO_NOTIFICATION_MESSAGE: message,
					ZOO_NOTIFICATION_APP_ID: WINDOWS_TOAST_APP_ID,
				},
			}
		case "darwin":
			return { file: "osascript", args: ["-e", MACOS_NOTIFICATION_SCRIPT, title, message] }
		case "linux":
			return { file: "notify-send", args: [title, message] }
		default:
			return undefined
	}
}

export async function showSystemNotification(
	{ title, message, dedupeKey }: SystemNotificationOptions,
	dependencies: SystemNotificationDependencies = {},
): Promise<void> {
	if (dedupeKey && recentNotificationKeys.has(dedupeKey)) return
	if (dedupeKey) recentNotificationKeys.add(dedupeKey)

	const platform = dependencies.platform ?? process.platform
	const command = buildSystemNotificationCommand(platform, title, message, dependencies.systemRoot)
	if (!command) {
		console.warn(`[showSystemNotification] Unsupported platform: ${platform}`)
		return
	}

	try {
		await (dependencies.run ?? defaultRunner)(command)
	} catch (error) {
		console.error(
			`[showSystemNotification] Failed to send a system notification: ${error instanceof Error ? error.message : String(error)}`,
		)
	}
}

export function notifyTaskAttention(
	options: SystemNotificationOptions & { provider?: AttentionNotificationDependencies["provider"] },
	dependencies: SystemNotificationDependencies = {},
): void {
	const { provider, ...notification } = options
	if (notification.dedupeKey && recentNotificationKeys.has(notification.dedupeKey)) return

	void (async () => {
		try {
			const state = provider ? await provider.getState() : undefined
			if (state?.notifyOnTaskComplete ?? DEFAULT_NOTIFY_ON_TASK_COMPLETE) {
				if (notification.dedupeKey) recentNotificationKeys.add(notification.dedupeKey)
				await showSystemNotification({ ...notification, dedupeKey: undefined }, dependencies)
			}
		} catch (error) {
			console.error(
			`[notifyTaskAttention] Failed to prepare a system notification: ${error instanceof Error ? error.message : String(error)}`,
			)
		}
	})()
}

export function resetSystemNotificationDeduplication(): void {
	recentNotificationKeys.clear()
}
