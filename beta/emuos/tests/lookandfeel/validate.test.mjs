import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = path.dirname(fileURLToPath(import.meta.url));
const emuos = path.resolve(here, '../..');
const LookAndFeel = createRequire(import.meta.url)('../../assets/js/lookandfeel.js');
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

test('check-catalog.mjs exits 1 on a bad catalog and 0 on a good one', () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lookandfeel-check-'));
	const bad = path.join(dir, 'bad.json');
	const good = path.join(dir, 'good.json');
	const script = path.join(here, 'check-catalog.mjs');

	fs.writeFileSync(bad, JSON.stringify(catalog({ lookandfeel: [] })));
	fs.writeFileSync(good, JSON.stringify(catalog({})));

	try {
		assert.throws(() => execFileSync('node', [script, bad], { stdio: 'pipe' }), (error) => error.status === 1 && String(error.stdout).includes('A: lookandfeel must be a non-empty list'));
		assert.match(String(execFileSync('node', [script, good], { stdio: 'pipe' })), /OK: no Look and feel problems/);
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});
