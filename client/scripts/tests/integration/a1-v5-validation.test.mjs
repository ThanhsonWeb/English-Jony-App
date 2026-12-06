import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validateDialogue } from '../../validate-dialogue.mjs';
import { buildDialoguePrompt } from '../../prompts/dialogue-generator.mjs';
import config from '../../config/dialogues/greetings-and-introductions.mjs';
import { structureRules } from '../../prompts/dialogue-rules.mjs';

const file = new URL('../../../app/[locale]/(main)/dialogue/_data/dialogues/coffee-shop/ordering-a-coffee.json', import.meta.url);
function fixture() { const d=JSON.parse(fs.readFileSync(file,'utf8'));d.metadata.a1ContentRulesVersion=5;return d; }
function feedback(t) {t.blankFeedback=t.answers.map(()=> 'Gợi ý.');t.localized.blankFeedback={vi:[...t.blankFeedback],en:t.answers.map(()=> 'Hint.')};}
test('v5 prompt is opt-in and describes spacing and feedback',()=>{
	const p=buildDialoguePrompt({...config,...config.dialogues[0],a1ContentRulesVersion:5});
	assert.match(p,/"a1ContentRulesVersion": 5/);assert.match(p,/14-16 total tasks/);assert.match(p,/at most one Fill Blank/);assert.match(p,/localized.blankFeedback/);
	assert.match(buildDialoguePrompt({...config,...config.dialogues[0]}),/"a1ContentRulesVersion": 4/);
});
test('v5 rejects adjacent blanks, apostrophes, missing feedback and repeated articles',()=>{
	const d=fixture(),t=d.tasks.find(x=>x.type==='fillBlank');
	t.answers=['the',"don't"];t.parts=['',' ',''];delete t.blankFeedback;
	const u=d.tasks.filter(x=>x.type==='fillBlank')[1];u.answers=['a'];
	const e=validateDialogue(d).errors.join('\n');
	for(const pattern of [/visible word/,/apostrophes/,/blankFeedback/,/at most once per lesson/])assert.match(e,pattern);
});
test('v5 rejects repeated Fill Blank even with different targets and spacing',()=>{
	const d=fixture(),index=d.tasks.findIndex(x=>x.type==='fillBlank');const t=d.tasks[index];
	const copy=structuredClone(t);copy.parts=['There are so many drinks on this ','.'];copy.answers=['menu'];feedback(copy);d.tasks.splice(-1,0,copy);d.tasks.forEach((x,i)=>x.id=i+1);
	const e=validateDialogue(d).errors.join('\n');assert.match(e,/only one Fill Blank per dialogueLineId/);assert.match(e,/forward order/);
});
test('v5 accepts the sequential 15-task fixture',()=>{
	const d=fixture();
	assert.deepEqual(validateDialogue(d,{requireLocalization:true}).errors,[]);
});
test('v5 requires five or six cloze blanks while v4 keeps its earlier range',()=>{
	const d=fixture(),cloze=d.tasks.find(t=>t.type==='dialogueCloze');
	for (const line of cloze.lines) {
		const index=line.parts.findIndex(part=>typeof part==='object');
		if(index!==-1){line.parts[index]=line.parts[index].blank;break;}
	}
	assert.doesNotMatch(validateDialogue(d).errors.join('\n'),/requires 5-6 cloze blanks/);
	for (const line of cloze.lines) {
		const index=line.parts.findIndex(part=>typeof part==='object');
		if(index!==-1){line.parts[index]=line.parts[index].blank;break;}
	}
	assert.match(validateDialogue(d).errors.join('\n'),/requires 5-6 cloze blanks/);
	d.metadata.a1ContentRulesVersion=4;
	assert.doesNotMatch(validateDialogue(d).errors.join('\n'),/requires 5-6 cloze blanks/);
});
test('v5 builder follows existing A1 ordering and keeps cloze last',async()=>{
	const source=fs.readFileSync(new URL('../../../app/[locale]/(main)/dialogue/_data/helpers/buildDialogue.js',import.meta.url),'utf8');
	const {buildGeneratedDialogueTasks}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
	const dialogue=[{id:1,audioUrl:'/1',text:'one',speaker:'A'},{id:2,audioUrl:'/2',text:'two',speaker:'B'}];
	const tasks=[{type:'fillBlank',dialogueLineId:2,audioUrl:'/2',parts:['two'],answers:[]},{type:'dialogueCloze',lines:[]},{type:'multipleChoice',dialogueLineId:1,audioUrl:'/1'}];
	const build=(level,version)=>buildGeneratedDialogueTasks({metadata:{level,a1ContentRulesVersion:version},dialogue,tasks},{});
	for(const [level,version] of [['a1',5],['a1',4],['a2',0]])assert.deepEqual(build(level,version).map(x=>x.dialogueLineId||'cloze'),[1,2,'cloze']);
	assert.deepEqual(build('a1',5).map(x=>x.id),['1','2','3']);
});
test('each grammar note appears only on its first task in display order',async()=>{
	const source=fs.readFileSync(new URL('../../../app/[locale]/(main)/dialogue/_data/helpers/buildDialogue.js',import.meta.url),'utf8');
	const {buildGeneratedDialogueTasks}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
	const first={example:'I like coffee.'},second={example:'I like tea.'};
	const dialogue=[{id:1,text:'I like coffee.',speaker:'A',audioUrl:'/1'},{id:2,text:'I like tea.',speaker:'B',audioUrl:'/2'}];
	const tasks=[
		{type:'multipleChoice',dialogueLineId:1,transcript:'I like coffee.',audioUrl:'/1'},
		{type:'fillBlank',dialogueLineId:1,transcript:'I like coffee.',audioUrl:'/1',parts:['I like ','.'],answers:['coffee']},
		{type:'multipleChoice',dialogueLineId:2,transcript:'I like tea.',audioUrl:'/2'},
		{type:'dialogueCloze',lines:[]},
	];
	const draft={metadata:{level:'a2'},dialogue,tasks,grammarNotes:[first,second]};
	const built=buildGeneratedDialogueTasks(draft,{});
	assert.deepEqual(built.map(t=>t.grammar),[first,undefined,second,undefined]);
	assert.deepEqual(built.map(t=>t.id),['1','2','3','4']);
	assert.equal(draft.grammarNotes.length,2);
	assert.equal(buildGeneratedDialogueTasks(draft,{})[0].grammar,first);
});
test('v5 requires most fill blanks to contain two blanks',()=>{
	const d=fixture();for(const t of d.tasks.filter(t=>t.type==='fillBlank')){const line=d.dialogue.find(l=>l.id===t.dialogueLineId);t.answers=[line.text.split(/\s+/)[0]];t.parts=['',line.text.slice(t.answers[0].length)];feedback(t);}
	assert.match(validateDialogue(d).errors.join('\n'),/most Fill Blank tasks to have two blanks/);
});
test('v5 includes familiar communication words and explains pronoun limits in the prompt',()=>{
	for (const word of 'please sorry thanks thank yes no ok okay hello hi excuse what where who how when here there now today for with in on at i you we my your is are am can want have like need get small'.split(' ')) {
		assert.ok(structureRules.a1V5EasyWords.includes(word), `missing ${word}`);
	}
	const prompt=buildDialoguePrompt({...config,...config.dialogues[0],a1ContentRulesVersion:5});
	assert.match(prompt,/at most twice across the whole lesson/);
});
test('v5 limits personal pronouns in two-blank tasks without affecting v4',()=>{
	const d=fixture();
	const two=d.tasks.filter(t=>t.type==='fillBlank' && t.answers.length===2);
	for (const t of two) t.answers=t.answers.map(a=>['i','you','he','she','we','they'].includes(a.toLowerCase())?'please':a);
	for (let i=0;i<2;i++) two[i].answers[0]='I';
	const check=()=>validateDialogue(d).errors.join('\n');
	assert.doesNotMatch(check(),/at most 2 personal pronoun blanks/);
	two[2].answers[0]='you';
	assert.match(check(),new RegExp(`Task ${two[2].id}: A1 v5 allows at most 2 personal pronoun blanks`));
	d.metadata.a1ContentRulesVersion=4;
	assert.doesNotMatch(check(),/at most 2 personal pronoun blanks/);
});
test('protected food and drink names are rejected only for A1 v5 and A2 v2 fill blanks',()=>{
	const a1=fixture();
	const a2=JSON.parse(fs.readFileSync(new URL('../../../app/[locale]/(main)/dialogue/_data/dialogues/coffee-shop-a2/choosing-a-snack.json',import.meta.url),'utf8'));
	for (const data of [a1,a2]) {
		const task=data.tasks.find(t=>t.type==='fillBlank');
		for (const answer of ['cappuccino','ESPRESSO','lattes','croissants','baguette','sushi']) {
			task.answers[0]=answer;
			assert.match(validateDialogue(data).errors.join('\n'),new RegExp(`Task ${task.id}: Fill Blank must not hide protected food or drink name`));
		}
	}
	a1.metadata.a1ContentRulesVersion=4;
	assert.doesNotMatch(validateDialogue(a1).errors.join('\n'),/protected food or drink name/);
	a2.metadata.a2ContentRulesVersion=1;
	assert.doesNotMatch(validateDialogue(a2).errors.join('\n'),/protected food or drink name/);
});
test('Vietnamese encoding check reports the field without flagging normal questions',()=>{
	const d=fixture();
	d.grammarNotes[0].localized.explanation.vi='D?ng từ này.';
	assert.match(validateDialogue(d).errors.join('\n'),/grammarNotes\[0\]\.localized\.explanation\.vi: Vietnamese text contains a question mark/);
	d.grammarNotes[0].localized.explanation.vi='Bạn muốn uống gì? Đây là câu hỏi.';
	assert.doesNotMatch(validateDialogue(d).errors.join('\n'),/Vietnamese text contains a question mark/);
});
