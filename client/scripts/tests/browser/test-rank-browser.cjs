// Run with Playwright available: node scripts/tests/browser/test-rank-browser.cjs
// Uses the local Next dev server and controlled API responses; no database writes.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const os = require("node:os");

async function run() {
	const browser = await chromium.launch({ channel: "chrome", headless: true });
	try {
		for (const width of [1440, 390]) {
			const page = await browser.newPage({ viewport: { width, height: 1000 } });
			const errors = [];
			page.on("pageerror", error => errors.push(error.message));
			let mode = "normal";
			let signedIn = true;
			let language = "en";
			let profileMode = "normal";
			const profileRequests = [];
			const requests = [];
			const previewRequests = [];
			const person = (rank, self = false) => ({
				id: self ? "self" : `user-${rank}`, rank, name: self ? "Current Learner" : `Learner ${rank}`,
				avatar: "", periodXp: rank === null ? 0 : 1200 - rank * 10, lifetimeXp: rank === null ? 0 : self ? 27500 : 50000 - rank * 100, isCurrentUser: self,
				level: 20, currentLevelXp: 0, nextLevelXp: null, nextLevelTotalXp: null, xpToNextLevel: null, progressPercent: 100,
				streakDays: self ? 2 : 0, completedWeekdays: [false, false, true, true, false, false, false],
			});
			await page.route("**/api/v1/**", async route => {
				const url = new URL(route.request().url());
				if (url.pathname === "/api/v1/users/me" && signedIn) {
					return route.fulfill({ json: { status: "success", data: { user: { _id: "self", name: "Current Learner", language } } } });
				}
				if (url.pathname.startsWith("/api/v1/leaderboard/users/")) {
					const id = url.pathname.split("/").at(-1);
					profileRequests.push({id, period: url.searchParams.get("period")});
					if (profileMode === "slow") await new Promise(resolve => setTimeout(resolve, 1000));
					if (profileMode === "error") return route.fulfill({ status: 500, json: { status: "fail" } });
					return route.fulfill({ json: { status: "success", data: { profile: {
						id, name: `Learner ${id.split("-").at(-1)}`, avatar: "", level: 5,
						rank: 2, lifetimeXp: 49800, streakDays: 3,
						email: "never-show@example.com", password: "never-show",
					} } } });
				}
				if (url.pathname === "/api/v1/leaderboard/preview") {
					previewRequests.push(url.search);
					return route.fulfill({ json: { status: "success", data: { leaderboard: [["Ann B.", 9000, 12], ["Cara D.", 5000, 9], ["Eve F.", 3000, 7]].map(([name, periodXp, level], index) => ({ rank: index + 1, name, avatar: "", photo: "", periodXp, level, streakDays: index })) } } });
				}
				if (url.pathname !== "/api/v1/leaderboard") return route.fulfill({ status: 401, json: { status: "fail" } });
				requests.push(Object.fromEntries(url.searchParams));
				const selectedMode = mode;
				if (selectedMode === "error" || selectedMode === "auth") return route.fulfill({ status: selectedMode === "auth" ? 401 : 500, json: { status: "fail" } });
				const currentUser = person(selectedMode === "empty" ? null : selectedMode === "podium" ? 1 : 42, true);
				if (selectedMode === "podium") Object.assign(currentUser, { lifetimeXp: 1422, level: 5, currentLevelXp: 22, nextLevelXp: 600, nextLevelTotalXp: 2000, xpToNextLevel: 578, progressPercent: 22 / 600 * 100 });
				const leaderboard = selectedMode === "empty" ? [] : Array.from({ length: selectedMode === "podium" ? 1 : Math.min(Number(url.searchParams.get("limit")), 27) }, (_, i) => person(i + 1));
				if (selectedMode === "podium") leaderboard[0] = currentUser;
				if (url.searchParams.get("period") === "all") {
					for (const user of [...leaderboard, currentUser]) user.periodXp = user.lifetimeXp;
				}
				await route.fulfill({ json: { status: "success", data: { leaderboard, currentUser, totalRanked: selectedMode === "empty" ? 0 : selectedMode === "podium" ? 1 : 27 } } });
			});
			const open = () => page.goto(`${process.env.RANK_TEST_URL || "http://localhost:3000"}/en/rank`);
			await open();
			await page.getByRole("cell", { name: "42", exact: true }).waitFor();
			assert.ok(requests.some(request => request.period === "all" && request.timeframe === "current" && request.limit === "10"));
			assert.equal(await page.locator("tbody tr").count(), 13);
			assert.equal(await page.locator("tbody tr").first().locator("td").first().innerText(), "4");
			await page.getByRole("button", { name: "Show more" }).click();
			await page.getByRole("cell", { name: "20", exact: true }).waitFor();
			assert.equal(requests.at(-1).limit, "20");
			assert.equal(await page.locator("tbody tr").count(), 23);
			await page.getByRole("button", { name: "Show more" }).click();
			await page.getByRole("cell", { name: "27", exact: true }).waitFor();
			assert.equal(await page.getByRole("button", { name: "Show more" }).count(), 0);
			assert.equal(await page.locator("article").count(), 3);
			assert.equal(await page.locator('tr[aria-current="true"]').count(), 1);
			assert.match(await page.locator('tr[aria-current="true"]').innerText(), /27,500 KN/);
			assert.match(await page.getByRole("region", { name: "Study streak & today's goal" }).innerText(), /2 days/);
			assert.equal(await page.getByRole("list", { name: "Study days this week" }).getByRole("listitem", { name: /: Studied$/ }).count(), 2);
			// The side column now holds the study streak and the XP guide; level and total XP live in the leaderboard row.
			assert.match(await page.locator('tr[aria-current="true"]').innerText(), /Lv\. 20/);
			if (width > 639) assert.equal(await page.getByRole("region", { name: "How to earn XP" }).getByRole("listitem").count(), 3);
			else assert.equal(await page.getByRole("region", { name: "How to earn XP" }).count(), 0, "Phones keep the XP guide behind the info button");
			assert.equal(await page.getByRole("button", { name: "View Current Learner's profile" }).count(), 0);
			profileMode = "slow";
			await page.getByRole("button", { name: "View Learner 2's profile" }).first().click();
			const profileDialog = page.getByRole("dialog", { name: "Learner 2" });
			await profileDialog.waitFor();
			await profileDialog.getByRole("status").filter({ hasText: "Loading profile" }).waitFor();
			await profileDialog.getByText("Current rank").waitFor();
			assert.match(await profileDialog.innerText(), /Lv\. 5/);
			assert.match(await profileDialog.innerText(), /#2/);
			assert.match(await profileDialog.innerText(), /49,800 KN/);
			assert.match(await profileDialog.innerText(), /3 days/);
			assert.doesNotMatch(await profileDialog.innerText(), /never-show|@example.com/);
			assert.deepEqual(profileRequests.at(-1), { id: "user-2", period: "all" });
			await page.waitForTimeout(500); // let the open animation finish before measuring
			const bounds = await profileDialog.evaluate(element => {
				const rect = element.getBoundingClientRect();
				return { centerX: rect.left + rect.width / 2, centerY: rect.top + rect.height / 2, bottom: rect.bottom };
			});
// The profile is a centered dialog on phones too (16px page padding).
			assert.ok(Math.abs(bounds.centerX - width / 2) < 2 && Math.abs(bounds.centerY - 500) < 2, "Profile dialog is centered");
			await page.keyboard.press("Escape");
			await page.getByRole("dialog").waitFor({ state: "detached" }); // closing is animated
			assert.equal(await page.getByRole("dialog").count(), 0);
			profileMode = "error";
			await page.getByRole("row", { name: /Learner 4/ }).getByRole("button", { name: "View Learner 4's profile" }).click();
			await page.getByRole("dialog").getByRole("alert").waitFor();
			profileMode = "normal";
			await page.getByRole("dialog").getByRole("button", { name: "Try again" }).click();
			await page.getByRole("dialog").getByText("Current rank").waitFor();
			await page.mouse.click(5, 5);
			await page.getByRole("dialog").waitFor({ state: "detached" }); // closing is animated
			assert.equal(await page.getByRole("dialog").count(), 0, "Outside click closes profile");
			await page.getByRole("button", { name: "View Learner 3's profile" }).first().click();
			await page.getByRole("dialog").getByRole("button", { name: "Close profile" }).click();
			await page.getByRole("dialog").waitFor({ state: "detached" }); // closing is animated
			assert.equal(await page.getByRole("dialog").count(), 0, "X closes profile");
			await page.getByRole("columnheader", { name: "Total KN" }).waitFor();
			assert.match(await page.getByRole("article", { name: "Rank 1: Learner 1" }).innerText(), /49,900 KN/);
			await page.getByRole("button", { name: "Month", exact: true }).click();
			await page.getByRole("columnheader", { name: "Monthly KN" }).waitFor();
			await page.getByRole("article", { name: "Rank 1: Learner 1" }).getByText("1,190 KN").waitFor();
			assert.equal(requests.at(-1).period, "month");
			await page.getByRole("button", { name: "Month", exact: true }).click();
			await page.getByRole("columnheader", { name: "Total KN" }).waitFor();
			assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
			await page.screenshot({ path: path.join(os.tmpdir(), `studyjony-rank-${width}.png`), fullPage: true });

			mode = "empty";
			await open();
			await page.getByText("No KN earned yet.").waitFor();
			assert.equal(await page.locator('tr[aria-current="true"] td').first().innerText(), "—", "Unranked learners show a dash");
			assert.equal(await page.getByText(/Your rank: Unranked/).count(), 1, "Screen readers hear the unranked state");
			assert.equal(await page.locator("article").count(), 0);
			assert.match(await page.locator('tr[aria-current="true"]').innerText(), /0 KN/);
			assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
			mode = "error";
			await open();
			await page.getByRole("alert").filter({ hasText: "Could not load" }).waitFor();
			mode = "podium";
			await page.getByRole("button", { name: "Try again" }).click();
			await page.getByRole("article", { name: "Rank 1: Current Learner" }).waitFor();
			assert.equal(await page.locator("article").count(), 1);
			// Phones drop the level chip from the podium to save room.
			assert.match(await page.getByRole("article", { name: "Rank 1: Current Learner" }).innerText(), width > 639 ? /Lv\. 5/ : /1,422 KN/);
			assert.equal(await page.locator('tr[aria-current="true"]').count(), 0);
			mode = "auth";
			await open();
			await page.getByRole("heading", { name: "What’s your rank?", exact: true }).waitFor();
			mode = "empty";
			await page.context().clearCookies();
			language = "vi";
			await page.setExtraHTTPHeaders({ "Accept-Language": "vi" });
			await page.goto(`${process.env.RANK_TEST_URL || "http://localhost:3000"}/rank`);
			await page.getByText(/Chưa xếp hạng/).waitFor({ state: "attached" });
			assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
			await page.screenshot({ path: path.join(os.tmpdir(), `studyjony-rank-vi-${width}.png`), fullPage: true });

			signedIn = false;
			for (const locale of ["vi", "en"]) {
				const messages = require(`../../../messages/${locale}.json`).Rank;
				const requestCount = requests.length;
				await page.goto(`${process.env.RANK_TEST_URL || "http://localhost:3000"}/${locale}/rank`);
				const phone = width <= 639;
				// Phones show the hero; larger screens show the invitation card beside the podium. Both are named by the short title.
				const hero = page.getByRole("region", { name: messages.guest.shortTitle });
				await hero.waitFor();
				assert.equal(await hero.getByRole("listitem").count(), 0);
				const login = hero.getByRole("link", { name: messages.guest.login, exact: true });
				const signup = hero.getByRole("link", { name: messages.guest.signup, exact: true });
				assert.match(await login.getAttribute("href"), /\/login$/);
				assert.match(await signup.getAttribute("href"), /\/login$/, "Google creates the account from the login popup");
				if (phone) {
					assert.equal(await page.getByRole("table").count(), 0, "Phones hide the preview");
				} else {
					const podium = page.getByRole("region", { name: messages.topThree });
					await podium.getByText("Ann B.", { exact: true }).waitFor();
					assert.equal(await podium.locator("article").count(), 3);
					const preview = page.getByRole("region", { name: messages.leaderboard, exact: true });
					assert.equal(await preview.locator("tbody tr").count(), 5, "Four blurred rows plus the placeholder for you");
					assert.equal(await preview.getByRole("columnheader").count(), 3);
					assert.deepEqual(await preview.getByRole("link").evaluateAll(links => links.map(link => link.getAttribute("href").replace(/^\/(vi|en)/, ""))), ["/login"], "Only the join link is interactive");
					assert.equal(await preview.locator("button").count(), 0, "Preview contains no real profiles");
					assert.doesNotMatch(await page.locator("main").innerText(), /Current Learner|Learner \d|27,500|never-show/);
					assert.ok(previewRequests.length > 0, "Guests load the masked public top three");
				}
				await hero.locator("img").evaluate(image => image.decode());
				const artwork = await hero.locator("img").evaluate(image => {
					const bounds = image.getBoundingClientRect();
					const container = image.closest("section").getBoundingClientRect();
					return { loaded: image.complete && image.naturalWidth > 0, ratio: bounds.width / bounds.height,
						contained: bounds.left >= container.left && bounds.right <= container.right && bounds.top >= container.top && bounds.bottom <= container.bottom };
				});
				assert.equal(artwork.loaded, true);
				assert.ok(Math.abs(artwork.ratio - 2) < .01, "Artwork keeps its original aspect ratio");
				assert.equal(artwork.contained, true, "Boy and cat stay inside the hero without cropping");
				for (const theme of ["dark", "black", "light", "cream"]) {
					await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
					await page.waitForTimeout(250); // Let existing color transitions settle before visual inspection.
					assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${locale}/${theme}: no horizontal overflow`);
					await page.screenshot({ path: path.join(os.tmpdir(), `studyjony-rank-guest-${locale}-${theme}-${width}.png`), fullPage: true });
				}
				assert.equal(requests.length, requestCount, "Logged-out view never requests protected rankings");
				assert.equal(await page.getByRole("button", { name: messages.week, exact: true }).count(), 0, "Guest preview has no active ranking filters");
			}
			assert.deepEqual(errors, []);
			console.log(`PASS ${width}px: signed-in all-time rankings/profile, guest hero and private preview, VI/EN, four themes, uncropped artwork, no guest ranking requests or overflow`);
			await page.close();
		}
	} finally {
		await browser.close();
	}
}
run().catch(error => { console.error(error); process.exitCode = 1; });
