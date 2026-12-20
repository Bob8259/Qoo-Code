import { assertQueueLedger, createQueueLedger, QueueLedgerError, reduceQueueLedger } from "../queueLedger"
import type { QueueLedger, QueueLedgerEvent } from "../queueLedger"

const root = { taskId: "root", generation: 1, parentId: null, parentGeneration: null }
const child = { taskId: "child", generation: 1, parentId: "root", parentGeneration: 1 }
const nested = { taskId: "nested", generation: 1, parentId: "child", parentGeneration: 1 }
const payload = {
	text: "hello @file",
	images: ["image-data"],
	segments: [{ text: "hello @file", source: "user" as const }],
}

function apply(state: QueueLedger, ...events: QueueLedgerEvent[]): QueueLedger {
	return events.reduce(reduceQueueLedger, state)
}

function register(task: typeof child, operationId = `register-${task.taskId}`): QueueLedgerEvent {
	return { type: "register", operationId, task }
}

function enqueue(task: typeof root | typeof child, messageId: string): QueueLedgerEvent {
	return { type: "enqueue", operationId: `enqueue-${messageId}`, task, messageId, createdAt: 100, payload }
}

function complete(task: typeof root | typeof child, operationId = `complete-${task.taskId}`): QueueLedgerEvent {
	return { type: "completion", operationId, task, outcome: "accepted" }
}

