// One command for a draft: content rules, then the contextual glossary.
// Usage: npm run dialogue:check -- <courseId> <dialogueId>
import { readFile } from "node:fs/promises";
import { courseConfigs } from "./config/index.mjs";
import { getGeneratedDialogueDraftPath } from "./lib/dialogue-content-paths.mjs";
import { planGlossary, prepareGlossary } from "./lib/contextual-glossary.mjs";
import { validateDialogue } from "./validate-dialogue.mjs";

try {
	const [courseId, dialogueId, ...extra] = process.argv.slice(2);
	const config = courseConfigs.find(course => course.courseId === courseId);
	if (!config || extra.length || !config.dialogues.some(lesson => lesson.dialogueId === dialogueId)) {
		throw new Error("Usage: npm run dialogue:check -- <courseId> <dialogueId>");
	}
	const root = process.cwd();
	const draftPath = getGeneratedDialogueDraftPath(root, config.contentType, courseId, dialogueId);
	const source = JSON.parse(await readFile(draftPath, "utf8"));
	if (source.metadata?.courseId !== courseId || source.metadata?.dialogueId !== dialogueId) throw new Error("Draft identity mismatch");

	const result = validateDialogue(source, { requireLocalization: true });
	for (const warning of result.warnings) console.warn(`⚠️  ${warning}`);
	if (!result.valid) {
		for (const error of result.errors) console.error(`❌ ${error}`);
		throw new Error(`Content check failed: ${result.errors.length} error(s) in ${draftPath}`);
	}
	console.log("✅ Content rules passed");

	const { status } = await prepareGlossary(root, config, source);
	console.log(`📘 Glossary: ${status}`);
	const { glossary } = await planGlossary(root, config, source, true);
	console.log(`✅ Glossary valid: ${Object.keys(glossary.lines).length} lines`);
} catch (error) {
	console.error(error.message);
	process.exitCode = 1;
}
