import type { MentionSegment } from "@roo-code/types"

/** This ledger is a serializable value. Its caller must atomically persist each accepted result. */
export type QueuePayload = {
	text: string
	images?: readonly string[]
	segments?: readonly Readonly<MentionSegment>[]
}

export type QueueTask = {
	id: string
	parentId: string | null
	parentGeneration: number | null
	generation: number
	status: "active" | "completed"
}

export type QueueMessageLocation =
	| { kind: "held"; taskId: string }
	| { kind: "released" }
	| { kind: "delivery-intent"; deliveryId: string }
	| { kind: "delivered"; deliveryId: string }
	| { kind: "removed" }

export type QueueLedgerMessage = {
	id: string
	sequence: number
	createdAt: number
	revision: number
	payload: QueuePayload
	location: QueueMessageLocation
}

export type QueueLedger = {
	version: 1
	rootId: string
	nextSequence: number
	tasks: readonly QueueTask[]
	messages: readonly QueueLedgerMessage[]
	operations: readonly { id: string; fingerprint: string }[]
}

type TaskRef = { taskId: string; generation: number; parentId: string | null; parentGeneration: number | null }
type EventBase = { operationId: string }
export type QueueLedgerEvent = EventBase &
	(
		| { type: "register"; task: TaskRef }
		| { type: "advance-generation"; task: TaskRef; nextGeneration: number }
		| { type: "enqueue"; task: TaskRef; messageId: string; createdAt: number; payload: QueuePayload }
		| { type: "edit"; task: TaskRef; messageId: string; revision: number; payload: QueuePayload }
		| { type: "remove"; task: TaskRef; messageId: string; revision: number }
		| { type: "completion"; task: TaskRef; outcome: "accepted" | "denied" | "failed" | "cancelled" | "abandoned" }
		| { type: "delivery-intent"; messageId: string; deliveryId: string }
		| { type: "delivery-ack"; messageId: string; deliveryId: string }
	)

export class QueueLedgerError extends Error {
	constructor(message: string) {
		super(message)
		this.name = "QueueLedgerError"
	}
}

function requireLedger(condition: unknown, message: string): asserts condition {
	if (!condition) throw new QueueLedgerError(message)
}

function validId(id: string): boolean {
	return typeof id === "string" && id.length > 0
}

function validNumber(value: number): boolean {
	return Number.isSafeInteger(value) && value >= 0
}

function copyPayload(payload: QueuePayload): QueuePayload {
	requireLedger(typeof payload.text === "string", "Invalid message text")
	requireLedger(!payload.images || payload.images.every((image) => typeof image === "string"), "Invalid images")
	requireLedger(
		!payload.segments ||
			payload.segments.every(
				(segment) =>
					typeof segment.text === "string" && (segment.source === "user" || segment.source === "generated"),
			),
		"Invalid mention segments",
	)
	return {
		text: payload.text,
		...(payload.images ? { images: [...payload.images] } : {}),
		...(payload.segments ? { segments: payload.segments.map((segment) => ({ ...segment })) } : {}),
	}
}

