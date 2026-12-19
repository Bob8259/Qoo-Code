import { apply_diff } from "../apply_diff"

describe("apply_diff schema", () => {
	it("advertises literal replacement arguments", () => {
		const schema = apply_diff.function.parameters
		expect(schema.required).toEqual(["file_path", "old_string", "new_string"])
		expect(Object.keys(schema.properties)).toEqual(["file_path", "old_string", "new_string", "replace_all"])
		expect(schema.properties.replace_all.type).toBe("boolean")
		expect(apply_diff.function.description).toContain("literal")
	})
})
