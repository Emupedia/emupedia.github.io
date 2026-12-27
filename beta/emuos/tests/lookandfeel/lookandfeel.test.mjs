import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The Look and feel module (assets/js/lookandfeel.js) without a page: how an entry is resolved to the look of a year, the periods of the era menu, and what the validator says about a catalog.

const here = path.dirname(fileURLToPath(import.meta.url));
const emuos = path.resolve(here, '../..');
const LookAndFeel = createRequire(import.meta.url)('../../assets/js/lookandfeel.js');

// ---- resolve
{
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
}

// ---- periods
{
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
}

// ---- validate
{
	const catalog = (entry) => ({ icons: [{ name: 'A', link: '/a/', ...entry }] });

	test('a clean catalog has no problems', () => {
		assert.deepEqual(LookAndFeel.validate(catalog({ lookandfeelDefault: 1997, lookandfeel: [{ from: 1995, name: 'x' }, { from: 1997, name: 'y' }] })), []);
	});

	test('eras must be a non-empty list', () => {
		assert.deepEqual(LookAndFeel.validate(catalog({ lookandfeel: [] })), ['A: lookandfeel must be a non-empty list']);
		assert.deepEqual(LookAndFeel.validate(catalog({ lookandfeel: 'x' })), ['A: lookandfeel must be a non-empty list']);
	});

	test('every era needs an integer from', () => {
		assert.deepEqual(LookAndFeel.validate(catalog({ lookandfeel: [{ from: 1995, name: 'x' }, { name: 'y' }] })), ['A: era 1 has no integer from']);
	});

	test('eras must be sorted by from', () => {
		assert.deepEqual(LookAndFeel.validate(catalog({ lookandfeel: [{ from: 2007, name: 'x' }, { from: 1997, name: 'y' }] })), ['A: eras are not sorted by from (1997 after 2007)']);
	});

	test('an era cannot end before it starts', () => {
		assert.deepEqual(LookAndFeel.validate(catalog({ lookandfeel: [{ from: 2000, to: 1999, name: 'x' }] })), ['A: era 2000 ends before it starts (to 1999)']);
	});

	test('eras cannot overlap', () => {
		assert.deepEqual(LookAndFeel.validate(catalog({ lookandfeel: [{ from: 1995, to: 1998, name: 'x' }, { from: 1997, name: 'y' }] })), ['A: era 1995 overlaps era 1997']);
	});

	test('lookandfeelDefault must fall inside an era', () => {
		assert.deepEqual(LookAndFeel.validate(catalog({ lookandfeelDefault: 1990, lookandfeel: [{ from: 1995, name: 'x' }] })), ['A: lookandfeelDefault 1990 is not inside any era']);
	});

	test('every named icon needs an .svg, or an .ico and a .png file', () => {
		const era = catalog({ lookandfeel: [{ from: 1995, name: 'x', icon: 'x/y' }] });
		const only = (...extensions) => ({ iconExists: (file) => extensions.some((extension) => file === 'x/y' + extension) });

		assert.deepEqual(LookAndFeel.validate(era, only('.ico')), ['A: icon file missing: x/y.png']);
		assert.deepEqual(LookAndFeel.validate(era, only('.png')), ['A: icon file missing: x/y.ico']);
		assert.deepEqual(LookAndFeel.validate(era, only()), ['A: icon file missing: x/y.svg, or x/y.ico and x/y.png']);
		assert.deepEqual(LookAndFeel.validate(era, only('.svg')), [], 'an svg alone is enough');
		assert.deepEqual(LookAndFeel.validate(era, only('.ico', '.png')), []);
		assert.deepEqual(LookAndFeel.validate(era, only('.svg', '.ico')), [], 'an svg makes the other files optional');
	});

	test('copies of an app must carry the same lookandfeel data', () => {
		const copies = { icons: [
			{ name: 'WordCraft', link: '/w/', lookandfeel: [{ from: 1995, name: 'x' }] },
			{ name: 'Folder', items: [{ name: 'WordCraft', link: '/w/', lookandfeel: [{ from: 1996, name: 'x' }] }] }
		] };

		assert.deepEqual(LookAndFeel.validate(copies), ['WordCraft: copies with link /w/ carry different lookandfeel data']);
	});

	test('lookandfeelThemes rows must be years', () => {
		assert.deepEqual(LookAndFeel.validate({ icons: [], lookandfeelThemes: { 'windows-95': 1995, bad: 'x' } }), ['lookandfeelThemes: bad must be a year between 1980 and 2100']);
	});

	test('the real catalog has no Look and feel problems', () => {
		const real = JSON.parse(fs.readFileSync(path.join(emuos, 'assets/data/desktop.json'), 'utf8'));

		assert.deepEqual(LookAndFeel.validate(real, { iconExists: (file) => fs.existsSync(path.join(emuos, file)) }), []);
	});
}
