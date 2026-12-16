/** Child IDs, never display labels, identify model routes. Pure selectors only. */
export function childTarget(state, itemId) {
  for (const [parentSessionId, projection] of Object.entries(state.projectionsBySession ?? {})) {
    const entry = projection?.values?.subagentCatalog?.find(row => row.id === itemId);
    if (entry) return { entry, address: { parentSessionId, childSessionId: itemId, mode: entry.mode } };
  }
  return null;
}

export function validRoute(route) {
  return route && typeof route.provider === 'string' && route.provider.trim() &&
    typeof route.model === 'string' && route.model.trim() ? route : null;
}

export function modelInfo(state, itemId) {
  const target = childTarget(state, itemId);
  if (target?.entry.mode === 'external') return { kind: 'external' };
  const projection = state.projectionsBySession?.[itemId];
  const summary = state.byId?.[itemId];
  if (projection?.state === 'migration-required' || summary?.formatStatus === 'migration-required') return { kind: 'migration' };
  // A real projection, even an empty one, supersedes an older list-summary cache.
  const selection = projection?.values?.modelSelection ?? summary?.projectionValues?.modelSelection;
  const used = validRoute(selection?.lastUsed);
  const pending = validRoute(selection?.next);
  const route = used ?? pending;
  if (route) return {
    kind: used ? 'used' : 'pending', provider: route.provider, model: route.model,
    effort: typeof route.reasoningEffort === 'string' ? route.reasoningEffort : '',
    next: used && pending && !sameRoute(used, pending) ? pending : null,
  };
  if (projection?.state === 'error') return { kind: 'error' };
  if (projection?.state === 'ready') return { kind: 'unknown' };
  return { kind: 'loading' };
}

export function sameRoute(a, b) {
  return a.provider === b.provider && a.model === b.model && a.reasoningEffort === b.reasoningEffort;
}

export function routeText(info) {
  return `${info.provider} · ${info.model}${info.effort ? ` · ${info.effort}` : ''}`;
}

export function sidebarAddress(address) {
  const query = new URLSearchParams({ parent: address.parentSessionId, mode: address.mode });
  return `dsh-resource://subagentchat/session/${encodeURIComponent(address.childSessionId)}?${query}`;
}

/** Shared bounded reads: no conversation retention, history reads, polling or retries in a loop. */
export function projectionReader(sessions, concurrency = 3) {
  const waiting = [], pending = new Map();
  let active = 0, disposed = false;
  function drain() {
    while (!disposed && active < concurrency && waiting.length) {
      const { id, resolve } = waiting.shift();
      active++;
      Promise.resolve().then(() => sessions.refreshProjections(id)).then(() => resolve(true), () => resolve(false)).finally(() => {
        active--; pending.delete(id); drain();
      });
    }
  }
  return {
    read(id) {
      if (disposed) return Promise.resolve(false);
      if (pending.has(id)) return pending.get(id);
      const promise = new Promise(resolve => waiting.push({ id, resolve }));
      pending.set(id, promise); drain(); return promise;
    },
    dispose() {
      disposed = true;
      for (const task of waiting.splice(0)) { pending.delete(task.id); task.resolve(false); }
    },
  };
}
