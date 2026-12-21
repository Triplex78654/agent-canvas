import test from 'node:test';
import assert from 'node:assert/strict';
import { detectFailure, detectScreenState, extractReply, stripAnsi, toSingleLine } from '../dist/index.js';

test('extracts the answer that follows the echoed prompt', () => {
  const prompt = 'What is the capital of Australia? Answer in one short sentence.';
  const raw = `\x1b[2J> ${prompt}\r\n\x1b[32mCanberra is the capital of Australia.\x1b[0m\r\n? for shortcuts`;
  assert.deepEqual(extractReply(raw, prompt), { text: 'Canberra is the capital of Australia.', failure: null });
});

test('keeps the spaces drawn with cursor moves', () => {
  assert.equal(stripAnsi('I\x1b[1Csuggest\x1b[1Cthis'), 'I suggest this');
});

test('tells blocked, downloading, working and idle screens apart', () => {
  assert.equal(detectScreenState('Do you trust the files in this folder?'), 'blocked');
  assert.equal(detectScreenState('pulling manifest'), 'downloading');
  assert.equal(detectScreenState('Thinking… (esc to interrupt)'), 'working');
  assert.equal(detectScreenState('> '), 'idle');
});

test('reports account errors but not answers that mention them', () => {
  assert.equal(detectFailure('Error: Incorrect API key provided'), 'auth');
  assert.equal(detectFailure('429 Too Many Requests'), 'rate-limit');
  assert.equal(detectFailure('The server returns 401 when the token is missing.'), null);
});

test('flattens a prompt to one line', () => {
  assert.equal(toSingleLine('line 1\r\nline 2\x07'), 'line 1 line 2');
});
