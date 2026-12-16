import { test } from 'node:test';
import assert from 'node:assert/strict';
import { childTarget, modelInfo, routeText, sidebarAddress, projectionReader } from '../src/model-info.js';

const route = { provider: 'provider-a', model: 'model-a', reasoningEffort: 'high' };
function state(selection, status = 'ready') {
  return { byId: {}, projectionsBySession: {
    parent: { values: { subagentCatalog: [{ id: 'child', label: 'Duplicate', mode: 'continuable' }] } },
    child: { state: status, values: { modelSelection: selection } },
  } };
}
test('actual route wins over different pending route', () => {
  const result = modelInfo(state({ lastUsed: route, next: { provider: 'b', model: 'b' } }), 'child');
  assert.equal(result.kind, 'used'); assert.equal(result.provider, 'provider-a'); assert.equal(result.next.provider, 'b');
});
test('unstarted route is explicitly pending', () => assert.equal(modelInfo(state({ next: route }), 'child').kind, 'pending'));
test('same route has no misleading pending marker', () => assert.equal(modelInfo(state({ lastUsed: route, next: route }), 'child').next, null));
test('effort-only changes remain visible as pending', () => assert.equal(modelInfo(state({ lastUsed: route, next: { ...route, reasoningEffort: 'low' } }), 'child').next.reasoningEffort, 'low'));
test('never infer route from parent', () => {
  const input = state(undefined); input.projectionsBySession.parent.values.modelSelection = { lastUsed: route };
  assert.equal(modelInfo(input, 'child').kind, 'unknown');
});
test('list summary cache can supply missing child projection', () => {
  const input = state(undefined); delete input.projectionsBySession.child;
  input.byId.child = { projectionValues: { modelSelection: { lastUsed: route } } };
  assert.equal(modelInfo(input, 'child').model, 'model-a');
});
test('same display names never identify rows', () => {
  const input = state({ lastUsed: route });
  input.projectionsBySession.parent.values.subagentCatalog.push({ id: 'other', label: 'Duplicate', mode: 'one-shot' });
  assert.equal(childTarget(input, 'other').address.childSessionId, 'other');
  assert.equal(modelInfo(input, 'other').kind, 'loading');
});
test('external, error, migration and empty states are explicit', () => {
  const input = state(null); input.projectionsBySession.parent.values.subagentCatalog[0].mode = 'external';
  assert.equal(modelInfo(input, 'child').kind, 'external');
  assert.equal(modelInfo(state(null, 'error'), 'child').kind, 'error');
  assert.equal(modelInfo(state(null, 'migration-required'), 'child').kind, 'migration');
  assert.equal(modelInfo({ byId: {}, projectionsBySession: {} }, 'missing').kind, 'loading');
});
test('malformed route is not presented as an actual invocation', () => assert.equal(modelInfo(state({ lastUsed: { provider: 'a' }, next: route }), 'child').kind, 'pending'));
test('provider/model IDs and effort are preserved literally', () => assert.equal(routeText({ provider: '<p>', model: '模型/long', effort: 'max' }), '<p> · 模型/long · max'));
test('sidebar address preserves direct-parent identity', () => assert.equal(sidebarAddress({ parentSessionId: 'p', childSessionId: 'c /', mode: 'one-shot' }), 'dsh-resource://subagentchat/session/c%20%2F?parent=p&mode=one-shot'));
test('projection reads deduplicate and bound concurrency', async () => {
  let active = 0, peak = 0, calls = 0;
  const releases = [];
  const reader = projectionReader({ refreshProjections: () => { calls++; peak = Math.max(peak, ++active); return new Promise(resolve => releases.push(() => { active--; resolve(); })); } }, 2);
  const a = reader.read('a'); assert.equal(reader.read('a'), a);
  const b = reader.read('b'), c = reader.read('c');
  await new Promise(setImmediate); assert.equal(calls, 2); releases.splice(0).forEach(fn => fn());
  await new Promise(setImmediate); releases.splice(0).forEach(fn => fn());
  assert.deepEqual(await Promise.all([a, b, c]), [true, true, true]); assert.equal(peak, 2); reader.dispose();
});
test('failed reads resolve as failure; disposal drains queued reads', async () => {
  const reader = projectionReader({ refreshProjections: async () => { throw Error('offline'); } }, 1);
  assert.equal(await reader.read('a'), false); reader.dispose(); assert.equal(await reader.read('b'), false);
  let release;
  const queued = projectionReader({ refreshProjections: () => new Promise(resolve => { release = resolve; }) }, 1);
  const a = queued.read('a'), b = queued.read('b'); await new Promise(setImmediate);
  queued.dispose(); assert.equal(await b, false); release(); assert.equal(await a, true);
});
