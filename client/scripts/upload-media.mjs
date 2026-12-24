// Uploads lesson media folders from public/ to Cloudflare R2, under the same paths the site uses
// ("dialogue/<course>/..." is served as <media host>/dialogue/<course>/...). See scripts/MEDIA_UPLOAD.md.
//
//   node scripts/upload-media.mjs dialogue/restaurant-v6 --dry-run
//   node scripts/upload-media.mjs dialogue/restaurant-v6 --upload [--replace-changed]
//   node scripts/upload-media.mjs dialogue/restaurant-v6 --check https://media.example.com
//
// Credentials come only from the AWS CLI credential chain (e.g. AWS_PROFILE); they are never
// read, passed as arguments or printed by this script.
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { lstat, readFile, readdir, realpath } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Same file types app/_lib/media.mjs maps to the media host.
export const MEDIA_TYPES = {
	".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".avif": "image/avif",
	".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".ogg": "audio/ogg", ".wav": "audio/wav",
};
// Browsers re-check a file after a day (cheap 304 answers), so a re-recorded line reaches learners quickly.
export const CACHE_CONTROL = "public, max-age=86400, stale-while-revalidate=2592000";
const FOLDER = /^(dialogue|stories)\/[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Every media file of the given folders, with the R2 key it will have.
export async function planFolders(folders, clientRoot = root) {
	if (!folders.length) throw new Error("Name at least one folder, such as dialogue/restaurant-v6.");
	const publicRoot = await realpath(path.join(clientRoot, "public"));
	const plan = [];
	for (const folder of folders) {
		if (!FOLDER.test(folder)) throw new Error(`Folder must look like dialogue/<course> or stories/<course>: ${folder}`);
		const start = path.join(publicRoot, ...folder.split("/"));
		const before = plan.length;
		async function visit(file, key) {
			const stat = await lstat(file);
			if (stat.isSymbolicLink()) throw new Error(`Symbolic links are not supported: ${key}`);
			if (stat.isDirectory()) {
				for (const entry of (await readdir(file)).sort()) await visit(path.join(file, entry), `${key}/${entry}`);
				return;
			}
			const contentType = MEDIA_TYPES[path.extname(file).toLowerCase()];
			if (!stat.isFile() || !contentType) return;
			// A few older files have spaces in their names; anything stranger is refused.
			if (!/^[A-Za-z0-9._/ -]+$/.test(key)) throw new Error(`Use only letters, digits, spaces, "-", "_" and "." in media names: ${key}`);
			const resolved = await realpath(file);
			if (!resolved.startsWith(publicRoot + path.sep)) throw new Error(`Media path escapes public/: ${key}`);
			const bytes = await readFile(resolved);
			plan.push({ file: resolved, key, contentType, size: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") });
		}
		try {
			await visit(start, folder);
		} catch (error) {
			if (error.code === "ENOENT") throw new Error(`Folder not found in public/: ${folder}`);
			throw error;
		}
		if (plan.length === before) throw new Error(`No media files in ${folder}.`);
	}
	return plan;
}

// Existing objects with the same hash are skipped. A different object stops the run unless
// replacing was asked for, so a slip never overwrites media learners are using.
export async function uploadPlan(plan, storage, { replaceChanged = false, concurrency = 4, log = console.log } = {}) {
	const counts = { uploaded: 0, replaced: 0, skipped: 0 };
	const queue = [...plan];
	let stop = null;
	async function worker() {
		while (queue.length && !stop) {
			const item = queue.shift();
			try {
				const existing = await storage.head(item.key);
				if (existing === item.sha256) { counts.skipped += 1; continue; }
				if (existing !== null && !replaceChanged) throw new Error(`Already on R2 with different content: ${item.key}. Re-run with --replace-changed to overwrite.`);
				await storage.put(item, { overwrite: existing !== null });
				counts[existing === null ? "uploaded" : "replaced"] += 1;
				log(`${existing === null ? "UPLOADED" : "REPLACED"} ${item.key}`);
			} catch (error) {
				stop ??= error;
			}
		}
	}
	await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));
	if (stop) throw Object.assign(stop, { counts });
	return counts;
}

// Asks the public media host for every planned file, without credentials, before the site uses it.
export async function checkPublic(plan, origin, { fetchImpl = fetch, concurrency = 8 } = {}) {
	let base;
	try { base = new URL(origin); } catch { throw new Error("Give the media host as a full https URL."); }
	if (base.protocol !== "https:" || (base.pathname !== "/" && base.pathname !== "")) throw new Error("Give the media host as an https origin, such as https://media.example.com");
	const problems = [];
	const queue = [...plan];
	async function worker() {
		while (queue.length) {
			const item = queue.shift();
			try {
				const response = await fetchImpl(`${base.origin}/${encodeURI(item.key)}`, { method: "HEAD", signal: AbortSignal.timeout(15000) });
				const size = Number(response.headers.get("content-length"));
				if (!response.ok) problems.push(`${item.key}: HTTP ${response.status}`);
				else if (size && size !== item.size) problems.push(`${item.key}: size ${size}, expected ${item.size}`);
			} catch {
				problems.push(`${item.key}: no answer`);
			}
		}
	}
	await Promise.all(Array.from({ length: concurrency }, worker));
	return problems.sort();
}

function awsStorage(accountId, bucket) {
	if (!/^[a-f0-9]{32}$/.test(accountId || "")) throw new Error("Set R2_ACCOUNT_ID to the 32-character Cloudflare account ID.");
	if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket)) throw new Error("R2_BUCKET is not a valid bucket name.");
	const common = ["--bucket", bucket, "--endpoint-url", `https://${accountId}.r2.cloudflarestorage.com`, "--region", "auto", "--no-cli-pager"];
	return {
		async head(key) {
			try {
				const { stdout } = await run("aws", ["s3api", "head-object", "--key", key, "--output", "json", ...common], { maxBuffer: 1024 * 1024, timeout: 30000 });
				return JSON.parse(stdout).Metadata?.sha256 || "";
			} catch (error) {
				if (/\(404\)|\bNoSuchKey\b|\bNot Found\b/.test(error.stderr || "")) return null;
				throw new Error(`Could not inspect ${key}. Check the AWS CLI setup and the R2 token permissions. (${awsReason(error)})`);
			}
		},
		async put(item, { overwrite }) {
			const current = createHash("sha256").update(await readFile(item.file)).digest("hex");
			if (current !== item.sha256) throw new Error(`File changed while uploading: ${item.key}`);
			try {
				await run("aws", ["s3api", "put-object", "--key", item.key, "--body", item.file, "--content-type", item.contentType,
					"--cache-control", CACHE_CONTROL, "--metadata", `sha256=${item.sha256}`, ...(overwrite ? [] : ["--if-none-match", "*"]), ...common],
				{ maxBuffer: 1024 * 1024, timeout: 120000 });
			} catch (error) {
				throw new Error(`Could not upload ${item.key}. Check the AWS CLI setup and the R2 token permissions. (${awsReason(error)})`);
			}
		},
	};
}

