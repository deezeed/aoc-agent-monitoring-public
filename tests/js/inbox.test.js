/* Inbox view (_inboxItems / _inboxHtml extracted from monitor.py): which
 * sessions need you and why, urgency order (held/blocked permission, question,
 * budget cap, cache about to go cold, looping, plain waiting), one-tap
 * actions reuse the Allow/Deny + Reply blocks, data is escaped, closed or
 * idle sessions stay out, and the empty state. */
const { readMonitorSource, extractFunction } = require('./lib/extract');
const { Checker } = require('./lib/check');

const src = readMonitorSource();
eval(src.match(/const _INBOX_KINDS=\{[\s\S]*?\};/)[0].replace(/^const /, 'var '));
for (const f of ['escHtml', 'jsq', '_fmtDurationDHM', '_lastMessageInfo', '_waitLabel', '_permAskHtml', '_replyAllowed', '_replyAskHtml',
                 '_budgetBadgeHtml', '_loopBadgeHtml', '_ctxSaveHtml', '_ctxMeterHtml', '_inboxItems', '_inboxHtml', '_bgStrandedLeft', '_bgAgentsHtml',
                 '_failedAgents', '_needsYouCount', '_failedAgentsHtml'])
  eval(extractFunction(src, f));

const c = new Checker();
const now = 1_800_000_000;
const S = (id, o) => Object.assign({ id, display_name: id, session_active: true }, o);
const sessions = [
  S('plain', { waiting_on_you: true, waiting_secs: 900, last_message: 'Done, tests pass.' }),
  S('loopy', { loop: { text: 'Bash failed 5 times in a row' } }),
  S('ask', { waiting_on_you: true, waiting_secs: 60, last_message: 'Should I push it?' }),
  S('held', { waiting_on_you: true, waiting_secs: 40, waiting_kind: 'permission', machine: "lap'top",
              perm_requests: [{ id: 'p<1>', summary: 'Bash: rm -rf "build"', detail: '' }] }),
  S('cache', { waiting_on_you: true, waiting_secs: 3000, last_message: 'Ready.',
               context: { pct: 20, window: 1e6, tokens: 2e5, cache_expires_at: now + 300, cache_ttl: '1h', recache_usd: 1.5, warm_usd: 0.1 } }),
  S('cheapcache', { waiting_on_you: true, waiting_secs: 3000, last_message: 'Ready.',
                    context: { pct: 2, window: 1e6, tokens: 2e4, cache_expires_at: now + 300, cache_ttl: '1h', recache_usd: 0.2, warm_usd: 0.02 } }),
  S('capped', { budget: { spent: 5.2, cap: 5, kind: 'session' } }),
  S('dlg', { waiting_on_you: true, waiting_secs: 31, waiting_kind: 'question', waiting_message: 'Pick <one>' }),
  S('busy', { waiting_on_you: false }),
  S('closed', { session_active: false, waiting_on_you: true, waiting_secs: 9999 }),
];
const items = _inboxItems({ sessions_list: sessions }, now);
const kinds = items.map(i => i.s.id + ':' + i.kind);
c.check('order: permission, questions (longest wait first), budget, cache, loop, waiting',
  JSON.stringify(kinds) === JSON.stringify(['held:permission', 'ask:question', 'dlg:question', 'capped:budget', 'cache:cache', 'loopy:loop', 'cheapcache:waiting', 'plain:waiting']));
c.check('working + closed sessions left out', !kinds.some(k => /^(busy|closed):/.test(k)));
c.check('cache: needs >= $0.25 extra, else plain waiting', items.find(i => i.s.id === 'cheapcache').kind === 'waiting' && items.find(i => i.s.id === 'cache').cacheLeft === 300);
c.check('cache far from expiry -> waiting', _inboxItems({ sessions_list: [S('x', Object.assign({}, sessions[4], { id: 'x', context: Object.assign({}, sessions[4].context, { cache_expires_at: now + 1200 }) }))] }, now)[0].kind === 'waiting');
c.check('held prompt without waiting flag still counts', _inboxItems({ sessions_list: [S('h', { perm_requests: [{ id: 'a', summary: 's' }] })] }, now)[0].kind === 'permission');
c.check('null / empty status', _inboxItems(null, now).length === 0 && _inboxItems({}, now).length === 0);

