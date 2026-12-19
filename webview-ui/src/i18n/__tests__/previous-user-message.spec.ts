describe("previous user message navigation translations", () => {
	it("provides a nonempty label in every supported chat locale", () => {
		const locales = import.meta.glob<{ scrollToPreviousUserMessage?: string }>("../locales/*/chat.json", {
			eager: true,
			import: "default",
		})
		expect(Object.keys(locales)).toHaveLength(18)
		const missing = Object.entries(locales)
			.filter(([, locale]) => !locale.scrollToPreviousUserMessage?.trim())
			.map(([path]) => path)
		expect(missing).toEqual([])
	})
})
