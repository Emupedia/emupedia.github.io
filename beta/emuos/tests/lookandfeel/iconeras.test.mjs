import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// iconEras: a table of the catalog, an icon (a path with no extension) to the looks it has in other times: { "<icon>": [{ "from": 1995, "to": 1996, "icon": "<another icon>" }] }. With Look and feel
// mode on, the page shows the icon of the era it is at (the era chosen from the menu, else the year of the theme) wherever it would show <icon>: the plain folder looks like the Windows 95 folder
// under the Windows 95 theme. LookAndFeel.iconFor says which icon.
const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LookAndFeel = createRequire(import.meta.url)('../../assets/js/lookandfeel.js');
const real = JSON.parse(fs.readFileSync(path.join(emuos, 'assets/data/desktop.json'), 'utf8'));

const FOLDER = 'assets/images/icons/desktop/folder';
const OLD = 'assets/images/icons/lookandfeel/folder/1995';
const table = { [FOLDER]: [{ from: 1995, to: 1996, icon: OLD }] };
const at = (extra) => ({ enabled: true, choice: undefined, themeYear: undefined, looks: {}, ...extra });

test('iconFor: the icon of the era of the theme, or of the era that was chosen', () => {
	assert.equal(LookAndFeel.iconFor(table, FOLDER, at({ themeYear: 1995 })), OLD, 'Windows 95');
	assert.equal(LookAndFeel.iconFor(table, FOLDER, at({ themeYear: 1996 })), OLD, 'the last year of the era');
	assert.equal(LookAndFeel.iconFor(table, FOLDER, at({ themeYear: 1998 })), FOLDER, 'Windows 98 is after it');
	assert.equal(LookAndFeel.iconFor(table, FOLDER, at({ themeYear: 1992 })), FOLDER, 'Windows 3.1 is before it');
	assert.equal(LookAndFeel.iconFor(table, FOLDER, at({ themeYear: 1998, choice: 1995 })), OLD, 'the era that was chosen wins over the theme');
	assert.equal(LookAndFeel.iconFor(table, FOLDER, at({ themeYear: 1995, choice: 2007 })), FOLDER, 'a chosen era that has no look of its own: the icon itself');
	assert.equal(LookAndFeel.iconFor(table, FOLDER, at({ themeYear: 1995, choice: 'default' })), FOLDER, 'Default is today');
	assert.equal(LookAndFeel.iconFor(table, FOLDER, at({})), FOLDER, 'a theme with no year (Basic)');
});

test('iconFor: the icon itself with the mode off, for an icon the table does not have, and for a table that is not one', () => {
	assert.equal(LookAndFeel.iconFor(table, FOLDER, at({ themeYear: 1995, enabled: false })), FOLDER);
	assert.equal(LookAndFeel.iconFor(table, 'assets/images/icons/desktop/joystick', at({ themeYear: 1995 })), 'assets/images/icons/desktop/joystick');
	assert.equal(LookAndFeel.iconFor(undefined, FOLDER, at({ themeYear: 1995 })), FOLDER);
	assert.equal(LookAndFeel.iconFor({ [FOLDER]: 'x' }, FOLDER, at({ themeYear: 1995 })), FOLDER);
	assert.equal(LookAndFeel.iconFor(table, FOLDER, undefined), FOLDER);
	assert.equal(LookAndFeel.iconFor({}, 'toString', at({ themeYear: 1995 })), 'toString', 'what every object has is not a key of the table');
	assert.equal(LookAndFeel.iconFor({}, '__proto__', at({ themeYear: 1995 })), '__proto__');
});

test('iconFor: an era with no end runs to the present, and the first era of a list that fits wins', () => {
	const open = { [FOLDER]: [{ from: 1998, icon: 'a' }, { from: 1995, to: 1997, icon: 'b' }] };

	assert.equal(LookAndFeel.iconFor(open, FOLDER, at({ themeYear: 2020 })), 'a');
	assert.equal(LookAndFeel.iconFor(open, FOLDER, at({ themeYear: 1996 })), 'b');
	assert.equal(LookAndFeel.iconFor({ [FOLDER]: [{ icon: 'no year' }, { from: 1990, to: 1999, icon: 'c' }] }, FOLDER, at({ themeYear: 1995 })), 'c', 'an era without a year is skipped');
});

