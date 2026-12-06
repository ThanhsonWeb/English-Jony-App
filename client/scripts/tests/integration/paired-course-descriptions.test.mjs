import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import coffee from '../../config/dialogues/coffee-shop.mjs';
import coffeeA2 from '../../config/dialogues/coffee-shop-a2.mjs';

test('paired course descriptions match in both locales across lessons and available drafts',()=>{
	const client=path.resolve(import.meta.dirname,'../../..');
	for(const [a1,a2] of [['coffee-shop','coffee-shop-a2'],['greetings-and-introductions','greetings-and-introductions-a2']]) {
		let expected;
		for(const course of [a1,a2]) {
			const dir=path.join(client,'app/[locale]/(main)/dialogue/_data/dialogues',course);
			for(const file of fs.readdirSync(dir).filter(name=>name.endsWith('.json'))) {
				const lesson=JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'));
				const description=lesson.metadata.localized.courseDescription;
				expected ??= description;
				assert.deepEqual(description,expected,`${course}/${file}`);
				assert.ok(description.vi && description.en);
				const draft=path.join(client,'generated/dialogues',course,path.basename(file,'.json'),'draft.json');
				if(fs.existsSync(draft)) assert.deepEqual(JSON.parse(fs.readFileSync(draft,'utf8')).metadata.localized.courseDescription,expected,draft);
			}
		}
		if(a1==='coffee-shop') assert.deepEqual(expected,coffee.localized.description);
	}
	assert.deepEqual(coffeeA2.localized.description,coffee.localized.description);
});
