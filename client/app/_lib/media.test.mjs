import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { mediaFallback, remoteMediaUrl, withRemoteMedia } from "./media.mjs";

const require = createRequire(import.meta.url);
const { mediaOrigin } = require("../../media-origin.cjs");

const origin = "https://media.example.com";
const folders = new Set(["dialogue/restaurant-v6", "stories/grateful-v6"]);

test("files of a moved folder point at the media host; other paths stay local", () => {
	assert.equal(remoteMediaUrl("/dialogue/restaurant-v6/getting-a-table/bg.webp", { origin, folders }), `${origin}/dialogue/restaurant-v6/getting-a-table/bg.webp`);
	assert.equal(remoteMediaUrl("/stories/grateful-v6/day-one/audio/line-01.mp3", { origin, folders }), `${origin}/stories/grateful-v6/day-one/audio/line-01.mp3`);
	// Not moved yet, a page link, a folder only, UI art and outside URLs keep their value.
	for (const value of ["/dialogue/coffee-shop-v6/ordering/bg.webp", "/dialogue/restaurant-v6/getting-a-table", "/dialogue/restaurant-v6", "/jony.png", "https://res.cloudinary.com/x.png", "Hello there", 42, null]) {
		assert.equal(remoteMediaUrl(value, { origin, folders }), value);
	}
});

test("without a media host or a moved folder nothing changes, not even object identity", () => {
	const data = { scene: "/dialogue/restaurant-v6/a/bg.webp" };
	assert.equal(withRemoteMedia(data, { origin: "", folders }), data);
	assert.equal(withRemoteMedia(data, { origin, folders: new Set() }), data);
	// The real switch list starts empty, so this release changes nothing for learners.
	assert.equal(withRemoteMedia(data), data);
});

test("lesson data is rewritten everywhere a media path appears", () => {
	const course = {
		id: "restaurant-v6",
		thumbnail: "/dialogue/restaurant-v6/thumbnails/getting-a-table.webp",
		dialogues: [{
			id: "getting-a-table",
			scene: "/dialogue/restaurant-v6/getting-a-table/bg.webp",
			characters: { Alex: "/dialogue/restaurant-v6/shared/alex.webp" },
			dialogue: [{ speaker: "Alex", text: "Good evening.", audioUrl: "/dialogue/restaurant-v6/getting-a-table/audio/alex-01.mp3" }],
			href: "/dialogue/restaurant-v6/getting-a-table",
		}],
	};
	const moved = withRemoteMedia(course, { origin, folders });
	const [dialogue] = moved.dialogues;
	assert.equal(moved.thumbnail, `${origin}/dialogue/restaurant-v6/thumbnails/getting-a-table.webp`);
	assert.equal(dialogue.scene, `${origin}/dialogue/restaurant-v6/getting-a-table/bg.webp`);
	assert.equal(dialogue.characters.Alex, `${origin}/dialogue/restaurant-v6/shared/alex.webp`);
	assert.equal(dialogue.dialogue[0].audioUrl, `${origin}/dialogue/restaurant-v6/getting-a-table/audio/alex-01.mp3`);
	assert.equal(dialogue.dialogue[0].text, "Good evening.");
	assert.equal(dialogue.href, "/dialogue/restaurant-v6/getting-a-table");
	// The original data is not modified.
	assert.equal(course.dialogues[0].scene, "/dialogue/restaurant-v6/getting-a-table/bg.webp");
});

test("a media host URL falls back to its /public copy", () => {
	assert.equal(mediaFallback(`${origin}/dialogue/restaurant-v6/a/bg.webp`, origin), "/dialogue/restaurant-v6/a/bg.webp");
	assert.equal(mediaFallback("https://other.example.com/dialogue/restaurant-v6/a/bg.webp", origin), null);
	assert.equal(mediaFallback(`${origin}/../secret`, origin), null);
	assert.equal(mediaFallback("/dialogue/restaurant-v6/a/bg.webp", origin), null);
	// The older R2 trial lesson keeps its own fallback.
	assert.equal(mediaFallback("https://pub-a0c593a050834420b5faa3e260029a02.r2.dev/a2/dialogue/everyday-plans/making-plans-after-work/bg.png", origin), "/dialogue/everyday-plans/making-plans-after-work/bg.png");
});

test("the media host setting must be a plain https origin", () => {
	assert.equal(mediaOrigin(""), "");
	assert.equal(mediaOrigin(undefined), "");
	assert.equal(mediaOrigin("https://media.example.com"), "https://media.example.com");
	assert.equal(mediaOrigin("https://media.example.com/"), "https://media.example.com");
	for (const bad of ["media.example.com", "http://media.example.com", "https://media.example.com/files", "https://user:pass@media.example.com"]) {
		assert.throws(() => mediaOrigin(bad), /NEXT_PUBLIC_MEDIA_BASE_URL/, bad);
	}
});
