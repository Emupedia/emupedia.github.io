import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = path.dirname(fileURLToPath(import.meta.url));
const emuos = path.resolve(here, '../..');
const Icons = createRequire(import.meta.url)('../../assets/js/iconformats.js');
const real = JSON.parse(fs.readFileSync(path.join(emuos, 'assets/data/desktop.json'), 'utf8'));

test('the order is svg, then ico, then png', () => {
	assert.deepEqual(Icons.order, ['svg', 'ico', 'png']);
	assert.equal(Icons.best(['png', 'ico', 'svg']), 'svg');
	assert.equal(Icons.best(['png', 'ico']), 'ico');
	assert.equal(Icons.best(['png']), 'png');
	assert.equal(Icons.best(['svg']), 'svg');
	assert.equal(Icons.best([]), null);
	assert.equal(Icons.best(['gif', 'webp']), null);
});

test('an icon with nothing listed keeps its .ico, and .png in Internet Explorer', () => {
	assert.equal(Icons.url('assets/a', {}, false), 'assets/a.ico');
	assert.equal(Icons.url('assets/a', {}, true), 'assets/a.png');
	assert.equal(Icons.url('assets/a', undefined, false), 'assets/a.ico');
});

test('a listed svg is used by every browser, a listed png-only icon too', () => {
	const formats = { 'assets/v': 'svg', 'assets/p': 'png' };

	assert.equal(Icons.url('assets/v', formats, false), 'assets/v.svg');
	assert.equal(Icons.url('assets/v', formats, true), 'assets/v.svg');
	assert.equal(Icons.url('assets/p', formats, false), 'assets/p.png');
	assert.equal(Icons.url('assets/p', formats, true), 'assets/p.png');
	assert.equal(Icons.url('assets/other', formats, false), 'assets/other.ico', 'an icon that is not listed is unchanged');
});

test('a list that is not a list of formats changes nothing', () => {
	for (const bad of [null, 'svg', 7, [], ['assets/v'], { 'assets/v': 'gif' }, { 'assets/v': 3 }, { 'assets/v': null }, { 'assets/v': 'ico' }]) {
		assert.equal(Icons.url('assets/v', bad, false), 'assets/v.ico', JSON.stringify(bad));
	}

	// names that every object has must not count as listed icons
	assert.equal(Icons.url('constructor', {}, false), 'constructor.ico');
	assert.equal(Icons.url('__proto__', {}, false), '__proto__.ico');
	assert.equal(Icons.url('toString', { other: 'svg' }, false), 'toString.ico');
});

test('manifest lists only the icons whose best file is not an .ico', () => {
	const files = ['a/x.ico', 'a/x.png', 'a/y.svg', 'a/y.ico', 'a/y.png', 'a/z.png', 'a/svgonly.svg', 'a/w.txt', 'a/v.gif', 'b/readme'];

	assert.deepEqual(Icons.manifest(files), { 'a/svgonly': 'svg', 'a/y': 'svg', 'a/z': 'png' });
	assert.deepEqual(Icons.manifest([]), {});
	assert.deepEqual(Object.keys(Icons.manifest(files)), ['a/svgonly', 'a/y', 'a/z'], 'sorted, so the file does not change when nothing changed');
});

test('the icon formats in the real catalog are what the icon folders hold', () => {
	const files = [];
	const walk = (dir) => {
		for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
			if (entry.isDirectory()) {
				walk(path.join(dir, entry.name));
			} else {
				files.push(path.relative(emuos, path.join(dir, entry.name)).split(path.sep).join('/'));
			}
		}
	};

	Icons.folders.forEach((folder) => walk(path.join(emuos, folder)));
	assert.deepEqual(real.iconFormats || {}, Icons.manifest(files), 'out of date: run node beta/emuos/scripts/icon-formats.mjs');
});

test('every icon of the real catalog has the file the page asks for', () => {
	const bases = new Set();
	const missing = [];

	const walk = (list) => {
		for (const entry of list || []) {
			for (const icon of [].concat(entry.icon || [], ...(entry.lookandfeel || []).map((era) => era.icon || []))) {
				bases.add(icon);
			}

			walk(entry.items);
		}
	};

	walk(real.icons);

	for (const base of bases) {
		if (!fs.existsSync(path.join(emuos, Icons.url(base, real.iconFormats, false)))) {
			missing.push(Icons.url(base, real.iconFormats, false));
		}
	}

	assert.ok(bases.size > 100, 'the catalog has icons: ' + bases.size);
	assert.deepEqual(missing, []);
});

// every icon file of the catalog folders, as paths below the Look and feel icon folder or the desktop icon folder
const iconFiles = (extension) => {
	const found = [];
	const walk = (dir) => {
		for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
			if (entry.isDirectory()) {
				walk(path.join(dir, entry.name));
			} else if (entry.name.endsWith(extension)) {
				found.push(path.join(dir, entry.name));
			}
		}
	};

	Icons.folders.forEach((folder) => walk(path.join(emuos, folder)));

	return found;
};

test('an svg icon is plain artwork: no script, no event handler, nothing loaded from outside', () => {
	const unsafe = {
		script: /<script/i,
		'event handler': /\son[a-z]+\s*=/i,
		'outside address': /(?:xlink:)?href\s*=\s*["'](?!#|data:)/i,
		foreignObject: /<foreignObject/i,
		'css import': /@import/i,
		'css url to the web': /url\(\s*["']?(?:https?:)?\/\//i
	};
	const files = iconFiles('.svg');
	const problems = [];

	for (const file of files) {
		const text = fs.readFileSync(file, 'utf8');

		for (const [name, pattern] of Object.entries(unsafe)) {
			if (pattern.test(text)) {
				problems.push(path.relative(emuos, file) + ': ' + name);
			}
		}
	}

	assert.ok(files.length > 0, 'there are svg icons');
	assert.deepEqual(problems, []);
});

test('a Look and feel icon that came as an svg is used as that svg, with no converted copy next to it', () => {
	const dir = path.join(emuos, 'assets/images/icons/lookandfeel');
	const rows = [...fs.readFileSync(path.join(dir, 'SOURCES.md'), 'utf8').matchAll(/^\| `([a-z0-9-]+\/\d{4})` \| ([^|]*) \|/gm)];
	const fromSvg = rows.filter((row) => /\.svg\b/.test(row[2])).map((row) => row[1]);
	const problems = [];

	assert.ok(fromSvg.length > 40, 'the sources name the svg originals: ' + fromSvg.length);

	for (const key of fromSvg) {
		if (!fs.existsSync(path.join(dir, key + '.svg'))) {
			problems.push(key + ' has no .svg');
		}

		for (const extension of ['.ico', '.png']) {
			if (fs.existsSync(path.join(dir, key + extension))) {
				problems.push(key + extension + ' is a converted copy of the svg');
			}
		}
	}

	assert.deepEqual(problems, []);
});
