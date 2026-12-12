import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const LookAndFeel = createRequire(import.meta.url)('../../assets/js/lookandfeel.js');

const icons = [
	{ name: 'A', lookandfeel: [{ from: 1995 }, { from: 1997, to: 2006 }, { from: 2016 }] },
	{ name: 'B', lookandfeel: [{ from: 1990, to: 1999 }] },
	{ name: 'F', items: [{ name: 'C', lookandfeel: [{ from: 2007 }] }] },
	{ name: 'P' }
];

test('hasAny finds nested entries and ignores empty lookandfeel', () => {
	assert.equal(LookAndFeel.hasAny(icons), true);
	assert.equal(LookAndFeel.hasAny([{ name: 'P' }, { name: 'E', lookandfeel: [] }]), false);
});

test('periods lists the gaps between every start and end, newest first', () => {
	const periods = LookAndFeel.periods(icons);

	assert.deepEqual(periods.map((p) => p.from), [2016, 2007, 2000, 1997, 1995, 1990]);
	assert.deepEqual(periods.map((p) => p.to), [null, 2015, 2006, 1999, 1996, 1994]);
});

test('periodLabel writes an en dash range, present for the open one, a single year alone', () => {
	assert.deepEqual(LookAndFeel.periods(icons).map(LookAndFeel.periodLabel), ['2016–present', '2007–2015', '2000–2006', '1997–1999', '1995–1996', '1990–1994']);
	assert.equal(LookAndFeel.periodLabel({ from: 1999, to: 1999 }), '1999');
});

test('decadeGroups groups newest decade first and keeps the input order inside a group', () => {
	const groups = LookAndFeel.decadeGroups([{ from: 2013 }, { from: 2000 }, { from: 1999 }, { from: 1995 }, { from: 1992 }]);

	assert.deepEqual(groups.map((g) => g.label), ['2010s', '2000s', '1990s']);
	assert.deepEqual(groups.map((g) => g.entries.length), [1, 1, 3]);
	assert.deepEqual(groups[2].entries.map((e) => e.from), [1999, 1995, 1992]);
});
