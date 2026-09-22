import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { voteAction, validComment, validNickname, validProposal } from '../assets/js/content-types-model.js';

test('upvote, switching to downvote, and removing the selected vote', () => {
  assert.equal(voteAction(undefined, 1), 'set');
  assert.equal(voteAction(1, -1), 'set');
  assert.equal(voteAction(-1, -1), 'remove');
  assert.throws(() => voteAction(1, 0));
});

test('comments and proposals reject empty or oversized input', () => {
  assert.equal(validNickname('  '), false);
  assert.equal(validNickname('まなみ'), true);
  assert.equal(validNickname('x'.repeat(41)), false);
  assert.equal(validComment('  '), false);
  assert.equal(validComment('いいですね！'), true);
  assert.equal(validComment('x'.repeat(601)), false);
  const values = { title:'練習動画', description:'短い動画を投稿する', formats:['リール・動画'], example:'' };
  assert.equal(validProposal(values), true);
  assert.equal(validProposal({ ...values, formats:[] }), false);
  assert.equal(validProposal({ ...values, title:'x'.repeat(81) }), false);
});

test('starter cards have 12 unique stable IDs in two categories', async () => {
  const cards = JSON.parse(await readFile(new URL('../data/content-types-seed.json', import.meta.url), 'utf8'));
  assert.equal(cards.length, 12);
  assert.equal(new Set(cards.map(card => card.id)).size, 12);
  assert.equal(cards.filter(card => card.category === 'traditional').length, 8);
  assert.equal(cards.filter(card => card.category === 'new').length, 4);
  cards.forEach(card => assert.equal(validProposal({ ...card, example:card.example || '' }), true));
});