const h = _inboxHtml(items, now);
c.check('one card per item', (h.match(/class="td-card ib-item/g) || []).length === items.length);
c.check('Allow/Deny with escaped machine + id', h.includes(`_permDecide(${jsq("lap'top")},${jsq('p<1>')},'allow')`) && h.includes('Bash: rm -rf &quot;build&quot;'));
c.check('blocked dialog text escaped', h.includes('Pick &lt;one&gt;'));
c.check('cache line: warm vs cold cost', h.includes('to keep the cache warm (~$0.10)') && h.includes('re-caches for ~$1.50'));
c.check('budget + loop badges', h.includes('⛔ Budget cap') && h.includes('⟳ Looks stuck'));
c.check('Terminal button uses jsq', h.includes(`_focusSession(${jsq('plain')})`));
c.check('remote session: no Terminal button', !_inboxHtml(_inboxItems({ sessions_list: [S('r', { _isLocal: false, waiting_on_you: true, last_message: 'x' })] }, now), now).includes('_focusSession'));
c.check('count in header', h.includes(`${items.length} things need you`));
const reply = _inboxHtml(_inboxItems({ sessions_list: [S('rp', { waiting_on_you: true, last_message: 'Ship it?', reply_request: { id: 'r1', message: 'Ship it?' } })] }, now), now);
c.check('reply ask reused', reply.includes('_replyOpen(') && reply.includes('Claude asks'));
const empty = _inboxHtml([], now);
c.check('empty state', empty.includes('All clear') && empty.includes('Nothing needs you right now.') && !empty.includes('ib-item'));
// orchestration items: under the header, counted in it; with nothing else waiting it is not "All clear"
eval(src.match(/var _OR_ATTN=\{[\s\S]*?\};/)[0]);
eval(extractFunction(src, '_orInboxHtml'));
const orch = [{ key: 'plan:R1', kind: 'plan', run_id: 'R1', task_id: '', title: 'Add <export>', detail: '', entity: '' }];
const oh = _inboxHtml([], now, [], [], orch);
c.check('orchestration only: counted, block under the header, no "All clear"', oh.includes('1 thing needs you') && !oh.includes('All clear')
  && !oh.includes('Nothing needs you') && oh.indexOf('ib-head') < oh.indexOf('or-inbox') && oh.includes('Add &lt;export&gt;'));
c.check('orchestration + sessions: both counted', _inboxHtml(items, now, [], [], orch).includes(`${items.length + 1} things need you`));
c.check('renderInbox passes orch_attention, the workers\' held commands and failed agents into the Inbox',
  src.includes('bgDead, sr.orch_attention, sr.orch_holds, _failedAgents(sr, bgDead))'));
// failed agents: in the Inbox until dismissed, counted once (not again when a dead background agent shows it)
const fsr = { sessions_list: sessions, agents: [{ id: 'ag_1', status: 'error', name: 'Fix <tests>', error_message: 'boom', machine: 'pc' },
  { id: 'ag_2', status: 'error', name: 'bg one' }, { id: 'ag_3', status: 'done' }, { id: 'ag_4', status: 'running' }] };
const bgDead = [{ id: 'x', aoc_id: 'ag_2', state: 'failed', name: 'bg one' }];
const failed = _failedAgents(fsr, bgDead);
c.check('failed agents: errors only, minus those shown as background agents', failed.map(a => a.id).join() === 'ag_1'
  && _failedAgents(fsr, []).length === 2 && _failedAgents(null, null).length === 0);
const fh = _inboxHtml([], now, [], [], [], [], failed);
c.check('failed agent card: escaped, error shown, Dismiss with its machine, counted', fh.includes('Fix &lt;tests&gt;') && fh.includes('boom')
  && fh.includes(`dismissAgent(${jsq('ag_1')},${jsq('pc')})`) && fh.includes('1 thing needs you') && !fh.includes('All clear'));
const orchSr = Object.assign({}, fsr, { orch_attention: orch, orch_holds: [{ id: 'h' }] });
c.check('needs-you count = everything the Inbox lists', _needsYouCount(orchSr, now, bgDead, [{ id: 'w1' }]) === items.length + 1 + 1 + 1 + 2
  && _needsYouCount(null, now) === 0);
c.check('page has Inbox nav, area, hotkey, palette', ['id="vt-inbox"', 'id="inbox-area"', 'id="mnav-inbox"', "case 'J': setView('inbox')", "['inbox','Inbox']"].every(x => src.includes(x)));
c.finish();