// The one line of the AWS CLI's error that says what is wrong (never contains credentials),
// for example "An error occurred (InvalidAccessKeyId) when calling the HeadObject operation".
export function awsReason(error) {
	if (error?.code === "ENOENT") return "AWS CLI not found. Install AWS CLI v2 and reopen the terminal.";
	const text = String(error?.stderr || "");
	const line = text.split(/\r?\n/).map((item) => item.trim()).find((item) => /error occurred|could not|unable to|profile|credentials|endpoint/i.test(item));
	return line ? line.replace(/[A-Za-z0-9/+=]{30,}/g, "…").slice(0, 300) : "no details from the AWS CLI";
}

const megabytes = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

async function main(args) {
	const folders = args.filter((arg) => !arg.startsWith("--") && !/^https?:/.test(arg));
	const mode = ["--dry-run", "--upload", "--check"].find((flag) => args.includes(flag));
	if (!mode) throw new Error("Usage: node scripts/upload-media.mjs <folder...> --dry-run | --upload [--replace-changed] | --check <https://media-host>");
	const plan = await planFolders(folders);
	const total = plan.reduce((sum, item) => sum + item.size, 0);
	if (mode === "--dry-run") {
		for (const item of plan) console.log(`PLAN ${item.key} ${item.size} bytes`);
		console.log(`${plan.length} files, ${megabytes(total)}; nothing was sent.`);
		return;
	}
	if (mode === "--check") {
		const problems = await checkPublic(plan, args[args.indexOf("--check") + 1]);
		for (const problem of problems) console.log(`MISSING ${problem}`);
		console.log(problems.length ? `${problems.length} of ${plan.length} files are not ready.` : `All ${plan.length} files are online. The folders can be added to REMOTE_MEDIA_FOLDERS.`);
		if (problems.length) process.exitCode = 1;
		return;
	}
	const storage = awsStorage(process.env.R2_ACCOUNT_ID, process.env.R2_BUCKET || "english-app-media");
	try {
		const counts = await uploadPlan(plan, storage, { replaceChanged: args.includes("--replace-changed") });
		console.log(`Done: ${counts.uploaded} uploaded, ${counts.replaced} replaced, ${counts.skipped} already there (${plan.length} files, ${megabytes(total)}).`);
	} catch (error) {
		const counts = error.counts;
		if (counts) console.error(`Stopped after ${counts.uploaded} uploaded, ${counts.replaced} replaced, ${counts.skipped} already there.`);
		throw error;
	}
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
	main(process.argv.slice(2)).catch((error) => { console.error(error.message); process.exitCode = 1; });
}