/** Canonical encoding makes replay independent of object property insertion order. */
function canonical(value: unknown): string {
	if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`
	if (value !== null && typeof value === "object") {
		return `{${Object.entries(value)
			.filter(([, v]) => v !== undefined)
			.sort(([a], [b]) => a.localeCompare(b))
			.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`)
			.join(",")}}`
	}
	return JSON.stringify(value) ?? "null"
}

export function createQueueLedger(rootId: string, generation: number): QueueLedger {
	requireLedger(validId(rootId) && validNumber(generation), "Invalid root identity")
	return {
		version: 1,
		rootId,
		nextSequence: 0,
		tasks: [{ id: rootId, parentId: null, parentGeneration: null, generation, status: "active" }],
		messages: [],
		operations: [],
	}
}

/** Reject malformed or inconsistent snapshots before applying an event or restoring from storage. */
export function assertQueueLedger(ledger: QueueLedger): void {
	requireLedger(
		ledger.version === 1 && validId(ledger.rootId) && validNumber(ledger.nextSequence),
		"Invalid ledger header",
	)
	const tasks = new Map<string, QueueTask>()
	for (const task of ledger.tasks) {
		requireLedger(validId(task.id) && !tasks.has(task.id) && validNumber(task.generation), "Invalid task identity")
		requireLedger(task.status === "active" || task.status === "completed", "Invalid task status")
		tasks.set(task.id, task)
	}
	const root = tasks.get(ledger.rootId)
	requireLedger(root?.parentId === null && root.parentGeneration === null, "Invalid root")
	for (const task of ledger.tasks) {
		if (task.status === "completed") {
			requireLedger(
				!ledger.tasks.some((child) => child.parentId === task.id && child.status === "active"),
				"Completed task has active child",
			)
		}
		if (task.id === ledger.rootId) continue
		requireLedger(task.parentId !== null && validNumber(task.parentGeneration ?? -1), "Invalid task lineage")
		const parent = tasks.get(task.parentId)
		requireLedger(
			parent &&
				(task.status !== "active" ||
					(parent.status === "active" && parent.generation === task.parentGeneration)),
			"Invalid active lineage",
		)
		const visited = new Set([task.id])
		let current: QueueTask | undefined = task
		while (current.id !== ledger.rootId) {
			requireLedger(current.parentId !== null && !visited.has(current.parentId), "Invalid task ancestry")
			visited.add(current.parentId)
			current = tasks.get(current.parentId)
			requireLedger(current, "Missing parent")
		}
	}
	const ids = new Set<string>()
	const sequences = new Set<number>()
	const deliveryIds = new Set<string>()
	let previousSequence = -1
	for (const message of ledger.messages) {
		requireLedger(validId(message.id) && !ids.has(message.id), "Duplicate message")
		requireLedger(
			validNumber(message.sequence) &&
				message.sequence < ledger.nextSequence &&
				!sequences.has(message.sequence) &&
				message.sequence > previousSequence,
			"Invalid sequence",
		)
		previousSequence = message.sequence
		requireLedger(validNumber(message.revision) && Number.isFinite(message.createdAt), "Invalid message metadata")
		copyPayload(message.payload)
		ids.add(message.id)
		sequences.add(message.sequence)
		const location = message.location
		switch (location.kind) {
			case "held":
				requireLedger(tasks.get(location.taskId)?.status === "active", "Invalid message owner")
				break
			case "released":
			case "removed":
				break
			case "delivery-intent":
			case "delivered":
				requireLedger(
					validId(location.deliveryId) && !deliveryIds.has(location.deliveryId),
					"Invalid delivery identity",
				)
				deliveryIds.add(location.deliveryId)
				break
			default:
				throw new QueueLedgerError("Invalid message location")
		}
		if (location.kind === "released" || location.kind === "delivery-intent" || location.kind === "delivered") {
			requireLedger(root.status === "completed", "Release requires root completion")
		}
	}
	const operations = new Set<string>()
	for (const operation of ledger.operations) {
		requireLedger(
			validId(operation.id) && !operations.has(operation.id) && typeof operation.fingerprint === "string",
			"Invalid operation",
		)
		operations.add(operation.id)
	}
}

function requireTask(ledger: QueueLedger, ref: TaskRef): QueueTask {
	const task = ledger.tasks.find((item) => item.id === ref.taskId)
	requireLedger(
		task &&
			task.status === "active" &&
			task.generation === ref.generation &&
			task.parentId === ref.parentId &&
			task.parentGeneration === ref.parentGeneration,
		"Stale task identity",
	)
	let current = task
	while (current.parentId !== null) {
		const parent = ledger.tasks.find((item) => item.id === current.parentId)
		requireLedger(
			parent && parent.status === "active" && parent.generation === current.parentGeneration,
			"Stale task lineage",
		)
		current = parent
	}
	return task
}

/** Returns a new ledger on success; exact operation replays return the original value. */
export function reduceQueueLedger(ledger: QueueLedger, event: QueueLedgerEvent): QueueLedger {
	assertQueueLedger(ledger)
	requireLedger(validId(event.operationId), "Invalid operation identity")
	const fingerprint = canonical(event)
	const prior = ledger.operations.find((operation) => operation.id === event.operationId)
	if (prior) {
		requireLedger(prior.fingerprint === fingerprint, "Operation identity reused")
		return ledger
	}
	let tasks = ledger.tasks
	let messages = ledger.messages
	let nextSequence = ledger.nextSequence
	switch (event.type) {
		case "register": {
			const ref = event.task
			requireLedger(
				validId(ref.taskId) &&
					validNumber(ref.generation) &&
					ref.parentId !== null &&
					ref.parentGeneration !== null,
				"Invalid registration",
			)
			requireLedger(!tasks.some((task) => task.id === ref.taskId), "Task already registered")
			const parent = tasks.find((task) => task.id === ref.parentId)
			requireLedger(parent, "Missing parent")
			requireTask(ledger, {
				taskId: parent.id,
				generation: ref.parentGeneration,
				parentId: parent.parentId,
				parentGeneration: parent.parentGeneration,
			})
			tasks = [
				...tasks,
				{
					id: ref.taskId,
					parentId: ref.parentId,
					parentGeneration: ref.parentGeneration,
					generation: ref.generation,
					status: "active",
				},
			]
			break
		}
		case "advance-generation": {
			const task = requireTask(ledger, event.task)
			requireLedger(
				validNumber(event.nextGeneration) && event.nextGeneration > task.generation,
				"Invalid generation",
			)
			tasks = tasks.map((item) =>
				item.id === task.id
					? { ...item, generation: event.nextGeneration }
					: item.parentId === task.id && item.status === "active"
						? { ...item, parentGeneration: event.nextGeneration }
						: item,
			)
			break
		}
		case "enqueue": {
			requireTask(ledger, event.task)
			requireLedger(
				validId(event.messageId) && !messages.some((message) => message.id === event.messageId),
				"Duplicate message",
			)
			requireLedger(Number.isFinite(event.createdAt) && validNumber(nextSequence + 1), "Invalid message metadata")
			messages = [
				...messages,
				{
					id: event.messageId,
					sequence: nextSequence++,
					createdAt: event.createdAt,
					revision: 0,
					payload: copyPayload(event.payload),
					location: { kind: "held", taskId: event.task.taskId },
				},
			]
			break
		}
		case "edit":
		case "remove": {
			requireTask(ledger, event.task)
			const message = messages.find((item) => item.id === event.messageId)
			requireLedger(
				message &&
					message.location.kind === "held" &&
					message.location.taskId === event.task.taskId &&
					message.revision === event.revision &&
					validNumber(message.revision + 1),
				"Stale message operation",
			)
			const updated: QueueLedgerMessage =
				event.type === "edit"
					? { ...message, revision: message.revision + 1, payload: copyPayload(event.payload) }
					: { ...message, revision: message.revision + 1, location: { kind: "removed" } }
			messages = messages.map((item) => (item.id === message.id ? updated : item))
			break
		}
		case "completion": {
			const task = requireTask(ledger, event.task)
			requireLedger(
				["accepted", "denied", "failed", "cancelled", "abandoned"].includes(event.outcome),
				"Invalid completion outcome",
			)
			if (event.outcome !== "accepted") break
			requireLedger(
				!tasks.some((item) => item.parentId === task.id && item.status === "active"),
				"Active child blocks completion",
			)
			tasks = tasks.map((item) => (item.id === task.id ? { ...item, status: "completed" } : item))
			messages = messages.map((message) =>
				message.location.kind === "held" && message.location.taskId === task.id
					? {
							...message,
							location:
								task.parentId === null ? { kind: "released" } : { kind: "held", taskId: task.parentId },
						}
					: message,
			)
			break
		}
		case "delivery-intent":
		case "delivery-ack": {
			requireLedger(validId(event.deliveryId), "Invalid delivery identity")
			const message = messages.find((item) => item.id === event.messageId)
			requireLedger(message, "Missing message")
			if (event.type === "delivery-intent") {
				requireLedger(
					message.location.kind === "released" &&
						!messages.some(
							(item) =>
								(item.location.kind === "delivery-intent" || item.location.kind === "delivered") &&
								item.location.deliveryId === event.deliveryId,
						),
					"Invalid delivery intent",
				)
				messages = messages.map((item) =>
					item.id === message.id
						? { ...item, location: { kind: "delivery-intent", deliveryId: event.deliveryId } }
						: item,
				)
			} else {
				requireLedger(
					message.location.kind === "delivery-intent" && message.location.deliveryId === event.deliveryId,
					"Invalid delivery acknowledgment",
				)
				messages = messages.map((item) =>
					item.id === message.id
						? { ...item, location: { kind: "delivered", deliveryId: event.deliveryId } }
						: item,
				)
			}
			break
		}
		default:
			throw new QueueLedgerError("Invalid operation type")
	}
	const result: QueueLedger = {
		...ledger,
		tasks,
		messages,
		nextSequence,
		operations: [...ledger.operations, { id: event.operationId, fingerprint }],
	}
	assertQueueLedger(result)
	return result
}