test('validate: what is wrong with iconEras is said', () => {
	const exists = (set) => ({ iconExists: (file) => set.includes(file) });
	const files = [FOLDER + '.ico', FOLDER + '.png', OLD + '.ico', OLD + '.png'];
	const check = (iconEras, options) => LookAndFeel.validate({ icons: [], iconEras }, options);

	assert.deepEqual(check(table, exists(files)), []);
	assert.deepEqual(check(undefined), []);
	assert.deepEqual(check([]), ['iconEras: must be an object']);
	assert.deepEqual(check({ [FOLDER]: [] }), ['iconEras: ' + FOLDER + ' must be a non-empty list']);
	assert.deepEqual(check({ [FOLDER]: [{ to: 1996, icon: OLD }] }), ['iconEras: ' + FOLDER + ': era 0 has no integer from']);
	assert.deepEqual(check({ [FOLDER]: [{ from: 1995, to: 1990, icon: OLD }] }), ['iconEras: ' + FOLDER + ': era 1995 ends before it starts (to 1990)']);
	assert.deepEqual(check({ [FOLDER]: [{ from: 1998, icon: OLD }, { from: 1995, icon: OLD }] }), ['iconEras: ' + FOLDER + ': eras are not sorted by from (1995 after 1998)']);
	assert.deepEqual(check({ [FOLDER]: [{ from: 1995, to: 1997, icon: OLD }, { from: 1997, icon: OLD }] }), ['iconEras: ' + FOLDER + ': era 1995 overlaps era 1997']);
	assert.deepEqual(check({ [FOLDER]: [{ from: 1995 }] }), ['iconEras: ' + FOLDER + ': era 1995 has no icon']);
	assert.deepEqual(check(table, exists([FOLDER + '.ico', FOLDER + '.png'])), ['iconEras: icon file missing: ' + OLD + '.svg, or ' + OLD + '.ico and ' + OLD + '.png']);
	assert.deepEqual(check(table, exists([FOLDER + '.ico', FOLDER + '.png', OLD + '.png'])), ['iconEras: icon file missing: ' + OLD + '.ico']);
	assert.deepEqual(check(table, exists([OLD + '.ico', OLD + '.png'])), ['iconEras: icon file missing: ' + FOLDER + '.svg, or ' + FOLDER + '.ico and ' + FOLDER + '.png'], 'the icon the table is for has to exist too');
});

test('the real catalog: the folder, the open folder and Recent Updates look like Windows 95 under the Windows 95 and Windows 3.1 themes and in the eras up to 1996, and like themselves under Windows 98 and ME', () => {
	const KEYS = ['folder', 'folder-open', 'folder-gray', 'emupedia-tv', 'recent-updates'].map((name) => 'assets/images/icons/desktop/' + name);
	const OLDER = Object.fromEntries(['folder', 'folder-open', 'folder-gray', 'emupedia-tv', 'recent-updates'].map((name) => ['assets/images/icons/desktop/' + name, name + '/1995']));

	// every icon that a folder of the catalog has (the plain one, the gray one of Incomplete Games, the TV of Emupedia TV, Recent Updates) and the open folder have a look
	const used = new Set();

	LookAndFeel.walk(real.icons, (entry) => { if (entry.folder === true || Array.isArray(entry.items)) { used.add(entry.icon); } });
	used.add('assets/images/icons/desktop/folder-open');
	assert.deepEqual([...used].sort(), KEYS.slice().sort(), 'the icons that folders use are the icons of the table');
	const themes = real.lookandfeelThemes;

	assert.deepEqual(Object.keys(real.iconEras).sort(), KEYS.slice().sort());

	for (const key of KEYS) {
		const old = 'assets/images/icons/lookandfeel/' + OLDER[key];

		assert.equal(LookAndFeel.iconFor(real.iconEras, key, at({ themeYear: themes['windows-95'] })), old, key + ' under Windows 95');
		assert.equal(LookAndFeel.iconFor(real.iconEras, key, at({ themeYear: themes['windows-98'] })), key, key + ' under Windows 98');
		assert.equal(LookAndFeel.iconFor(real.iconEras, key, at({ themeYear: themes['windows-me'] })), key, key + ' under Windows ME');
		// Windows 3.x has no folder icons of its own in the pictures that we have: the Windows 95 ones are nearer to it than the Windows 98 ones, and so is every era before 1995
		assert.equal(LookAndFeel.iconFor(real.iconEras, key, at({ themeYear: themes['windows-3'] })), old, key + ' under Windows 3.1');
		assert.equal(LookAndFeel.iconFor(real.iconEras, key, at({ choice: 1988, themeYear: themes['windows-98'] })), old, key + ' in the 1988 era');
		assert.equal(LookAndFeel.iconFor(real.iconEras, key, at({ choice: 1996 })), old, key + ' in the 1996 era');
		assert.equal(LookAndFeel.iconFor(real.iconEras, key, at({ choice: 1997 })), key, key + ' in the 1997 era (Windows 98 is the plain icon)');
		assert.equal(LookAndFeel.iconFor(real.iconEras, key, at({ themeYear: themes['windows-95'], enabled: false })), key, key + ' with the mode off');
	}

	assert.deepEqual(LookAndFeel.validate(real, { iconExists: (file) => fs.existsSync(path.join(emuos, file)) }), []);
});