describe("queue ledger", () => {
	it("transfers nested messages one parent at a time and releases in tree sequence", () => {
		const initial = createQueueLedger("root", 1)
		const tree = apply(
			initial,
			register(child),
			register(nested),
			enqueue(root, "a"),
			enqueue(nested, "b"),
			enqueue(child, "c"),
		)
		expect(() => apply(tree, complete(root))).toThrow(QueueLedgerError)
		const afterNested = apply(tree, complete(nested))
		expect(afterNested.messages.map((message) => message.location)).toEqual([
			{ kind: "held", taskId: "root" },
			{ kind: "held", taskId: "child" },
			{ kind: "held", taskId: "child" },
		])
		const afterChild = apply(afterNested, complete(child))
		expect(
			afterChild.messages.every(
				(message) => message.location.kind === "held" && message.location.taskId === "root",
			),
		).toBe(true)
		const released = apply(afterChild, complete(root))
		expect(
			released.messages.map((message) => [
				message.id,
				message.sequence,
				message.createdAt,
				message.location.kind,
			]),
		).toEqual([
			["a", 0, 100, "released"],
			["b", 1, 100, "released"],
			["c", 2, 100, "released"],
		])
		expect(initial.messages).toEqual([])
		expect(tree.messages[1].location).toEqual({ kind: "held", taskId: "nested" })
	})

	it.each(["denied", "failed", "cancelled", "abandoned"] as const)("retains ownership on %s", (outcome) => {
		const state = apply(createQueueLedger("root", 1), register(child), enqueue(child, "a"))
		const next = apply(state, { type: "completion", operationId: outcome, task: child, outcome })
		expect(next.messages[0].location).toEqual({ kind: "held", taskId: "child" })
		expect(apply(next, complete(child)).messages[0].location).toEqual({ kind: "held", taskId: "root" })
	})

	it("copies complete payloads, checks revisions, and retains sequence across edits and transfer", () => {
		const input = { text: "before", images: ["one"], segments: [{ text: "before", source: "generated" as const }] }
		const state = apply(createQueueLedger("root", 1), register(child), {
			type: "enqueue",
			operationId: "add",
			task: child,
			messageId: "a",
			createdAt: 1,
			payload: input,
		})
		input.images.push("later")
		input.segments[0].text = "changed"
		expect(state.messages[0].payload).toEqual({
			text: "before",
			images: ["one"],
			segments: [{ text: "before", source: "generated" }],
		})
		const edited = apply(state, {
			type: "edit",
			operationId: "edit",
			task: child,
			messageId: "a",
			revision: 0,
			payload,
		})
		expect(edited.messages[0]).toMatchObject({ sequence: 0, revision: 1, payload })
		expect(() =>
			apply(edited, { type: "edit", operationId: "stale", task: child, messageId: "a", revision: 0, payload }),
		).toThrow(QueueLedgerError)
		const moved = apply(edited, complete(child))
		expect(moved.messages[0]).toMatchObject({
			sequence: 0,
			revision: 1,
			payload,
			location: { kind: "held", taskId: "root" },
		})
		expect(() =>
			apply(moved, { type: "remove", operationId: "wrong-owner", task: child, messageId: "a", revision: 1 }),
		).toThrow(QueueLedgerError)
	})

	it("records deletion without allowing identity reuse or release", () => {
		const state = apply(createQueueLedger("root", 1), enqueue(root, "a"))
		const remove: QueueLedgerEvent = {
			type: "remove",
			operationId: "remove",
			task: root,
			messageId: "a",
			revision: 0,
		}
		const removed = apply(state, remove)
		expect(apply(removed, remove)).toBe(removed)
		expect(() =>
			apply(removed, {
				type: "enqueue",
				operationId: "new-add",
				task: root,
				messageId: "a",
				createdAt: 100,
				payload,
			}),
		).toThrow(QueueLedgerError)
		expect(apply(removed, complete(root)).messages[0].location).toEqual({ kind: "removed" })
	})

	it("rejects stale generations and lineage while allowing current generations", () => {
		const state = apply(createQueueLedger("root", 1), register(child), enqueue(child, "a"))
		const resumed = apply(state, {
			type: "advance-generation",
			operationId: "resume",
			task: root,
			nextGeneration: 2,
		})
		expect(() => apply(resumed, complete(child))).toThrow(QueueLedgerError)
		const current = { ...child, parentGeneration: 2 }
		const advanced = apply(resumed, {
			type: "advance-generation",
			operationId: "resume-child",
			task: current,
			nextGeneration: 2,
		})
		expect(() => apply(advanced, complete(current))).toThrow(QueueLedgerError)
		expect(apply(advanced, complete({ ...current, generation: 2 })).messages[0].location).toEqual({
			kind: "held",
			taskId: "root",
		})
	})

	it("deduplicates exact operations and rejects conflicting or repeated transitions", () => {
		const add = enqueue(root, "a")
		const state = apply(createQueueLedger("root", 1), add)
		expect(apply(state, add)).toBe(state)
		expect(() => apply(state, { ...add, createdAt: 101 } as QueueLedgerEvent)).toThrow(QueueLedgerError)
		const done = complete(root)
		const released = apply(state, done)
		expect(apply(released, done)).toBe(released)
		expect(() => apply(released, complete(root, "another-completion"))).toThrow(QueueLedgerError)
	})

	it("tracks delivery intent and acknowledgment idempotently", () => {
		const state = apply(createQueueLedger("root", 1), enqueue(root, "a"), enqueue(root, "b"), complete(root))
		const intent: QueueLedgerEvent = {
			type: "delivery-intent",
			operationId: "intent",
			messageId: "a",
			deliveryId: "delivery",
		}
		const pending = apply(state, intent)
		expect(apply(pending, intent)).toBe(pending)
		expect(() =>
			apply(pending, { type: "delivery-intent", operationId: "other", messageId: "b", deliveryId: "delivery" }),
		).toThrow(QueueLedgerError)
		const ack: QueueLedgerEvent = {
			type: "delivery-ack",
			operationId: "ack",
			messageId: "a",
			deliveryId: "delivery",
		}
		expect(() => apply(pending, { ...ack, deliveryId: "wrong" })).toThrow(QueueLedgerError)
		const delivered = apply(pending, ack)
		expect(apply(delivered, ack)).toBe(delivered)
		expect(delivered.messages[0].location).toEqual({ kind: "delivered", deliveryId: "delivery" })
		expect(() => apply(delivered, { ...ack, operationId: "second-ack" })).toThrow(QueueLedgerError)
	})

	it("rejects invalid snapshots and accepts a serialized valid snapshot", () => {
		const state = apply(createQueueLedger("root", 1), enqueue(root, "a"))
		const restored: QueueLedger = JSON.parse(JSON.stringify(state))
		expect(() => assertQueueLedger(restored)).not.toThrow()
		expect(() => assertQueueLedger({ ...state, messages: [...state.messages, state.messages[0]] })).toThrow(
			QueueLedgerError,
		)
		expect(() =>
			assertQueueLedger({ ...state, messages: [{ ...state.messages[0], location: { kind: "released" } }] }),
		).toThrow(QueueLedgerError)
		expect(() =>
			assertQueueLedger({
				...state,
				messages: [{ ...state.messages[0], location: { kind: "held", taskId: "missing" } }],
			}),
		).toThrow(QueueLedgerError)
	})
})
