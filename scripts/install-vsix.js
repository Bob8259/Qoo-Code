const { execFileSync } = require("child_process")
const fs = require("fs")
const path = require("path")
const readline = require("readline")

// detect "yes" flags
const autoYes = process.argv.includes("-y")

// detect editor command from args or default to "code"
const editorArg = process.argv.find((arg) => arg.startsWith("--editor="))
const defaultEditor = editorArg ? editorArg.split("=")[1] : "code"

const rl = readline.createInterface({
	input: process.stdin,
	output: process.stdout,
})

const askQuestion = (question) => {
	return new Promise((resolve) => {
		rl.question(question, (answer) => {
			resolve(answer)
		})
	})
}

const runEditor = (editorCommand, args, options = {}) => {
	if (process.platform === "win32") {
		return execFileSync(process.env.ComSpec || "cmd.exe", ["/d", "/c", "call", editorCommand, ...args], options)
	}
	return execFileSync(editorCommand, args, options)
}

async function main() {
	try {
		const packageJson = JSON.parse(fs.readFileSync("./src/package.json", "utf-8"))
		const { name, publisher } = packageJson

		const vsixFileName = "./bin/qoo-code-local.vsix"
		const extensionId = `${publisher}.${name}`
		const expectedExtensionId = "QooCodeLocal.zoo-code"
		const zooExtensionId = "ZooCodeOrganization.zoo-code"
		if (extensionId !== expectedExtensionId) {
			throw new Error(`Refusing to install an unexpected extension: ${extensionId}`)
		}

		console.log("\n🚀 Qoo Code VSIX Installer")
		console.log("========================")
		console.log("\nThis script will:")
		console.log("1. Check that the Qoo Code VSIX package exists")
		console.log("2. Install or update the local Qoo Code extension")
		console.log(`\nExtension: ${extensionId}`)
		console.log(`VSIX file: ${vsixFileName}`)

		// Ask for editor command if not provided
		let editorCommand = defaultEditor
		if (!editorArg && !autoYes) {
			const editorAnswer = await askQuestion(
				"\nWhich editor command to use? (code/cursor/code-insiders) [default: code]: ",
			)
			if (editorAnswer.trim()) {
				editorCommand = editorAnswer.trim()
			}
		}

		// skip prompt if auto-yes
		const answer = autoYes ? "y" : await askQuestion("\nDo you wish to continue? (y/n): ")

		if (answer.toLowerCase() !== "y") {
			console.log("Installation cancelled.")
			rl.close()
			process.exit(0)
		}

		console.log(`\nProceeding with installation using '${editorCommand}' command...`)

		if (!fs.existsSync(vsixFileName)) {
			console.error(`\n❌ VSIX file not found: ${vsixFileName}`)
			console.error("Make sure the build completed successfully")
			rl.close()
			process.exit(1)
		}

		let installedExtensions = ""
		try {
			installedExtensions = runEditor(editorCommand, ["--list-extensions", "--show-versions"], {
				encoding: "utf8",
			})
		} catch (error) {
			throw new Error(`Unable to inspect installed extensions with '${editorCommand}': ${error.message}`)
		}

		const extensionRoot = process.env.USERPROFILE
			? path.join(process.env.USERPROFILE, ".vscode", "extensions")
			: undefined
		const hasQooManifest = extensionRoot && fs.existsSync(extensionRoot)
			? fs.readdirSync(extensionRoot, { withFileTypes: true }).some((entry) => {
					if (!entry.isDirectory() || !entry.name.toLowerCase().startsWith("qoocodelocal.zoo-code-")) {
						return false
					}
					try {
						const installedManifest = JSON.parse(
							fs.readFileSync(path.join(extensionRoot, entry.name, "package.json"), "utf8"),
						)
						return `${installedManifest.publisher}.${installedManifest.name}` === expectedExtensionId
					} catch {
						return false
					}
				})
			: false
		const hasQoo = installedExtensions
			.split(/\r?\n/)
			.some((line) => line.trim().toLowerCase().startsWith(`${expectedExtensionId.toLowerCase()}@`))
		const hasExistingQoo = hasQoo || hasQooManifest
		if (!hasExistingQoo) {
			throw new Error(`Refusing to install: existing ${expectedExtensionId} was not found in the selected VS Code profile`)
		}
		const hasZoo = installedExtensions
			.split(/\r?\n/)
			.some((line) => line.trim().toLowerCase().startsWith(`${zooExtensionId.toLowerCase()}@`))
		console.log(`Installed Qoo target: ${hasExistingQoo ? "found; update" : "not found; install"}`)
		console.log(`Separate Zoo extension: ${hasZoo ? "found; preserved" : "not installed"}`)

		runEditor(editorCommand, ["--install-extension", vsixFileName, "--force"], { stdio: "inherit" })

		console.log(`\n✅ Successfully installed extension from ${vsixFileName}`)
		console.log("\n⚠️  IMPORTANT: You need to restart VS Code for the changes to take effect.")
		console.log("   Please close and reopen VS Code to use the updated extension.\n")

		rl.close()
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error)
		console.error("\n❌ Failed to install extension:", message)
		rl.close()
		process.exit(1)
	}
}

main()
