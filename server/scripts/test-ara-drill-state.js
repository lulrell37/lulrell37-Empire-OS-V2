// node server/scripts/test-ara-drill-state.js — A.R.A.'s prompt carries the drill's real state (worker #313).
const assert = require('assert');
const store = {};
const Module = require('module');
const sync = require.resolve('../syncStore');
require.cache[sync] = { id: sync, filename: sync, loaded: true, exports: { getSetting: async (k, d) => (k in store ? store[k] : d), setSetting: async (k, v) => { store[k] = v; } } };
const db = require.resolve('../db');
require.cache[db] = { id: db, filename: db, loaded: true, exports: { query: async () => ({ rows: [] }) } };
const Q = require('../stephanieQuiz');
(async () => {
  store.steph_quiz_on = '0'; store.steph_quiz_resume_day = '9999-12-31';
  const paused = await Q.araDrillBlock();
  assert(/PAUSED/.test(paused) && /never tell him off/.test(paused) && !/×/.test(paused), 'paused: no scolding, no questions');
  store.steph_quiz_on = '1'; store.steph_quiz_resume_day = '';
  store.steph_quiz = JSON.stringify({ questions: [{ a: 2, b: 19, answer: 38 }], graded: null, escalated: 123 });
  const open = await Q.araDrillBlock();
  assert(/still unanswered/.test(open) && !/38|19/.test(open), 'open set: no answer key or questions leak');
  store.steph_quiz = JSON.stringify({ questions: [{ a: 2, b: 19, answer: 38 }], graded: 4, escalated: 123 });
  assert.strictEqual(await Q.araDrillBlock(), '', 'graded set: nothing to say');
  store.steph_quiz = '{}';
  assert.strictEqual(await Q.araDrillBlock(), '', 'no set: nothing to say');
  console.log('ara drill state tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
