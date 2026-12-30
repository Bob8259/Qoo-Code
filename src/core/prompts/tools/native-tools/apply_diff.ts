import type OpenAI from "openai"

export const apply_diff = {
	type: "function",
	function: {
		name: "apply_diff",
		description:
			"Replace literal text in an existing file. Read the file first when you need its current contents. Copy the text without line-number prefixes. LF and CRLF line endings match each other, and trailing horizontal whitespace on lines is ignored when no exact match exists. The file keeps its original line endings. If old_string does not match, the error reports the closest candidate lines and formatting differences. Use a shorter unique anchor or write_to_file for large rewrites.",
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
