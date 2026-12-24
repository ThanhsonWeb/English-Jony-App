import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { checkPublic, planFolders, uploadPlan } from "../../upload-media.mjs";

async function fixture(t) {
	const dir = await mkdtemp(path.join(os.tmpdir(), "sj-media-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const course = path.join(dir, "public", "dialogue", "restaurant-v6");
	await mkdir(path.join(course, "getting-a-table", "audio"), { recursive: true });
	await mkdir(path.join(course, "thumbnails"), { recursive: true });
	await writeFile(path.join(course, "getting-a-table", "bg.webp"), "scene");
	await writeFile(path.join(course, "getting-a-table", "audio", "alex-01.mp3"), "voice");
	await writeFile(path.join(course, "thumbnails", "getting-a-table.webp"), "thumb");
	await writeFile(path.join(course, "getting-a-table", "notes.txt"), "not media");
	return dir;
}

test("a folder plan lists its media under the same paths the site uses", async (t) => {
	const plan = await planFolders(["dialogue/restaurant-v6"], await fixture(t));
	assert.deepEqual(plan.map((item) => item.key), [
		"dialogue/restaurant-v6/getting-a-table/audio/alex-01.mp3",
		"dialogue/restaurant-v6/getting-a-table/bg.webp",
		"dialogue/restaurant-v6/thumbnails/getting-a-table.webp",
	]);
	assert.equal(plan[0].contentType, "audio/mpeg");
	assert.match(plan[0].sha256, /^[a-f0-9]{64}$/);
});

test("only real lesson folders are accepted", async (t) => {
	const dir = await fixture(t);
	for (const folder of ["dialogue", "../secret", "dialogue/../../x", "images/logo", "dialogue/Restaurant", "dialogue/restaurant-v6/getting-a-table"]) {
		await assert.rejects(planFolders([folder], dir), /Folder must look like/, folder);
	}
	await assert.rejects(planFolders(["dialogue/missing-course"], dir), /not found/);
	await assert.rejects(planFolders([], dir), /at least one folder/);
});

test("uploads new files, skips identical ones and never overwrites changed ones unless asked", async (t) => {
	const plan = await planFolders(["dialogue/restaurant-v6"], await fixture(t));
	const remote = new Map([[plan[1].key, plan[1].sha256], [plan[2].key, "old-hash"]]);
	const puts = [];
	const storage = {
		head: async (key) => (remote.has(key) ? remote.get(key) : null),
		put: async (item, options) => { puts.push([item.key, options.overwrite]); remote.set(item.key, item.sha256); },
	};
	await assert.rejects(uploadPlan(plan, storage, { log: () => {}, concurrency: 1 }), /different content.*--replace-changed/);
	assert.ok(!puts.some(([key]) => key === plan[2].key), "a changed file is not overwritten by default");
	const counts = await uploadPlan(plan, storage, { log: () => {}, replaceChanged: true });
	assert.deepEqual(counts, { uploaded: 0, replaced: 1, skipped: 2 });
	assert.deepEqual(puts.find(([key]) => key === plan[2].key), [plan[2].key, true]);
	assert.deepEqual(puts.find(([key]) => key === plan[0].key), [plan[0].key, false]);
});

test("the public check reports files that are missing or the wrong size", async (t) => {
	const plan = await planFolders(["dialogue/restaurant-v6"], await fixture(t));
	const answers = {
		[plan[0].key]: { ok: true, status: 200, size: plan[0].size },
		[plan[1].key]: { ok: false, status: 404, size: 0 },
		[plan[2].key]: { ok: true, status: 200, size: 1 },
	};
	const asked = [];
	const fetchImpl = async (url, options) => {
		asked.push([url, options.method]);
		const answer = answers[url.replace("https://media.example.com/", "")];
		return { ok: answer.ok, status: answer.status, headers: { get: () => String(answer.size) } };
	};
	const problems = await checkPublic(plan, "https://media.example.com", { fetchImpl });
	assert.deepEqual(problems, [`${plan[1].key}: HTTP 404`, `${plan[2].key}: size 1, expected ${plan[2].size}`]);
	assert.ok(asked.every(([url, method]) => url.startsWith("https://media.example.com/dialogue/") && method === "HEAD"));
	await assert.rejects(checkPublic(plan, "http://media.example.com", { fetchImpl }), /https origin/);
	await assert.rejects(checkPublic(plan, "https://media.example.com/files", { fetchImpl }), /https origin/);
});

test("an AWS CLI failure is explained without leaking anything long", async () => {
	const { awsReason } = await import("../../upload-media.mjs");
	assert.match(awsReason({ code: "ENOENT" }), /AWS CLI not found/);
	assert.equal(awsReason({ stderr: "\nAn error occurred (InvalidAccessKeyId) when calling the HeadObject operation: The access key ID you provided does not exist\n" }), "An error occurred (InvalidAccessKeyId) when calling the HeadObject operation: The access key ID you provided does not exist");
	assert.ok(!awsReason({ stderr: `An error occurred (X): ${"A".repeat(60)}` }).includes("AAAAAAAAAA"));
	assert.equal(awsReason({}), "no details from the AWS CLI");
});
