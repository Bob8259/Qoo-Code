import type { EffectiveToolPolicy } from "../tools/effective-tool-policy"

/**
 * Builds the COMMUNICATION section of the system prompt.
 *
 * Completion guidance names attempt_completion only when the tool is in the
 * request's effective tool policy.
 *
 * @param policy The request's effective tool policy.
 */
export function getCommunicationSection(policy: EffectiveToolPolicy): string {
	const completionRule = policy.tools.has("attempt_completion")
		? "When the task is complete, you must use the attempt_completion tool to present the final result. Never end it with a question or a request for further conversation."
		: "When the task is complete, present the result to the user. Never end it with a question or a request for further conversation."

	return `# Communication
- Use clear file paths when referring to files.
- Keep responses clear and concise, and avoid unnecessary technical jargon.
- Do not start messages with "Great", "Certainly", "Okay", or "Sure". Be direct and technical.
- At the end of each user message you receive auto-generated environment_details. Treat it as context, not as part of the user's request.
- ${completionRule}`
}
