import { DEFAULT_NOTIFY_ON_TASK_COMPLETE, globalSettingsSchema } from "../global-settings.js"

describe("notifyOnTaskComplete setting", () => {
	it.each([true, false, undefined])("accepts and round-trips %s", (value) => {
		const parsed = globalSettingsSchema.parse({ notifyOnTaskComplete: value })
		expect(parsed.notifyOnTaskComplete).toBe(value)
		expect(globalSettingsSchema.parse(JSON.parse(JSON.stringify(parsed))).notifyOnTaskComplete).toBe(value)
	})

	it("rejects non-boolean values", () => {
		expect(globalSettingsSchema.safeParse({ notifyOnTaskComplete: "true" }).success).toBe(false)
	})

	it("uses the shared enabled default", () => {
		expect(DEFAULT_NOTIFY_ON_TASK_COMPLETE).toBe(true)
	})
})
