// Naruto – Season 1 course on the A1 v6 rules.
import theLonelyBoy from "../stories/naruto-season-1-v6/the-lonely-boy.json";
import theNinjaTest from "../stories/naruto-season-1-v6/the-ninja-test.json";
import theForbiddenScroll from "../stories/naruto-season-1-v6/the-forbidden-scroll.json";
import someoneBelievesInHim from "../stories/naruto-season-1-v6/someone-believes-in-him.json";
import aNewFriend from "../stories/naruto-season-1-v6/a-new-friend.json";
import teamSeven from "../stories/naruto-season-1-v6/team-seven.json";
import meetKakashi from "../stories/naruto-season-1-v6/meet-kakashi.json";
import theBellTest from "../stories/naruto-season-1-v6/the-bell-test.json";
import workingTogether from "../stories/naruto-season-1-v6/working-together.json";
import aRealTeam from "../stories/naruto-season-1-v6/a-real-team.json";
import courseConfig from "@/scripts/config/anime/naruto-season-1-v6.mjs";
import { narutoSeason1Media } from "../stories/naruto-season-1/media";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

const lessonDrafts = [theLonelyBoy, theNinjaTest, theForbiddenScroll, someoneBelievesInHim, aNewFriend, teamSeven, meetKakashi, theBellTest, workingTogether, aRealTeam];

function buildLesson(draft) {
	const media = { ...narutoSeason1Media[draft.metadata.dialogueId], scene: draft.metadata.scene };
	const speakers = new Set(draft.dialogue.map((line) => line.speaker));
	const characters = Object.fromEntries(Object.entries(media.characters).filter(([name]) => speakers.has(name)));
	return buildGeneratedDialogue(draft, characters, media);
}

const narutoV6Course = {
	id: courseConfig.courseId,
	contentType: "story",
	category: courseConfig.category,
	heroImage: lessonDrafts[0].metadata.scene,
	image: "/stories/naruto-season-1/thumbnails/naruto-season-1.webp",
	title: courseConfig.title,
	description: courseConfig.description,
	localized: {
		title: lessonDrafts[0].metadata.localized.courseTitle,
		description: lessonDrafts[0].metadata.localized.courseDescription,
	},
	level: "a1",
	duration: "10 phút",
	dialogues: lessonDrafts.map(buildLesson),
};

export default narutoV6Course;
