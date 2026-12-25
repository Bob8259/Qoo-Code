import type OpenAI from "openai"

export const apply_diff = {
	type: "function",
	function: {
		name: "apply_diff",
		description:
			"Replace exact literal text in an existing file. Read the file first when you need its current contents. Copy the text without line-number prefixes and preserve whitespace. LF and CRLF line endings match each other, and the file keeps its original line endings.",
		parameters: {
			type: "object",
			properties: {
				file_path: { type: "string", description: "Path to the existing file, relative to the workspace." },
				old_string: {
					type: "string",
					description: "Non-empty literal text to find. Include enough context to make the match unique.",
				},
				new_string: {
					type: "string",
					description: "Literal replacement text. Use an empty string to delete the match.",
				},
				replace_all: { type: "boolean", description: "Replace every match when true. Defaults to false." },
			},
			required: ["file_path", "old_string", "new_string"],
			additionalProperties: false,
		},
	},
} satisfies OpenAI.Chat.ChatCompletionTool
