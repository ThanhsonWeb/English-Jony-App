// Requires a running Next dev server; API calls are mocked.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const baseURL = process.env.STUDYJONY_TEST_URL || 'http://localhost:3000';

async function check(browser, course, width, locale) {
	const lesson = require(`../../../app/[locale]/(main)/dialogue/_data/dialogues/${course}/ordering-a-coffee.json`);
	const task = lesson.tasks.find(item => item.type === 'dialogueCloze');
	const answers = task.lines.flatMap(line => line.parts.filter(part => typeof part === 'object').map(part => part.blank));
	const expectedWords = [...answers, ...(task.distractors || [])].sort();
	const messages = require(`../../../messages/${locale}.json`).DialogueFeature;
	const page = await browser.newPage({ viewport: { width, height: 740 }, isMobile: width < 768, hasTouch: width < 768 });
	try {
		await page.route('**/api/v1/**', route => route.fulfill({ json: { data: { user: { _id: 'learner', name: 'Learner', language: locale }, progress: {} } } }));
		await page.goto(`${baseURL}${locale === 'en' ? '/en' : ''}/dialogue/${course}/ordering-a-coffee/${task.id}`);
		const inputs = page.locator('section input');
		await inputs.first().waitFor();
		assert.equal(await inputs.count(), answers.length);
		for (let i=0;i<answers.length;i++) assert.equal(await inputs.nth(i).evaluate(el=>el.style.width), `${Math.max(answers[i].length+2,4)}ch`);
		assert.equal(await page.getByRole('button', { name: messages.chooseWords, exact: true }).count(), 0);
		assert.equal(await page.getByRole('button', { name: messages.typeAnswer, exact: true }).count(), 0);
		const bank = page.locator('aside');
		assert.deepEqual((await bank.locator('div > div').allTextContents()).map(x=>x.trim()).filter(x=>expectedWords.includes(x)).sort(), expectedWords);
		assert.equal(await bank.getByRole('button', { name: expectedWords[0], exact: true }).count(), 0);
		await bank.getByText(expectedWords[0], { exact: true }).first().click();
		assert.equal(await inputs.first().inputValue(), '');
		assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
		for (let i=0;i<answers.length;i++) await inputs.nth(i).fill(i===0 ? 'wronganswer' : answers[i]);
		assert.equal(await inputs.first().evaluate(el=>el.style.width), `${Math.max(answers[0].length+2,4)}ch`);
		await page.getByRole('button', { name: messages.check, exact: true }).click();
		await page.getByText(messages.clozeWrong, { exact: false }).waitFor();
		assert.equal(await inputs.nth(1).isDisabled(), true);
		await inputs.first().fill(answers[0]);
		await page.getByRole('button', { name: messages.check, exact: true }).click();
		await page.getByText(messages.clozeCorrect, { exact: false }).or(page.getByText(messages.clozeCorrectFinish, { exact: false })).waitFor();
	} finally { await page.close(); }
}

(async()=>{
	const browser=await chromium.launch({ channel:'chrome', headless:true });
	try { for(const course of ['coffee-shop','coffee-shop-a2']) for(const width of [375,1280]) for(const locale of ['vi','en']) { await check(browser,course,width,locale); console.log(`PASS ${course} ${width}px ${locale}`); } }
	finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
