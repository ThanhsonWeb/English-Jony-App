// A slow /users/me must not blank the page or flash the wrong theme.
// Needs a running client (STUDYJONY_TEST_URL, default http://localhost:3000).
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const baseURL = process.env.STUDYJONY_TEST_URL || "http://localhost:3000";

async function visit(browser, { saved, account, expected }) {
	const context = await browser.newContext();
	try {
		await context.addInitScript(values => {
			for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value);
			window.themes = [];
			new MutationObserver(() => {
				const theme = document.documentElement.dataset.theme;
				if (theme && window.themes.at(-1) !== theme) window.themes.push(theme);
			}).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-theme"] });
		}, saved);
		const page = await context.newPage();
		let release;
		const held = new Promise(resolve => { release = resolve; });
		await page.route("**/api/v1/**", async route => {
			if (!route.request().url().includes("/users/me")) return route.fulfill({ status: 401, json: {} });
			await held;
			await route.fulfill(account
				? { json: { status: "success", data: { user: { _id: "slow-user", name: "Slow User", email: "slow@example.test", theme: account } } } }
				: { status: 401, json: {} });
		});
		try {
			await page.goto(baseURL + "/", { waitUntil: "load", timeout: 90000 });
			// The session request is still unanswered here.
			await page.locator("header").first().waitFor({ state: "visible", timeout: 10000 });
			assert.deepEqual(await page.evaluate(() => window.themes), expected, "theme while pending");
		} finally { release(); }
		if (account) await page.getByText("Slow User").first().waitFor({ state: "attached" });
		else await page.waitForTimeout(1000);
		assert.ok(await page.locator("header").first().isVisible());
		assert.deepEqual(await page.evaluate(() => window.themes), expected, "theme after the answer");
	} finally { await context.close(); }
}

// Pressing Enter before JavaScript runs must not put the password in the URL.
async function submitWithoutScripts(browser, path) {
	const context = await browser.newContext({ javaScriptEnabled: false });
	try {
		const page = await context.newPage();
		await page.goto(baseURL + path, { waitUntil: "load", timeout: 90000 });
		await page.locator("input[name=email]").fill("slow@example.test");
		for (const input of await page.locator("input[type=password]").all()) await input.fill("not-a-real-password");
		const [request] = await Promise.all([
			page.waitForRequest(item => item.isNavigationRequest()),
			page.locator("input[name=password]").press("Enter"),
		]);
		assert.equal(request.method(), "POST");
		assert.ok(!request.url().includes("password"));
	} finally { await context.close(); }
}

(async () => {
	const browser = await chromium.launch({ channel: "chrome", headless: true });
	try {
		for (const theme of ["light", "cream", "dark", "black"]) {
			await visit(browser, { saved: { "studyjony-theme": theme }, expected: [theme] });
			await visit(browser, { saved: { "studyjony-theme": "light", "studyjony-last-theme": theme }, account: theme, expected: [theme] });
		}
		for (const path of ["/login", "/signup"]) await submitWithoutScripts(browser, path);
		console.log("PASS slow session: page visible, no theme flash, no password in URL");
	} finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
