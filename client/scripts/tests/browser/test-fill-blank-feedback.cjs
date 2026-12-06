const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = process.env.STUDYJONY_TEST_URL || 'http://localhost:3000';
assert.ok(['localhost','127.0.0.1'].includes(new URL(base).hostname));
const lesson = require('../../../app/[locale]/(main)/dialogue/_data/dialogues/coffee-shop/ordering-a-coffee.json');

async function run(browser, locale, theme) {
	const context = await browser.newContext({viewport:{width:375,height:812},isMobile:true,hasTouch:true});
	await context.addInitScript(theme => localStorage.setItem('studyjony-theme', theme), theme);
	const page = await context.newPage();
	const t = require(`../../../messages/${locale}.json`).DialogueFeature;
	await context.route('**/*', route => {
		const url = new URL(route.request().url());
		if (url.origin !== new URL(base).origin) return route.abort();
		if (!url.pathname.startsWith('/api/')) return route.continue();
		if (url.pathname.endsWith('/users/me')) return route.fulfill({status:401,json:{status:'fail'}});
		return route.fulfill({json:{status:'success',data:{progress:[],vocabularies:[],topics:[],activities:[]}}});
	});
	try {
		for (const id of [1,2]) {
			const task=lesson.tasks.find(item=>item.id===id);
			await page.goto(`${base}${locale==='en'?'/en':''}/dialogue/coffee-shop/ordering-a-coffee/${id}`);
			const inputs=page.locator('input[placeholder="..."]');
			await inputs.first().waitFor();
			await page.waitForFunction(theme => document.documentElement.dataset.theme === theme, theme);
			const translation=lesson.dialogue.find(line=>line.id===task.dialogueLineId).translation;
			assert.equal(await page.getByText(translation,{exact:true}).count(),0);
			await inputs.nth(0).fill('notcorrect');
			await page.getByRole('button',{name:t.check,exact:true}).click();
			await page.getByText(t.fillBlankListenAgain,{exact:true}).waitFor();
			const sentence=page.locator('[data-answer-sentence]');
			await sentence.waitFor();
			assert.equal(await inputs.nth(0).evaluate(el=>document.activeElement===el),true);
			assert.equal(await inputs.nth(0).evaluate(el=>el.selectionStart===el.value.length && el.selectionEnd===el.value.length),true);
			assert.equal(await sentence.locator('.font-bold').textContent(),task.answers[0]);
			assert.ok((await sentence.textContent()).includes('____'));
			assert.ok(!(await sentence.textContent()).includes(task.answers[1]));
			assert.equal(await page.getByText(translation,{exact:true}).count(),0);
			assert.equal(await page.getByText(task.localized.blankFeedback[locale][1],{exact:false}).count(),0);
			assert.equal(await inputs.nth(0).getAttribute('aria-invalid'),'true');
			assert.equal(await inputs.nth(1).getAttribute('aria-invalid'),'true');
			await inputs.nth(1).fill('stillwrong');
			await page.getByRole('button',{name:t.check,exact:true}).click();
			assert.equal(await sentence.locator('.font-bold').textContent(),task.answers[0]);
			assert.ok((await sentence.textContent()).includes('stillwrong'));
			assert.ok(!(await sentence.textContent()).includes(task.answers[1]));
			await inputs.nth(0).fill(task.answers[0]);
			await page.getByRole('button',{name:t.check,exact:true}).click();
			await sentence.waitFor();
			assert.equal(await sentence.textContent(),task.transcript);
			assert.equal(await sentence.locator('.font-bold').textContent(),task.answers[1]);
			assert.equal(await inputs.nth(1).evaluate(el=>document.activeElement===el),true);
			assert.equal(await inputs.nth(0).getAttribute('readonly'),'');
			assert.equal(await inputs.nth(0).evaluate(el=>el.style.borderBottomColor),'rgb(34, 197, 94)');
			assert.equal(await page.getByText(translation,{exact:true}).count(),0);
			assert.equal(await page.getByText(task.localized.blankFeedback[locale][0],{exact:false}).count(),0);
			await inputs.nth(1).fill(task.answers[1]);
			await page.getByRole('button',{name:t.check,exact:true}).click();
			await page.getByText(t.correct,{exact:true}).waitFor();
			assert.equal(await page.getByText(translation,{exact:true}).count(),locale==='vi'?1:0);
			if(locale==='vi') assert.equal(await page.getByText(translation,{exact:true}).isVisible(),true);
			assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
			const speed=page.getByRole('button',{name:t.choosePlaybackSpeed.replace('{rate}','1'),exact:true});
			const translate=page.getByRole('button',{name:t.translateSentence,exact:true});
			const captions=page.getByRole('button',{name:t.toggleSubtitles,exact:true});
			const [speedBox,translateBox,captionsBox]=await Promise.all([speed.boundingBox(),translate.boundingBox(),captions.boundingBox()]);
			assert.ok(speedBox.x<translateBox.x && translateBox.x<captionsBox.x);
			if(id===2) {
				const grammar=page.getByRole('button',{name:t.grammar,exact:false});
				await grammar.click();
				assert.equal(await grammar.getAttribute('aria-expanded'),'true');
				const note=page.locator('div.order-3').filter({hasText:locale==='vi'?'Ví dụ thực tế:':'Real-life example:'});
				assert.equal(await note.count(),1);
				assert.equal(await note.evaluate(el=>getComputedStyle(el).borderBottomWidth),'0px');
			}
			assert.equal(await page.getByText(task.localized.blankFeedback[locale][0],{exact:false}).count(),0);
			assert.equal(await page.getByText(task.localized.blankFeedback[locale][1],{exact:false}).count(),0);
		}
		console.log(`PASS feedback ${locale} ${theme}: first wrong, second wrong, correct and next task`);
	} finally { await context.close(); }
}
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{for(const locale of ['vi','en'])for(const theme of ['light','black'])await run(browser,locale,theme);}finally{await browser.close();}})().catch(error=>{console.error(error);process.exitCode=1;});
