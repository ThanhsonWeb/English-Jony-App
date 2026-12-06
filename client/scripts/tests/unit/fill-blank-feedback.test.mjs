import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isUsefulBlankFeedback } from '../../../app/_utils/fillBlankFeedback.mjs';

test('filters generic instructions and keeps concrete grammar or vocabulary explanations',()=>{
	assert.equal(isUsefulBlankFeedback('Điền “added” vào ô này. Nghe lại câu để xác định đúng từ người nói dùng.'),false);
	assert.equal(isUsefulBlankFeedback('Fill in the blank with “added”. Listen again.'),false);
	assert.equal(isUsefulBlankFeedback('“want” diễn tả món người nói muốn.'),false);
	assert.equal(isUsefulBlankFeedback('“cookie” nghĩa là bánh quy.'),true);
	assert.equal(isUsefulBlankFeedback('Use the base verb after can.'),true);
});
