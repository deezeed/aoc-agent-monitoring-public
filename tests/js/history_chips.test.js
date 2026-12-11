/* _histChipsHtml, extracted from monitor.py: History's session chips say
 * what they count in words (UX-005), not "1✓ 11ag" / "0/3t". */
const { readMonitorSource, extractFunction } = require('./lib/extract');
const { Checker } = require('./lib/check');

const src = readMonitorSource();
eval(extractFunction(src, '_histChipsHtml'));

const c = new Checker();
const h = _histChipsHtml({ agents: 11, done: 1, task_total: 3, task_done: 0, errors: 5 });
c.check('agents, tasks, errors in words', h.includes('>1 of 11 agents done<') && h.includes('>0/3 tasks<') && h.includes('>5 errors<'));
c.check('singular', _histChipsHtml({ agents: 1, done: 1, task_total: 1, task_done: 1, errors: 1 }).includes('>1 of 1 agent done<')
  && _histChipsHtml({ errors: 1 }).includes('>1 error<'));
c.check('nothing to count -> no chips', _histChipsHtml({}) === '' && _histChipsHtml(null) === '');
c.check('no cryptic chips left', !/\}(ag|sess|err|t)</.test(src));
c.finish();
