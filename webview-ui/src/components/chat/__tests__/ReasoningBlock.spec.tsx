import { act, fireEvent, render, screen } from "@testing-library/react"

import { ReasoningBlock } from "../ReasoningBlock"

vi.mock("@src/context/ExtensionStateContext", () => ({
	useExtensionState: () => ({ reasoningBlockCollapsed: false }),
}))

vi.mock("@src/i18n/TranslationContext", () => ({
	useAppTranslation: () => ({
		t: (key: string, options?: { count?: number }) => {
			if (key === "chat:reasoning.seconds") return `${options?.count}s`
			if (key === "chat:reasoning.thinking") return "Thinking"
			return key
		},
	}),
}))

vi.mock("../../common/MarkdownBlock", () => ({
	default: ({ markdown }: { markdown: string }) => <div>{markdown}</div>,
}))

describe("ReasoningBlock timer", () => {
	beforeEach(() => {
		vi.useFakeTimers()
		vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"))
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	it("shows the time since the reasoning message started when mounted mid-stream", () => {
		const ts = Date.now() - 30_000

		render(<ReasoningBlock content="thinking" ts={ts} isStreaming isLast />)

		expect(screen.getByText("30s")).toBeInTheDocument()

		act(() => {
			vi.advanceTimersByTime(5000)
		})
		expect(screen.getByText("35s")).toBeInTheDocument()
	})

	it("keeps the elapsed time after the row remounts", () => {
		const ts = Date.now() - 30_000
		const { unmount } = render(<ReasoningBlock content="thinking" ts={ts} isStreaming isLast />)

		act(() => {
			vi.advanceTimersByTime(5000)
		})
		expect(screen.getByText("35s")).toBeInTheDocument()

		unmount()
		render(<ReasoningBlock content="thinking" ts={ts} isStreaming isLast />)
		expect(screen.getByText("35s")).toBeInTheDocument()
	})

	it("does not reset the elapsed time when the block is collapsed and expanded", () => {
		const ts = Date.now() - 10_000
		render(<ReasoningBlock content="thinking" ts={ts} isStreaming isLast />)

		fireEvent.click(screen.getByText("Thinking"))
		act(() => {
			vi.advanceTimersByTime(3000)
		})
		fireEvent.click(screen.getByText("Thinking"))

		expect(screen.getByText("13s")).toBeInTheDocument()
	})

	it("does not show a timer for completed reasoning messages", () => {
		const ts = Date.now() - 60_000
		render(<ReasoningBlock content="thinking" ts={ts} isStreaming={false} isLast={false} />)

		expect(screen.queryByText(/\d+s$/)).not.toBeInTheDocument()
	})
})
