import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validateDialogue } from '../../validate-dialogue.mjs';
import { buildDialoguePrompt } from '../../prompts/dialogue-generator.mjs';
import config from '../../config/dialogues/coffee-shop-a2.mjs';

function fixture() {
	const d=JSON.parse(fs.readFileSync(new URL('../../../app/[locale]/(main)/dialogue/_data/dialogues/coffee-shop-a2/ordering-a-coffee.json',import.meta.url),'utf8'));
	d.metadata.a2ContentRulesVersion=3;
	const t=d.tasks.find(x=>x.type==='fillBlank');
	t.parts=['Hi! ',' do you ',' from the ',' menu?'];
	t.answers=['What','recommend','seasonal'];
	t.instruction='Nghe và điền các từ còn thiếu.';t.localized.instruction.vi=t.instruction;
	t.blankFeedback=['Một','Hai','Ba'];t.localized.blankFeedback={vi:[...t.blankFeedback],en:['One','Two','Three']};
	return [d,t];
}
test('A2 v3 is the generator default and v2 stays selectable',()=>{
	const p=buildDialoguePrompt({...config,...config.dialogues[0]});
	assert.match(p,/"a2ContentRulesVersion": 3/);assert.match(p,/3-4 blanks/);
	const old=buildDialoguePrompt({...config,...config.dialogues[0],a2ContentRulesVersion:2});
	assert.match(old,/"a2ContentRulesVersion": 2/);assert.match(old,/2-3 blanks/);
});
test('A2 v3 enforces spacing, forbidden words, feedback and instruction',()=>{
	const [d,t]=fixture();const errors=()=>validateDialogue(d).errors.filter(e=>e.startsWith(`Task ${t.id}:`)).join('\n');
	assert.doesNotMatch(errors(),/A2 v3|3-4 blanks/);
	t.parts=['',' ',' ',''];t.answers=['I','you',"I'll"];
	let e=errors();assert.match(e,/apostrophes/);assert.match(e,/at most one short function word/);assert.match(e,/at most one adjacent pair/);
	t.answers=['pizza','seasonal','recommend'];t.parts=['',' x ',' y ',''];t.blankFeedback=['one'];t.instruction='Sai';
	e=errors();assert.match(e,/protected food/);assert.match(e,/feedback/);assert.match(e,/instruction/);
});
test('v3 accepts one adjacent pair but rejects two separated pairs',()=>{
	const [d,t]=fixture();t.answers=['What','recommend','seasonal'];t.parts=['Hi! ',' ',' from the ',' menu?'];
	let e=validateDialogue(d).errors.filter(x=>x.startsWith(`Task ${t.id}:`)).join('\n');assert.doesNotMatch(e,/adjacent pair/);
	t.answers=['What','do','recommend','seasonal'];t.parts=['Hi! ',' ',' you ',' ',' menu?'];
	e=validateDialogue(d).errors.filter(x=>x.startsWith(`Task ${t.id}:`)).join('\n');assert.match(e,/adjacent pair/);
});
test('v3 requires a cloze blank in every line while v2 permits unblanked lines',()=>{
	const [d]=fixture();const cloze=d.tasks.find(t=>t.type==='dialogueCloze');
	const line=cloze.lines[0];line.parts=line.parts.map(part=>typeof part==='string'?part:part.blank);
	assert.match(validateDialogue(d).errors.join('\n'),/dialogueCloze line 1: must contain at least one blank/);
	d.metadata.a2ContentRulesVersion=2;
	assert.doesNotMatch(validateDialogue(d).errors.join('\n'),/dialogueCloze line 1: must contain at least one blank/);
});
