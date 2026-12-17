// The build embeds pure selectors, dictionaries and CSS inside this lazy factory.
const React = require('react');
const { createElement: h, useEffect, useState } = React;
const NS = 'subagent-model-info';

function fullText(info, t) {
  if (info.kind !== 'used' && info.kind !== 'pending') return t(info.kind);
  const lines = [`${t(info.kind)}: ${routeText(info)}`, `${t('provider')}: ${info.provider}`, `${t('model')}: ${info.model}`];
  if (info.effort) lines.push(`${t('effort')}: ${info.effort}`);
  if (info.next) lines.push(`${t('pending')}: ${routeText(info.next)}`);
  return lines.join('\n');
}

function ModelRow({ itemId, dismissOverlay, useSessions, readModel, openAside, t }) {
  const info = useSessions(state => modelInfo(state, itemId), (a, b) => JSON.stringify(a) === JSON.stringify(b));
  const target = useSessions(state => childTarget(state, itemId), (a, b) => JSON.stringify(a) === JSON.stringify(b));
  const [readFailed, setReadFailed] = useState(false);
  const [openFailed, setOpenFailed] = useState(false);
  useEffect(() => {
    let current = true;
    setReadFailed(false);
    if (info.kind === 'loading') void readModel(itemId).then(ok => { if (current) setReadFailed(!ok); });
    return () => { current = false; };
  }, [itemId, info.kind, readModel]);
  const effective = readFailed && info.kind === 'loading' ? { kind: 'error' } : info;
  const title = openFailed ? t('openError') : fullText(effective, t);
  const text = effective.kind === 'used' ? routeText(effective)
    : effective.kind === 'pending' ? `${t('pending')}: ${routeText(effective)}` : t(effective.kind);
  const retry = effective.kind === 'error';
  const retryRead = async () => {
    setReadFailed(false);
    const ok = await readModel(itemId);
    setReadFailed(!ok);
  };
  return h(React.Fragment, null,
    h('style', null, STYLES),
    h('span', { className: 'dsmi-controls' },
      h('span', { className: 'dsmi-model-line', title, 'aria-label': title },
        h('span', { className: 'dsmi-model-text', dir: 'auto' }, text),
        retry && h('button', { type: 'button', className: 'dsmi-retry', title: t('retry'), 'aria-label': t('retry'), onClick: retryRead }, '↻')),
      target && target.entry.mode !== 'external' && h('button', {
        type: 'button', className: 'dsmi-open', title: t('open'), 'aria-label': `${t('open')}: ${target.entry.label || target.entry.name || itemId}`,
        onClick: () => {
          try { openAside(target.address); setOpenFailed(false); dismissOverlay(); }
          catch { setOpenFailed(true); }
        },
      }, h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
        h('path', { d: 'm6 3 5 5-5 5', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }))),
      openFailed && h('span', { role: 'alert', className: 'dsmi-error' }, t('openError'))));
}

function ModelDetails({ itemId, useSessions, t }) {
  const info = useSessions(state => modelInfo(state, itemId), (a, b) => JSON.stringify(a) === JSON.stringify(b));
  return h('div', { style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', color: 'var(--dsw-alias-label-secondary)', fontSize: 12, lineHeight: '18px' } }, fullText(info, t));
}

return {
  inject: ['slots', 'sessions', 'locale', 'sidebarRight'],
  apply(ctx) {
    ctx.effect(() => ctx.locale.register(NS, DICTIONARIES));
    const reader = projectionReader(ctx.sessions);
    ctx.effect(() => () => reader.dispose());
    const readModel = id => reader.read(id);
    const openAside = address => ctx.sidebarRight.openResource(sidebarAddress(address), { kind: 'subagentchat', preferNewPane: true });
    ctx.slots.inject('conversation.session.panel.activity.item.actions', () => ctx.slots.register({
      name: 'conversation.session.panel.activity.item.actions', key: 'subagents', priority: -10, locale: NS,
      inject: () => ({ readModel, openAside }),
    }, ModelRow));
    ctx.slots.inject('conversation.session.panel.activity.item.details', () => ctx.slots.register({
      name: 'conversation.session.panel.activity.item.details', key: 'subagents', locale: NS,
    }, ModelDetails));
  },
};
