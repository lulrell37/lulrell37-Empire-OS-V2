// node server/scripts/test-replay-grant-preview.js — a silent replay of WORKER_START shows the Drive grant the dispatch would make.
process.env.WORKER_POLL_MS = '10';
const Module = require('module');
const assert = require('assert');
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db') return { query: async () => ({ rows: [] }) };
  if (req === './syncStore') return { newId: () => 'abcdef0123456789abcdef', getSetting: async (k, f) => f, setSetting: async () => {} };
  if (req === './redeploy') return { publicUrl: () => 'https://srv.example' };
  return load.call(this, req, parent, ...rest);
};
const W = require('../workers');
const ID = 'a'.repeat(25);
W._setDeps({ driveFindExact: async (n) => (n === 'IMG_2041.jpg' ? [{ id: ID, name: n }] : []) });
(async () => {
  const g = await W.previewGrant('code | Verify | Confirm: the task names "IMG_2041.jpg" with no Drive link attached.');
  assert(g.includes('WOULD be granted') && g.includes(ID), g);
  assert((await W.previewGrant('code | T | edit server/workers.js')).includes('omitted'));
  assert((await W.previewGrant('code | T | use ghost.jpg from Drive')).includes('not found'));
  assert((await W.previewGrant('browse | T | open IMG_2041.jpg')).includes('no Drive file grant'));
  console.log('ok');
  process.exit(0);
})();
