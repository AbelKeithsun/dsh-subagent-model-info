import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

test('built Client registration wins the host priority-zero actions cell', async () => {
  const registrations = [];
  let plugin;
  const react = { createElement() {} };
  vm.runInNewContext(await readFile(new URL('../client.js', import.meta.url), 'utf8'), {
    window: { __ModuleLoader__: { load: entry => { plugin = entry.factory(name => {
      assert.equal(name, 'react'); return react;
    }); } } },
    URLSearchParams,
  });
  const cleanups = [];
  plugin.apply({
    effect: fn => { const cleanup = fn(); if (typeof cleanup === 'function') cleanups.push(cleanup); },
    locale: { register: () => () => {} },
    sessions: { refreshProjections: async () => {} },
    sidebarRight: { openResource() {} },
    slots: { inject: (_, fn) => fn(), register: (options, component) => { registrations.push({ ...options, component }); return () => {}; } },
  });
  const action = registrations.find(row => row.name === 'conversation.session.panel.activity.item.actions');
  assert.equal(action.key, 'subagents');
  assert.ok(action.priority < 0, 'DSH lowest numeric priority wins over host 0');
  assert.equal(typeof action.component, 'function');
  assert.ok(registrations.some(row => row.name === 'conversation.session.panel.activity.item.details' && row.key === 'subagents'));
  cleanups.reverse().forEach(fn => fn());
});
