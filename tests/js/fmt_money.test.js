/* Tests _fmtMoney, extracted straight from monitor.py: the one money format
 * on the dashboard (UX-010) -- cents, whole dollars when big, "< $0.01" for
 * crumbs, never the $14.114 / $8.9176 mix it replaced. */
const { readMonitorSource, extractFunction } = require('./lib/extract');
const { Checker } = require('./lib/check');

const src = readMonitorSource();
eval(extractFunction(src, '_fmtMoney'));

const c = new Checker();

c.check('null / undefined / NaN -> em dash', _fmtMoney(null) === '—' && _fmtMoney(undefined) === '—' && _fmtMoney('x') === '—');
c.check('zero is $0.00, not a dash', _fmtMoney(0) === '$0.00');
c.check('cents', _fmtMoney(8.9176) === '$8.92' && _fmtMoney(14.114) === '$14.11' && _fmtMoney(0.0232) === '$0.02');
c.check('under half a cent -> "< $0.01"', _fmtMoney(0.0012) === '< $0.01' && _fmtMoney(0.006) === '$0.01');
c.check('big -> whole dollars with commas', _fmtMoney(1234.5) === '$1,235');
c.check('string-typed number coerces', _fmtMoney('2.5') === '$2.50');
c.check('the old _fmtCost is referenced nowhere', !/_fmtCost/.test(src));
c.check('no 3- or 4-decimal money left on the page', !/\$\$\{[^}]*toFixed\([34]\)|'\$'\+[^;]*toFixed\([34]\)/.test(src));

c.finish();
