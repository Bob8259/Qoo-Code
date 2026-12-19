import * as fs from "fs/promises"
import * as path from "path"

import type { MentionSegment, QueuedMessage } from "@roo-code/types"

import { safeWriteJson } from "../../utils/safeWriteJson"
import { getTaskDirectoryPath } from "../../utils/storage"

export type SteeringHandoffPhase = "prepared" | "replacement-installed" | "history-committed" | "settled"

const HANDOFF_PHASE_ORDER: Record<SteeringHandoffPhase, number> = {
	prepared: 0,
	"replacement-installed": 1,
	"history-committed": 2,
	settled: 3,
}

const isSteeringHandoffPhase = (value: unknown): value is SteeringHandoffPhase =>
	typeof value === "string" && value in HANDOFF_PHASE_ORDER

const isQueuedMessage = (value: unknown): value is QueuedMessage => {
	if (!value || typeof value !== "object") return false
	const message = value as Partial<QueuedMessage>
	return typeof message.id === "string" && typeof message.timestamp === "number" && typeof message.text === "string"
}

export interface SteeringHandoff {
	taskId: string
	sourceTaskInstanceId: string
	replacementTaskInstanceId?: string
	operationId: string
	queueSnapshot: QueuedMessage[]
	selectedMessage: QueuedMessage
	editedText?: string
	segments?: MentionSegment[]
	phase: SteeringHandoffPhase
}

const cloneMessage = (message: QueuedMessage): QueuedMessage => ({
	...message,
	images: message.images ? [...message.images] : undefined,
	segments: message.segments ? message.segments.map((segment) => ({ ...segment })) : undefined,
})

const cloneHandoff = (handoff: SteeringHandoff): SteeringHandoff => ({
	...handoff,
	queueSnapshot: handoff.queueSnapshot.map(cloneMessage),
	selectedMessage: cloneMessage(handoff.selectedMessage),
	segments: handoff.segments?.map((segment) => ({ ...segment })),
})

/** Durable, per-task ownership for a queued-message steering transition. */
export class SteeringHandoffStore {
	private readonly taskQueues = new Map<string, Promise<void>>()

	constructor(private readonly globalStoragePath: string) {}

	private async getFilePath(taskId: string): Promise<string> {
		const taskDirectory = await getTaskDirectoryPath(this.globalStoragePath, taskId)
		return path.join(taskDirectory, "message_queue_steering.json")
	}

	private validateHandoff(handoff: SteeringHandoff): SteeringHandoff {
		if (
			typeof handoff.taskId !== "string" ||
			typeof handoff.sourceTaskInstanceId !== "string" ||
			typeof handoff.operationId !== "string" ||
			!isSteeringHandoffPhase(handoff.phase) ||
			!Array.isArray(handoff.queueSnapshot) ||
			!handoff.queueSnapshot.every(isQueuedMessage) ||
			!isQueuedMessage(handoff.selectedMessage)
		) {
			throw new Error("Invalid steering handoff")
		}
		if (!handoff.queueSnapshot.some((message) => message.id === handoff.selectedMessage.id)) {
			throw new Error("Steering handoff selected message is absent from its queue snapshot")
		}
		if (
			HANDOFF_PHASE_ORDER[handoff.phase] >= HANDOFF_PHASE_ORDER["replacement-installed"] &&
			typeof handoff.replacementTaskInstanceId !== "string"
		) {
			throw new Error("Steering handoff replacement instance is required after installation")
		}
		return handoff
	}

	private enqueue<T>(taskId: string, operation: () => Promise<T>): Promise<T> {
		const previous = this.taskQueues.get(taskId) ?? Promise.resolve()
		const run = previous.then(operation, operation)
		this.taskQueues.set(
			taskId,
			run.then(
				() => undefined,
				() => undefined,
			),
		)
		return run
	}

	public write(handoff: SteeringHandoff): Promise<void> {
		return this.enqueue(handoff.taskId, async () => {
			const validated = this.validateHandoff(handoff)
			await safeWriteJson(await this.getFilePath(handoff.taskId), cloneHandoff(validated))
		})
	}

	public update(taskId: string, operationId: string, update: Partial<SteeringHandoff>): Promise<boolean> {
		return this.enqueue(taskId, async () => {
			const current = await this.readUnlocked(taskId)
			if (!current || current.operationId !== operationId) return false
			if (update.taskId && update.taskId !== taskId) return false
			if (update.operationId && update.operationId !== operationId) return false
			const next = this.validateHandoff({ ...current, ...update })
			if (HANDOFF_PHASE_ORDER[next.phase] < HANDOFF_PHASE_ORDER[current.phase]) return false
			await safeWriteJson(await this.getFilePath(taskId), cloneHandoff(next))
			return true
		})
	}

	public read(taskId: string): Promise<SteeringHandoff | undefined> {
		return this.enqueue(taskId, () => this.readUnlocked(taskId))
	}

	private async readUnlocked(taskId: string): Promise<SteeringHandoff | undefined> {
		try {
			const value: unknown = JSON.parse(await fs.readFile(await this.getFilePath(taskId), "utf8"))
			if (!value || typeof value !== "object") return undefined
			const handoff = value as Partial<SteeringHandoff>
			if (
				handoff.taskId !== taskId ||
				typeof handoff.operationId !== "string" ||
				typeof handoff.sourceTaskInstanceId !== "string"
			) {
				return undefined
			}
			try {
				return cloneHandoff(this.validateHandoff(handoff as SteeringHandoff))
			} catch {
				return undefined
			}
		} catch (error: unknown) {
			const code = error && typeof error === "object" && "code" in error ? error.code : undefined
			if (code === "ENOENT") return undefined
			throw error
		}
	}

	public clear(taskId: string, operationId: string): Promise<boolean> {
		return this.enqueue(taskId, async () => {
			const current = await this.readUnlocked(taskId)
			if (!current || current.operationId !== operationId) return false
			await fs.rm(await this.getFilePath(taskId), { force: true })
			return true
		})
	}
}
