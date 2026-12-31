import type { SkillsManager } from "../../../services/skills/SkillsManager"
import type { EffectiveToolPolicy } from "../tools/effective-tool-policy"

type SkillsManagerLike = Pick<SkillsManager, "getSkillsForMode">

function escapeXml(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;")
}

/**
 * Generate the skills section for the system prompt.
 * Only includes skills relevant to the current mode.
 *
 * @param skillsManager - The SkillsManager instance
 * @param currentMode - The current mode slug (e.g., 'code', 'architect')
 */
export async function getSkillsSection(
	skillsManager: SkillsManagerLike | undefined,
	currentMode: string | undefined,
	policy: EffectiveToolPolicy,
): Promise<string> {
	// The protocol in this section mandates the `skill` tool; if it's not available
	// the section would be unhelpful/unactionable, so emit nothing.
	if (!policy.tools.has("skill")) return ""

	if (!skillsManager || !currentMode) return ""

	// Get skills filtered by current mode (with override resolution)
	const skills = skillsManager.getSkillsForMode(currentMode)
	if (skills.length === 0) return ""

	const skillsXml = skills
		.map((skill) => {
			const name = escapeXml(skill.name)
			const description = escapeXml(skill.description)
			const locationLine = `\n    <location>${escapeXml(skill.path)}</location>`
			return `  <skill>\n    <name>${name}</name>\n    <description>${description}</description>${locationLine}\n  </skill>`
		})
		.join("\n")

	return `# Skills
<available_skills>
${skillsXml}
</available_skills>

Before producing a user-facing response, check whether a skill in this list clearly applies to the request. If one does, use the skill tool to load it by name and follow its instructions. Load only the skill you need; linked files are not loaded automatically. The list is filtered for the current mode: "${currentMode}".`
}
