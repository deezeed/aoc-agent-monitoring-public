/* _iconBtnLabel, extracted from monitor.py: an icon-only button's accessible
 * name is its title (shortcut hint dropped); a button with words keeps its
 * own text. Plus the buttons that act got words next to the glyph (UX-004). */
const { readMonitorSource, extractFunction } = require('./lib/extract');
const { Checker } = require('./lib/check');

const src = readMonitorSource();
eval(extractFunction(src, '_iconBtnLabel'));

const c = new Checker();
c.check('glyph only -> title', _iconBtnLabel('✕', 'Dismiss') === 'Dismiss' && _iconBtnLabel(' 🔔 3', 'Notification history') === 'Notification history');
c.check('shortcut hint dropped', _iconBtnLabel('⚙', 'Settings [,]') === 'Settings' && _iconBtnLabel('⛶', 'Fullscreen [Z]') === 'Fullscreen');
c.check('words of its own -> none', _iconBtnLabel('▶ Replay', 'Replay this session') === '' && _iconBtnLabel('INFO', 'Agent detail') === '');
c.check('no title -> none', _iconBtnLabel('✕', '') === '' && _iconBtnLabel('✕', null) === '');
c.check('every render is labelled (observer on the whole page)', /new MutationObserver\([^]*?_a11yLabelIcons[^]*?subtree:true/.test(src));
c.check('acting buttons say what they do', src.includes('>⛔ Stop</button>') && src.includes('>▶ Replay</button>'));
c.finish();
