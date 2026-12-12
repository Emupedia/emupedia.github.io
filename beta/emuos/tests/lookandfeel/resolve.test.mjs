import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const LookAndFeel = createRequire(import.meta.url)('../../assets/js/lookandfeel.js');

const word = {
	name: 'WordCraft',
	lookandfeelDefault: 2007,
	lookandfeel: [
		{ from: 1995, to: 1996, name: 'Microsoft Word 95', icon: 'w/1995' },
		{ from: 1997, to: 2006, name: 'Microsoft Word 97', icon: 'w/1997' },
		{ from: 2007, name: 'Microsoft Office Word 2007' }
	]
};
const noDefault = { name: 'WordCraft', lookandfeel: word.lookandfeel };
const ctx = (over) => ({ enabled: true, looks: {}, choice: undefined, themeYear: undefined, ...over });

test('eras computes to and inherits missing fields', () => {
	assert.deepEqual(LookAndFeel.eras(word), [
		{ from: 1995, to: 1996, name: 'Microsoft Word 95', icon: 'w/1995' },
		{ from: 1997, to: 2006, name: 'Microsoft Word 97', icon: 'w/1997' },
		{ from: 2007, to: null, name: 'Microsoft Office Word 2007', icon: 'w/1997' }
	]);

	const open = LookAndFeel.eras({ lookandfeel: [{ from: 1995, name: 'A' }, { from: 1997, name: 'B' }] });

	assert.deepEqual(open.map((e) => e.to), [1996, null]);
});

test('looks before the first icon take that icon, so a product name is not shown with the real app icon', () => {
	const early = { name: 'E', lookandfeel: [{ from: 1990, name: 'A' }, { from: 1995, name: 'B' }, { from: 2000, name: 'C', icon: 'e/2000' }, { from: 2010, name: 'D' }, { from: 2020, name: 'F', icon: 'e/2020' }] };

	assert.deepEqual(LookAndFeel.eras(early).map((e) => e.icon), ['e/2000', 'e/2000', 'e/2000', 'e/2000', 'e/2020']);
	assert.deepEqual(LookAndFeel.resolve(early, ctx({ themeYear: 1992 })), { name: 'A', icon: 'e/2000' });
	assert.deepEqual(LookAndFeel.resolve(early, ctx({ themeYear: 2012 })), { name: 'D', icon: 'e/2000' });

	// no icon anywhere in the list: nothing to take, the real app icon stays
	assert.deepEqual(LookAndFeel.resolve({ name: 'N', lookandfeel: [{ from: 1990, name: 'A' }] }, ctx({ themeYear: 1992 })), { name: 'A' });
});

test('eraFor returns null before the first era, in a gap and after an ended product', () => {
	const gap = { lookandfeel: [{ from: 1990, to: 1999, name: 'A' }, { from: 2005, name: 'B' }] };

	assert.equal(LookAndFeel.eraFor(gap, 1989), null);
	assert.equal(LookAndFeel.eraFor(gap, 2002), null);
	assert.equal(LookAndFeel.eraFor(gap, 1999).name, 'A');
	assert.equal(LookAndFeel.eraFor(gap, 2005).name, 'B');
	assert.equal(LookAndFeel.eraFor({ lookandfeel: [{ from: 1990, to: 1999, name: 'A' }] }, 2000), null);
});

test('resolve picks by precedence', () => {
	assert.deepEqual(LookAndFeel.resolve(word, ctx({ themeYear: 1995 })), { name: 'Microsoft Word 95', icon: 'w/1995' });
	assert.deepEqual(LookAndFeel.resolve(word, ctx({ themeYear: 1995, choice: 2008 })), { name: 'Microsoft Office Word 2007', icon: 'w/1997' });
	assert.deepEqual(LookAndFeel.resolve(word, ctx({ themeYear: 1995, choice: 'default' })), { name: 'Microsoft Office Word 2007', icon: 'w/1997' });
	assert.deepEqual(LookAndFeel.resolve(word, ctx({ themeYear: 1995, choice: 2008, looks: { WordCraft: 1997 } })), { name: 'Microsoft Word 97', icon: 'w/1997' });
	assert.deepEqual(LookAndFeel.resolve(noDefault, ctx({})), { name: 'Microsoft Office Word 2007', icon: 'w/1997' });
	assert.deepEqual(LookAndFeel.resolve(word, ctx({ themeYear: 1985 })), { name: 'Microsoft Word 95', icon: 'w/1995' });
	assert.deepEqual(LookAndFeel.resolve(word, ctx({ enabled: false, themeYear: 1995 })), {});
});

test('a year before the first era shows the first look, a gap and the time after an ended product show the real name', () => {
	const ended = { name: 'G', lookandfeel: [{ from: 1990, to: 1999, name: 'A', icon: 'g/1990' }, { from: 2005, to: 2010, name: 'B' }] };

	assert.deepEqual(LookAndFeel.resolve(ended, ctx({ themeYear: 1985 })), { name: 'A', icon: 'g/1990' });
	assert.deepEqual(LookAndFeel.resolve(ended, ctx({ choice: 1985 })), { name: 'A', icon: 'g/1990' });
	assert.deepEqual(LookAndFeel.resolve(ended, ctx({ themeYear: 2002 })), {}, 'a gap');
	assert.deepEqual(LookAndFeel.resolve(ended, ctx({ themeYear: 2020 })), {}, 'after the product ended');
	assert.equal(LookAndFeel.eraFor(ended, 1985), null, 'eraFor still says that no era contains the year');
});

test('resolve ignores malformed context and malformed entries', () => {
	assert.deepEqual(LookAndFeel.resolve(noDefault, ctx({ looks: 'x', choice: 'abc', themeYear: NaN })), { name: 'Microsoft Office Word 2007', icon: 'w/1997' });

	for (const bad of ['x', [], {}]) {
		assert.deepEqual(LookAndFeel.resolve({ name: 'Y', lookandfeel: bad }, ctx({})), {});
		assert.equal(LookAndFeel.hasEras({ name: 'Y', lookandfeel: bad }), false);
	}

	assert.deepEqual(LookAndFeel.eras({ lookandfeel: [{ name: 'no from' }, { from: 1999, name: 'ok' }] }).map((e) => e.name), ['ok']);
});

test('a pick that no era contains is ignored', () => {
	const gap = { name: 'G', lookandfeel: [{ from: 1990, to: 1999, name: 'A' }, { from: 2005, name: 'B' }] };

	assert.deepEqual(LookAndFeel.resolve(word, ctx({ themeYear: 1998, looks: { WordCraft: 1980 } })), { name: 'Microsoft Word 97', icon: 'w/1997' });
	assert.equal(LookAndFeel.resolve(gap, ctx({ themeYear: 1995, looks: { G: 2002 } })).name, 'A');
	assert.equal(LookAndFeel.resolve(gap, ctx({ themeYear: 1995, looks: { G: 1995 } })).name, 'A');
});

test('yearFor returns the year the rules pick', () => {
	assert.equal(LookAndFeel.yearFor(word, ctx({ themeYear: 1995 })), 1995);
	assert.equal(LookAndFeel.yearFor({ name: 'Plain' }, ctx({})), null);
});
