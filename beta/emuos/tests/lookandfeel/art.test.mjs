import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// The page script of index.html starts the page: it picks the theme to boot (the saved one, else Windows Me) and puts the class lookandfeel-on on the html element
// when Look and feel mode is on, so that the boot screens draw the Windows logo with the mode on and EmuOS's own art without it. It runs before any other script,
// so it is run here against a stand-in for the browser, with the saved state a visitor could have. What the style sheets draw for each class is checked in
// art.ui.test.mjs.
const here = path.dirname(fileURLToPath(import.meta.url));
const emuos = path.resolve(here, '../..');
const html = fs.readFileSync(path.join(emuos, 'index.html'), 'utf8');
const script = html.split('<script').map((part) => part.slice(part.indexOf('>') + 1).split('</script>')[0]).find((part) => part.includes('global.$sys.setTheme'));

// Runs the page script the way a page start does. stored: what localStorage holds under "simpleStorage" (an object, a raw string or undefined); pick: a theme
// $sys.setTheme is called with afterwards; options.storage: false for a browser with no localStorage, 'throws' for one that refuses access to it; options.sound: what
// the audio element's play() returns; options.now: the date of the page start, local time (a day in June without it, so that the Christmas logo, which has days of its own, is
// not in the way). Returns every class the html element had (the last first), what was written to the storage, how many scripts were added, and the icon links of the page head
// ([type, href] each) as the script left them. options.ratio: the screen's dots per pixel of the page (window.devicePixelRatio); properties is what the script set on the
// style of the html element.
const Seasons = createRequire(import.meta.url)('../../assets/js/seasons.js');
const run = (stored, pick, options = {}) => {
	const classes = [];
	const written = [];
	const properties = [];
	let scripts = 0;
	const links = [['shortcut icon', null, 'favicon.ico'], ['icon', 'image/x-icon', 'favicon.ico'], ['icon', 'image/svg+xml', 'assets/images/logos/emupedia/emupedia-logo.svg'], ['apple-touch-icon', null, 'assets/images/logos/emupedia/emupedia-logo-58.png']]
		.map(([rel, type, href]) => ({ rel, type, href, getAttribute(name) { return this[name]; }, setAttribute(name, value) { this[name] = value; } }));
	const clock = options.now || '2026-06-15T12:00:00';
	class FixedDate extends Date { constructor(...args) { super(...(args.length ? args : [clock])); } }
	const root = { set className(value) { classes.unshift(value); }, get className() { return classes[0] || ''; } };
	// the text of the POST screen: what the page writes into the element of the screen, the last screen last
	const screen = { innerHTML: '', style: {} };
	const raw = typeof stored === 'string' ? stored : (typeof stored === 'undefined' ? null : JSON.stringify(stored));
	const context = {
		document: {
			documentElement: { style: { setProperty: (name, value) => properties.push([name, value]) } },
			body: { setAttribute() {}, appendChild() { scripts++; } },
			getElementsByTagName: (name) => (name === 'html' ? [root] : name === 'audio' ? [{ play: () => (options.sound ? options.sound() : undefined) }] : name === 'link' ? links : []),
			getElementById: () => screen,
			getElementsByClassName: () => [{ className: '' }],
			createElement: () => ({ setAttribute() {} })
		},
		setTimeout: (fn) => fn(),
		Seasons,
		Date: FixedDate,
		devicePixelRatio: options.ratio
	};

	if (options.storage === 'throws') {
		Object.defineProperty(context, 'localStorage', { get() { throw new Error('SecurityError'); } });
	} else if (options.storage !== false) {
		context.localStorage = { getItem: () => raw, setItem: (key, value) => written.push(JSON.parse(value)) };
	}

	vm.runInNewContext(script, context);

	if (pick) {
		context.$sys.setTheme(pick);
	}

	return { className: root.className, classes, written, scripts, screen: screen.innerHTML, icons: links.map((link) => [link.type, link.href]), links, properties, sys: context.$sys };
};
const start = (...args) => run(...args).className;

// The icons of Windows 95, 98 and ME (themes/iconThemes): one svg each that holds several drawings and shows the one that fits its size (scripts/make-classic-icons.mjs).
test('the remastered icons: each holds the pixel art of 16 and 32 pixels and a redraw, and the catalog and the style sheet name only ones that exist', () => {
	const dir = path.join(emuos, 'assets/images/icons/classic');
	const names = fs.readdirSync(dir).filter((file) => file.endsWith('.svg'));

	assert.ok(names.length >= 19, 'found ' + names.length);

	for (const name of names) {
		const svg = fs.readFileSync(path.join(dir, name), 'utf8');
		const sizes = [...svg.matchAll(/<image [^>]*data-size="(\d+)"/g)].map((match) => Number(match[1]));

		assert.ok(sizes.includes(16) && sizes.includes(32), name + ' has the pixel art: ' + sizes);
		assert.ok(Math.max(...sizes) >= 48, name + ' has a redraw: ' + sizes);
		assert.match(svg, /@media/, name + ' shows the drawing of its size');
	}

	const catalog = JSON.parse(fs.readFileSync(path.join(emuos, 'assets/data/desktop.json'), 'utf8'));
	const css = fs.readFileSync(path.join(emuos, 'assets/styles/css/themes/basic/start-menu.css'), 'utf8');
	const named = [...Object.values(catalog.iconThemes).flatMap((set) => Object.values(set)), ...[...css.matchAll(/icons\/classic\/([a-z0-9-]+)\.svg/g)].map((match) => 'assets/images/icons/classic/' + match[1])];

	assert.ok(named.length > 15, 'named: ' + named.length);
	assert.deepEqual(named.filter((icon) => !fs.existsSync(path.join(emuos, icon + '.svg'))), []);

	// where they come from, and the licence they come under, go with them
	assert.match(fs.readFileSync(path.join(dir, 'SOURCES.md'), 'utf8'), /github\.com\/nestoris\/Win98SE/);
	assert.match(fs.readFileSync(path.join(dir, 'LICENSE'), 'utf8'), /GNU GENERAL PUBLIC LICENSE\s+Version 2/);
});

test('the icons of Windows XP: XP\'s own pixel art of 16 and 32 pixels and the 96 and 256 of the high resolution pack, and the catalog and the style sheet name only ones that exist', () => {
	const dir = path.join(emuos, 'assets/images/icons/xp');
	const names = fs.readdirSync(dir).filter((file) => file.endsWith('.svg'));
	const work = fs.mkdtempSync(path.join(os.tmpdir(), 'xp-icons-'));
	// where the ink of a drawing is, as parts of its square: its middle and its size
	const ink = (data, name) => {
		const file = path.join(work, name + '.png');

		fs.writeFileSync(file, data);

		const { width, height, pixel } = readPng(file);
		let [left, top, right, bottom] = [width, height, 0, 0];

		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				if (pixel(x, y)[3] > 40) {
					[left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x + 1), Math.max(bottom, y + 1)];
				}
			}
		}

		return { square: [width, height], middle: [(left + right) / 2 / width, (top + bottom) / 2 / height], extent: [(right - left) / width, (bottom - top) / height] };
	};
	const apart = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));

	assert.ok(names.length >= 7, 'found ' + names.length);

	for (const name of names) {
		const svg = fs.readFileSync(path.join(dir, name), 'utf8');
		const drawings = [...svg.matchAll(/<image class="s\d+" data-size="(\d+)"[^>]*base64,([A-Za-z0-9+/=]+)/g)].map(([, size, data]) => ({ size: Number(size), ...ink(Buffer.from(data, 'base64'), name + '-' + size) }));

		assert.deepEqual(drawings.map(({ size }) => size), [16, 32, 96, 256], name);
		assert.deepEqual(drawings.map(({ square }) => square), drawings.map(({ size }) => [size, size]), name + ': each drawing is as large as it says');
		assert.match(svg, /@media/, name + ' shows the drawing of its size');

		// an icon does not move or grow when a larger size of it is shown
		for (const large of drawings.slice(2)) {
			assert.ok(apart(large.middle, drawings[1].middle) <= 0.045, `${name} ${large.size}: its middle ${large.middle} is not where the 32 px one has it, ${drawings[1].middle}`);
			assert.ok(apart(large.extent, drawings[1].extent) <= 0.1, `${name} ${large.size}: its size ${large.extent} is not that of the 32 px one, ${drawings[1].extent}`);
		}
	}

	fs.rmSync(work, { recursive: true, force: true });

	// Explorer's toolbar: twice the size they are shown at, so that they stay sharp on a dense screen
	for (const [size, pictures] of [[40, ['back', 'forward', 'up', 'views']], [32, ['cut', 'copy', 'paste', 'undo', 'delete', 'properties']]]) {
		for (const picture of pictures) {
			const { width, height } = readPng(path.join(emuos, 'assets/images/themes/windows-xp/toolbar', picture + '.png'));

			assert.deepEqual([width, height], [size, size], picture);
		}
	}

	// and the ten small icons of the Start menu's right column, one above the other, at twice the 24 px they are shown at
	const sprite = readPng(path.join(emuos, 'assets/images/themes/windows-xp/menu-right-icons.png'));

	assert.deepEqual([sprite.width, sprite.height], [48, 480], 'the right column of the Start menu');

	const catalog = JSON.parse(fs.readFileSync(path.join(emuos, 'assets/data/desktop.json'), 'utf8'));
	const css = fs.readFileSync(path.join(emuos, 'assets/styles/css/themes/windows-xp/start-menu.css'), 'utf8');
	const named = [...Object.values(catalog.iconThemes.xp), ...[...css.matchAll(/icons\/xp\/([a-z0-9-]+)\.svg/g)].map((match) => 'assets/images/icons/xp/' + match[1])];

	assert.ok(named.length >= 8, 'named: ' + named.length);
	assert.deepEqual(named.filter((icon) => !fs.existsSync(path.join(emuos, icon + '.svg'))), []);
	assert.match(fs.readFileSync(path.join(dir, 'SOURCES.md'), 'utf8'), /github\.com\/madkmedia\/Bevel95[\s\S]*March Mountain/);
});

test('Emupedia TV under Windows XP: its folder, and on it XP\'s own monitor made into a television, with two antennas and the logo of Emupedia on the screen', () => {
	const svg = fs.readFileSync(path.join(emuos, 'assets/images/icons/xp/emupedia-tv.svg'), 'utf8');
	const logo = fs.readFileSync(path.join(emuos, 'assets/images/logos/emupedia/emupedia-logo-128.png')).toString('base64');

	assert.match(svg, /<linearGradient id="tv-g5"/, 'the monitor of XP, drawn');
	assert.equal([...svg.matchAll(/<circle [^>]*r="11"/g)].length, 2, 'two antennas');
	assert.ok(svg.includes('href="data:image/png;base64,' + logo + '"'), 'the logo of Emupedia on its screen');
	assert.match(fs.readFileSync(path.join(emuos, 'assets/images/icons/xp/SOURCES.md'), 'utf8'), /plasma5up/);
});

test('the icons of Windows Vista and 7: Windows\' own drawings of 16, 32, 48 and 256 pixels and a 96 shrunk from the 256, and the catalog and the style sheets name only ones that exist', () => {
	const dir = path.join(emuos, 'assets/images/icons/aero');
	const names = fs.readdirSync(dir).filter((file) => file.endsWith('.svg'));
	const work = fs.mkdtempSync(path.join(os.tmpdir(), 'aero-icons-'));

	assert.ok(names.length >= 9, 'found ' + names.length);

	for (const name of names) {
		const svg = fs.readFileSync(path.join(dir, name), 'utf8');
		const drawings = [...svg.matchAll(/<image class="s\d+" data-size="(\d+)"[^>]*base64,([A-Za-z0-9+/=]+)/g)].map(([, size, data]) => {
			const file = path.join(work, name + '-' + size + '.png');

			fs.writeFileSync(file, Buffer.from(data, 'base64'));

			const { width, height } = readPng(file);

			return [Number(size), width, height];
		});

		assert.deepEqual(drawings, [16, 32, 48, 96, 256].map((size) => [size, size, size]), name + ': each drawing is as large as it says');
		assert.match(svg, /@media/, name + ' shows the drawing of its size');
	}

	fs.rmSync(work, { recursive: true, force: true });

	// Emupedia TV is the folder with a monitor, with the logo of Emupedia on its screen at every size
	assert.equal([...fs.readFileSync(path.join(dir, 'emupedia-tv.svg'), 'utf8').matchAll(/<image class="s\d+" transform="/g)].length, 5);

	const catalog = JSON.parse(fs.readFileSync(path.join(emuos, 'assets/data/desktop.json'), 'utf8'));
	const css = ['windows-vista', 'windows-7'].map((theme) => fs.readFileSync(path.join(emuos, 'assets/styles/css/themes', theme, 'start-menu.css'), 'utf8')).join('');
	const named = [...Object.values(catalog.iconThemes.aero), ...[...css.matchAll(/icons\/aero\/([a-z0-9-]+)\.svg/g)].map((match) => 'assets/images/icons/aero/' + match[1])];

	assert.ok(named.length >= 11, 'named: ' + named.length);
	assert.deepEqual(named.filter((icon) => !fs.existsSync(path.join(emuos, icon + '.svg'))), []);
	assert.match(fs.readFileSync(path.join(dir, 'SOURCES.md'), 'utf8'), /github\.com\/Emupedia\/emupedia-resources/);
});

// Basic is EmuOS's own look: its folders are flat ones drawn for it (scripts/make-flat-icons.mjs), so that none of Windows' folders is left on it.
test('the flat folders of the Basic theme: one vector drawing for each kind of folder, the gray one without colour, Emupedia TV with the logo on its screen', () => {
	const dir = path.join(emuos, 'assets/images/icons/flat');
	const catalog = JSON.parse(fs.readFileSync(path.join(emuos, 'assets/data/desktop.json'), 'utf8'));
	const set = catalog.iconThemes.flat || {};

	assert.deepEqual(Object.keys(set).map((icon) => icon.split('/').pop()).sort(), ['emupedia-tv', 'folder', 'folder-gray', 'folder-open', 'recent-updates']);

	for (const icon of Object.values(set)) {
		assert.match(fs.readFileSync(path.join(emuos, icon + '.svg'), 'utf8'), /^<svg [^>]*viewBox="0 0 48 48"/, icon);
		assert.equal(catalog.iconFormats[icon], 'svg', icon + ' is asked for as svg');
	}

	const colours = [...fs.readFileSync(path.join(dir, 'folder-gray.svg'), 'utf8').matchAll(/fill="#([0-9a-f]{6})"/g)].map(([, hex]) => [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16)));

	assert.ok(colours.length >= 2 && colours.every((rgb) => Math.max(...rgb) - Math.min(...rgb) <= 40), 'gray: ' + JSON.stringify(colours));

	const logo = fs.readFileSync(path.join(emuos, 'assets/images/logos/emupedia/emupedia-logo-128.png')).toString('base64');

	assert.ok(fs.readFileSync(path.join(dir, 'emupedia-tv.svg'), 'utf8').includes('href="data:image/png;base64,' + logo + '"'), 'the logo of Emupedia on its screen');
	assert.match(fs.readFileSync(path.join(dir, 'SOURCES.md'), 'utf8'), /make-flat-icons\.mjs/);
});

test('every folder of the catalog has an icon of Windows XP, of Vista and 7, and a flat one for Basic: none stays a Windows 98 folder under those themes', () => {
	const catalog = JSON.parse(fs.readFileSync(path.join(emuos, 'assets/data/desktop.json'), 'utf8'));
	const folders = new Set();
	const walk = (value) => {
		if (value && typeof value === 'object') {
			if (value.folder && value.icon) {
				folders.add(value.icon);
			}

			Object.values(value).forEach(walk);
		}
	};

	walk(catalog.icons);

	assert.ok(folders.size >= 4, 'found ' + folders.size);
	assert.deepEqual([...folders].filter((icon) => !catalog.iconThemes.xp[icon]), []);
	assert.deepEqual([...folders].filter((icon) => !catalog.iconThemes.aero[icon]), []);
	assert.deepEqual([...folders].filter((icon) => !(catalog.iconThemes.flat || {})[icon]), []);
});

test('the remastered boot screens of Windows 2000 and XP: 1680x1050 like those of 95 to Me, in both modes and with the hat, with an empty place for the bar that the page draws', () => {
	const boot = path.join(emuos, 'assets/images/themes/boot');

	for (const name of ['windows-2000', 'emuos-2000', 'windows-xp', 'emuos-xp']) {
		for (const twin of ['', '-xmas']) {
			const png = readPng(path.join(boot, name, name + '-remastered' + twin + '.png'));

			assert.deepEqual([png.width, png.height], [1680, 1050], name + twin);
		}
	}

	for (const name of ['windows-2000', 'emuos-2000']) {
		const png = readPng(path.join(boot, name, name + '-remastered.png'));

		assert.deepEqual(png.pixel(900, 964).slice(0, 3), [192, 192, 192], name + ': inside the trough of the bar');
		assert.deepEqual(png.pixel(900, 954).slice(0, 3), [128, 128, 128], name + ': its shaded top edge');
	}

	for (const name of ['windows-xp', 'emuos-xp']) {
		const png = readPng(path.join(boot, name, name + '-remastered.png'));

		assert.deepEqual(png.pixel(840, 687).slice(0, 3), [0, 0, 0], name + ': inside the outline of the bar');
		assert.ok(png.pixel(840, 677)[0] > 120, name + ': the outline');
	}
});

test('the remastered cards of Windows 3.1 are the pixel cards, which are kept, drawn four times as large: the same things in the same places', () => {
	const boot = path.join(emuos, 'assets/images/themes/boot');

	// least: how much of the pixel card has the colour of the remastered one (the EmuOS card's logo and letters are drawn smooth where the pixel card has its few colours)
	for (const [folder, name, least] of [['windows-3', 'win31', 0.93], ['emuos-3', 'emuos-31', 0.9]]) {
		const pixel = readPng(path.join(boot, folder, name + '.png'));
		const big = readPng(path.join(boot, folder, name + '-remastered.png'));
		let same = 0;

		assert.deepEqual([big.width, big.height], [pixel.width * 4, pixel.height * 4], name);

		for (let y = 0; y < pixel.height; y++) {
			for (let x = 0; x < pixel.width; x++) {
				const [a, b] = [pixel.pixel(x, y), big.pixel(x * 4 + 2, y * 4 + 2)];

				if ((a[3] < 128 && b[3] < 128) || (a[3] >= 128 && b[3] >= 128 && Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 48)) {
					same++;
				}
			}
		}

		assert.ok(same / (pixel.width * pixel.height) >= least, `${name}: ${(100 * same / (pixel.width * pixel.height)).toFixed(1)} percent of the card is the same, at least ${100 * least}`);
	}

	// the EmuOS card at Christmas: the hat of the logo, which has room inside the card
	const red = (file) => {
		const png = readPng(path.join(boot, 'emuos-3', file));
		let count = 0;

		for (let y = 0; y < png.height; y++) {
			for (let x = 0; x < png.width; x++) {
				const [r, g, b, a] = png.pixel(x, y);

				count += a > 200 && r > 150 && g < 70 && b < 70 ? 1 : 0;
			}
		}

		return count;
	};

	assert.deepEqual([readPng(path.join(boot, 'emuos-3/emuos-31-remastered-xmas.png')).width, readPng(path.join(boot, 'emuos-3/emuos-31-remastered-xmas.png')).height], [1420, 1700]);
	// (the logo's own orange has a few pixels that count as red)
	const [plain, xmas] = [red('emuos-31-remastered.png'), red('emuos-31-remastered-xmas.png')];

	assert.ok(xmas - plain > 3000, `the hat: ${xmas} red pixels on the card with it, ${plain} on the plain one`);
});

test('the page script of index.html was found', () => {
	assert.ok(script, 'the script of index.html that starts the page');
});

// the blocks of the bars of the boot screens are whole dots of the screen, and a style sheet cannot ask how big a dot is: the page script tells it
test('boot: the page script gives the style sheets the size of one dot of the screen', () => {
	for (const [ratio, dot] of [[undefined, '1px'], [1, '1px'], [1.25, '0.8px'], [2, '0.5px']]) {
		assert.deepEqual(run({ theme: 'windows-xp' }, undefined, { ratio }).properties, [['--emuos-dot', dot]], String(ratio));
	}
});

// Look and feel mode is on by default: a visitor who never chose gets the boot screen with lookandfeel-on (the Windows art), and only what the menu item saves when it is switched
// off, a stored false, takes the class away.
test('boot class: the mode is on by default, so the boot screen gets lookandfeel-on, and a stored false is what takes the class away', () => {
	assert.equal(start({ theme: 'windows-95', lookandfeel: true }), 'emuos boot theme-windows-95 lookandfeel-on');
	assert.equal(start({ theme: 'windows-98', lookandfeel: true }), 'emuos boot theme-windows-98 lookandfeel-on');
	assert.equal(start({ theme: 'windows-me', lookandfeel: true }), 'emuos boot theme-windows-me lookandfeel-on');
	assert.equal(start({ theme: 'windows-95', lookandfeel: false }), 'emuos boot theme-windows-95');
	assert.equal(start({ theme: 'windows-98', lookandfeel: false }), 'emuos boot theme-windows-98');
	assert.equal(start({ theme: 'windows-98' }), 'emuos boot theme-windows-98 lookandfeel-on', 'a visitor who never chose');
});

test('boot class: only a stored false turns the mode off, as in the page: anything else that is stored, or not stored, is the default, on', () => {
	for (const value of [true, 'true', 'false', 1, 0, 'yes', 'no', null, [], {}]) {
		assert.equal(start({ theme: 'windows-95', lookandfeel: value }), 'emuos boot theme-windows-95 lookandfeel-on', JSON.stringify(value));
	}

	for (const raw of ['', 'not json', 'null', '[]', '"lookandfeel"', '42']) {
		assert.match(start(raw), /lookandfeel-on/, JSON.stringify(raw));
	}

	for (const storage of [false, 'throws']) {
		assert.match(run(undefined, undefined, { storage }).className, /lookandfeel-on/, 'a browser that keeps nothing: ' + storage);
	}
});

// The Christmas logo (Seasons.logo in seasons.js, tested day by day in seasons.test.mjs): the page script asks the same rule before the boot screen is drawn, with the date and with the
// season the visitor chose (the "season" key of the saved state), and puts the class emuos-xmas-logo on the html element, after the other classes. It also turns the icons of the page
// head into the Christmas ones.
test('boot class: from 20 December (19 in a leap year) to 31 December the html element has emuos-xmas-logo, on the days around them it has not', () => {
	for (const [now, xmas] of [['2026-12-19T12:00:00', false], ['2026-12-20T00:00:00', true], ['2026-12-31T23:59:00', true], ['2027-01-01T00:00:00', false], ['2028-12-18T12:00:00', false], ['2028-12-19T12:00:00', true], ['2026-06-15T12:00:00', false]]) {
		assert.equal(start({ theme: 'windows-98', lookandfeel: false }, undefined, { now }), 'emuos boot theme-windows-98' + (xmas ? ' emuos-xmas-logo' : ''), now);
	}

	assert.equal(start({ theme: 'windows-95', lookandfeel: true }, undefined, { now: '2026-12-24T12:00:00' }), 'emuos boot theme-windows-95 lookandfeel-on emuos-xmas-logo', 'after lookandfeel-on');
	assert.equal(start({ theme: 'windows-98' }, undefined, { now: '2026-12-24T12:00:00' }), 'emuos boot theme-windows-98 lookandfeel-on emuos-xmas-logo', 'with the mode on by default');
});

test('boot class: the season the visitor chose decides: Christmas shows the Christmas logo on any day, every other choice and Off the standard one, an unknown one leaves it to the date', () => {
	const summer = { now: '2026-06-15T12:00:00' };
	const winter = { now: '2026-12-25T12:00:00' };

	assert.equal(start({ theme: 'windows-98', lookandfeel: false, season: 'christmas' }, undefined, summer), 'emuos boot theme-windows-98 emuos-xmas-logo');

	for (const season of ['off', 'newyear', 'halloween', 'easter', 'valentines', 'april1st']) {
		assert.equal(start({ theme: 'windows-98', lookandfeel: false, season }, undefined, winter), 'emuos boot theme-windows-98', season + ' on Christmas Day');
	}

	assert.equal(start({ theme: 'windows-98', lookandfeel: false, season: 'bogus' }, undefined, winter), 'emuos boot theme-windows-98 emuos-xmas-logo');
	assert.equal(start({ theme: 'windows-98', lookandfeel: false, season: 'bogus' }, undefined, summer), 'emuos boot theme-windows-98');
});

test('boot class: a browser that keeps nothing, or keeps rubbish, leaves the Christmas logo to the date', () => {
	const winter = { now: '2026-12-25T12:00:00' };

	for (const storage of [false, 'throws']) {
		assert.equal(run(undefined, undefined, { ...winter, storage }).className, 'emuos boot theme-windows-me lookandfeel-on emuos-xmas-logo', String(storage));
		assert.equal(run(undefined, undefined, { storage }).className, 'emuos boot theme-windows-me lookandfeel-on', String(storage) + ' in June');
	}

	for (const raw of ['', 'not json', 'null', '[]', '42']) {
		assert.match(run(raw, undefined, winter).className, /emuos-xmas-logo$/, JSON.stringify(raw));
	}
});

test('page icons: in the Christmas season the .ico and the SVG icon of the page head are the Christmas ones, the touch icon stays, and $sys.setLogo turns them back', () => {
	const standard = [[null, 'favicon.ico'], ['image/x-icon', 'favicon.ico'], ['image/svg+xml', 'assets/images/logos/emupedia/emupedia-logo.svg'], [null, 'assets/images/logos/emupedia/emupedia-logo-58.png']];
	const christmas = [[null, 'favicon-xmas.ico'], ['image/x-icon', 'favicon-xmas.ico'], ['image/svg+xml', 'assets/images/logos/emupedia/emupedia-logo-xmas.svg'], [null, 'assets/images/logos/emupedia/emupedia-logo-58.png']];

	assert.deepEqual(run({ theme: 'windows-98' }, undefined, { now: '2026-06-15T12:00:00' }).icons, standard);
	assert.deepEqual(run({ theme: 'windows-98' }, undefined, { now: '2026-01-01T12:00:00' }).icons, standard, '1 January');

	const result = run({ theme: 'windows-98' }, undefined, { now: '2026-12-24T12:00:00' });

	assert.deepEqual(result.icons, christmas);
	assert.equal(typeof result.sys.setLogo, 'function', '$sys.setLogo, which EmuOS calls when the season is changed from the menu');
	result.sys.setLogo(false);
	assert.deepEqual(result.links.map((link) => [link.type, link.href]), standard, '$sys.setLogo(false) turns the icons back');
	result.sys.setLogo(true);
	assert.deepEqual(result.links.map((link) => [link.type, link.href]), christmas, '$sys.setLogo(true) makes them the Christmas ones');
	assert.deepEqual(run({ theme: 'windows-98', season: 'off' }, undefined, { now: '2026-12-24T12:00:00' }).icons, standard, 'Off');
});

test('saved theme: a visitor with a theme boots it, at once, and nothing is written', () => {
	for (const theme of ['windows-95', 'windows-98', 'windows-me', 'windows-2000', 'windows-xp', 'windows-vista', 'windows-7', 'windows-3', 'basic']) {
		const result = run({ theme });

		assert.deepEqual(result.classes, ['emuos boot theme-' + theme + ' lookandfeel-on', 'emuos post'], theme + ': the POST class, then the boot class (the mode is on by default), without the POST screens');
		assert.equal(result.scripts, 1, theme + ': the system is loaded');
		assert.deepEqual(result.written, [], theme + ': the saved state is left alone');
	}
});

test('default theme: a visitor with no saved theme gets Windows Me, with no chooser in between', () => {
	for (const stored of [undefined, {}, { theme: '' }, { theme: null }, { theme: 5 }, { lookandfeel: false }, 'not json', 'null', '[]', '42']) {
		const result = run(stored);

		assert.equal(result.className, 'emuos boot theme-windows-me' + (stored && stored.lookandfeel === false ? '' : ' lookandfeel-on'), JSON.stringify(stored));
		assert.ok(result.classes.every((value) => !/startup/.test(value)), JSON.stringify(stored) + ': no chooser: ' + result.classes.join(' | '));
		assert.equal(result.scripts, 1, JSON.stringify(stored) + ': the system is loaded');
	}
});

test('default theme: it is saved like a choice, next to what the browser keeps already', () => {
	assert.deepEqual(run(undefined).written, [{ theme: 'windows-me' }]);
	assert.deepEqual(run({ lookandfeel: true, lookandfeelYear: 1998 }).written, [{ lookandfeel: true, lookandfeelYear: 1998, theme: 'windows-me' }]);
	assert.deepEqual(run({ theme: '', uid: 'x' }).written, [{ theme: 'windows-me', uid: 'x' }]);
	assert.equal(start({ lookandfeel: true }), 'emuos boot theme-windows-me lookandfeel-on', 'a visitor with the mode on and no theme boots Windows Me with the Windows logo');
	assert.deepEqual(run('not json').written, [{ theme: 'windows-me' }], 'unreadable saved state is replaced');
});

test('default theme: it is the first start, with the POST screen, and a sound the browser may refuse does not stop it', async () => {
	const result = run(undefined);

	assert.equal(result.classes.at(-1), 'emuos post', 'the POST screen first');
	assert.equal(result.classes[0], 'emuos boot theme-windows-me lookandfeel-on', 'then the boot of the theme');

	let unhandled = null;
	const note = (reason) => { unhandled = reason; };

	process.once('unhandledRejection', note);

	const refused = run(undefined, undefined, { sound: () => Promise.reject(new Error('NotAllowedError')) });

	await new Promise((resolve) => setImmediate(resolve));
	process.off('unhandledRejection', note);
	assert.equal(refused.className, 'emuos boot theme-windows-me lookandfeel-on', 'it boots without the sound');
	assert.equal(unhandled, null, 'the refusal is handled');
	assert.equal(run(undefined, undefined, { sound: () => { throw new Error('no audio'); } }).className, 'emuos boot theme-windows-me lookandfeel-on', 'also when play() throws');
});

test('default theme: a browser that keeps nothing still boots Windows Me', () => {
	for (const storage of [false, 'throws']) {
		const result = run(undefined, undefined, { storage });

		assert.equal(result.className, 'emuos boot theme-windows-me lookandfeel-on', String(storage));
		assert.equal(result.scripts, 1, String(storage));
		assert.deepEqual(result.written, [], String(storage));
	}
});

test('boot class: $sys.setTheme boots the theme it is given with the mode the browser keeps, and saves it', () => {
	assert.equal(start({ lookandfeel: true }, 'windows-98'), 'emuos boot theme-windows-98 lookandfeel-on');
	assert.equal(start({ lookandfeel: false }, 'windows-98'), 'emuos boot theme-windows-98');
	assert.deepEqual(run({ theme: 'windows-me' }, 'windows-98').written, [{ theme: 'windows-98' }]);
});

test('POST screen: the last line says which system starts, Windows with Look and feel mode on (the default) and EmuOS when it was switched off', () => {
	// a first start: no saved theme, so the screens run; the mode is read from what the browser keeps
	for (const stored of [{ lookandfeel: false }]) {
		const screen = run(stored).screen;

		assert.match(screen, /Starting EmuOS\.\.\./, JSON.stringify(stored) + ': EmuOS starts');
		assert.doesNotMatch(screen, /Windows/, JSON.stringify(stored) + ': no Windows on the screen');
	}

	for (const stored of [undefined, {}, { lookandfeel: true }, { lookandfeel: 'true' }, { lookandfeel: 1 }, 'not json']) {
		const screen = run(stored).screen;

		assert.match(screen, /Starting Windows\.\.\./, JSON.stringify(stored) + ': Windows starts');
		assert.doesNotMatch(screen, /EmuOS/, JSON.stringify(stored) + ': no EmuOS on the screen');
	}
});

test('the page has no theme chooser any more', () => {
	assert.doesNotMatch(html, /Choose theme|emuos-startup|emuos-theme|class="emuos startup|showChooser/);
	assert.ok(!/<img\b(?![^>]*\bsrc="[^"]+")/.test(html), 'every <img> has a src');
});

test('every picture the boot screens, the wallpapers, the Start button and the Start menu name is a file', () => {
	const files = [];
	const addCss = (text, base) => { for (const match of text.matchAll(/url\(\s*['"]?([^'")]+?)['"]?\s*\)/g)) { if (/images\/themes\//.test(match[1])) { files.push([path.resolve(base, match[1]), match[1]]); } } };

	addCss(html, emuos);

	for (const theme of ['windows-3', 'windows-95', 'windows-98', 'windows-me', 'windows-2000', 'windows-xp', 'windows-vista', 'windows-7']) {
		for (const name of ['desktop.css', 'taskbar.css']) {
			// the page draws them only when it names them
			assert.ok(html.includes('assets/styles/css/themes/' + theme + '/' + name), theme + '/' + name + ' is linked');

			const css = path.join(emuos, 'assets/styles/css/themes', theme, name);

			addCss(fs.readFileSync(css, 'utf8'), path.dirname(css));
		}
	}

	const startMenu = path.join(emuos, 'assets/styles/css/themes/basic/start-menu.css');

	addCss(fs.readFileSync(startMenu, 'utf8'), path.dirname(startMenu));

	assert.ok(files.length > 25, 'found ' + files.length + ' pictures');

	const missing = files.filter(([file]) => !fs.existsSync(file)).map(([, name]) => name);

	assert.deepEqual(missing, []);
});

// The EmuOS Windows 3.1 boot card stands in for an 8-colour picture of 1992: pixelated, a few colours, edges that are there or not (no anti-aliasing, no soft
// shadows, no half-transparent pixels). Only that card is pixelated: the other EmuOS pictures (Start button, Start menu banners, wallpaper logo) are smooth. The
// card is read here and its colours are counted.
// A picture does not change while the tests run and several tests read the same one (the 1024 px logo three times), so it is read once. The colours and the half-transparent pixels
// take a pass over every pixel and only three tests ask for them: they are worked out when asked for.
const pngs = new Map();
const readPng = (file) => {
	if (pngs.has(file)) {
		return pngs.get(file);
	}

	const buffer = fs.readFileSync(file);
	const chunks = {};
	let width = 0;
	let height = 0;
	let depth = 0;
	let type = 0;
	const data = [];

	for (let at = 8; at < buffer.length;) {
		const length = buffer.readUInt32BE(at);
		const name = buffer.toString('latin1', at + 4, at + 8);
		const body = buffer.subarray(at + 8, at + 8 + length);

		if (name === 'IHDR') {
			width = body.readUInt32BE(0);
			height = body.readUInt32BE(4);
			depth = body[8];
			type = body[9];
		} else if (name === 'IDAT') {
			data.push(body);
		} else {
			chunks[name] = body;
		}

		at += 12 + length;
	}

	const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
	const bits = channels * depth;
	const stride = Math.ceil(width * bits / 8);
	const bpp = Math.max(1, bits / 8);
	const raw = zlib.inflateSync(Buffer.concat(data));
	// every row, unfiltered, one after the other in one array (the filter of a row is the same for all its bytes: the work is chosen once per row, not once per byte)
	const image = new Uint8Array(stride * height);

	for (let y = 0; y < height; y++) {
		const filter = raw[y * (stride + 1)];
		const from = y * (stride + 1) + 1;
		const row = y * stride;
		const above = row - stride;

		for (let i = 0; i < stride; i++) {
			const x = raw[from + i];
			const a = i >= bpp ? image[row + i - bpp] : 0;
			const b = y > 0 ? image[above + i] : 0;
			let add = 0;

			if (filter === 1) {
				add = a;
			} else if (filter === 2) {
				add = b;
			} else if (filter === 3) {
				add = (a + b) >> 1;
			} else if (filter === 4) {
				const c = y > 0 && i >= bpp ? image[above + i - bpp] : 0;
				const pa = Math.abs(b - c);
				const pb = Math.abs(a - c);
				const pc = Math.abs(a + b - 2 * c);

				add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
			}

			image[row + i] = (x + add) & 255;
		}
	}

	const rows = [];

	for (let y = 0; y < height; y++) {
		rows.push(image.subarray(y * stride, (y + 1) * stride));
	}

	const pixel = (x, y) => {
		const row = rows[y];

		if (type === 3) {
			const index = depth === 8 ? row[x] : (row[Math.floor(x * depth / 8)] >> (8 - depth - (x * depth) % 8)) & ((1 << depth) - 1);
			const alpha = chunks.tRNS && index < chunks.tRNS.length ? chunks.tRNS[index] : 255;

			return [chunks.PLTE[index * 3], chunks.PLTE[index * 3 + 1], chunks.PLTE[index * 3 + 2], alpha];
		}

		return type === 6 ? [row[x * 4], row[x * 4 + 1], row[x * 4 + 2], row[x * 4 + 3]] : [row[x * 3], row[x * 3 + 1], row[x * 3 + 2], 255];
	};
	let scanned = null;
	const scan = () => {
		if (!scanned) {
			const colors = new Set();
			const partial = [];

			for (let y = 0; y < height; y++) {
				for (let x = 0; x < width; x++) {
					const [r, g, b, a] = pixel(x, y);

					if (a === 0) {
						continue;
					}

					colors.add((r << 16 | g << 8 | b).toString(16).padStart(6, '0'));

					if (a < 255 && partial.length < 3) {
						partial.push([x, y, a]);
					}
				}
			}

			scanned = { colors: [...colors], partial };
		}

		return scanned;
	};
	const png = { width, height, pixel, get colors() { return scan().colors; }, get partial() { return scan().partial; } };

	pngs.set(file, png);

	return png;
};

test('the EmuOS Windows 3.1 card keeps the pixelated look of the original: few colours, no half-transparent pixels', () => {
	const themes = path.join(emuos, 'assets/images/themes');
	const file = 'boot/emuos-3/emuos-31.png';
	const png = readPng(path.join(themes, file));

	assert.ok(png.colors.length <= 16, file + ' has ' + png.colors.length + ' colours, at most 16: ' + png.colors.join(' '));
	assert.deepEqual(png.partial, [], file + ' has half-transparent pixels (anti-aliasing)');

	// the original card is the model: 8 colours, and the EmuOS one is within a few of that
	assert.equal(readPng(path.join(themes, 'boot/windows-3/win31.png')).colors.length, 8, 'win31.png: the model');
});

test('the EmuOS Windows 3.1 card has the size of the original and four cut corners, as the original is a little rounded', () => {
	const card = readPng(path.join(emuos, 'assets/images/themes/boot/emuos-3/emuos-31.png'));
	const original = readPng(path.join(emuos, 'assets/images/themes/boot/windows-3/win31.png'));

	assert.deepEqual([card.width, card.height], [original.width, original.height]);

	for (const [x, y] of [[0, 0], [card.width - 1, 0], [0, card.height - 1], [card.width - 1, card.height - 1]]) {
		assert.equal(card.pixel(x, y)[3], 0, `the corner ${x},${y} is cut`);
	}

	for (const [x, y] of [[3, 0], [0, 3], [card.width - 4, 0], [card.width - 1, 3], [3, card.height - 1], [0, card.height - 4], [card.width - 4, card.height - 1], [card.width - 1, card.height - 4], [177, 200]]) {
		assert.equal(card.pixel(x, y)[3], 255, `the pixel ${x},${y} is there`);
	}
});

test('the Emupedia logo on the EmuOS cards of Windows 3.1 is nearly as large as the flag on Windows\'s card: pixel and remastered, plain and at Christmas', () => {
	const boot = path.join(emuos, 'assets/images/themes/boot');
	// the box, in pixels of the pixel card, of the pixels that match inside the groove of the frame, above the row `end`
	const box = (file, scale, match, end = 225) => {
		const png = readPng(path.join(boot, file));
		let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];

		for (let y = 14 * scale; y < end * scale; y++) {
			for (let x = 14 * scale; x < 341 * scale; x++) {
				const [r, g, b, a] = png.pixel(x, y);

				if (a > 200 && match(r, g, b)) {
					[left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x + 1), Math.max(bottom, y + 1)];
				}
			}
		}

		return { left: left / scale, top: top / scale, right: right / scale, bottom: bottom / scale, width: (right - left) / scale, height: (bottom - top) / scale };
	};
	// the flag: its black and its four colours, above "Microsoft" (row 207)
	const flag = box('windows-3/win31.png', 1, (r, g, b) => [r, g, b].every((c) => c === 0 || c === 255 || c === 128), 205);
	const orange = (r, g, b) => r > 200 && b < 140;

	assert.ok(flag.width > 200 && flag.height > 150, `the flag is ${flag.width} x ${flag.height}`);

	for (const [name, scale] of [['emuos-31', 1], ['emuos-31-remastered', 4]]) {
		const plain = box(`emuos-3/${name}.png`, scale, orange);
		const xmas = box(`emuos-3/${name}-xmas.png`, scale, orange);

		assert.ok(plain.width >= 0.8 * flag.width && plain.width <= flag.width, `${name}: the logo is ${plain.width} px wide, the flag ${flag.width}`);
		assert.ok(plain.height >= 0.9 * flag.height && plain.height <= flag.height, `${name}: the logo is ${plain.height} px high, the flag ${flag.height}`);
		// the hat covers the top of the gear; the rest of it is where the plain one is
		assert.ok([xmas.left - plain.left, xmas.right - plain.right, xmas.bottom - plain.bottom].every((off) => Math.abs(off) <= 1), `${name}-xmas: the gear is at ${JSON.stringify(xmas)}, the plain one at ${JSON.stringify(plain)}`);
	}
});

test('the logo and the texts of the EmuOS Windows 3.1 card are centred on the card, the way a person sees them', () => {
	const card = readPng(path.join(emuos, 'assets/images/themes/boot/emuos-3/emuos-31.png'));
	const centre = (card.width - 1) / 2;
	// the ink of a thing is the pixels of its colour inside the groove of the frame (x 14..340), between two rows; the shadows are another colour and are left out
	const ink = (match, y0, y1) => {
		let left = Infinity;
		let right = -Infinity;

		for (let y = y0; y < y1; y++) {
			for (let x = 14; x < 341; x++) {
				const [r, g, b, a] = card.pixel(x, y);

				if (a && match(r, g, b)) {
					left = Math.min(left, x);
					right = Math.max(right, x);
				}
			}
		}

		return { left, right, middle: (left + right) / 2 };
	};
	const orange = (r, g, b) => r > 200 && b < 140;
	const black = (r, g, b) => r === 0 && g === 0 && b === 0;
	const things = { logo: ink(orange, 14, 230), 'EMUPEDIA': ink(black, 232, 278), 'EMUOS': ink(black, 280, 336), 'Version 3.1': ink(black, 345, 400) };

	for (const [name, box] of Object.entries(things)) {
		assert.ok(Number.isFinite(box.middle), name + ' was found');
		assert.ok(Math.abs(box.middle - centre) <= 1.5, `${name} is centred on x = ${centre}, its ink is ${box.left}..${box.right}`);
	}

	assert.ok(Math.abs(things.EMUPEDIA.right - things.EMUPEDIA.left - (things.EMUOS.right - things.EMUOS.left)) <= 3, 'both words have the same width');
	assert.ok(things.logo.left > 40 && things.logo.right < card.width - 40, 'the logo keeps away from the sides');
});

// The Start menu banners: 21x105, white text from the bottom up, rows 0 to 99, like the banner of Windows 98 that the project had. The three EmuOS ones and the three
// Windows ones are the same size and fill the same rows, so that the menu looks the same with the mode on and off.
test('the six Start menu banners are 21x105 pictures of white text that fills the rows of the Windows 98 banner', () => {
	const themes = path.join(emuos, 'assets/images/themes');
	const rows = (png, white) => {
		let first = Infinity;
		let last = -Infinity;

		for (let y = 0; y < png.height; y++) {
			for (let x = 0; x < png.width; x++) {
				const [r, g, b, a] = png.pixel(x, y);

				if (a > 64) {
					if (white) {
						assert.ok(r > 200 && g > 200 && b > 200, `white ink, found ${r},${g},${b} at ${x},${y}`);
					}

					first = Math.min(first, y);
					last = Math.max(last, y);
				}
			}
		}

		return [first, last];
	};
	const model = rows(readPng(path.join(themes, 'windows-98/win98start.png')));

	for (const file of ['windows-95/win95start.png', 'windows-98/win98start.png', 'windows-me/winmestart.png', 'emuos/start-95.png', 'emuos/start-98.png', 'emuos/start-me.png']) {
		const png = readPng(path.join(themes, file));
		const [first, last] = rows(png, file !== 'windows-98/win98start.png');

		assert.deepEqual([png.width, png.height], [21, 105], file + ': size');

		if (file.startsWith('windows-')) {
			assert.ok(Math.abs(first - model[0]) <= 4 && Math.abs(last - model[1]) <= 3, `${file}: the ink fills rows ${first}..${last}, the model ${model.join('..')}`);
		} else {
			assert.ok(first >= model[0] && last <= model[1], `${file}: the ink fills rows ${first}..${last}, inside ${model.join('..')}`);
		}
	}
});

// The EmuOS Windows 98 wallpaper is the size of the Windows one, and its logotype (black, in the lower right, like the Windows 98 logotype) lies on a bright ground, or it
// could not be read.
test('the EmuOS Windows 98 wallpaper has the size of the original and a bright ground under its black logotype', () => {
	const folder = path.join(emuos, 'assets/images/themes/wallpapers/windows-98');
	const wall = readPng(path.join(folder, 'emuos-98-remastered-1920x1080.png'));
	const original = readPng(path.join(folder, 'windows-98-remastered-1920x1080.png'));
	const luminance = (x, y) => { const [r, g, b] = wall.pixel(x, y); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

	assert.deepEqual([wall.width, wall.height], [original.width, original.height]);

	// samples of the box of the logotype: the black letters, and the ground between and around them (edges of letters are in between)
	let dark = 0;
	let ground = 0;
	let sum = 0;
	let low = 0;

	for (let y = 810; y <= 990; y += 6) {
		for (let x = 1100; x <= 1820; x += 6) {
			const light = luminance(x, y);

			if (light < 40) {
				dark++;
			} else {
				ground++;
				sum += light;

				if (light < 90) {
					low++;
				}
			}
		}
	}

	assert.ok(dark > 300, 'the logotype is there: ' + dark + ' black samples');
	assert.ok(sum / ground >= 120, 'the ground of the logotype is bright, its mean is ' + Math.round(sum / ground));
	assert.ok(low / ground <= 0.12, 'little of the ground is dark: ' + Math.round(100 * low / ground) + '%');
});

// The Christmas twin of that wallpaper is the same picture with the Santa hat on the 98 of the logotype, as the owner drew it on the Windows 98 wallpaper: sharp (the panes are the plain logo,
// not the logo with a hat blurred), over the top of the digits, its pompom past the 8.
test('the Christmas twin of the EmuOS Windows 98 wallpaper is the plain picture with the hat on the 98, and nothing else changed', () => {
	const folder = path.join(emuos, 'assets/images/themes/wallpapers/windows-98');
	const [plain, twin] = [readPng(path.join(folder, 'emuos-98-remastered-1920x1080.png')), readPng(path.join(folder, 'emuos-98-remastered-xmas-1920x1080.png'))];
	const box = [1620, 710, 1900, 920];
	let [inside, outside, red, lowest] = [0, 0, 0, 0];

	assert.deepEqual([twin.width, twin.height], [plain.width, plain.height]);

	for (let y = 0; y < plain.height; y++) {
		for (let x = 0; x < plain.width; x++) {
			const [p, q] = [plain.pixel(x, y), twin.pixel(x, y)];
			const inBox = x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3];

			if (p.join() !== q.join()) {
				if (inBox) {
					inside++;
					lowest = Math.max(lowest, y);
				} else {
					outside++;
				}
			}

			if (inBox && q[0] > 150 && q[1] < 70 && q[2] < 80 && q[3] > 200) {
				red++;
			}
		}
	}

	assert.equal(outside, 0, `${outside} pixels differ from the plain wallpaper outside the box of the hat ${box.join(', ')}: the panes are the plain logo`);
	assert.ok(inside > 15000, `${inside} pixels differ inside the box, the hat is missing`);
	assert.ok(red >= 5000, `${red} red pixels in the box, the hat has at least 5000`);
	// the digits are at x 1656..1814 and from y 872: the fur lies on them (the hat is placed on them as it is on the 98 of the Windows wallpaper)
	assert.ok(lowest >= 872 && lowest <= 905, `the hat reaches down to y = ${lowest}, it sits on the top of the 98 (y = 872)`);
});

// The logo on the bricks of the EmuOS Windows 3.1 wallpaper is shown at its own size in the middle. The Christmas one has the gear of the plain one, as big and in the same place, with the hat over it:
// it is 13 rows higher over and under the picture (the hat rises 10 px over the plain logo's frame), so that centred it stands where the plain one stands.
test('the Christmas logo of the EmuOS Windows 3.1 wallpaper is the plain logo with the hat: the gear as big and in the same place', () => {
	const folder = path.join(emuos, 'assets/images/themes/wallpapers/windows-3x');
	const [plain, twin] = [readPng(path.join(folder, 'emuos-logo.png')), readPng(path.join(folder, 'emuos-logo-xmas.png'))];
	const rows = (twin.height - plain.height) / 2;
	const box = [130, 5, 370, 175];
	const seen = (c, k) => c[k] * c[3] / 255;
	let [inside, outside, red] = [0, 0, 0];

	assert.equal(twin.width, plain.width);
	assert.ok(Number.isInteger(rows) && rows >= 11, `${rows} rows more over and under the picture`);

	for (let y = 0; y < twin.height; y++) {
		for (let x = 0; x < twin.width; x++) {
			const q = twin.pixel(x, y);
			const p = y - rows >= 0 && y - rows < plain.height ? plain.pixel(x, y - rows) : [0, 0, 0, 0];
			const inBox = x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3];

			if (Math.abs(seen(p, 0) - seen(q, 0)) + Math.abs(seen(p, 1) - seen(q, 1)) + Math.abs(seen(p, 2) - seen(q, 2)) + Math.abs(p[3] - q[3]) > 24) {
				if (inBox) {
					inside++;
				} else {
					outside++;
				}
			}

			if (inBox && q[3] > 200 && q[0] > 150 && q[1] < 70 && q[2] < 70) {
				red++;
			}
		}
	}

	// shown at the scale of the plain logo: the plain one is a percent of the desktop high (themes/windows-3/desktop.css), the Christmas one that percent times its height over the plain height
	const sizeIn = (file, pattern) => pattern.exec(fs.readFileSync(path.join(emuos, file), 'utf8'));
	const plainRule = sizeIn('assets/styles/css/themes/windows-3/desktop.css', /emuos-logo\.png\)[^}]*background-size: auto ([0-9.]+)%, auto;/);
	const twinRule = sizeIn('assets/styles/css/themes/seasonal/xmas/logo.css', /emuos-logo-xmas\.png\)[^}]*background-size: auto ([0-9.]+)%, auto;/);

	assert.ok(plainRule && twinRule, 'the rules that size the logo on the wallpaper');
	assert.ok(Math.abs(Number(twinRule[1]) - Number(plainRule[1]) * twin.height / plain.height) < 0.06, `the Christmas logo is shown ${twinRule[1]}% high, the plain one ${plainRule[1]}%: it should be ${(Number(plainRule[1]) * twin.height / plain.height).toFixed(2)}%`);
	assert.equal(outside, 0, `${outside} pixels differ from the plain logo (moved down by ${rows} rows) outside the box of the hat ${box.join(', ')}: the gear is the plain one`);
	assert.ok(inside > 8000, `${inside} pixels differ inside the box, the hat is missing`);
	assert.ok(red >= 4500, `${red} red pixels in the box, the hat has at least 4500`);
});

// The Christmas card is the plain card with the hat over its logo: the gear is the plain card's (its size, its place and every one of its colours, which the hat's own colours must not take
// from it), the hat reaches a few rows above the logo.
test('the Christmas twin of the EmuOS Windows 3.1 card has the gear of the plain card, with all its colours, and the hat over it', () => {
	const folder = path.join(emuos, 'assets/images/themes/boot/emuos-3');
	const [plain, twin] = [readPng(path.join(folder, 'emuos-31.png')), readPng(path.join(folder, 'emuos-31-xmas.png'))];
	const box = [150, 40, 260, 120];
	const orange = (c) => c[3] > 0 && c[0] > 200 && c[2] < 140;
	// the orange and yellow of the gear in the logo's part of the card (inside the groove of the frame, above the words)
	const colours = (png) => {
		const found = new Set();

		for (let y = 14; y < 215; y++) {
			for (let x = 14; x < 341; x++) {
				if (orange(png.pixel(x, y))) {
					found.add(png.pixel(x, y).join());
				}
			}
		}

		return found;
	};
	let [inside, outside, red] = [0, 0, 0];

	assert.deepEqual([twin.width, twin.height], [plain.width, plain.height]);

	for (let y = 0; y < plain.height; y++) {
		for (let x = 0; x < plain.width; x++) {
			const [p, q] = [plain.pixel(x, y), twin.pixel(x, y)];
			const inBox = x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3];

			if (p.join() !== q.join()) {
				if (inBox) {
					inside++;
				} else {
					outside++;
				}
			}

			if (inBox && q[0] > 170 && q[0] < 230 && q[1] < 60 && q[2] < 60) {
				red++;
			}
		}
	}

	assert.equal(outside, 0, `${outside} pixels differ from the plain card outside the box of the hat ${box.join(', ')}: the gear, the words and the frame are the plain card's`);
	assert.ok(inside > 1500, `${inside} pixels differ inside the box, the hat is missing`);
	assert.ok(red >= 800, `${red} red pixels of the cap in the box, the hat has at least 800`);

	const [gear, gearInTwin] = [colours(plain), colours(twin)];

	assert.ok(gear.size >= 7, `the plain gear has ${gear.size} colours`);

	for (const colour of gear) {
		assert.ok(gearInTwin.has(colour), `the colour ${colour} of the plain gear is in the Christmas card: the hat's colours did not take it`);
	}
});

// The pictures that show the Emupedia logo use the one of 2025 (flat bevelled gears in orange and yellow, no outline), not the old one (a sun with a thick black outline
// and an upside-down e). The old logo is told by its black outline: in the place of the logo of each picture there is no dark pixel, and there is a lot of orange and
// yellow. The boxes are where the old logo was and the new one is (the words of the pictures lie outside them).
const logoIn = (file, box) => {
	const png = readPng(path.join(emuos, 'assets/images', file));
	let dark = 0;
	let warm = 0;

	for (let y = box[1]; y <= box[3]; y++) {
		for (let x = box[0]; x <= box[2]; x++) {
			const [r, g, b, a] = png.pixel(x, y);

			if (a > 200 && r < 90 && g < 90 && b < 90) {
				dark++;
			}

			// orange and yellow: red high, green in the middle, no blue
			if (a > 200 && r > 230 && g > 120 && g < 235 && b < 90) {
				warm++;
			}
		}
	}

	return { png, dark, warm };
};

test('the boot screens, the Windows Me wallpaper and the Emupedia icons show the logo drawn from the SVG, not the old one', () => {
	const pictures = [
		// the boot overlays: the logo lies over the clouds, above the words
		['themes/boot/emuos-95/emuos-95-transparent.png', [600, 230, 1080, 670], 20000],
		['themes/boot/emuos-98/emuos-98-transparent.png', [600, 230, 1080, 670], 20000],
		// inside the white of the frame
		['themes/boot/emuos-me/emuos-me-transparent.png', [780, 180, 1090, 500], 12000],
		// inside the white of the green frame in the lower right corner
		['themes/wallpapers/windows-me/emuos-me-remastered-1920x1080.png', [1415, 770, 1570, 925], 4000],
		// the icon of the About dialog, and the TV: the logo on its screen (the black and the dark blue edges of the screen lie outside the box)
		// (the logo drawn from the SVG is 39 px wide here, with the darker bevel lines of the drawing: 274 of its pixels are as bright and as orange as this counts; the old logo gave 300 and more)
		['icons/desktop/emupedia.png', [0, 0, 255, 255], 8000],
		['icons/desktop/emupedia-tv.png', [70, 82, 113, 119], 200]
	];

	for (const [file, box, warmMin] of pictures) {
		const { dark, warm } = logoIn(file, box);

		assert.equal(dark, 0, `${file}: ${dark} dark pixels in ${box.join(',')}, the outline of the old logo`);
		assert.ok(warm >= warmMin, `${file}: only ${warm} orange and yellow pixels in ${box.join(',')}, at least ${warmMin} are the new logo`);
	}
});

// The new logo sits where the old one sat. The old logo was tilted, so its middle of the box is not the middle of its gear; the place of a logo is told by the centre of
// mass of its orange and yellow pixels (all three spikes are alike, so it is the middle of the gear). The old centres were measured on the pictures before they were
// replaced: 95 and 98 boot overlays (889, 489), Windows Me boot overlay (963, 347), the frame of the Windows Me wallpaper (1502, 857). The new logo is turned like the old
// one (the next test), which is what lets it fit the small frames of the Me pictures (upright it had to be smaller there, or a few pixels off).
const warmCentre = (file, box) => {
	const png = readPng(path.join(emuos, 'assets/images', file));
	let count = 0;
	let sx = 0;
	let sy = 0;

	for (let y = box[1]; y <= box[3]; y++) {
		for (let x = box[0]; x <= box[2]; x++) {
			const [r, g, b, a] = png.pixel(x, y);

			if (a > 200 && r > 200 && g > 80 && b < 110 && r - b > 120) {
				count++;
				sx += x;
				sy += y;
			}
		}
	}

	return [sx / count, sy / count];
};

test('the 2025 logo sits where the old one sat on the boot screens and the Windows Me wallpaper', () => {
	const pictures = [
		['themes/boot/emuos-95/emuos-95-transparent.png', [400, 100, 1300, 800], [889, 489], 3],
		['themes/boot/emuos-98/emuos-98-transparent.png', [400, 100, 1300, 800], [889, 489], 3],
		// the inside of the frame
		['themes/boot/emuos-me/emuos-me-transparent.png', [756, 166, 1099, 555], [963, 347], 3],
		['themes/wallpapers/windows-me/emuos-me-remastered-1920x1080.png', [1408, 768, 1567, 950], [1502, 857], 3]
	];

	for (const [file, box, old, within] of pictures) {
		const [x, y] = warmCentre(file, box);
		const off = Math.hypot(x - old[0], y - old[1]);

		assert.ok(off <= within, `${file}: the logo's centre is (${x.toFixed(0)}, ${y.toFixed(0)}), ${off.toFixed(0)} px from (${old.join(', ')}) where the old logo's was, at most ${within}`);
	}
});

// The new logo is tilted like the old one. The old logo was turned clockwise on the boot screens (95, 98, Me: 23 degrees) and on the wallpaper (15 degrees); the new
// logo is made upright, with a spike up and two down. The turn of a logo is told by the three spikes: the farthest orange or yellow pixel from the centre of mass, in each
// of three windows of 80 degrees around up, lower left and lower right, gives how far the logo is turned from upright (the tips of the upright new logo are 0, +4 and
// -6 degrees off, 0 on average; the old logos were measured on the pictures before they were replaced).
const tiltOf = (file, box) => {
	const png = readPng(path.join(emuos, 'assets/images', file));
	const points = [];
	let sx = 0;
	let sy = 0;

	for (let y = box[1]; y <= box[3]; y++) {
		for (let x = box[0]; x <= box[2]; x++) {
			const [r, g, b, a] = png.pixel(x, y);

			if (a > 200 && r > 200 && g > 80 && b < 110 && r - b > 120) {
				points.push([x, y]);
				sx += x;
				sy += y;
			}
		}
	}

	const reach = new Float64Array(360);

	for (const [x, y] of points) {
		const dx = x - sx / points.length;
		const dy = sy / points.length - y;
		const bin = Math.floor((Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360);

		reach[bin] = Math.max(reach[bin], Math.hypot(dx, dy));
	}

	// degrees counter-clockwise from the right, y up: the spikes of an upright logo point to 90, 210 and 330
	const offsets = [90, 210, 330].map((ideal) => {
		let best = -40;

		for (let d = -40; d <= 40; d++) {
			if (reach[(ideal + d + 360) % 360] > reach[(ideal + best + 360) % 360]) {
				best = d;
			}
		}

		return best;
	});

	return offsets.reduce((sum, d) => sum + d, 0) / 3;
};

test('the 2025 logo is turned like the old one on the boot screens and the Windows Me wallpaper', () => {
	const pictures = [
		['themes/boot/emuos-95/emuos-95-transparent.png', [400, 100, 1300, 800], -23.3],
		['themes/boot/emuos-98/emuos-98-transparent.png', [400, 100, 1300, 800], -23.3],
		['themes/boot/emuos-me/emuos-me-transparent.png', [756, 166, 1099, 555], -23.3],
		['themes/wallpapers/windows-me/emuos-me-remastered-1920x1080.png', [1408, 768, 1567, 950], -15.3]
	];

	for (const [file, box, old] of pictures) {
		const tilt = tiltOf(file, box);

		// negative is clockwise
		assert.ok(Math.abs(tilt - old) <= 3, `${file}: the logo is turned ${(-tilt).toFixed(1)} degrees clockwise, the old logo was turned ${-old}`);
	}
});

// The frame and the panes of the Windows Me overlay were cut out of white: a line of near-white pixels, one pixel wide and opaque (232, 243, 230), was left along their edges,
// next to the clear area, and on a dark background it shows as a thin white outline (1007 of them). The overlay is softened (soften() in png-tools.mjs, called by
// make-emuos-boot-art.mjs), so no near-white pixel may touch a clear one. Only the Me overlay is looked at: the lettering of the 95 screen and the glow of the 98 screen are
// white on purpose.
test('the Windows Me boot overlay has no white fringe along the edges of the frame and the panes', () => {
	const png = readPng(path.join(emuos, 'assets/images/themes/boot/emuos-me/emuos-me-transparent.png'));
	const fringe = [];

	for (let y = 1; y < png.height - 1; y++) {
		for (let x = 1; x < png.width - 1; x++) {
			const [r, g, b, a] = png.pixel(x, y);

			if (a > 0 && r > 225 && g > 225 && b > 225 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => png.pixel(x + dx, y + dy)[3] < 128)) {
				fringe.push(x + ',' + y);
			}
		}
	}

	assert.equal(fringe.length, 0, `${fringe.length} near-white pixels touch the clear area of emuos-me-transparent.png, the first at ${fringe.slice(0, 3).join(' ')}`);
});

// Those edge pixels were not just contamination, they were the anti-aliasing: the frame was drawn smooth against white, then cut out, so its edge is a band of pixels that are
// a mix of the frame colour and white, all of them opaque. Defringing that to the colour next to it (layer.matting.defringe, tried first) leaves a hard stair-stepped edge. What
// the overlay needs is the coverage of each of those pixels as alpha, with the pure frame colour (soften() in png-tools.mjs), so the edge is smooth on any background.
// Measured along the top, left and right edges of the frame (away from the logo): with the white band 0, 0 and 8 percent of the pixels that touch the clear area are partly
// transparent, hard-cut 0, 0 and 8, softened 100, 96 and 100.
test('the Windows Me boot overlay has soft edges: the frame is anti-aliased against the clear area, not cut hard', () => {
	const png = readPng(path.join(emuos, 'assets/images/themes/boot/emuos-me/emuos-me-transparent.png'));
	const edges = [['top', [690, 100, 1150, 140]], ['left', [690, 120, 780, 640]], ['right', [1060, 120, 1150, 460]]];

	for (const [name, [x0, y0, x1, y1]] of edges) {
		let edge = 0;
		let soft = 0;

		for (let y = y0; y <= y1; y++) {
			for (let x = x0; x <= x1; x++) {
				const a = png.pixel(x, y)[3];

				if (a > 0 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => png.pixel(x + dx, y + dy)[3] === 0)) {
					edge++;

					if (a < 250) {
						soft++;
					}
				}
			}
		}

		assert.ok(edge > 300, `the ${name} edge of the frame: only ${edge} pixels touch the clear area, the box is wrong`);
		assert.ok(soft >= 0.85 * edge, `the ${name} edge of the frame is cut hard: only ${soft} of ${edge} pixels at the clear area are partly transparent`);
	}
});

// The band is two pixels deep (a turned picture is smeared over two pixels): the second pixel of it is lighter than the colour inside too, and when only the first one is
// put right a pale line is left that shows on a dark background as a halo. Over black, no pixel within two pixels of the clear area may be brighter than the brightest of the
// colours just inside (the pixels with no clear pixel within two); measured: the white-matted overlay is up to 166 brighter at the edge (hundreds of pixels in every box
// below), the first softening up to 67 (still hundreds), the second at most 3 (the bevel inside the frame has two pixels 17 brighter, the one box that is left out).
test('the Windows Me boot overlay has no halo along the edges of the frame and the panes', () => {
	const png = readPng(path.join(emuos, 'assets/images/themes/boot/emuos-me/emuos-me-transparent.png'));
	const boxes = { 'top left of the frame': [690, 100, 830, 300], 'right of the frame': [1060, 100, 1160, 470], 'orange pane': [548, 263, 692, 469], 'blue pane bottom': [603, 600, 925, 680] };
	const luminance = (p) => 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2];
	const clearWithin = (x, y, reach) => {
		for (let dy = -reach; dy <= reach; dy++) {
			for (let dx = -reach; dx <= reach; dx++) {
				if (png.pixel(x + dx, y + dy)[3] === 0) {
					return true;
				}
			}
		}

		return false;
	};

	for (const [name, [x0, y0, x1, y1]] of Object.entries(boxes)) {
		let worst = 0;

		for (let y = y0; y <= y1; y++) {
			for (let x = x0; x <= x1; x++) {
				const p = png.pixel(x, y);

				if (p[3] === 0 || !clearWithin(x, y, 2)) {
					continue;
				}

				let inside = 0;

				for (let dy = -4; dy <= 4; dy++) {
					for (let dx = -4; dx <= 4; dx++) {
						const q = png.pixel(x + dx, y + dy);

						if (q[3] === 255 && !clearWithin(x + dx, y + dy, 2)) {
							inside = Math.max(inside, luminance(q));
						}
					}
				}

				worst = Math.max(worst, luminance(p) * p[3] / 255 - inside);
			}
		}

		assert.ok(worst <= 25, `${name}: over black, a pixel at the edge is ${worst.toFixed(0)} brighter than the colours just inside, a halo`);
	}
});

// The two panes are straight and axis-aligned, so their edges are exact pixel lines: partial transparency there only makes them dim, and a corner pixel at half transparency
// looks shaved. The soft first version had the left edge of the orange pane on two columns (550 above row 455, 551 below), the corners at 63 percent, and every edge pixel
// partly transparent.
test('the panes of the Windows Me boot overlay have crisp straight edges and whole corners', () => {
	const png = readPng(path.join(emuos, 'assets/images/themes/boot/emuos-me/emuos-me-transparent.png'));
	const edges = [[548, 263, 692, 469], [603, 468, 609, 679], [603, 672, 923, 679], [917, 600, 923, 679]];
	let partly = 0;

	for (const [x0, y0, x1, y1] of edges) {
		for (let y = y0; y <= y1; y++) {
			for (let x = x0; x <= x1; x++) {
				const a = png.pixel(x, y)[3];

				if (a > 0 && a < 255 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => png.pixel(x + dx, y + dy)[3] === 0)) {
					partly++;
				}
			}
		}
	}

	assert.equal(partly, 0, `${partly} pixels on the edges of the panes are partly transparent`);

	const first = (cells) => { const found = new Set(); for (const [from, to, at] of cells) { for (let i = from; i !== to; i += Math.sign(to - from)) { if (png.pixel(...at(i))[3] > 0) { found.add(i); break; } } } return [...found]; };
	const rows = []; for (let y = 268; y <= 466; y++) { rows.push([540, 561, (x) => [x, y]]); }
	const columns = []; for (let x = 560; x <= 690; x++) { columns.push([255, 276, (y) => [x, y]]); }

	assert.deepEqual(first(rows), [551], 'the left edge of the orange pane is one straight column');
	assert.deepEqual(first(columns), [266], 'the top edge of the orange pane is one straight row');

	for (const [x, y] of [[551, 266], [551, 467]]) {
		assert.equal(png.pixel(x, y)[3], 255, `the corner of the orange pane at (${x}, ${y}) is opaque`);
	}
});

test('the Emupedia icons (.ico) hold pictures of every size and the biggest is the .png of the same name', () => {
	const folder = path.join(emuos, 'assets/images/icons/desktop');
	const expected = { emupedia: [256, 128, 64, 48, 32, 24, 16], 'emupedia-tv': [192, 96, 48, 32, 16] };

	for (const [name, sizes] of Object.entries(expected)) {
		const ico = fs.readFileSync(path.join(folder, name + '.ico'));
		const count = ico.readUInt16LE(4);
		const found = [];
		let first = null;

		assert.equal(ico.readUInt16LE(2), 1, name + ': an icon file');

		for (let index = 0; index < count; index++) {
			const at = 6 + index * 16;
			const size = ico[at] || 256;
			const data = ico.subarray(ico.readUInt32LE(at + 12), ico.readUInt32LE(at + 12) + ico.readUInt32LE(at + 8));

			assert.equal(ico[at + 1] || 256, size, `${name}: ${size} px is square`);
			assert.equal(data.subarray(1, 4).toString('latin1'), 'PNG', `${name}: the ${size} px picture is a PNG`);
			assert.equal(data.readUInt32BE(16), size, `${name}: the ${size} px entry has a picture of ${size} px`);
			found.push(size);
			first = first || data;
		}

		assert.deepEqual(found, sizes, name + ': sizes');
		assert.ok(first.equals(fs.readFileSync(path.join(folder, name + '.png'))), name + ': the biggest picture is the .png');
	}
});

// The pictures of the web page head and the site show the 2025 logo too: the touch icons, the share pictures (og:image and twitter:image), the icons of the manifest
// (assets/images/logos/emupedia/emupedia-logo-<size>.png), the favicon, the touch icon and the SVG logo. Every size is checked for the logo itself, as above, and for
// being the 1024 picture made small: a size that was left behind with the old logo among the new ones differs from it (measured: the new sizes differ from the 1024
// picture made small by 0.5 to 3 of 255 on average, the old ones by 35 to 40).
const site = path.resolve(emuos, '../..');
const logoFolder = path.join(emuos, 'assets/images/logos/emupedia');
const V0 = 'new/emupedia-logo-v0.svg'; // the drawing of the 2025 picture (scripts/make-emuos-logo-svg.mjs without a flag): what the tests of the picture's own features run on
const CHOSEN = 'new/emupedia-logo-v2.svg'; // logos/emupedia/emupedia-logo.svg is a copy of the version that was chosen
const LOGO_FILES = [V0, 'new/emupedia-logo-v2.svg', 'new/emupedia-logo-v3.svg', 'new/emupedia-logo-v4.svg', 'new/emupedia-logo-v5.svg', 'emupedia-logo.svg']; // (the versions with some features of the old logo or its geometry, the drawing and its copy that was chosen: the tests of their geometry run on all)
const SHIPPED_LOGO = 'emupedia-logo.svg';
// The tests of the logo DRAFTS (emupedia-logo-v0..v5.svg; the loops below run on the shipped file only) are not part of a normal run: the page ships emupedia-logo.svg (a copy of v2) and no page loads a draft, only
// scripts/make-emuos-logo-svg.mjs and a README name them. They run with `run.mjs --drafts`, and by themselves when a draft or that script changes.
const draftTest = process.env.LOOKANDFEEL_DRAFTS ? test : test.skip;
const LOGO_SIZES = [16, 24, 32, 48, 58, 64, 72, 96, 114, 128, 144, 152, 168, 180, 192, 256, 512, 1024];
const logoFile = (size) => path.join(logoFolder, `emupedia-logo-${size}.png`);

// a picture as a list of red, green, blue (each times its alpha) and alpha per pixel, so that the average of pixels is what a smaller picture shows
const flatten = (png) => {
	const data = new Float32Array(png.width * png.height * 4);

	for (let y = 0; y < png.height; y++) {
		for (let x = 0; x < png.width; x++) {
			const [r, g, b, a] = png.pixel(x, y);
			const at = (y * png.width + x) * 4;

			data[at] = r * a / 255;
			data[at + 1] = g * a / 255;
			data[at + 2] = b * a / 255;
			data[at + 3] = a;
		}
	}

	return { width: png.width, data };
};

// the picture made smaller (a square), every new pixel the average of the pixels it covers
const shrink = (source, size) => {
	const n = source.width;
	const factor = n / size;
	const spans = Array.from({ length: size }, (_, o) => {
		const list = [];

		for (let i = Math.floor(o * factor); i < Math.ceil((o + 1) * factor); i++) {
			list.push([i, Math.min((o + 1) * factor, i + 1) - Math.max(o * factor, i)]);
		}

		return list;
	});
	const across = new Float32Array(n * size * 4);
	const out = new Float32Array(size * size * 4);

	for (let y = 0; y < n; y++) {
		for (let x = 0; x < size; x++) {
			for (const [i, weight] of spans[x]) {
				for (let c = 0; c < 4; c++) {
					across[(y * size + x) * 4 + c] += source.data[(y * n + i) * 4 + c] * weight;
				}
			}
		}
	}

	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			for (const [j, weight] of spans[y]) {
				for (let c = 0; c < 4; c++) {
					out[(y * size + x) * 4 + c] += across[(j * size + x) * 4 + c] * weight / (factor * factor);
				}
			}
		}
	}

	return { width: size, data: out };
};

const distance = (a, b) => a.data.reduce((sum, value, index) => sum + Math.abs(value - b.data[index]), 0) / a.data.length;

test('emupedia-logo-<size>.png: all 18 sizes show the chosen logo (emupedia-logo.svg), each one the 1024 picture made small', () => {
	const big = flatten(readPng(logoFile(1024)));

	for (const size of LOGO_SIZES) {
		const { png, dark, warm } = logoIn(`logos/emupedia/emupedia-logo-${size}.png`, [0, 0, size - 1, size - 1]);

		assert.deepEqual([png.width, png.height], [size, size], `${size}: a square of ${size} px`);
		assert.equal(dark, 0, `${size}: ${dark} dark pixels, the outline of the old logo`);
		assert.ok(warm >= 0.15 * size * size, `${size}: only ${warm} of ${size * size} pixels are orange or yellow, the new logo has 20 percent`);

		if (size < 1024) {
			const far = distance(flatten(png), shrink(big, size));

			assert.ok(far < 8, `${size}: differs from the 1024 picture made small by ${far.toFixed(1)} of 255, a picture of another logo`);
		}
	}
});

// The Christmas logo (scripts/make-emuos-xmas-icons.mjs) is the logo with the Santa hat (hat/xmas-hat-v1.svg) over it, placed as it was placed by hand (flipped, over the top of the gear), drawn at the size
// and x of the plain one, moved down by a few pixels (the hat is above the top of the logo, so the ink is centred from top to bottom again: 21 px, found here as the difference of the lowest ink): the pictures
// differ from emupedia-logo-<size>.png moved down by that only by the hat (measured on the 1024 pictures: the pixels that differ lie in the box (354, 19) to (956, 437), the hat's, and under it or at its left
// only noise of the drawing remains, 111 pixels), and the hat lies inside the picture, 8 px or more from the edge, the ink in the middle (within 2 px). It hides the spike on the top of the logo, as the hat
// of the old Christmas logo hid its top ("the hat should cover the top tip of the logo and hide it"): not one pixel of the spike (the plain logo's pixels in the top part, above the plates of the gear) is
// left as it is in the plain picture. Its left end rests on the plate under it ("the left part of the hat sits in the air, it should touch the logo"). The old Christmas pictures were the old logo (with its
// black outline) and a photograph of a hat.
test('emupedia-logo-xmas-<size>.png: all 18 sizes show the new logo with the hat, each one the 1024 picture made small, and the gear is the plain logo moved down to make room for the hat', () => {
	const xmasFile = (size) => path.join(logoFolder, `emupedia-logo-xmas-${size}.png`);
	const big = flatten(readPng(xmasFile(1024)));

	for (const size of LOGO_SIZES) {
		const png = readPng(xmasFile(size));
		let red = 0, dark = 0;

		assert.deepEqual([png.width, png.height], [size, size], `${size}: a square of ${size} px`);

		for (let y = 0; y < size; y++) {
			for (let x = 0; x < size; x++) {
				const [r, g, b, a] = png.pixel(x, y);

				if (a > 200 && r > 150 && g < 80 && b < 80) { red++; }

				if (a > 200 && r < 60 && g < 60 && b < 60) { dark++; }
			}
		}

		assert.equal(dark, 0, `${size}: ${dark} dark pixels, the outline of the old logo`);
		assert.ok(red >= 0.015 * size * size, `${size}: only ${red} of ${size * size} pixels are red, the hat is missing`);

		if (size < 1024) {
			const far = distance(flatten(png), shrink(big, size));

			assert.ok(far < 8, `${size}: differs from the 1024 picture made small by ${far.toFixed(1)} of 255`);
		}
	}

	const [plain, xmas] = [readPng(logoFile(1024)), readPng(path.join(logoFolder, 'emupedia-logo-xmas-1024.png'))];
	const lowest = (png) => { for (let y = 1023; y >= 0; y--) { for (let x = 0; x < 1024; x++) { if (png.pixel(x, y)[3] >= 8) { return y; } } } return -1; };
	const dy = lowest(xmas) - lowest(plain); // how far the picture was moved down for the hat
	let [differing, spike, [x0, y0, x1, y1]] = [0, 0, [1024, 1024, -1, -1]];
	const [hatBottom, hatPixels] = [new Int32Array(1024).fill(-1), new Int32Array(1024)]; // per column: the lowest pixel of the hat (above row 470), the number of pixels of the hat

	assert.ok(dy >= 0 && dy <= 40, `the logo with the hat is ${dy} px lower than the plain logo`);

	for (let y = 0; y < 1024; y++) {
		for (let x = 0; x < 1024; x++) {
			const [p, q] = [y - dy >= 0 ? plain.pixel(x, y - dy) : [0, 0, 0, 0], xmas.pixel(x, y)];
			const changed = Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) + Math.abs(p[3] - q[3]) > 24;

			if (x >= 380 && x < 660 && y - dy >= 0 && y - dy < 330 && p[3] >= 8 && !changed) { spike++; }

			if ((y >= 470 || x < 330) && changed) { differing++; }

			if (changed && y < 470) { hatBottom[x] = y; hatPixels[x]++; }


			if (q[3] >= 8) { [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)]; }
		}
	}

	assert.ok(differing < 300, `below and at the left of the hat ${differing} pixels differ from the plain logo (moved down by ${dy} px): the gear is not the plain logo`);
	// the hat rests on the gear: along its left end (the first 130 columns of the hat) the lowest pixel of the hat lies on the gear or within 3 px over it, in most columns (measured: 109 of 130; the
	// placement that floated, the one the user rejected with "the left part of the hat sits in the air, it should touch the logo", had 6)
	const left = hatPixels.findIndex((n) => n >= 3);
	let contact = 0;

	for (let x = left; x < left + 130; x++) {
		for (let k = -2; k <= 3; k++) {
			const yp = hatBottom[x] + k - dy;

			if (hatBottom[x] >= 0 && yp >= 0 && yp < 1024 && plain.pixel(x, yp)[3] >= 128) { contact++; break; }
		}
	}

	assert.ok(contact >= 60, `the left end of the hat touches the gear in ${contact} of its first 130 columns, from x = ${left}: it should rest on the logo`);
	assert.ok(spike < 20, `${spike} pixels of the spike on the top of the logo show: the hat does not hide it`);
	assert.ok(Math.abs(y0 - (1023 - y1)) <= 2 && Math.abs(x0 - (1023 - x1)) <= 2, `the logo with the hat is not in the middle of the picture: ink from (${x0}, ${y0}) to (${x1}, ${y1})`);
	assert.ok(x0 >= 8 && y0 >= 8 && x1 <= 1023 - 8 && y1 <= 1023 - 8, `the logo with the hat comes within 8 px of the edge: ink from (${x0}, ${y0}) to (${x1}, ${y1})`);
});

test('emupedia-logo-xmas.svg is emupedia-logo.svg with the hat over it, one vector drawing: the hat is drawn with its own paths, moved into the coordinates of the logo', () => {
	const logo = fs.readFileSync(path.join(logoFolder, 'emupedia-logo.svg'), 'utf8').replace(/<\/svg>\s*$/, '');
	const xmas = fs.readFileSync(path.join(logoFolder, 'emupedia-logo-xmas.svg'), 'utf8');

	assert.ok(xmas.startsWith(logo), 'the drawing of the logo is in the file as it is');

	const hat = xmas.slice(logo.length);

	assert.ok(/^<g id="hat">/.test(hat) && /<\/g><\/svg>\s*$/.test(hat), 'the hat is one group, the last in the drawing');
	assert.ok(!/<image\b|data:image\/|transform=|<use\b|<mask\b|stroke=/.test(hat), 'the hat is paths with their own coordinates: no picture, no transform, no mask, no stroke');

	const ids = [...hat.matchAll(/<path id="([^"]+)"/g)].map((m) => m[1]);

	assert.ok(ids.length >= 15 && ids.every((id) => id.startsWith('hat-')), `the ${ids.length} paths of the hat have ids that start with hat-, so they cannot meet an id of the logo`);
	assert.ok(new Set(ids).size === ids.length, 'every path of the hat has an id of its own');
});

test('favicon.ico and apple-touch-icon.png hold the pictures of emupedia-logo-<size>.png, in the page folder and in the site above it; emupedia-logo.svg is a vector drawing', () => {
	const favicon = fs.readFileSync(path.join(emuos, 'favicon.ico'));
	const sizes = [256, 128, 64, 48, 32, 24, 16];

	assert.ok(fs.readFileSync(path.join(site, 'favicon.ico')).equals(favicon), 'the favicon of the site above is the favicon of EmuOS');
	assert.equal(favicon.readUInt16LE(2), 1, 'an icon file');
	assert.equal(favicon.readUInt16LE(4), sizes.length, 'the pictures of the favicon');

	sizes.forEach((size, index) => {
		const at = 6 + index * 16;
		const data = favicon.subarray(favicon.readUInt32LE(at + 12), favicon.readUInt32LE(at + 12) + favicon.readUInt32LE(at + 8));

		assert.equal(favicon[at] || 256, size, `favicon.ico, entry ${index}: ${size} px`);
		assert.ok(data.equals(fs.readFileSync(logoFile(size))), `favicon.ico: the ${size} px picture is emupedia-logo-${size}.png`);
	});

	assert.ok(fs.readFileSync(path.join(site, 'apple-touch-icon.png')).equals(fs.readFileSync(logoFile(256))), 'apple-touch-icon.png of the site is emupedia-logo-256.png');

	// The 2025 logo only exists as a picture. An SVG file that wraps a PNG (that was made once, and taken out again) is not a vector drawing, so emupedia-logo.svg must not be
	// one: it is drawn with shapes and gradients (scripts/make-emuos-logo-svg.mjs; art.ui.test.mjs has Chrome draw it next to the picture, and the next test looks at how it is drawn).
	const svg = fs.readFileSync(path.join(logoFolder, 'emupedia-logo.svg'), 'utf8');

	assert.ok(!/<image\b|data:image\//.test(svg), 'emupedia-logo.svg does not wrap a picture');
	assert.ok(/<path\b/.test(svg) && /<linearGradient\b/.test(svg), 'emupedia-logo.svg is drawn with shapes that are shaded with gradients');
	assert.ok(svg.length < 120 * 1024, `emupedia-logo.svg is ${(svg.length / 1024).toFixed(0)} KB, the page loads it as its icon`); // (the chosen version, v2, is 113 KB: its bar and the piece at the side are one shape with the corners of its arcs as polylines)
});

test('emupedia-logo.svg is the version that was chosen, v2: the same file as new/emupedia-logo-v2.svg', () => {
	const chosen = fs.readFileSync(path.join(logoFolder, CHOSEN), 'utf8');

	assert.ok(fs.readFileSync(path.join(logoFolder, 'emupedia-logo.svg'), 'utf8') === chosen, 'emupedia-logo.svg is a copy of ' + CHOSEN);
});

// The first vector logo was VectorCraft's trace of the picture: 344 shapes and 24 colours, edges that wobble, corners rounded off, and tone steps where the trace stacked flat
// colours. The logo is a few straight-edged crystals, a gear cut into pieces by circular arcs and three balls, so that is how the file is drawn now: a path is only lines
// (M, L, Z) and circular arcs (A with the same radius both ways), a gradient has two stops (a smooth ramp, no steps), the balls are circles, an edge that is within 3 degrees of
// vertical or horizontal is exactly vertical or horizontal, and every number has two decimals at most (0.01 px: with one decimal the ends of two stripes that lie on one corner line were
// rounded apart by up to 0.07 px, a wedge between them with the stripe under it showing in a speck at the corner, 12 px across at 300 times the size).
test('emupedia-logo.svg is clean geometry: straight lines, circular arcs and circles, smooth gradients, no tone steps', () => {
	const svg = fs.readFileSync(path.join(logoFolder, 'emupedia-logo.svg'), 'utf8');
	const paths = [...svg.matchAll(/<path\b[^>]*?\bd="([^"]*)"/g)].map((match) => match[1]);

	assert.ok(paths.length >= 20, `${paths.length} paths: the pieces, their bevel facets and faces`);

	const letters = new Set(paths.flatMap((d) => d.match(/[A-Za-z]/g)));

	assert.deepEqual([...letters].sort(), ['A', 'L', 'M', 'Z'], 'paths use lines and arcs only, no Bezier curves');
	assert.ok(!paths.some((d) => /\d\.\d\d\d/.test(d)), 'every coordinate has two decimals at most');

	let straight = 0;
	let tilted = 0;

	for (const d of paths) {
		let at = null;

		for (const part of d.match(/[MLA][^MLAZ]*/g)) {
			const numbers = part.slice(1).trim().split(/[\s,]+/).map(Number);

			if (part[0] === 'A') {
				assert.equal(numbers[0], numbers[1], `arc ${part}: a circle has one radius`);
				assert.equal(numbers[2], 0, `arc ${part}: not rotated`);
				assert.equal(numbers[3], 0, `arc ${part}: a small arc`);
				at = [numbers[5], numbers[6]];

				continue;
			}

			const to = [numbers[0], numbers[1]];

			if (part[0] === 'L' && at) {
				const dx = Math.abs(to[0] - at[0]);
				const dy = Math.abs(to[1] - at[1]);
				const length = Math.hypot(dx, dy);

				if (length > 30) {
					const off = Math.min(dx, dy) / length; // sine of the angle to the nearest axis

					if (off < Math.sin(3 * Math.PI / 180)) {
						if (Math.min(dx, dy) <= 0.15) { straight++; } else { tilted++; }
					}
				}
			}

			at = to;
		}
	}

	assert.ok(straight >= 20, `${straight} long edges are exactly vertical or horizontal`);
	assert.equal(tilted, 0, `${tilted} long edges are within 3 degrees of vertical or horizontal but not exactly: a line that wobbles`);

	const gradients = [...svg.matchAll(/<linearGradient\b[\s\S]*?<\/linearGradient>/g)].map((match) => match[0]);

	assert.ok(gradients.length >= 10, 'the pieces are shaded with gradients');
	assert.ok(gradients.every((gradient) => (gradient.match(/<stop\b/g) || []).length === 2), 'every linear gradient is one smooth ramp of two stops');
	assert.ok((svg.match(/<circle\b/g) || []).length >= 3, 'the three balls are circles');
	assert.ok(!/<filter\b|<mask\b|<clipPath\b/.test(svg), 'no filters, masks or clips: only shapes');
});

// The logo is symmetric about a vertical line, and so is the drawing: the left half is drawn and the right half is its mirror image, to the corner (scripts/make-emuos-logo-svg.mjs;
// the picture it was measured on is not symmetric, its halves differ by up to 8 px). What is not mirrored is the "e": its bar, which is joined to the piece at the side on the right,
// and the cuts that make its mouth (that piece ends in the flat bottom edge of the bar, and the piece at the bottom right has a flat top; on the left the pieces are cut by a slanted
// seam). Without them the logo would be a gear with a bar, not a spiky letter. The bases that lie under the stripes (the outline of every shape) have one path or circle for each piece,
// crystal and ball, so that is where the symmetry is looked for: each of those shapes has a mirror image among the others (or is its own: the top crystal and the top ball are on the
// line), except the four pieces the "e" cuts differently: the side and the bottom piece on the left, the one with the bar and the one with the mouth on the right. The inner arcs of
// the gear (five pieces have one) are arcs of one circle, centred on the line.
draftTest('emupedia-logo-v0.svg is mirror symmetric: the pieces, crystals and balls come in mirrored pairs, only the four pieces that the "e" cuts differently are not, and the gear has one hub', () => {
	const AXIS = 510;
	const HUB = { x: 510, y: 567.5, r: 163.5 };
	const svg = fs.readFileSync(path.join(logoFolder, V0), 'utf8');
	// (the bases under the stripes, the outlines of the six pieces and the three crystals, and the thin outlines of the three balls)
	const outlines = svg.match(/<g fill="#[0-9a-f]{6}">([\s\S]*?)<\/g>/)[1] + svg.match(/<g fill="none" stroke="[^"]*"[^>]*>([\s\S]*?)<\/g>/)[1].match(/<circle\b[^>]*\/>/g).join('');
	const parts = (d) => d.match(/[MLA][^MLAZ]*/g).map((part) => ({ letter: part[0], n: part.slice(1).trim().split(/[\s,]+/).map(Number) }));
	const shapes = [...outlines.matchAll(/<(path|circle)\b([^>]*)\/>/g)].map(([, kind, attributes]) => {
		if (kind === 'circle') {
			const [cx, cy, r] = ['cx', 'cy', 'r'].map((name) => Number(attributes.match(new RegExp(`\\b${name}="([^"]*)"`))[1]));

			return { points: [[cx, cy]], radii: [r] };
		}

		const list = parts(attributes.match(/\bd="([^"]*)"/)[1]);

		return { points: list.map(({ letter, n }) => (letter === 'A' ? [n[5], n[6]] : [n[0], n[1]])), radii: list.filter(({ letter }) => letter === 'A').map(({ n }) => n[0]).sort((a, b) => a - b) };
	});

	assert.ok(shapes.length >= 12, `${shapes.length} outlines: six gear pieces, three crystals and three balls`);

	const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.25;
	const reflected = (p) => [2 * AXIS - p[0], p[1]];
	const mirrorOf = (a, b) => a.points.length === b.points.length && a.radii.length === b.radii.length && a.radii.every((r, i) => Math.abs(r - b.radii[i]) < 0.15)
		&& a.points.every((p) => b.points.some((q) => near(reflected(p), q))) && b.points.every((q) => a.points.some((p) => near(reflected(p), q)));
	const lonely = shapes.filter((a) => !shapes.some((b) => mirrorOf(a, b)));
	const x = (shape) => shape.points.map((p) => p[0]);

	assert.equal(lonely.length, 4, `${lonely.length} shapes have no mirror image, the four pieces that the "e" cuts differently are the only ones that may not`);
	assert.equal(lonely.filter((shape) => Math.max(...x(shape)) < AXIS).length, 2, 'two of them are on the left: the piece at the side and the one at the bottom');
	assert.ok(lonely.some((shape) => Math.min(...x(shape)) < 380 && Math.max(...x(shape)) > 800), 'one is the piece at the right side with the bar of the "e": it reaches from the right-hand tooth into the hollow of the gear');
	assert.ok(lonely.some((shape) => Math.min(...x(shape)) > AXIS && Math.max(...x(shape)) > 780), 'and one is the piece at the bottom right, with the flat top that makes the mouth of the "e"');
	assert.ok(shapes.filter((a) => mirrorOf(a, a)).length >= 2, 'the top crystal and the top ball are on the line, each its own mirror image');

	// the hub: the inner arcs (radius 163.5 on the unrounded pieces, the first group of the file) of the five pieces that have one share a centre
	const base = svg.match(/<g fill="#[0-9a-f]{6}">([\s\S]*?)<\/g>/)[1];
	const centres = [];

	for (const [, d] of base.matchAll(/<path\b[^>]*?\bd="([^"]*)"/g)) {
		let at = null;

		for (const { letter, n } of parts(d)) {
			if (letter === 'A' && Math.abs(n[0] - HUB.r) < 0.01) {
				const to = [n[5], n[6]];
				const chord = [to[0] - at[0], to[1] - at[1]];
				const half = Math.hypot(...chord) / 2;
				const lift = Math.sqrt(HUB.r * HUB.r - half * half);
				const middle = [(at[0] + to[0]) / 2, (at[1] + to[1]) / 2];
				const options = [[middle[0] - chord[1] / (2 * half) * lift, middle[1] + chord[0] / (2 * half) * lift], [middle[0] + chord[1] / (2 * half) * lift, middle[1] - chord[0] / (2 * half) * lift]];

				centres.push(options.find((c) => ((chord[0] * (c[1] - at[1]) - chord[1] * (c[0] - at[0])) > 0) === (n[4] === 1)));
			}

			at = letter === 'A' ? [n[5], n[6]] : [n[0], n[1]];
		}
	}

	assert.equal(centres.length, 5, 'five pieces have an arc on the hub (the top two, the side piece and the bottom two; the piece with the bar has none)');
	assert.ok(centres.every((c) => Math.hypot(c[0] - HUB.x, c[1] - HUB.y) < 1), `the five hub arcs share the centre ${HUB.x} ${HUB.y} (to 1 px): ${centres.map((c) => c.map((v) => v.toFixed(1)).join(' ')).join(' | ')}`);
});

// the ridge lines in the file, in the order they are drawn: each a thin filled pentagon (a hexagon for the bright line, which has a point at the junction), full width up to two
// shoulders and narrowing from there to a tip in the corner of the crystal, in a gradient that fades out (the faces and pieces have no stop-opacity). The ridge is an arc of a circle
// (the two long sides of a line are arcs of circles round the same centre, or straight lines where the ridge is straight): `points` and `xy` are the corners of the pentagon or hexagon,
// `parts` the commands that lead to them.
const ridgeLinesIn = (svg) => [...svg.matchAll(/<path d="(M[^"]*Z)" fill="url\(#(\w+)\)"(?: stroke="([^"]*)" stroke-width="([\d.]+)" stroke-linejoin="round")?\/>/g)].flatMap(([, d, gradient, stroke, strokeWidth]) => {
	const text = (svg.match(new RegExp(`<linearGradient id="${gradient}"[\\s\\S]*?</linearGradient>`)) || [''])[0];

	if (!/stop-opacity/.test(text)) { return []; }

	const parts = d.slice(0, -1).match(/[MLA][^MLAZ]*/g).map((part) => ({ type: part[0], numbers: part.slice(1).trim().split(/[\s,]+/).map(Number) }));
	const xy = parts.map(({ numbers }) => numbers.slice(-2));

	if (Math.hypot(xy[0][0] - xy[xy.length - 1][0], xy[0][1] - xy[xy.length - 1][1]) < 0.01) { xy.pop(); } // the last side, an arc, ends where the path began

	const points = xy.map((p) => p.join(' '));
	const [a, b] = [xy[xy.length - 3], xy[xy.length - 1]]; // the two shoulders, where the line stops being full width and narrows to its tip: their distance is the width of the line
	const first = text.match(/stop-color="#([0-9a-f]{6})"/)[1]; // the colour near the junction
	const [r, g, b2] = [0, 2, 4].map((i) => parseInt(first.slice(i, i + 2), 16));

	return [{ points, xy, parts, width: Math.hypot(a[0] - b[0], a[1] - b[1]), gradient: text, colour: { r, g, b: b2 }, fill: `url(#${gradient})`, stroke, strokeWidth: Number(strokeWidth) }];
});

// Two convex shapes overlap by how far one has to move to clear the other: the smallest overlap of their shadows on the sides of both (negative when they are apart).
const overlap = (p, q) => {
	let least = Infinity;

	for (const shape of [p.xy, q.xy]) {
		for (let i = 0; i < shape.length; i++) {
			const [x0, y0] = shape[i];
			const [x1, y1] = shape[(i + 1) % shape.length];
			const axis = [y0 - y1, x1 - x0];
			const length = Math.hypot(...axis);

			if (!length) { continue; }

			const span = (s) => { const d = s.xy.map(([x, y]) => (x * axis[0] + y * axis[1]) / length); return [Math.min(...d), Math.max(...d)]; };
			const [[lo1, hi1], [lo2, hi2]] = [span(p), span(q)];

			least = Math.min(least, Math.min(hi1, hi2) - Math.max(lo1, lo2));
		}
	}

	return least;
};

// The ridges that have no shadow beside them: the bright-line hexagons that no shadow ends along (a shadow ends beside its own ridge, within 3.5 px of its axis).
const lineTip = (line) => line.xy[line.xy.length - 2]; // the point in the corner of the crystal that the line narrows to
const bareRidgesIn = (lines) => {
	const lights = lines.filter((line) => line.points.length === 6);
	const owners = new Set(lines.filter((line) => line.points.length === 5).map((shadow) => {
		const [x, y] = lineTip(shadow);
		const own = lights.find((light) => {
			const [jx, jy] = light.xy[1];
			const [tx, ty] = lineTip(light);
			const length = Math.hypot(tx - jx, ty - jy);
			const along = ((x - jx) * (tx - jx) + (y - jy) * (ty - jy)) / length;

			return along > 0 && Math.abs((x - jx) * (ty - jy) - (y - jy) * (tx - jx)) / length < 3.5;
		});

		assert.ok(own, `the shadow ending at ${x.toFixed(1)} ${y.toFixed(1)} belongs to a ridge`);

		return own;
	}));

	return lights.filter((light) => !owners.has(light));
};

// The faces of a crystal meet in ridges, which the picture draws as a pair of thin lines: a bright yellow one on the side that faces the light and, right beside it, a dark red one
// (its shadow). The faces are filled away from their borders, so without the lines the crystals are flat shapes with hard seams (reported twice: "the ridges have some color which
// is missing in the SVG", then "those ridges also have some shadows that are missing"). Each ridge is a thin line that runs from the junction of a crystal to one of its
// corners, in a gradient of two stops that fades out towards the corner: each crystal has three (the tip and the two base corners). The shadow is
// a second, thinner line along the first, shifted to the side the picture has it on. The lines are drawn as thin
// quadrilaterals whose starts are mitred where the ridges meet, so that they do not lie over one another (reported: "there is a strange overlap", at a junction).
test('emupedia-logo.svg draws the ridges of the three crystals as a bright line and a dark shadow beside it, from each junction to each corner, coloured like the picture', () => {
	const svg = fs.readFileSync(path.join(logoFolder, 'emupedia-logo.svg'), 'utf8');
	const lines = ridgeLinesIn(svg);
	const ridges = lines.filter((line) => line.points.length === 6); // the bright lines have a point at the junction of their crystal, where they all meet: [start, junction, start, shoulder, tip, shoulder]
	const shadows = lines.filter((line) => line.points.length === 5); // a shadow starts beside it: [start, start, shoulder, tip, shoulder]
	const meeting = new Map();

	for (const ridge of ridges) { meeting.set(ridge.points[1], (meeting.get(ridge.points[1]) || 0) + 1); }

	assert.equal(ridges.length, 9, `${ridges.length} ridge lines: 3 on each crystal (the tip and the two base corners; the top crystal had a fourth, to its notch, until it was given a curved base like the hooks)`);
	assert.equal(ridges.length + shadows.length, lines.length, 'a line is a hexagon (bright) or a pentagon (shadow)');
	assert.deepEqual([...meeting.values()].sort(), [3, 3, 3], 'the ridges of a crystal meet at one junction: 3, 3 and 3');

	// and they only meet there: nothing lies over the next ridge. (First version: stroked lines with square ends; at the junction the corner of one line lay over the next ridge and the
	// shadow of one stuck out past it, "a strange overlap".) Two convex shapes overlap by how far one has to move to clear the other (the smallest overlap of their shadows on the
	// sides of both); the bands of one ridge (line and shadow) lie against each other on purpose, those of different ridges may only touch, along the line between them.
	const tip = lineTip;
	const bare = bareRidgesIn(lines); // drawn first, under everything: the bright lines and shadows lie over its start by design
	const corners = (line) => [line.xy[0], line.xy[2]];
	const meet = (p, q) => corners(p).some((a) => corners(q).some((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05)); // two bright lines that share a corner are mitred together
	let worst = 0; // the bright lines of different ridges that are mitred together: they may only touch
	let worstThird = 0; // and the others: the two lines that bound the lit face own the outside of their bend, so the start of the third ridge lies under its corner by up to half the width of a line
	let worstShadow = 0; // a dark line against the bright or dark line of another ridge: the shadows of the two ridges that bound the lit face are joined round the junction, and run under the third ridge there

	for (let i = 0; i < lines.length; i++) {
		for (let j = i + 1; j < lines.length; j++) {
			const [t1, t2] = [tip(lines[i]), tip(lines[j])];

			if (Math.hypot(t1[0] - t2[0], t1[1] - t2[1]) < 4) { continue; } // the line and the shadow of one ridge end at the same corner

			if (ridges.includes(lines[i]) && ridges.includes(lines[j]) && !bare.includes(lines[i]) && !bare.includes(lines[j])) {
				if (meet(lines[i], lines[j])) { worst = Math.max(worst, overlap(lines[i], lines[j])); } else { worstThird = Math.max(worstThird, overlap(lines[i], lines[j])); }
			} else { worstShadow = Math.max(worstShadow, overlap(lines[i], lines[j])); }
		}
	}

	assert.ok(worst < 0.25, `bright lines of different ridges overlap by up to ${worst.toFixed(2)} px (a pixel is 1; they may touch along the bisector, within the rounding of the coordinates)`);
	assert.ok(worstThird < 1.05, `a bright line overlaps the third ridge of its junction by up to ${worstThird.toFixed(2)} px (half the width of a line, 1, is what the outer corner of the bend takes)`);
	assert.ok(worstShadow < 2.5, `a shadow overlaps a line of another ridge by up to ${worstShadow.toFixed(2)} px, a shadow sticking out past the junction (it was 2 px of a tab at a square end)`);
	// and the dark lines of a junction run on without a break, as in the picture, where the bright line bends round the corner of the lit face and the dark line beside it bends with
	// it (reported: "that's where the meeting lines don't meet correctly", at the junction of the top crystal: the dark lines of the two ridges that bound the lit face stopped a few px
	// short of each other, with a step between them). So the shadows near a junction touch, one after the other, in one chain.
	const gap = (p, q) => {
		if (overlap(p, q) >= 0) { return 0; }

		const across = (a, b, c) => { const [dx, dy] = [c[0] - b[0], c[1] - b[1]]; const k = Math.max(0, Math.min(1, ((a[0] - b[0]) * dx + (a[1] - b[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a[0] - b[0] - k * dx, a[1] - b[1] - k * dy); };
		const from = (s, o) => Math.min(...s.xy.flatMap((a) => o.xy.map((b, i) => across(a, b, o.xy[(i + 1) % o.xy.length]))));

		return Math.min(from(p, q), from(q, p));
	};

	for (const junctionPoint of meeting.keys()) {
		const [jx, jy] = junctionPoint.split(' ').map(Number);
		const near = shadows.filter((s) => s.xy.some(([x, y]) => Math.hypot(x - jx, y - jy) < 6));
		let pieces = 0;
		const seen = new Set();

		for (const first of near) {
			if (seen.has(first)) { continue; }

			pieces++;
			seen.add(first);

			for (let again = 0; again < near.length; again++) { for (const s of near) { if (!seen.has(s) && [...seen].some((c) => gap(s, c) < 0.1)) { seen.add(s); } } }
		}

		// where the third ridge is a faint line with no shadow of its own (the top crystal), the shadows of the two ridges that bound the lit face run on round the junction, one chain.
		// Where it has one (the hooks), that line runs out between them on the outside: the shadows of the other two, which lie in the wedge below it, meet in a mitre and run on as one bent
		// line (as the picture has them), so there are at most two pieces; the shadow of the vertical ridge runs on under the third line, to its axis, and may or may not touch the others there
		// (under the line, where nobody sees it: the first drawing of this junction ended it in a diagonal cut over the third line, with a wedge of the face between them).
		const faint = bare.filter((light) => light.xy[1].join(' ') === junctionPoint).length;

		assert.ok(pieces <= (faint ? 1 : 2), `at the junction ${junctionPoint} the ${near.length} shadows near it form ${pieces} separate pieces, more than ${faint ? 1 : 2}: the dark lines do not meet where they should`);
	}

	assert.ok(lines.every((line) => line.width > 0 && line.width <= 3), 'a ridge and its shadow are thin lines');
	assert.ok(lines.every((line) => (line.gradient.match(/<stop\b/g) || []).length === 2 && /stop-opacity/.test(line.gradient)), 'every line is a ramp of two stops that fades out towards its corner');

	// the ridges that face the light are bright lines: most of them start in a clearly yellow colour (green channel high, blue channel low)
	const bright = ridges.filter(({ colour }) => colour.r > 240 && colour.g > 190 && colour.b < 120);

	assert.ok(bright.length >= 5, `${bright.length} of the ridges are bright yellow lines`);

	// and next to them runs the shadow: a dark red line (red high, green low), on most of the ridges
	assert.ok(shadows.length >= 8, `${shadows.length} shadow lines beside the ridges`);
	assert.ok(shadows.every(({ colour }) => colour.r > 150 && colour.g < 140), 'a shadow is a dark red or orange line, darker than the faces it lies between');
});

// The outlines of the three crystals, as lists of points (the arc of radius 69 round the ball sampled in 40 steps), read from the paths of the bases under them.
const crystalOutlinesIn = (svg) => {
	const balls = [[510, 227.2], [207.3, 767], [812.7, 767]];
	const polygons = [...svg.matchAll(/<path d="(M[^"]*A69 69 [^"]*)"\/>/g)].map(([, d]) => d.match(/[MLA][^MLAZ]*/g).map((part) => ({ type: part[0], numbers: part.slice(1).trim().split(/[\s,]+/).map(Number) }))).filter((commands) => new Set(commands.map(({ numbers }) => numbers.slice(-2).join(' '))).size === 3).map((commands) => {
		const points = [];
		let at = null;

		for (const { type, numbers } of commands) {
			if (type === 'A') {
				const to = numbers.slice(-2);
				const [cx, cy] = balls.find(([x, y]) => [at, to].every((p) => Math.abs(Math.hypot(p[0] - x, p[1] - y) - 69) < 0.5));
				const [from, upTo] = [Math.atan2(at[1] - cy, at[0] - cx), Math.atan2(to[1] - cy, to[0] - cx)];
				let turn = upTo - from;

				while (turn > Math.PI) { turn -= 2 * Math.PI; }
				while (turn < -Math.PI) { turn += 2 * Math.PI; }

				for (let i = 1; i <= 40; i++) { points.push([cx + 69 * Math.cos(from + turn * i / 40), cy + 69 * Math.sin(from + turn * i / 40)]); }

				at = to;
			} else {
				at = numbers.slice(-2);
				points.push(at);
			}
		}

		return points;
	});

	return polygons;
};

// The ridge lines stay inside the crystal they are on (reported, with a crop of the top crystal: "some other lines from the curve are going outside the element"). A line is cut off
// square at the corner it runs to, and where the corner is sharp (the base corners of the crystals are, between a straight edge and the arc round the ball) the corners of the square
// end stuck out past the edge: grey and brown bits of the shadow lines hung in the air under the left and right base corners of the top crystal.
test('emupedia-logo.svg keeps every ridge line inside the outline of its crystal', () => {
	const svg = fs.readFileSync(path.join(logoFolder, 'emupedia-logo.svg'), 'utf8');
	const polygons = crystalOutlinesIn(svg);
	const lines = ridgeLinesIn(svg);
	const outside = [];
	const within = (poly, [x, y]) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) { c = !c; } } return c; };

	assert.equal(polygons.length, 3, 'the outlines of the three crystals');
	assert.ok(lines.length >= 17, `${lines.length} ridge lines and shadows (nine lines, and a shadow beside most of them)`);

	for (const line of lines) {
		if (!polygons.some((poly) => line.xy.every((p) => within(poly, p)))) { outside.push(line.points.join(' L ')); }
	}

	assert.equal(outside.length, 0, `${outside.length} of ${lines.length} ridge lines reach out of their crystal, the first one: ${outside[0]}`);
});

// Every ridge runs to the corner of its crystal and into it, as in the picture, where the bright line and the dark line beside it reach the tip (reported, with two red boxes on the
// base corners of the top crystal: "the lines don't go fully to the tips like they should"). They stopped 7 to 21 px short of their corners: cut off square, 94 percent of the way along
// the ridge (88 for a shadow), and further back wherever the square end would stick out past the edge, because a line 2 px wide does not fit into a tip that sharp until it is that far
// back, and they faded out on the way. So each line narrows towards its corner and ends within 3 px of it.
test('emupedia-logo.svg runs every ridge line into the corner of its crystal that it leads to, narrowing, and does not stop short of it', () => {
	const svg = fs.readFileSync(path.join(logoFolder, 'emupedia-logo.svg'), 'utf8');
	const corners = [...svg.matchAll(/<path d="(M[^"]*A69 69 [^"]*)"\/>/g)].flatMap(([, d]) => {
		const points = [...new Set(d.match(/[MLA][^MLAZ]*/g).map((part) => part.slice(1).trim().split(/[\s,]+/).slice(-2).join(' ')))].map((p) => p.split(' ').map(Number));

		return points.length === 3 ? points : []; // the three corners of a crystal (the piece at the bottom right has an arc of the same radius but more corners)
	});
	const lines = ridgeLinesIn(svg);
	const short = lines.map((line) => ({ line, gap: Math.min(...corners.map(([x, y]) => Math.hypot(lineTip(line)[0] - x, lineTip(line)[1] - y))) })).filter(({ gap }) => gap > 3);

	assert.equal(corners.length, 9, 'three corners on each of the three crystals');
	assert.ok(lines.length >= 17, `${lines.length} ridge lines and shadows`);
	assert.equal(short.length, 0, `${short.length} of ${lines.length} ridge lines end more than 3 px short of their corner, the worst ${Math.max(0, ...short.map(({ gap }) => gap)).toFixed(1)} px, the first at ${short[0] && short[0].line.points[short[0].line.points.length - 2]}`);
});

// The point s (0 to 1) of the way along a side of a ridge line from one corner to the next: a straight line, or the arc (A radius radius 0 0 sweep x y) that leads to the second.
const pointOnSide = (from, to, part, s) => {
	if (part.type !== 'A') { return [from[0] + (to[0] - from[0]) * s, from[1] + (to[1] - from[1]) * s]; }

	const [r, , , , sweep] = part.numbers;
	const chord = [to[0] - from[0], to[1] - from[1]];
	const half = Math.hypot(...chord) / 2;
	const height = Math.sqrt(Math.max(0, r * r - half * half));
	const normal = [-chord[1] / (2 * half), chord[0] / (2 * half)];
	const middle = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
	const centre = [1, -1].map((k) => [middle[0] + normal[0] * height * k, middle[1] + normal[1] * height * k]).find((c) => ((chord[0] * (c[1] - from[1]) - chord[1] * (c[0] - from[0])) > 0) === (sweep === 1));
	let turn = Math.atan2(to[1] - centre[1], to[0] - centre[0]) - Math.atan2(from[1] - centre[1], from[0] - centre[0]);

	while (turn > Math.PI) { turn -= 2 * Math.PI; }
	while (turn < -Math.PI) { turn += 2 * Math.PI; }

	const angle = Math.atan2(from[1] - centre[1], from[0] - centre[0]) + turn * s;

	return [centre[0] + r * Math.cos(angle), centre[1] + r * Math.sin(angle)];
};

// The lines end in the middle of the tips, not along the outline. At the base corners of the top crystal the ridge from the junction meets the arc round the ball at 2 degrees, so a
// straight line to the corner ran along the arc for tens of px, touching it, with its shadow over the edge (reported with three crops of the tips: "lines should be in the middle of the
// tips, now it touches"). Now each ridge bends in front of its tip, on to the bisector of the wedge, and keeps its distance from the outline until it narrows into the tip.
test('emupedia-logo.svg keeps the ridge lines off the outline of their crystal until they narrow into its tip: they end in the middle of the tip', () => {
	const svg = fs.readFileSync(path.join(logoFolder, 'emupedia-logo.svg'), 'utf8');
	const outlines = crystalOutlinesIn(svg);
	const within = (poly, [x, y]) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) { c = !c; } } return c; };
	const distance = (poly, p) => Math.min(...poly.map((a, i) => {
		const b = poly[(i + 1) % poly.length];
		const [ab, ap] = [[b[0] - a[0], b[1] - a[1]], [p[0] - a[0], p[1] - a[1]]];
		const s = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1]) / (ab[0] * ab[0] + ab[1] * ab[1] || 1)));

		return Math.hypot(p[0] - a[0] - s * ab[0], p[1] - a[1] - s * ab[1]);
	}));
	const lines = ridgeLinesIn(svg);
	let least = { gap: Infinity, at: '' };

	assert.equal(outlines.length, 3, 'the outlines of the three crystals');
	assert.ok(lines.length >= 17, `${lines.length} ridge lines and shadows`);

	for (const line of lines) {
		const n = line.xy.length;
		const tip = lineTip(line);
		const poly = outlines.find((o) => line.xy.every((p) => within(o, p)));
		const sides = [[line.xy[n - 4], line.xy[n - 3], line.parts[n - 3]], [line.xy[n - 1], line.xy[0], line.parts[n]]]; // the long sides of the line: from the start corner to the shoulder on one side, from the shoulder to the start corner on the other

		for (const [from, to, part] of sides) {
			const length = Math.hypot(to[0] - from[0], to[1] - from[1]);

			for (let s = 0; s <= 1; s += 0.5 / length) {
				const p = pointOnSide(from, to, part, s);

				if (Math.hypot(p[0] - tip[0], p[1] - tip[1]) < 6) { continue; } // the last stretch narrows into the tip

				const gap = distance(poly, p);

				if (gap < least.gap) { least = { gap, at: p.map((v) => v.toFixed(1)).join(' ') }; }
			}
		}
	}

	assert.ok(least.gap >= 0.6, `a ridge line comes within ${least.gap.toFixed(2)} px of the outline of its crystal, at ${least.at}, before it narrows into the tip`);
});

// The three lines of a hook meet in a T that is clean at 50x (reported, with a crop at that zoom: "the meeting of the lines in the center still doesn't look right, make it look nice"). The
// two lines of the lit face are one bright line bending round the corner, on top. The third line leaves it on the outside: it is drawn first and starts square at the junction, under the
// bend, where cut on the bisectors (a "<" end) it had an ear that stuck up over the bend. The shadow of the vertical ridge runs on under the third line, to its axis, so that the line is its
// edge (it ended in a diagonal cut over the line, with a wedge of the face between them). The two red shadows below the lines meet in a mitre and are one line, so they start in one colour
// (#da4400 and #d83200, a step across the mitre).
test('emupedia-logo.svg draws the third line of a hook under the bend, square at the junction, with the shadow beside the bend running on under it and the red shadows in one colour', () => {
	const svg = fs.readFileSync(path.join(logoFolder, 'emupedia-logo.svg'), 'utf8');
	const lines = ridgeLinesIn(svg);
	const lights = lines.filter((line) => line.points.length === 6);
	const shadows = lines.filter((line) => line.points.length === 5);
	const bare = bareRidgesIn(lines);
	const line = (a, b) => { const length = Math.hypot(b[0] - a[0], b[1] - a[1]); return { from: a, d: [(b[0] - a[0]) / length, (b[1] - a[1]) / length] }; };
	const distanceTo = (l, p) => Math.abs((p[0] - l.from[0]) * l.d[1] - (p[1] - l.from[1]) * l.d[0]);
	const junctions = new Map();
	let hooks = 0;

	for (const light of lights) { junctions.set(light.points[1], [...(junctions.get(light.points[1]) || []), light]); }

	for (const [junction, group] of junctions) {
		if (group.some((light) => bare.includes(light))) { continue; } // the top crystal: its third ridge is a faint line, under everything

		hooks++;

		const J = group[0].xy[1];
		const shares = (a, b) => [a.xy[0], a.xy[2]].some((p) => [b.xy[0], b.xy[2]].some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.05));
		const tee = group.find((light) => group.every((other) => other === light || !shares(light, other))); // the line that shares no corner with the others: the branch
		const bend = group.filter((light) => light !== tee);

		assert.ok(tee, `at the junction ${junction} one of the three bright lines is the branch, cut on its own`);

		// it starts square: the junction lies on its straight start edge, and the edge is at right angles to the line
		const [a, b] = [tee.xy[0], tee.xy[2]];
		const edge = line(a, b);
		const side = line(tee.xy[2], pointOnSide(tee.xy[2], tee.xy[3], tee.parts[3], 0.01)); // the direction of the line where it starts: its long side at the start corner

		assert.ok(distanceTo(edge, J) < 0.05, `the branch at ${junction} starts in a "<" with its point at the junction, ${distanceTo(edge, J).toFixed(2)} px off its start edge`);
		assert.ok(Math.abs(edge.d[0] * side.d[0] + edge.d[1] * side.d[1]) < 0.25, `the start edge of the branch at ${junction} is not at right angles to the line`);

		// and it is drawn before the lines that bend round the lit face
		assert.ok(bend.every((light) => lines.indexOf(tee) < lines.indexOf(light)), `the branch at ${junction} is drawn after the bend and sticks out over it`);

		// the shadow beside the bend that runs out to the branch ends on its axis, under it
		const axis = { from: J, d: [-edge.d[1], edge.d[0]] };
		const near = shadows.filter((s) => s.xy.some(([x, y]) => Math.hypot(x - J[0], y - J[1]) < 6));

		assert.ok(near.some((s) => distanceTo(axis, s.xy[0]) < 0.4 && distanceTo(axis, s.xy[1]) < 0.4), `no shadow near ${junction} ends on the axis of the branch: it ends in a cut that leaves a wedge of the face over the branch`);

		// the other two shadows (the red ones, below the lines) meet in a mitre and are one line bending round the corner: they start in one colour
		const below = near.filter((s) => !(distanceTo(axis, s.xy[0]) < 0.4 && distanceTo(axis, s.xy[1]) < 0.4));

		assert.equal(below.length, 2, `${below.length} shadows near ${junction} that do not end on the axis of the branch (the two red ones)`);
		assert.deepEqual(below[0].colour, below[1].colour, `the two red shadows near ${junction} start in different colours: a step across the mitre`);
	}

	assert.equal(hooks, 2, 'the two hooks, with a third line of their own');
});

// A ridge reaches its tip in a curve, not a bend (reported, with a crop of the left hook: "instead of the extreme bend, make the lines a curve that goes to the middle of the tip").
// The ridge is an arc of a circle that arrives along the bisector of the tip, the sides of a line on it are arcs round the same centre, and from the shoulders, where a line stops being
// full width, each side narrows to the tip along an arc that leaves the shoulder in the direction the side came in: the outline of a line has no corner but its tip and its start. The
// line that bent in a corner halfway turned by 8 to 17 degrees there. (A ridge that already runs along its bisector, the one to the point of the top crystal, is straight.)
test('emupedia-logo.svg lets every ridge line curve into the tip of its crystal: its outline has no kink where it starts to narrow, within 3 degrees', () => {
	const svg = fs.readFileSync(path.join(logoFolder, 'emupedia-logo.svg'), 'utf8');
	const lines = ridgeLinesIn(svg);
	const angleBetween = (p, q) => Math.acos(Math.max(-1, Math.min(1, (p[0] * q[0] + p[1] * q[1]) / (Math.hypot(...p) * Math.hypot(...q))))) * 180 / Math.PI;
	// the direction of travel along a side (from one corner to the next) at its start or at its end
	const heading = (from, to, part, atEnd) => {
		if (part.type !== 'A') { return [to[0] - from[0], to[1] - from[1]]; }

		const [r, , , , sweep] = part.numbers;
		const chord = [to[0] - from[0], to[1] - from[1]];
		const half = Math.hypot(...chord) / 2;
		const height = Math.sqrt(Math.max(0, r * r - half * half));
		const normal = [-chord[1] / (2 * half), chord[0] / (2 * half)];
		const middle = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
		const centre = [1, -1].map((k) => [middle[0] + normal[0] * height * k, middle[1] + normal[1] * height * k]).find((c) => ((chord[0] * (c[1] - from[1]) - chord[1] * (c[0] - from[0])) > 0) === (sweep === 1));
		const radial = atEnd ? [to[0] - centre[0], to[1] - centre[1]] : [from[0] - centre[0], from[1] - centre[1]];

		return sweep === 1 ? [-radial[1], radial[0]] : [radial[1], -radial[0]];
	};
	let worst = { turn: 0, at: '' };
	let curved = 0;

	assert.ok(lines.length >= 17, `${lines.length} ridge lines and shadows`);

	for (const line of lines) {
		const n = line.xy.length;
		const [tip, shoulderHi, shoulderLo] = [line.xy[n - 2], line.xy[n - 3], line.xy[n - 1]];
		const [side, taperHi, taperLo, sideLo] = [line.parts[n - 3], line.parts[n - 2], line.parts[n - 1], line.parts[n]]; // the path: ... side to the hi shoulder, taper to the tip, taper to the lo shoulder, side to the start
		const kinks = [
			angleBetween(heading(line.xy[n - 4], shoulderHi, side, true), heading(shoulderHi, tip, taperHi, false)), // at the hi shoulder: the side arrives, the taper leaves
			angleBetween(heading(tip, shoulderLo, taperLo, true), heading(shoulderLo, line.xy[0], sideLo, false)) // at the lo shoulder
		];

		if (side.type === 'A') { curved++; }

		for (const turn of kinks) { if (turn > worst.turn) { worst = { turn, at: tip.join(' ') }; } }
	}

	assert.ok(curved >= 8, `${curved} of the lines run on an arc (the ones to the base corners and the far tips, not the straight one to the point of the top crystal)`);
	assert.ok(worst.turn <= 3, `the outline of a ridge line turns by ${worst.turn.toFixed(1)} degrees where it starts to narrow into the tip at ${worst.at}`);
});

// Lines that meet on an edge they share (two bright lines in a mitre at a junction, two dark lines round it, a bright line and the shadow beside it) are anti-aliased on that edge, each
// lets some of what lies under them through, and a hairline of the face shows along it as soon as the drawing is zoomed in (reported, with three crops of the junctions: "there are still
// seams and gaps where the lines meet in the middle"). So every line is also stroked in its own colour, which reaches past its polygon over the line next to it, and a shadow lies under the
// bright line beside it by more than that (the polygons used to touch exactly).
test('emupedia-logo.svg lets the ridge lines of a crystal overlap where they meet, so that no hairline shows between them', () => {
	const svg = fs.readFileSync(path.join(logoFolder, 'emupedia-logo.svg'), 'utf8');
	const lines = ridgeLinesIn(svg);
	const unstroked = lines.filter((line) => line.stroke !== line.fill || !(line.strokeWidth >= 0.3 && line.strokeWidth <= 1));

	assert.ok(lines.length >= 17, `${lines.length} ridge lines and shadows`);
	assert.equal(unstroked.length, 0, `${unstroked.length} of ${lines.length} ridge lines are not stroked in their own colour, 0.3 to 1 px wide, the first: ${unstroked[0] && unstroked[0].points.join(' L ')}`);

	let pairs = 0;
	let least = Infinity;

	for (const light of lines.filter((line) => line.points.length === 6)) {
		for (const shadow of lines.filter((line) => line.points.length === 5)) {
			if (Math.hypot(...lineTip(light).map((v, i) => v - lineTip(shadow)[i])) > 0.01) { continue; } // a ridge's line and its shadow end in the same corner

			pairs++;
			least = Math.min(least, overlap(light, shadow));
		}
	}

	assert.ok(pairs >= 7, `${pairs} bright lines with a shadow beside them`);
	assert.ok(least >= 0.3, `a shadow lies under the bright line beside it by only ${least.toFixed(2)} px (touching leaves a hairline of the face)`);
});

// At the junction of a crystal the dark lines of the two ridges that bound the lit face bend round its corner, and the bright lines of the picture lie beside them, not over them. The ridge
// without a shadow (the one that leads away from the lit face) is a line of the colour of the dark face, and it was drawn last: its square start lay over the corner where the dark lines
// meet, a small orange block in the bend (reported: "the lines for top arrow still don't look good where they meet, it seems a line is overlapping the others"). A ridge line that is drawn
// after a shadow of another ridge must not lie over it, so the lines without a shadow are drawn first. (The lines that have a shadow of their own may end a shadow of another ridge, as
// the picture's bright lines do: the orange line beside the vertical ridge of a hook runs into the yellow line of the ridge that leads right.)
test('emupedia-logo.svg draws no ridge line without a shadow over the shadow of another ridge: where they meet, it lies underneath', () => {
	const svg = fs.readFileSync(path.join(logoFolder, 'emupedia-logo.svg'), 'utf8');
	const lines = ridgeLinesIn(svg);
	const shadows = lines.filter((line) => line.points.length === 5);
	const bare = bareRidgesIn(lines); // the ridges with no shadow
	const covered = [];

	assert.ok(bare.length >= 1, 'a ridge without a shadow: the one that leads away from the lit face of the top crystal');

	for (const light of bare) {
		for (const shadow of shadows) {
			if (lines.indexOf(light) > lines.indexOf(shadow) && overlap(shadow, light) >= 0.25) { covered.push(`${overlap(shadow, light).toFixed(2)} px at ${light.xy[1].join(' ')}`); }
		}
	}

	assert.equal(covered.length, 0, `${covered.length} ridge lines without a shadow are drawn over a shadow of another ridge: ${covered.join(', ')}`);
});

// The bright lines of the two ridges that bound the lit face of a crystal bend round its corner at the junction, as in the picture. Each of them starts in a point (the junction) between
// two corners cut on the bisectors with the other ridges; on the outside of the bend the corner of one line was cut on the bisector with the third ridge instead, which left a small
// wedge beside the junction that neither line covered, and the face (or the third ridge) showed through it: a chip of orange between the yellow and the red line. So the two lines are
// mitred together on both sides, the inside and the outside of the bend, and share their corners there.
test('emupedia-logo.svg joins the bright lines that bound the lit face of a crystal in a mitre on both sides of the bend', () => {
	const svg = fs.readFileSync(path.join(logoFolder, 'emupedia-logo.svg'), 'utf8');
	const lights = ridgeLinesIn(svg).filter((line) => line.points.length === 6);
	const junctions = new Map();

	for (const light of lights) { junctions.set(light.points[1], [...(junctions.get(light.points[1]) || []), light]); }

	assert.equal(junctions.size, 3, 'three crystals, three junctions');

	for (const [junction, group] of junctions) {
		let shared = 0;

		for (let i = 0; i < group.length; i++) {
			for (let j = i + 1; j < group.length; j++) {
				for (const a of [group[i].xy[0], group[i].xy[2]]) {
					for (const b of [group[j].xy[0], group[j].xy[2]]) { if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05) { shared++; } }
				}
			}
		}

		// The third ridge is not cut on the bisectors: a faint one (the top crystal) is drawn first, under everything, and a line of its own (the hooks) starts square at the junction, under
		// the bend, so that the two lines of the lit face meet only each other: in a mitre inside the bend and one outside it.
		assert.equal(shared, 2, `at the junction ${junction} the bright lines share ${shared} start corners, not 2`);
	}
});

// The three crystals are alike at the bottom: each ends in a concave arc round its ball, 11 px from it, between two sharp corners (reported, with three crops of the crystals: "the top
// arrow is inconsistent with the others that have a bottom curve, all should have a bottom curve not straight lines"; the top one had a notch of two straight edges, as the picture has).
// Each crystal's outline, before the thin line is drawn inside it, is a path of three corners, one edge of which is an arc of radius 69 (the ball's 58 and 11) whose ends lie on the
// circle round the ball.
test('emupedia-logo.svg ends all three crystals in an arc round their ball, the same distance from each, not in straight edges', () => {
	const svg = fs.readFileSync(path.join(logoFolder, 'emupedia-logo.svg'), 'utf8');
	const balls = [[510, 227.2], [207.3, 767], [812.7, 767]];
	const crystals = [...svg.matchAll(/<path d="(M[^"]*A69 69 [^"]*)"\/>/g)].map(([, d]) => d.match(/[MLA][^MLAZ]*/g).map((part) => ({ type: part[0], numbers: part.slice(1).trim().split(/[\s,]+/).map(Number) }))).filter((commands) => {
		const corners = new Set(commands.map(({ numbers }) => numbers.slice(-2).join(' ')));

		return corners.size === 3; // the piece at the bottom right has an arc of the same radius (its notch round the ball) but many more corners
	});

	assert.equal(crystals.length, 3, `${crystals.length} crystals with an arc of radius 69 and three corners`);

	const used = [];

	for (const commands of crystals) {
		const arcAt = commands.findIndex(({ type }) => type === 'A');
		const from = commands[arcAt - 1].numbers.slice(-2);
		const to = commands[arcAt].numbers.slice(-2);
		const ball = balls.findIndex(([x, y]) => Math.hypot(from[0] - x, from[1] - y) < 69.3 && Math.hypot(from[0] - x, from[1] - y) > 68.7 && Math.hypot(to[0] - x, to[1] - y) < 69.3 && Math.hypot(to[0] - x, to[1] - y) > 68.7);

		assert.ok(ball >= 0, `the arc from ${from.join(' ')} to ${to.join(' ')} has both ends 69 px (the ball's 58 and 11) from the centre of one ball`);
		used.push(ball);
		assert.equal(commands.filter(({ type }) => type === 'L').length, 2, 'the other two edges are straight lines, one arc and two lines make the three edges');
		assert.equal(commands.filter(({ type }) => type === 'A').length, 1, 'one arc');
	}

	assert.deepEqual(used.sort(), [0, 1, 2], 'one crystal round each ball');
});

// Every ball sits in a round hollow: the crystals and the gear pieces next to it end in arcs of the same circle, 11 px outside the ball (radius 69 for the ball's 58) and concentric
// with it, between corners that lie on that circle (reported, with three crops, two of them with red boxes on straight edges beside a ball: "the zones in red boxes should be circular
// like it is for the example", the example being the right ball, where the piece at the bottom right wraps the ball). Before, the pieces under the top ball had a V-shaped valley, the
// side piece a straight tooth and the bottom piece a gentle arc of radius 185 beside the left ball. Round the top ball: the crystal and the two top pieces; round the left ball: the hook,
// the side piece and the bottom piece; round the right ball: the hook and the piece at the bottom right, whose notch carries the tooth.
draftTest('emupedia-logo-v0.svg shows every ball in a round hollow: the pieces and the crystal beside it end in arcs of one circle round it', () => {
	const svg = fs.readFileSync(path.join(logoFolder, V0), 'utf8');
	const base = svg.match(/<g fill="#[0-9a-f]{6}">([\s\S]*?)<\/g>/)[1];
	const balls = [[510, 227.2], [207.3, 767], [812.7, 767]];
	const counts = [0, 0, 0];

	for (const [, d] of base.matchAll(/<path d="([^"]*)"/g)) {
		let at = null;

		for (const part of d.match(/[MLA][^MLAZ]*/g)) {
			const numbers = part.slice(1).trim().split(/[\s,]+/).map(Number);

			if (part[0] === 'A' && Math.abs(numbers[0] - 69) < 0.01) {
				const to = [numbers[5], numbers[6]];
				const ball = balls.findIndex(([x, y]) => [at, to].every((p) => Math.abs(Math.hypot(p[0] - x, p[1] - y) - 69) < 0.25));

				assert.ok(ball >= 0, `the arc from ${at.join(' ')} to ${to.join(' ')} has both ends 69 px from the centre of one ball`);
				counts[ball]++;
			}

			at = part[0] === 'A' ? [numbers[5], numbers[6]] : [numbers[0], numbers[1]];
		}
	}

	assert.deepEqual(counts, [3, 3, 2], 'arcs round the top ball (the crystal and the two top pieces), the left ball (the hook, the side piece and the bottom piece) and the right ball (the hook and the piece at the bottom right)');
	assert.ok(!/A185 185/.test(svg), 'the bottom piece has no flat arc of radius 185 any more');
});

// The stripes of a bevel are quadrilaterals along an edge. Moved inward to the depth of its stripes, a short edge between sharp corners goes right through itself (the tip of the bar
// of the "e" is a chamfer of 23 px, and its stripes 18 px deep) and its stripes turn into bow-ties, two triangles that overlap the stripes of the edges next to them (reported: "where
// the lines overlap in the middle they overlap strangely"). So no four-cornered line shape in the file crosses itself.
for (const name of LOGO_FILES) (name === SHIPPED_LOGO || process.env.LOOKANDFEEL_DRAFTS ? test : test.skip)(`${name} has no bow-tie stripes: a stripe along an edge never crosses itself`, () => {
	const svg = fs.readFileSync(path.join(logoFolder, name), 'utf8');
	const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
	const crosses = (p1, p2, p3, p4) => turn(p1, p2, p3) * turn(p1, p2, p4) < 0 && turn(p3, p4, p1) * turn(p3, p4, p2) < 0;
	// (a stripe is the quad that its first part draws, with the slivers across its corner lines and under the face as parts after it; they are quads too and may not cross themselves either)
	const quads = [...svg.matchAll(/<path d="(M[\d.\- L]+Z(?:M[\d.\- L]+Z)*)" fill="[^"]*"\/>/g)].flatMap(([, d]) => d.split('Z').filter(Boolean).map((part) => part.slice(1).split('L').map((p) => p.trim().split(' ').map(Number)))).filter((p) => p.length === 4);
	const bad = quads.filter((p) => crosses(p[0], p[1], p[2], p[3]) || crosses(p[1], p[2], p[3], p[0]));

	assert.ok(quads.length >= 150, `${quads.length} stripes (the bevels of the six pieces, the rims of the crystals and the ridge lines)`);
	assert.equal(bad.length, 0, `${bad.length} stripes cross themselves, the first at ${bad[0] && bad[0].map((p) => p.join(' ')).join(' L ')}`);
});

// (the four corners of a stripe whose end sides are polylines through the corners of the levels, 0.1 to 0.5 px off the chord (a tapered corner): its first point and the three more, in
// order, that make the quadrilateral of the largest area; null where it is thicker than 5 px: only the thin lines of the ring are read so; a thick stripe with such a side was left out before, as before)
const simplified = (points) => {
	const area = (q) => Math.abs(q.reduce((sum, [x, y], i) => sum + x * q[(i + 1) % q.length][1] - q[(i + 1) % q.length][0] * y, 0)) / 2;
	let best = { size: -1, quad: points.slice(0, 4) };

	for (let j = 1; j < points.length - 2; j++) {
		for (let k = j + 1; k < points.length - 1; k++) {
			for (let l = k + 1; l < points.length; l++) {
				const quad = [points[0], points[j], points[k], points[l]];
				const size = area(quad);

				if (size > best.size) { best = { size, quad }; }
			}
		}
	}

	const longest = Math.max(...best.quad.map((q, i) => Math.hypot(q[0] - best.quad[(i + 1) % 4][0], q[1] - best.quad[(i + 1) % 4][1])));

	return best.size / (longest || 1) <= 5 ? best.quad : null;
};
// Seams between the shapes of the bevels (reported: "seams present", "fix seam", "there also seams and gaps"). The stripes of two edges lie on the two sides of a corner line and the ends
// of the stripes of one edge on one line, but every coordinate is rounded to 0.01 px, and a polyline end side that one stripe follows and the next one cuts as a chord was 0.1 px off it: a
// hole 0.02 px wide between two shapes, through which the base of the bevel showed as a hairline in a renderer that does not cover it (the one in an editor's preview, not Chrome's, which
// shows the faintest line too, at a high zoom). A hole is a point 0.004 px off a side of a shape that no shape covers, with a covered point 0.06 px further on the same side: the outline of
// the logo has none (nothing is covered beyond it), the old drawing had 4 places of them.
for (const name of LOGO_FILES) (name === SHIPPED_LOGO || process.env.LOOKANDFEEL_DRAFTS ? test : test.skip)(`${name} has no hairline hole between the shapes of its bevels`, () => {
	const svg = fs.readFileSync(path.join(logoFolder, name), 'utf8');
	const ridge = (fill) => fill.startsWith('url(#') && /stop-opacity/.test((svg.match(new RegExp(`<linearGradient id="${fill.slice(5, -1)}"[\\s\\S]*?</linearGradient>`)) || [''])[0]);
	// (the arcs are flattened into chords of 1 px, 0.002 px off the circle: a path is lines and arcs, and the numbers of an arc are not corners)
	const flatten = (d) => {
		const polys = [];
		let current = null;

		for (const [, command, rest] of d.matchAll(/([MLAZ])([^MLAZ]*)/g)) {
			const numbers = rest.trim().split(/[ ,]+/).filter(Boolean).map(Number);

			if (command === 'M') {
				current = [[numbers[0], numbers[1]]];
				polys.push(current);
			} else if (command === 'L') {
				current.push([numbers[0], numbers[1]]);
			} else if (command === 'A') {
				const [radius, , , large, sweep, x, y] = numbers;
				const [x0, y0] = current[current.length - 1];
				const chord = Math.hypot(x - x0, y - y0);
				const height = Math.sqrt(Math.max(0, radius * radius - (chord / 2) ** 2));
				let pick = null;

				for (const side of [1, -1]) { // (of the two circles through both ends, the one whose arc on the sweep side is large or small, as the flag says)
					const [cx, cy] = [(x0 + x) / 2 + side * height * (-(y - y0) / chord), (y0 + y) / 2 + side * height * ((x - x0) / chord)];
					const start = Math.atan2(y0 - cy, x0 - cx);
					let end = Math.atan2(y - cy, x - cx);

					if (sweep && end < start) { end += 2 * Math.PI; } else if (!sweep && end > start) { end -= 2 * Math.PI; }

					if ((Math.abs(end - start) > Math.PI) === Boolean(large)) { pick = { cx, cy, start, end }; }
				}

				const steps = Math.max(2, Math.ceil(Math.abs(pick.end - pick.start) * radius));

				for (let i = 1; i <= steps; i++) {
					const angle = pick.start + (pick.end - pick.start) * i / steps;

					current.push([pick.cx + radius * Math.cos(angle), pick.cy + radius * Math.sin(angle)]);
				}
			}
		}

		return polys;
	};
	const shapes = [...svg.matchAll(/<path d="([^"]*)" fill="([^"]*)"\/>/g)].filter(([, , fill]) => !ridge(fill)).map(([, d]) => {
		const polys = flatten(d);
		const all = polys.flat();

		return { polys, box: [Math.min(...all.map((q) => q[0])), Math.min(...all.map((q) => q[1])), Math.max(...all.map((q) => q[0])), Math.max(...all.map((q) => q[1]))] };
	});
	const winding = (pts, x, y) => {
		let w = 0;

		for (let i = 0; i < pts.length; i++) {
			const [[xi, yi], [xj, yj]] = [pts[i], pts[(i + 1) % pts.length]];
			const side = (xj - xi) * (y - yi) - (x - xi) * (yj - yi);

			if (yi <= y) { if (yj > y && side > 0) { w++; } } else if (yj <= y && side < 0) { w--; }
		}

		return w;
	};
	// (the shapes by the squares of 8 px that their boxes touch, so that a point is tried against the few shapes near it)
	const cells = new Map();

	for (const shape of shapes) {
		for (let i = Math.floor(shape.box[0] / 8); i <= Math.floor(shape.box[2] / 8); i++) {
			for (let j = Math.floor(shape.box[1] / 8); j <= Math.floor(shape.box[3] / 8); j++) { cells.set(i * 4096 + j, [...(cells.get(i * 4096 + j) || []), shape]); }
		}
	}

	const covered = (x, y) => (cells.get(Math.floor(x / 8) * 4096 + Math.floor(y / 8)) || []).some((shape) => x >= shape.box[0] && x <= shape.box[2] && y >= shape.box[1] && y <= shape.box[3] && shape.polys.reduce((w, poly) => w + winding(poly, x, y), 0) !== 0);
	const holes = [];

	for (const shape of shapes) {
		for (const poly of shape.polys) {
			for (let i = 0; i < poly.length; i++) {
				const [a, b] = [poly[i], poly[(i + 1) % poly.length]];
				const length = Math.hypot(b[0] - a[0], b[1] - a[1]);

				if (length < 0.3) { continue; }

				const normal = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];

				for (const t of length < 2 ? [0.5] : [0.25, 0.5, 0.75]) {
					const q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

					for (const side of [1, -1]) {
						if (!covered(q[0] + side * 0.004 * normal[0], q[1] + side * 0.004 * normal[1]) && covered(q[0] + side * 0.06 * normal[0], q[1] + side * 0.06 * normal[1])) { holes.push(q.map((v) => v.toFixed(2)).join(', ')); }
					}
				}
			}
		}
	}

	assert.deepEqual(holes, [], `hairline holes between shapes at: ${[...new Set(holes)].slice(0, 6).join('; ')}`);
});

// The corners of the vertices of a path's first part (a stripe: lines and arcs; the endpoint of an arc is a corner like any other).
const cornersOf = (d) => [...d.split('M').filter(Boolean)[0].matchAll(/([LAZ]?)([^LAZ]*)/g)].flatMap(([, command, rest]) => {
	const numbers = rest.trim().split(/[ ,]+/).filter(Boolean).map(Number);

	return command === 'Z' || numbers.length < 2 ? [] : [numbers.slice(-2)];
});
// Where two edges of a piece bend by more than half a pixel and their bands differ in colour (the lower left corner of the left side piece, the corner under the top ball) the thin lines
// and the bands of both edges end on one straight line from the outer corner V to the corner of the face F, the "hip" (reported with a red line from V to F: "the red line is not followed",
// "the red line is very thin but it should be followed"). Each such stripe has its end side on the line (0.02 px off it), and the end sides of the four wide bands follow one another from the
// first band, near the corner, to F, each starting on the line where the one before ends or earlier: no step, no wedge of another colour between them.
draftTest('emupedia-logo-v0.svg ends the bands of the corners with a bend and two colours on one straight line from the outer corner to the corner of the face', () => {
	const svg = fs.readFileSync(path.join(logoFolder, V0), 'utf8');
	const shapes = [...svg.matchAll(/<path d="([^"]*)" fill="([^"]*)"\/>/g)].map(([, d]) => cornersOf(d));

	// (two straight edges, at the bar of the "e": the 0.6 px that each stripe is drawn back over the one before it ends 0.1 px back along its edge, END_BACK, and is that far off the line)
	for (const [V, F, tolerance = 0.02] of [[[368.88, 484.93], [362.02, 472.78]], [[505, 296.02], [499.06, 309.81]], [[515, 296.02], [530.43, 310.75]], [[364.08, 493.74], [350.05, 500.28]], [[505, 730.92], [493.29, 743.49]], [[515, 730.92], [524, 743.27]], [[365.14, 643.31], [362.11, 664.35]], [[414.1, 510.8], [418.28, 529.21], 0.12], [[355.2, 584.9], [373.3, 585.81], 0.12]]) {
		const length = Math.hypot(F[0] - V[0], F[1] - V[1]);
		const u = [(F[0] - V[0]) / length, (F[1] - V[1]) / length];
		const along = ([x, y]) => [(x - V[0]) * u[0] + (y - V[1]) * u[1], (x - V[0]) * u[1] - (y - V[1]) * u[0]];
		// (the end sides: the sides of a stripe with both ends on the line, longer than 0.8 px)
		const sides = shapes.flatMap((corners) => corners.map((c, i) => [along(c), along(corners[(i + 1) % corners.length])]).filter(([a, b]) => Math.abs(a[1]) <= tolerance && Math.abs(b[1]) <= tolerance && Math.min(a[0], b[0]) > -0.05 && Math.max(a[0], b[0]) < length + 0.05 && Math.abs(a[0] - b[0]) > 0.8).map(([a, b]) => [Math.min(a[0], b[0]), Math.max(a[0], b[0])])).sort((a, b) => a[0] - b[0]);
		const label = `the corner at ${V.join(', ')} (to the face corner ${F.join(', ')})`;

		assert.ok(sides.length >= 3, `${label}: ${sides.length} end sides lie on the line from the corner to the face corner, each of the wide bands (three or four) has one`);
		assert.ok(sides[0][0] <= 1.2, `${label}: the first band's end side starts ${sides[0][0].toFixed(2)} px from the corner`);
		assert.ok(Math.max(...sides.map((s) => s[1])) >= length - 0.02, `${label}: the end sides stop ${(length - Math.max(...sides.map((s) => s[1]))).toFixed(2)} px short of the corner of the face`);
		sides.slice(1).forEach((side, i) => assert.ok(side[0] <= sides[i][1] + 0.02, `${label}: a gap of ${(side[0] - sides[i][1]).toFixed(2)} px on the line, after ${sides[i][1].toFixed(2)} px from the corner`));
	}
});

// the outer sides at the two upper seams of a logo: for each top piece, its vertical side (at x = 270 or 750), the two sides of the tip of the piece at the side (the corners that come next to
// the tip in its outline: the one above it and the one below it) and, from the upper corner on, the next side up to the seam
const outerSidesOf = (pieces, joined) => {
	const [x, y] = [(list) => list.map((c) => c[0]), (list) => list.map((c) => c[1])];
	const ring = [...new Map(joined.map((c) => [c.join(','), c])).values()]; // (a corner once: a closed path names its first corner twice)
	const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);

	return pieces.filter((corners) => Math.max(...y(corners)) < 500 && Math.min(...y(corners)) > 200).map((corners) => {
		const left = Math.max(...x(corners)) < 510;
		const ends = [...new Map(corners.filter((c) => Math.abs(c[0] - (left ? 270 : 750)) < 0.01).map((c) => [c.join(','), c])).values()];
		const tip = ring.reduce((far, c) => ((left ? c[0] < far[0] : c[0] > far[0]) ? c : far));
		const at = ring.indexOf(tip);
		const next = [ring[(at + ring.length - 1) % ring.length], ring[(at + 1) % ring.length]].sort((p, q) => p[1] - q[1]); // (above, below)
		const beyond = ring[(ring.indexOf(next[0]) + (ring.indexOf(next[0]) === (at + 1) % ring.length ? 1 : ring.length - 1)) % ring.length];

		ends.sort((p, q) => p[1] - q[1]);

		return { left, vertical: Math.abs(ends[0][1] - ends[1][1]), top: ends[0], bottom: ends[1], tip, corner: next[0], axis: left ? 270 : 750, upper: dist(tip, next[0]), lower: dist(tip, next[1]), bend: dist(next[0], beyond), steep: Math.atan2(Math.abs(beyond[1] - next[0][1]), Math.abs(beyond[0] - next[0][0])) * 180 / Math.PI, ends: ends.length };
	});
};

// emupedia-logo-v2.svg: the drawing with some features of the old logo (emupedia-logo-old.png), marked one at a time. (1) The bar of the "e" runs on into the piece at the side with no seam
// between them ("connect"): the piece at the side, the bar and the piece at the right side are one shape, whose outline meets the hub (the circle of 163.5 px round 510, 567.5) where the
// top edge of the bar (y = 510.8) and its bottom edge (y = 603) end, and whose bevel and face go on across the joint. (2) The mouth, between the bottom edge of the bar and the top of the
// piece at the bottom right, is wider ("increase gap"): 24 px where the seams are 10, the old logo has 38 px of 1200 from face to face. (3) "there should be symmetry": the hole above the
// bar is a half disc, the hub on the right of it is as on the left (the seam above the bar ended on the top edge of the bar, 34 px inside the hole, on the right, and on the hub on the left),
// and "the split should be in the middle": the piece at the bottom right is split as the one on the left is, the seam being the mirror image of the one on the left, into the body (the mirror
// image of the piece at the bottom left) and the arm below the mouth. (4) "the splits pass virtually in the center of the circles ... they need to split symmetrically in 2 halves": the four
// slanted seams are radii of the hub, the line from its centre (510, 567.5) through the centre of the ball at the bottom left (207.3, 767), which is 33.4 degrees to the horizontal, and its mirror
// images: the two corners on the hub that a seam leaves, one on each side, are 5 px either side of the radius and their middle is on it (the crystals are the old ones: "the arrows now are very different,
// copy them from old version", the reply to a first try that put their tips on the radii). (5) "the sides marked by red lines should be same size": on each side the vertical outer side of the top piece, from the top of its tooth to the
// seam, and the slanted outer side of the piece at the side, from the seam to its tip, are one length, as in the old logo (117 and 116 px of its 1200).
draftTest('emupedia-logo-v2.svg has the bar of the "e" joined to the piece at the side and a wider mouth than the seams', () => {
	const svg = fs.readFileSync(path.join(logoFolder, 'new/emupedia-logo-v2.svg'), 'utf8');
	const pieces = [...svg.match(/<g fill="#[0-9a-f]{6}">([\s\S]*?)<\/g>/)[1].matchAll(/<path d="([^"]*)"\/>/g)].map(([, d]) => cornersOf(d));
	const onHub = (c) => Math.abs(Math.hypot(c[0] - 510, c[1] - 567.5) - 163.5) < 0.05;
	const [x, y] = [(list) => list.map((c) => c[0]), (list) => list.map((c) => c[1])];
	const joined = pieces.filter((corners) => Math.min(...x(corners)) < 220 && Math.max(...x(corners)) > 800);

	assert.equal(pieces.length, 9, `${pieces.length} pieces and crystals: the top two, the "e", the bottom two, the arm, three crystals`);
	assert.equal(joined.length, 1, `${joined.length} pieces reach from the tip at the left to the tip at the right, the piece at the side and the bar are one`);
	assert.ok(joined[0].some((c) => Math.abs(c[1] - 510.8) < 0.01 && onHub(c)) && joined[0].some((c) => Math.abs(c[1] - 603) < 0.01 && onHub(c)), 'the top edge and the bottom edge of the bar end on the hub, against the piece at the side');

	const mouth = pieces.filter((corners) => Math.min(...y(corners)) > 603 && Math.max(...x(corners)) > 780 && Math.min(...x(corners)) < 700);

	assert.equal(mouth.length, 1, 'the arm, at the bottom right, has its top below the bar');
	assert.ok(Math.min(...y(mouth[0])) - 603 >= 20 && Math.min(...y(mouth[0])) - 603 <= 40, `the mouth is ${(Math.min(...y(mouth[0])) - 603).toFixed(1)} px between the bar and the piece below, 24 are asked for (the seams are 10)`);

	// the outline of the "e" has a mirror image for every corner that lies on the hub above the bar (the two ends of the seams at the top and of the top edge of the bar) ...
	const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.05;
	const above = joined[0].filter((c) => onHub(c) && c[1] < 520);

	assert.equal(above.length, 4, `${above.length} corners of the "e" lie on the hub above the bar: the ends of the two seams and of the top edge of the bar`);
	above.forEach((c) => assert.ok(above.some((d) => near([1020 - c[0], c[1]], d)), `the corner ${c.join(', ')} on the hub has no mirror image`));

	// ... and the arm and the body below the seam on the right are the mirror images of the corner of the piece at the side and of the piece at the bottom left at the seam on the left
	const bottomLeft = pieces.filter((corners) => Math.max(...x(corners)) < 510 && Math.min(...y(corners)) > 600 && Math.min(...x(corners)) > 240);
	const body = pieces.filter((corners) => Math.min(...x(corners)) > 510 && Math.min(...y(corners)) > 600 && Math.max(...x(corners)) < 780);

	// the seams: for each of the four radii the corners on the hub, one each side of it
	const angle = Math.atan2(767 - 567.5, 510 - 207.3);
	const onTheHub = [...new Map(pieces.flat().filter(onHub).map((c) => [c.map((v) => v.toFixed(2)).join(','), c])).values()]; // (a corner once: a closed path names its first corner twice)

	for (const theta of [Math.PI + angle, Math.PI - angle, -angle, angle]) {
		const radius = [510 + 163.5 * Math.cos(theta), 567.5 + 163.5 * Math.sin(theta)];
		const sides = onTheHub.filter((c) => Math.hypot(c[0] - radius[0], c[1] - radius[1]) < 6.5);

		assert.equal(sides.length, 2, `${sides.length} corners on the hub at the seam through ${radius.map((v) => v.toFixed(1)).join(', ')}, one on each side of it`);
		assert.ok(Math.hypot((sides[0][0] + sides[1][0]) / 2 - radius[0], (sides[0][1] + sides[1][1]) / 2 - radius[1]) < 0.1, `the seam at ${radius.map((v) => v.toFixed(1)).join(', ')} is not centred on the radius of the hub: its two corners are not the same distance either side of it`);
	}

	// the crystals at the bottom are those of emupedia-logo-v0.svg, unchanged
	const oldSvg = fs.readFileSync(path.join(logoFolder, V0), 'utf8');
	const wasHooks = (text) => [...text.matchAll(/<path d="([^"]*)" fill="[^"]*"\/>/g)].map(([, d]) => d).filter((d) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].every((p) => (Number(p[1]) < 215 && Number(p[2]) > 740) || (Number(p[1]) > 805 && Number(p[2]) > 740)));
	const [theirs, ours] = [wasHooks(oldSvg), wasHooks(svg)];

	assert.ok(theirs.length >= 8, `${theirs.length} shapes round the crystals at the bottom`);
	assert.deepEqual(ours.sort(), theirs.sort(), 'the crystals at the bottom have the shapes that they have in emupedia-logo-v0.svg');

	// the outer sides at each upper seam: the vertical one of the top piece and the two of the tip of the piece at the side (the upper one ends in a bend, a short steep side goes on up to the
	// seam), one length, on the left and the right, as in the old logo
	const sides = outerSidesOf(pieces, joined[0]);

	assert.equal(sides.length, 2, 'the two top pieces');
	sides.forEach(({ left, vertical, upper, lower, bend, steep }) => {
		assert.ok(Math.abs(vertical - upper) < 0.1, `${left ? 'left' : 'right'}: the vertical side of the top piece is ${vertical.toFixed(1)} px and the upper slanted side of the piece at the side ${upper.toFixed(1)} px`);
		assert.ok(Math.abs(vertical - lower) < 0.1, `${left ? 'left' : 'right'}: the vertical side of the top piece is ${vertical.toFixed(1)} px and the lower slanted side of the piece at the side ${lower.toFixed(1)} px`);
		assert.ok(bend < vertical && steep > 55 && steep < 70, `${left ? 'left' : 'right'}: the upper side ends in a bend and a short steep side up to the seam, ${bend.toFixed(1)} px at ${steep.toFixed(1)} degrees (the old logo has 61)`);
	});

	assert.equal(bottomLeft.length, 1, 'one piece at the bottom left');
	assert.equal(body.length, 1, 'one piece at the bottom right below the seam');
	assert.ok(bottomLeft[0].every((c) => body[0].some((d) => near([1020 - c[0], c[1]], d))) && body[0].every((c) => bottomLeft[0].some((d) => near([1020 - c[0], c[1]], d))), 'the piece at the bottom right is the mirror image of the one at the bottom left');
});

// emupedia-logo-v3.svg: the other way to the same end as the equal sides of v2, "Do B and C for C is considered v3": the sides at the upper seams are one length by the tooth of the top
// pieces being raised, not by a bend in the outline of the piece at the side (which is the one of emupedia-logo.svg). The first try raised it until the visible vertical side was as long as the
// visible slanted side, 162 px: "too pointy ... they should follow red lines", with the line of the vertical side and the line of the slanted side drawn on, on both sides, to where they cross
// (in the seam, below the seam corner of the top piece): chosen from three ways to read it, "Lower tooth, sides meet at crossing". So the line of the vertical side, from the top of the tooth,
// and the line of the slanted side, from the tip, are one length to their crossing, 144 px, the tooth 12 px above the tooth of emupedia-logo.svg. The seams are radial through the hub as in v2.
draftTest('emupedia-logo-v3.svg has the lines of the vertical side of the top pieces and of the slanted side of the piece at the side one length to where they cross', () => {
	const svg = fs.readFileSync(path.join(logoFolder, 'new/emupedia-logo-v3.svg'), 'utf8');
	const pieces = [...svg.match(/<g fill="#[0-9a-f]{6}">([\s\S]*?)<\/g>/)[1].matchAll(/<path d="([^"]*)"\/>/g)].map(([, d]) => cornersOf(d));
	const joined = pieces.filter((corners) => Math.min(...corners.map((c) => c[0])) < 220 && Math.max(...corners.map((c) => c[0])) > 800);

	assert.equal(pieces.length, 9, `${pieces.length} pieces and crystals: the top two, the "e", the bottom two, the arm, three crystals`);
	assert.equal(joined.length, 1, 'the piece at the side and the bar are one');

	const sides = outerSidesOf(pieces, joined[0]);

	assert.equal(sides.length, 2, 'the two top pieces');
	sides.forEach(({ left, tip, corner, axis, top, vertical }) => {
		const where = left ? 'left' : 'right';
		const crossing = [axis, tip[1] + (axis - tip[0]) / (corner[0] - tip[0]) * (corner[1] - tip[1])]; // (the slanted side goes on as a line to the vertical one)
		const [slanted, tall] = [Math.hypot(crossing[0] - tip[0], crossing[1] - tip[1]), crossing[1] - top[1]];

		assert.ok(crossing[1] > top[1] + vertical, `${where}: the lines cross at y = ${crossing[1].toFixed(1)}, below the seam end of the vertical side`);
		assert.ok(Math.abs(slanted - tall) < 0.1, `${where}: the slanted line is ${slanted.toFixed(1)} px from the tip to the crossing and the vertical line ${tall.toFixed(1)} px from the top of the tooth`);
		assert.ok(top[1] > 280 && top[1] < 300, `${where}: the tooth is at y = ${top[1].toFixed(1)}, a little above the tooth of the drawing (305) and far below the 241 of the first try, which was too pointy`);
	});
});

// emupedia-logo-v4.svg: "from v3 create v4 but with green changes", the reply to a picture of the logo with the outline of the piece at the side marked in green on both sides. v3 with the top
// pieces as they are (the tooth at y = 292.35), and the outline of the piece at the side: from the seam, on the line of the vertical side of the top piece (x = 270, 750), a straight side down
// and out to a tip, a straight side back in to a notch (a reflex corner) and one down and out again to the tooth at the ball; on the right the second side goes down to the line of the bottom
// edge of the bar instead, where the bar ends and the arm begins. The marks were measured on the picture: the tip (211.2, 494), the notch (283.9, 578.2) and the end of the bar (778.7, 603).
draftTest('emupedia-logo-v4.svg has the outline of the piece at the side that was marked in green: seam, tip, notch, ball, and the end of the bar on the right', () => {
	const svg = fs.readFileSync(path.join(logoFolder, 'new/emupedia-logo-v4.svg'), 'utf8');
	const pieces = [...svg.match(/<g fill="#[0-9a-f]{6}">([\s\S]*?)<\/g>/)[1].matchAll(/<path d="([^"]*)"\/>/g)].map(([, d]) => cornersOf(d));
	const joined = pieces.filter((corners) => Math.min(...corners.map((c) => c[0])) < 220 && Math.max(...corners.map((c) => c[0])) > 800);

	assert.equal(pieces.length, 9, `${pieces.length} pieces and crystals: the top two, the "e", the bottom two, the arm, three crystals`);
	assert.equal(joined.length, 1, 'the piece at the side and the bar are one');

	const ring = [...new Map(joined[0].map((c) => [c.join(','), c])).values()];
	const find = (x, y, within = 0.06) => ring.findIndex((c) => Math.hypot(c[0] - x, c[1] - y) < within);
	const turn = (i) => { const [a, b, c] = [ring[(i + ring.length - 1) % ring.length], ring[i], ring[(i + 1) % ring.length]]; return Math.sign((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])); };

	const [tip, notch, rightTip, end] = [find(211.2, 494), find(283.9, 578.2), find(1020 - 211.2, 494), find(778.7, 603)];

	assert.ok(tip >= 0 && notch >= 0 && rightTip >= 0 && end >= 0, `corners of the outline: tip ${tip}, notch ${notch}, tip on the right ${rightTip}, end of the bar ${end} (-1: missing)`);
	assert.equal(turn(tip), -turn(notch), 'the tip is a convex corner and the notch a reflex one: the outline turns the other way there');
	assert.equal(turn(rightTip), turn(tip), 'the tip on the right turns as the one on the left');

	// the sides from the seam to the tip: the seam corner of the piece is on the line of the vertical side of the top piece, on both sides
	for (const [x, at] of [[270, ring[(tip + ring.length - 1) % ring.length]], [750, ring[(rightTip + 1) % ring.length]]]) {
		assert.ok(Math.abs(at[0] - x) < 0.01 && at[1] > 405 && at[1] < 425, `the corner of the piece at the side at the seam is at ${at.join(', ')}, on the line x = ${x} and just under the seam`);
	}

	// the tip on the right is the mirror image of the one on the left, the bar ends on the line of its bottom edge, and the notch goes on down to the tooth at the ball
	assert.ok(Math.abs(ring[end][1] - 603) < 0.01, 'the right side from the tip ends on the bottom edge of the bar');

	const tooth = ring[(notch + 1) % ring.length];

	assert.ok(Math.hypot(tooth[0] - 212.8, tooth[1] - 698.9) < 1.5, `the tooth at the ball: ${tooth.join(', ')}`);

	// the top pieces are v3's: the tooth, 12 px above the tooth of the drawing
	const tops = pieces.filter((corners) => Math.max(...corners.map((c) => c[1])) < 500 && Math.min(...corners.map((c) => c[1])) > 200);

	assert.equal(tops.length, 2, 'the two top pieces');
	tops.forEach((corners) => assert.ok(corners.some((c) => (Math.abs(c[0] - 270) < 0.01 || Math.abs(c[0] - 750) < 0.01) && Math.abs(c[1] - 292.35) < 0.01), 'the tooth of the top piece is at y = 292.35, as in v3'));
});

// emupedia-logo-v5.svg: "starting from emupedia-logo-old.svg which is symmetric modify emupedia-logo-v2.svg to match and name it v5": the drawing of v2 on the geometry of the old logo, a hexagonal
// design: one hub, six seams that are radii of it 60 degrees apart, an outer ring from which the teeth rise, three balls on the radii at 90, 210 and 330 degrees and three crystals, one shape
// turned by 120 degrees, whose tips lie on the same radii. The old file is symmetric to a few px (its right half differs from the mirror image of its left by up to 5 px), so the drawing takes
// the left half and mirrors it. Its scale puts the hub of the old logo (164.5 of 1200) on the hub of this drawing (163.5).
draftTest('emupedia-logo-v5.svg has the geometry of emupedia-logo-old.svg, mirrored: its corners, six radial seams, three balls and three crystals on the radii', () => {
	const old = fs.readFileSync(path.join(logoFolder, 'old/emupedia-logo-old.svg'), 'utf8');
	const svg = fs.readFileSync(path.join(logoFolder, 'new/emupedia-logo-v5.svg'), 'utf8');
	const shift = Number(old.match(/translate\(0 (\d+)\)/)[1]); // (the old file is centred by a move of its drawing, see its first group)
	const scale = 163.5 / 164.5;
	const toNew = ([x, y]) => [510 + (x - 603.5) * scale, 567.5 + (y + shift - 733.5) * scale];
	const fold = ([x, y]) => [x > 510 ? 1020 - x : x, y];
	const vertices = (d) => { // the end points of the segments of a path of the old file, absolute
		const tokens = [...d.replace(/\s+/g, ' ').matchAll(/([MmLlHhVvCcSsZz])|(-?\d*\.?\d+)/g)].map((m) => m[1] || Number(m[2]));
		const out = [];
		let [i, command, current, start] = [0, '', [0, 0], [0, 0]];

		while (i < tokens.length) {
			if (typeof tokens[i] === 'string') { command = tokens[i++]; }

			const relative = command === command.toLowerCase();
			const upper = command.toUpperCase();
			const read = (n) => tokens.slice(i, i += n);
			const to = (x, y) => (relative ? [current[0] + x, current[1] + y] : [x, y]);

			if (upper === 'Z') { current = start; continue; }
			if (upper === 'M' || upper === 'L') { current = to(...read(2)); out.push(current); if (upper === 'M') { start = current; command = relative ? 'l' : 'L'; } } else if (upper === 'H') { current = [relative ? current[0] + read(1)[0] : read(1)[0], current[1]]; out.push(current); } else if (upper === 'V') { current = [current[0], relative ? current[1] + read(1)[0] : read(1)[0]]; out.push(current); } else if (upper === 'C') { const p = read(6); current = to(p[4], p[5]); out.push(current); } else if (upper === 'S') { const p = read(4); current = to(p[2], p[3]); out.push(current); } else { throw new Error(`path command ${command}`); }
		}

		return out;
	};
	const oldVertices = ['st6', 'st7'].flatMap((name) => vertices(old.match(new RegExp(`<path class="${name}" d="([^"]*)"`))[1])).map(toNew).map(fold);
	const shapes = [...svg.match(/<g fill="#[0-9a-f]{6}">([\s\S]*?)<\/g>/)[1].matchAll(/<path d="([^"]*)"\/>/g)].map(([, d]) => cornersOf(d).filter((c, i, all) => all.findIndex((o) => o.join(',') === c.join(',')) === i));
	const [pieces, crystals] = [shapes.slice(0, 6), shapes.slice(6)];

	assert.deepEqual(shapes.map((corners) => corners.length), [9, 9, 18, 9, 9, 4, 3, 3, 3], 'corners of the six pieces (the top two, the "e" with its bar, the bottom two, the arm) and of the three crystals');

	// the corners of the pieces are corners of the old drawing (a corner of the right half is compared with the mirror image of the old corners: the two halves of the old file differ by a few px)
	pieces.forEach((corners, n) => corners.forEach((c) => {
		const near = Math.min(...oldVertices.map((v) => Math.hypot(v[0] - fold(c)[0], v[1] - fold(c)[1])));

		assert.ok(near < 3.2, `piece ${n}: the corner ${c.map((v) => v.toFixed(1)).join(', ')} is ${near.toFixed(1)} px from the nearest corner of emupedia-logo-old.svg`);
	}));

	// the pieces on the right are the mirror images of the ones on the left
	const mirrorsOf = (a, b) => a.length === b.length && a.every((c) => b.some((d) => Math.hypot(1020 - c[0] - d[0], c[1] - d[1]) < 0.02));

	assert.ok(mirrorsOf(pieces[0], pieces[1]), 'the top right piece is the mirror image of the top left one');
	assert.ok(mirrorsOf(pieces[3], pieces[4]), 'the bottom right piece is the mirror image of the bottom left one');

	// the six seams are radii of the hub, 60 degrees apart: the two corners of a seam on the hub are one each side of the radius, and the same distance from it
	const onHub = [...new Map(pieces.flat().filter((c) => Math.abs(Math.hypot(c[0] - 510, c[1] - 567.5) - 163.5) < 0.05).map((c) => [c.map((v) => v.toFixed(2)).join(','), c])).values()];

	for (const degrees of [90, 150, 210, 270]) {
		const radius = [510 + 163.5 * Math.cos(degrees * Math.PI / 180), 567.5 - 163.5 * Math.sin(degrees * Math.PI / 180)];
		const sides = onHub.filter((c) => Math.hypot(c[0] - radius[0], c[1] - radius[1]) < 6);

		assert.equal(sides.length, 2, `${sides.length} corners on the hub at the seam of ${degrees} degrees`);
		assert.ok(Math.hypot((sides[0][0] + sides[1][0]) / 2 - radius[0], (sides[0][1] + sides[1][1]) / 2 - radius[1]) < 0.1, `the seam of ${degrees} degrees is not centred on its radius`);
	}

	// the outer ring and the teeth: every tip of a tooth is 390 of the old 1200 from the centre of the hub (the ring is 309.4)
	const reach = (c) => Math.hypot(c[0] - 510, c[1] - 567.5);
	const tips = pieces.flat().filter((c) => Math.abs(reach(c) - 390 * scale) < 0.05);

	assert.equal(new Set(tips.map((c) => c.map((v) => v.toFixed(1)).join(','))).size, 6, 'six teeth tips on the circle 390 px out: two each on the top pieces, the "e" and the bottom pieces');

	// the balls and the crystals: on the radii at 90, 210 and 330 degrees, 411.5 px from the hub, the tips of the crystals 230.8 farther
	const balls = [...new Map([...svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)].filter(([, , , r]) => Math.abs(Number(r) - 52.3 * scale) < 0.05).map(([, x, y]) => [`${x},${y}`, [Number(x), Number(y)]])).values()];

	assert.equal(balls.length, 3, `${balls.length} balls of the radius of the old logo (52.3 of 1200)`);
	[90, 210, 330].forEach((degrees) => {
		const at = (distance) => [510 + distance * scale * Math.cos(degrees * Math.PI / 180), 567.5 - distance * scale * Math.sin(degrees * Math.PI / 180)];
		const ball = balls.find((b) => Math.hypot(b[0] - at(411.5)[0], b[1] - at(411.5)[1]) < 0.1);
		const crystal = crystals.find((corners) => corners.some((c) => Math.hypot(c[0] - at(642.3)[0], c[1] - at(642.3)[1]) < 0.1));

		assert.ok(ball, `a ball 411.5 px from the hub at ${degrees} degrees`);
		assert.ok(crystal, `a crystal with its tip 642.3 px from the hub at ${degrees} degrees`);
	});
});

// Where a straight edge meets an arc and the thin lines go round the corner as one (both edges one colour: the outline of the side pieces and the crystals), the first stripes of the two
// edges, the outline, meet on one line from the outer corner to the inner corner, a single straight side that both have (reported with red boxes on the tips of the side pieces and the
// crystals: "a darker triangle", "a light triangle inside the tip", "a jag in the inner side of the outline"). The inner corner is the meeting of the two inner lines, and was the end of a
// bent line for the straight edge and another point for the arc: a triangle of the one colour over the other, 0.2 px2, that a renderer which shows thin shapes draws as a notch.
draftTest('emupedia-logo-v0.svg has the outline of an arc and a straight edge meet in one line, with one inner corner', () => {
	const svg = fs.readFileSync(path.join(logoFolder, V0), 'utf8');
	const shapes = [...svg.matchAll(/<path d="([^"]*)" fill="([^"]*)"\/>/g)].map(([, d]) => cornersOf(d));

	for (const V of [[360.74, 634.24], [245.15, 709.31], [273.18, 787.51]]) {
		// (the stripes of the outline; the sliver of the rim over the hip, 3 px at the most, is a path of its own and lies under the next edge's stripes)
		const at = shapes.filter((corners) => corners.some((c) => Math.hypot(c[0] - V[0], c[1] - V[1]) < 0.006) && corners.some((c) => Math.hypot(c[0] - V[0], c[1] - V[1]) > 4));
		const label = `the tip at ${V.join(', ')}`;

		assert.equal(at.length, 2, `${label}: ${at.length} shapes have a corner there, the outline of each edge has one`);
		at.forEach((corners) => assert.equal(corners.length, 4, `${label}: a stripe of the outline has ${corners.length} corners, its end side is one straight line`));

		const inner = at.map((corners) => corners.filter((c) => Math.hypot(c[0] - V[0], c[1] - V[1]) > 0.006 && Math.hypot(c[0] - V[0], c[1] - V[1]) < 2));

		assert.ok(inner[0].some((a) => inner[1].some((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.006)), `${label}: the two outlines have no inner corner in common (${inner.map((list) => list.map((c) => c.join(',')).join(' ')).join(' | ')})`);
	}
});

// The bevel of a piece is mitred: the stripes of one edge run to the corner line that it shares with the next edge, and the stripes of the next edge start on the other side of it, wherever
// each of them changes colour. Lined up by their number instead (the first of every edge at the first level, the last at the last), a stripe of one edge ended against a stripe of another
// depth on the next edge, and the two lay over one another in wedges and blobs at the corners (reported, with red boxes on the notch of the top left piece, on the strip along its seam
// edge and on the lower left corner of the top right piece: "some things are still not correct"). Stripes of different edges (told apart by the direction of their long sides) may only
// touch: the old drawing had 63 pairs overlapping by more than 0.3 px2, 123 px2 in all, up to 9 px2 in one.
test('emupedia-logo.svg lays the stripes of neighbouring edges side by side at the corners of a piece, not over one another', () => {
	const svg = fs.readFileSync(path.join(logoFolder, 'emupedia-logo.svg'), 'utf8');
	// (only the first part of a stripe's path: its slivers across the corner lines and under the face are meant to overlap the next stripe, which covers them)
	const quads = [...svg.matchAll(/<path d="(M[\d.\- L]+Z)(?:M[\d.\- L]+Z)*" fill="([^"]*)"\/>/g)].flatMap(([, d, fill]) => {
		if (fill.startsWith('url(#') && /stop-opacity/.test((svg.match(new RegExp(`<linearGradient id="${fill.slice(5, -1)}"[\\s\\S]*?</linearGradient>`)) || [''])[0])) { return []; } // a ridge line

		let xy = d.slice(1, -1).split('L').map((p) => p.trim().split(' ').map(Number));

		if (xy.length > 4 && xy.length <= 12) { xy = simplified(xy) || xy; } // (a polyline end side at the corner of a tapered edge: see bevelQuadsIn)

		return xy.length === 4 ? [{ xy, d }] : [];
	});
	const area = (poly) => Math.abs(poly.reduce((sum, [x, y], i) => sum + x * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * y, 0)) / 2;
	const clip = (subject, clipper) => { // Sutherland-Hodgman, with a convex clipper
		const orient = clipper.reduce((sum, [x, y], i) => sum + x * clipper[(i + 1) % clipper.length][1] - clipper[(i + 1) % clipper.length][0] * y, 0) > 0 ? 1 : -1;
		let out = subject;

		for (let i = 0; i < clipper.length && out.length; i++) {
			const [a, b] = [clipper[i], clipper[(i + 1) % clipper.length]];
			const side = (p) => orient * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
			const input = out;

			out = [];

			for (let j = 0; j < input.length; j++) {
				const [p, q] = [input[j], input[(j + 1) % input.length]];
				const [sp, sq] = [side(p), side(q)];

				if (sp >= 0) { out.push(p); }

				if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); }
			}
		}

		return out;
	};
	const direction = (q) => Math.atan2(q.xy[0][1] - q.xy[1][1], q.xy[0][0] - q.xy[1][0]); // the side from the second corner back to the first runs along the edge
	// two stripes of one edge: parallel, or (the bevel of a tapered edge is not as wide along all of it, so its stripes are not parallel) the foot of one is the head of the next, they
	// share a long side (the two long sides of a stripe are the first to the second corner and the fourth to the third)
	const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 3;
	const longSides = (q) => [[q.xy[0], q.xy[1]], [q.xy[3], q.xy[2]]];
	// (or their long sides lie on one line, to a pixel, over 5 px or more of it: a stripe that begins 0.6 px back in the band before it, with a tapered edge whose band ends along the
	// straight line of the corner, has its end points further than 3 px from the band's)
	const collinear = ([a, b], [c, d]) => {
		const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
		const off = (p) => Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / length;
		const along = (p) => ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / length;
		const [s, e] = [along(c), along(d)].sort((x, y) => x - y);

		return off(c) <= 1 && off(d) <= 1 && Math.min(length, e) - Math.max(0, s) >= 5;
	};
	const sharesSide = (p, q) => longSides(p).some(([a, b]) => longSides(q).some(([c, d]) => (near(a, c) && near(b, d)) || (near(a, d) && near(b, c)) || collinear([a, b], [c, d])));
	const sameEdge = (p, q) => { const d = Math.abs(direction(p) - direction(q)) % Math.PI; return Math.min(d, Math.PI - d) < 0.01 || sharesSide(p, q); };
	let total = 0;
	let worst = { area: 0, p: '', q: '' };
	const pairs = [];

	assert.ok(quads.length >= 150, `${quads.length} stripes`);

	for (let i = 0; i < quads.length; i++) {
		for (let j = i + 1; j < quads.length; j++) {
			if (sameEdge(quads[i], quads[j])) { continue; }

			const common = clip(quads[i].xy, quads[j].xy);
			const a = common.length > 2 ? area(common) : 0;

			if (a > 0.3) {
				total += a;
				pairs.push({ area: a, p: quads[i].d, q: quads[j].d });

				if (a > worst.area) { worst = { area: a, p: quads[i].d, q: quads[j].d }; }
			}
		}
	}

	assert.ok(total < 10, `stripes of different edges lie over one another by ${total.toFixed(1)} px2 in all, the largest pairs: ${pairs.sort((x, y) => y.area - x.area).slice(0, 6).map((x) => x.area.toFixed(1) + ' px2 ' + x.p.slice(0, 60) + ' and ' + x.q.slice(0, 60)).join('; ')}`);
	assert.ok(worst.area < 2.5, `two stripes of different edges overlap by ${worst.area.toFixed(1)} px2: ${worst.p} and ${worst.q}`);
});

// The stripes of the bevels as four-cornered shapes, with the corners and the thickness (area over the mean length of the long sides), in the order they are drawn: the first part of every
// path that is not a ridge line. A stripe that crosses the end of the body of the bevel, where the corner lines bend, is drawn as two pieces of one colour, the ring piece (the foot) first
// and the body piece right after it: that is one stripe here, as thick as the two together less the 0.6 px that the second starts before its own start.
const bevelQuadsIn = (svg) => {
	const ridgeIds = new Set(ridgeLinesIn(svg).map((line) => line.points.join('L')));
	const quads = [...svg.matchAll(/<path d="M([\d.\- L]+)Z(?:M[\d.\- L]+Z)*" fill="([^"]*)"\/>/g)].flatMap(([, d, fill]) => {
		if (ridgeIds.has(d.split('L').map((p) => p.trim()).join('L'))) { return []; }

		let p = d.split('L').map((q) => q.trim().split(' ').map(Number));

		// (the end side of a stripe at the corner of a tapered edge is a polyline through the corners of the levels, up to 0.5 px off the chord: it is four-cornered with those points left out)
		if (p.length > 4 && p.length <= 12) { p = simplified(p) || p; }

		if (p.length !== 4) { return []; }

		// (the slivers of the rims that end on a hip are paths of their own, under the stripes of the next edge, 0.6 px wide and 3 px long at the most: not stripes)
		if (Math.max(...p.map((q) => Math.hypot(q[0] - p[0][0], q[1] - p[0][1]))) < 3.2) { return []; }

		// how thick: the distance from the middle of the inner end of the quad (its third and fourth corners) to the line of its outer end (the first and the second). (Area over the mean length
		// of the long sides gives the same for a stripe, but a band whose inner end has shrunk to a point, like the one on the chamfer at the tip of the bar of the "e", comes out thin.)
		const [outer, inner] = [[p[1][0] - p[0][0], p[1][1] - p[0][1]], [(p[2][0] + p[3][0]) / 2 - p[0][0], (p[2][1] + p[3][1]) / 2 - p[0][1]]];

		return [{ p, thick: Math.abs(outer[0] * inner[1] - outer[1] * inner[0]) / (Math.hypot(...outer) || 1), d, fill }];
	});
	const along = (q) => Math.atan2(q.p[0][1] - q.p[1][1], q.p[0][0] - q.p[1][0]);

	for (let i = quads.length - 2; i >= 0; i--) {
		const turn = Math.abs(along(quads[i]) - along(quads[i + 1])) % Math.PI;

		if (quads[i].fill === quads[i + 1].fill && Math.min(turn, Math.PI - turn) < 0.01) {
			quads[i].thick += quads[i + 1].thick - 0.6;
			quads.splice(i + 1, 1);
		}
	}

	return quads;
};

// Where the bevel of a piece meets its face, the picture has two thin lines: a dark red one, a pixel, and a bright one beside it that fades into the face. They run round the piece, so at a
// corner the thin last stripes of two neighbouring edges meet and must look like one line bending, of about the same thickness. The cut into stripes had merged the dark line into the band
// above it and made the bright line 3 px or more on one edge and 1 px on the next, and the thick one began as a block that stuck out past the thin one (reported, with red squares on the
// corner of the notch of the bottom left piece and on the foot of the strip along its seam edge: "some more problems in red squares"; the other square was a long thin wedge of the strip's
// pale lines against the dark band, because the thin lines were moved inward by a fraction of the depth of their own edge, 10 px against 18, and ended on a long skew line: the last
// 3 px of every edge are now a ring of one width round the piece). The old drawing had pairs of thin last stripes that differed by 2.0 px in thickness.
test('emupedia-logo.svg draws the thin lines at the foot of the bevel as one line round a corner: neighbouring last stripes are about as thick', () => {
	const svg = fs.readFileSync(path.join(logoFolder, 'emupedia-logo.svg'), 'utf8');
	const quads = bevelQuadsIn(svg);

	const pairs = [];

	for (const a of quads) {
		for (const b of quads) {
			// a's inner end (its third corner) is b's inner start (its fourth): the two end at the same corner of the face
			if (a !== b && Math.hypot(a.p[2][0] - b.p[3][0], a.p[2][1] - b.p[3][1]) < 0.06 && a.thick <= 3 && b.thick <= 3) { pairs.push({ diff: Math.abs(a.thick - b.thick), a, b }); }
		}
	}

	pairs.sort((x, y) => y.diff - x.diff);

	assert.ok(pairs.length >= 30, `${pairs.length} corners where two thin last stripes meet`);
	assert.ok(pairs[0].diff <= 1.2, `two thin stripes meet at a corner of the face and differ by ${pairs[0].diff.toFixed(1)} px in thickness (${pairs[0].a.thick.toFixed(1)} and ${pairs[0].b.thick.toFixed(1)}): M${pairs[0].a.d} and M${pairs[0].b.d}`);
});

// The free end of the bar of the "e" has a chamfer 23 px long, between its upper edge and its flat bottom edge. In the picture the yellow face, with the thin yellow and red lines along its
// bottom, runs on to the tip, the pale bevel of the upper edge lies over it and the dark band under the red line, and the chamfer has hardly any bevel: a yellow glow at the tip that goes
// into the dark orange of the band within a few px (reported, with a red box on the tip and the picture beside it: "i think there is an issue there"). The chamfer took the stripes of the
// bottom edge as they were, 17 px of the dark band with its two foot lines, so that a dark wedge stood over the red line, where the picture has the yellow. Now the bevel of the chamfer is
// a rim and a band as deep as its face corner allows (8 to 16 px, measured to the corners of the face: shallower the edge of the face turns round and the neighbouring bands are squeezed, the first try with a bevel of 4 px
// moved the red line of the bottom edge from 14 px above its outline to 9), in a ramp from the yellow of the foot line at the tip to the colour of the band.
draftTest('emupedia-logo-v0.svg ends the bar of the "e" in a chamfer with a yellow glow at the tip, and leaves the lines of the bottom edge where the picture has them', () => {
	const svg = fs.readFileSync(path.join(logoFolder, V0), 'utf8');
	const [a, b] = [[371.5, 603], [355.2, 584.9]]; // the chamfer
	const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
	const d = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
	const inward = [-d[1], d[0]]; // towards the bar
	const side = (p) => (p[0] - a[0]) * inward[0] + (p[1] - a[1]) * inward[1]; // how far a point is inside the chamfer line
	const along = (p) => (p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1];
	const quads = bevelQuadsIn(svg);
	const stripes = quads.filter((q) => q.p.every((p) => along(p) > -3 && along(p) < length + 3 && side(p) > -0.5 && side(p) < 25) && Math.abs((q.p[1][0] - q.p[0][0]) * d[1] - (q.p[1][1] - q.p[0][1]) * d[0]) < 1.5);
	const depth = Math.max(...stripes.map((q) => Math.max(side(q.p[2]), side(q.p[3]))));
	const colours = (fill) => (fill.startsWith('url(') ? [...(svg.match(new RegExp(`<linearGradient id="${fill.slice(5, -1)}"[\\s\\S]*?</linearGradient>`)) || [''])[0].matchAll(/stop-color="#([0-9a-f]{6})"/g)].map((m) => m[1]) : [fill.slice(1)]).map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)));
	const luma = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
	const band = stripes.filter((q) => side(q.p[2]) > 5).sort((p, q) => side(q.p[2]) - side(p.p[2]))[0]; // the deepest stripe: the band

	assert.ok(stripes.length >= 2, `${stripes.length} stripes along the chamfer`);
	assert.ok(depth >= 8 && depth <= 16, `the bevel of the chamfer is ${depth.toFixed(1)} px deep: its face corner turns round, or the face stops far from the tip`);
	assert.ok(band, 'a band on the chamfer');

	const [glow, dark] = colours(band.fill).map(luma);

	assert.ok(glow - dark >= 40, `the band of the chamfer goes from a luminance of ${glow.toFixed(0)} to ${dark.toFixed(0)}: it has no glow at the tip`);

	// the dark red foot line of the bottom edge lies 12 to 15 px above its outline (its stripe starts 0.6 px before it does), as in the picture (the squeezed bands had it 9 px above)
	const red = quads.filter((q) => q.thick <= 2.2 && q.p.every((p) => p[1] > 580 && p[1] < 603) && Math.abs(q.p[0][1] - q.p[1][1]) < 0.2 && Math.hypot(q.p[1][0] - q.p[0][0], 0) > 300 && (([r, g]) => r >= 200 && g <= 0x58)([0, 1].map((ch) => colours(q.fill).reduce((sum, c) => sum + c[ch], 0) / colours(q.fill).length))); // the mean of its colours is dark red

	// and the yellow line above it, like the red line and the dark band, runs on to the outline of the chamfer (the stripes of the bottom edge end in a mitre, a vertical cut at x = 371, and
	// the stripe goes on over the chamfer in a part of its own path): the picture has the yellow line at the very tip, which is at x = 355
	const yellow = quads.filter((q) => q.thick <= 3 && q.p.every((p) => p[1] > 584 && p[1] < 589) && Math.abs(q.p[0][1] - q.p[1][1]) < 0.2 && Math.abs(q.p[1][0] - q.p[0][0]) > 300 && (([r, g]) => r >= 240 && g >= 0xa0)([0, 1].map((ch) => colours(q.fill).reduce((sum, c) => sum + c[ch], 0) / colours(q.fill).length)));
	const reach = yellow.map((q) => Math.min(...[...svg.slice(svg.indexOf(`d="M${q.d}`)).match(/^d="([^"]*)"/)[1].matchAll(/-?[0-9.]+ -?[0-9.]+/g)].map((m) => Number(m[0].split(' ')[0]))));

	assert.ok(yellow.length >= 1 && reach.every((x) => x <= 362), `the yellow line along the bottom of the bar stops at x = ${reach.map((x) => x.toFixed(1)).join(', ')}, 7 or more px short of the tip (x = 355)`);
	assert.ok(red.length >= 1 && red.every((q) => q.p[0][1] > 603 - 15 && q.p[0][1] < 603 - 12), `the dark red foot line of the bottom edge of the bar is ${red.map((q) => (603 - q.p[0][1]).toFixed(1)).join(', ')} px above its outline`);
});

// A dark line at the foot of the bevel does not stop at a corner of the face: it goes on round it, on the next edge, as a thin line too (reported, with a red square on the corner where the
// strip along the seam edge of the bottom left piece meets the band below it: "that seems to not connect properly inside the red square"). The strip has a dark red line there, and the band's
// own foot line, a pixel that is 5 of 255 darker than the band, was just under what the cut into stripes took for a line, so the red line ended against the band. At each end of every
// thin dark stripe in the ring (dark red or orange, 4.5 px or less) the stripe at the same corner of the face on the next edge is thin as well. The old drawing had such a line stop
// against a thick stripe at 2 corners.
test('emupedia-logo.svg lets the dark lines at the foot of the bevel go on round the corners of the face: a thin dark stripe never ends against a thick one', () => {
	const svg = fs.readFileSync(path.join(logoFolder, 'emupedia-logo.svg'), 'utf8');
	const quads = bevelQuadsIn(svg);
	const colourOf = (fill) => {
		const hexes = fill.startsWith('url(') ? [...(svg.match(new RegExp(`<linearGradient id="${fill.slice(5, -1)}"[\\s\\S]*?</linearGradient>`)) || [''])[0].matchAll(/stop-color="#([0-9a-f]{6})"/g)].map((m) => m[1]) : [fill.slice(1)];

		return [0, 2, 4].map((i) => hexes.reduce((sum, h) => sum + parseInt(h.slice(i, i + 2), 16), 0) / hexes.length);
	};
	const close = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= 2; // the foot lines of two edges lie up to 2 px apart (the cut into stripes keeps a pixel more or less of the face on one edge)
	const direction = (q) => { const d = Math.atan2(q.p[0][1] - q.p[1][1], q.p[0][0] - q.p[1][0]) % Math.PI; return d < 0 ? d + Math.PI : d; };
	const dark = quads.filter((q) => { const [r, g, b] = colourOf(q.fill); return q.thick <= 4.5 && r >= 200 && g <= 0x58 && b <= 0x20; });
	const cut = [];
	let ends = 0;

	for (const a of dark) {
		for (const end of [a.p[2], a.p[3]]) { // the inner ends of the stripe: the corners of the face, one each side
			const others = quads.filter((b) => b !== a && Math.hypot(b.p[1][0] - b.p[0][0], b.p[1][1] - b.p[0][1]) > 30 && Math.min(Math.abs(direction(a) - direction(b)), Math.PI - Math.abs(direction(a) - direction(b))) > 0.05 && b.p.some((p) => close(p, end))); // the stripes of the other edges that reach it (the chamfer at the tip of the bar, 23 px long, is no edge that a line goes round: the picture's red line ends at its outline)

			if (!others.length) { continue; } // the end of the piece's edge, no other edge here (the first edge)

			ends++;

			if (!others.some((b) => b.thick <= 4.5)) { cut.push(`${end.join(' ')}: a dark line ${a.thick.toFixed(1)} px thick, and only thick stripes (${others.map((b) => b.thick.toFixed(1)).join(', ')} px) of the next edge reach its end`); }
		}
	}

	assert.ok(dark.length >= 8, `${dark.length} thin dark stripes at the foot of the bevels`);
	assert.ok(ends >= 8, `${ends} ends of a thin dark stripe that meet another edge at a corner of the face`);
	assert.equal(cut.length, 0, `${cut.length} dark foot lines end against thick stripes at a corner of the face: ${cut.slice(0, 3).join('; ')}`);
});

// The dark line at the foot of the bevel lies as far from the face on both edges of a corner, so that the two lines meet there (reported, with a red box on the corner of the vertical
// edge and the slanted one at the bottom of the bottom left piece: "make sure the lines meet properly", and again, with two red boxes on the corners of the zigzag of that piece: "the lines
// marked the red boxes don't meet correctly"). The picture's bevel has one profile on every edge: the dark line, a pixel of the band, a pixel of pale line, then the face. The cut into
// stripes ended an edge a pixel late, with a pixel of the face as a margin, or two or three late, with the fading of the pale line in it, so that its dark line lay 3 or 4 px from the
// foot against 2 px on the next edge, and the two lines ended against stripes of different colours at the corner. Measured from the inner side of the dark stripe to the foot (the inner
// side of the last stripe) on the two edges; the difference was 1.0 at the first corner and 2.0 at the second.
draftTest('emupedia-logo-v0.svg has the thin lines at the foot of two edges that meet at a corner as wide a run on both, at three corners', () => {
	const svg = fs.readFileSync(path.join(logoFolder, V0), 'utf8');
	const quads = bevelQuadsIn(svg);
	// the stripes of the edge from a to b of the outline (inward: the unit direction into the piece), from the outline in, each with the depth of its inner side
	const stripesAlong = (a, b, inward) => {
		const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
		const d = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
		const depthOf = (p) => (p[0] - a[0]) * inward[0] + (p[1] - a[1]) * inward[1];
		const alongOf = (p) => (p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1];

		return quads
			.filter((q) => Math.abs((q.p[1][0] - q.p[0][0]) * d[1] - (q.p[1][1] - q.p[0][1]) * d[0]) < 7 && Math.hypot(q.p[1][0] - q.p[0][0], q.p[1][1] - q.p[0][1]) > length * 0.45 && q.p.every((p) => depthOf(p) > -1 && depthOf(p) < 30 && alongOf(p) > -45 && alongOf(p) < length + 45)) // (the stripes end in the mitres at the corners, which lie up to the depth of the bevel past the ends of the outline edge)
			.map((q) => ({ ...q, depth: Math.max(depthOf(q.p[2]), depthOf(q.p[3])) }))
			.sort((p, q) => p.depth - q.depth);
	};
	// how wide the run of thin stripes at the foot is (the lines: dark, orange, pale, however many the edge has): from the inner side of the last thick stripe to the foot. The two
	// edges of a corner have the lines in the same place when the runs are as wide.
	// (from the outer side of the first thin stripe of the run at the end: an edge that lies askew to the picture's has its band drawn with more corners than four, and it is not among the
	// quadrilaterals, so the run is measured from the thin stripes themselves)
	const zoneWidth = (stripes) => {
		let first = stripes.length;

		while (first > 1 && stripes[first - 1].thick <= 2.2) { first--; }

		return first < stripes.length && first > 0 ? stripes[stripes.length - 1].depth - (stripes[first].depth - stripes[first].thick) : null;
	};
	const corners = [
		['the vertical and the slanted edge', [[505, 831.6], [505, 730.9], [-1, 0]], [[411.1, 908], [505, 831.6], [-0.631, -0.776]]],
		['the flat and the slanted edge of the zigzag', [[273.2, 787.5], [334, 773.4], [-0.226, -0.974]], [[334, 773.4], [374.8, 805.5], [0.619, -0.786]]],
		['the flat and the slanted edge at the top of the right piece', [[414.1, 510.8], [629.6, 510.8], [0, 1]], [[629.6, 510.8], [747.7, 434.1], [0.545, 0.839]]]
	];

	for (const [name, first, second] of corners) {
		const [one, two] = [first, second].map(([a, b, inward]) => zoneWidth(stripesAlong(a, b, inward)));

		assert.ok(one !== null && two !== null, `${name}: a band and thin lines at the foot of each of the two edges`);
		assert.ok(Math.abs(one - two) <= 0.8, `${name}: the thin lines at the foot take ${one.toFixed(1)} px on the first edge and ${two.toFixed(1)} px on the second`);
	}
});

// The bevel ends where the face begins (reported, with two red boxes on the notch and on the tip of the left side piece: "we should fix the areas marked in red"). The short edge at the
// tip, an arc 35 px long along the bottom, was cut 19 px deep: the profile of the picture changes again beyond 19 px (the ring of the ball under the tip), so the cut took the whole face,
// 12 px of it, as one more stripe, with a ramp of colour of its own along it, and it showed as a pale block with edges against the face fill where the picture has the face. The picture
// has a dark band of 6 to 8 px there and then the face. The stripes of that edge (paths of 3 to 6 corners that lie wholly at the tip, arcs included: the corners are the ends of the
// lines and the arcs) reach 22 px from the outline in the old drawing, 11 in the new.
draftTest('emupedia-logo-v0.svg ends the bevel of the short bottom edge at the tip of the left side piece where the picture has the face', () => {
	const svg = fs.readFileSync(path.join(logoFolder, V0), 'utf8');
	const [a, b] = [[212.9, 698.2], [245.1, 709.3]];
	const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
	const d = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
	const depthOf = (p) => (p[0] - a[0]) * d[1] - (p[1] - a[1]) * d[0]; // into the piece (up)
	const alongOf = (p) => (p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1];
	const depths = [];

	for (const [, data] of svg.matchAll(/<path d="([^"]*)" fill="[^"]*"\/>/g)) {
		const corners = [...data.split('Z')[0].matchAll(/(?:[ML]|A[\d.]+ [\d.]+ 0 0 [01] )(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);

		if (corners.length >= 3 && corners.length <= 6 && corners.every((p) => alongOf(p) > -12 && alongOf(p) < length + 12 && depthOf(p) > -2 && depthOf(p) < 40 && p[0] > 205 && p[0] < 262 && p[1] > 668 && p[1] < 726)) { depths.push(Math.max(...corners.map(depthOf))); }
	}

	assert.ok(depths.length >= 3, `${depths.length} stripes along the bottom edge of the tip`);
	assert.ok(Math.max(...depths) <= 14, `a stripe along the bottom edge of the tip reaches ${Math.max(...depths).toFixed(1)} px from the outline, the picture's bevel there is 6 to 8 px deep and then the face`);
});

// The rim along the outline of a gear piece is as wide at the corners of the outline as along the edges (reported, with five screenshots and ten red boxes on corners: "small issue marked
// in red box"). The bevel is mitred in proportion to the depth of each edge, and where a deep edge (17 px) meets a shallow one (8) the line along which the two edges' stripes meet
// runs at a shallow angle to the shallow one: its rim of 1 px was cut into a tip of 2.9 to 4.6 px that stood out over the next edge's stripes at the outline corner, in a spike beyond it.
// Now the rim is one width on every edge (RIM, RIM_U in the script), so its corners are the bisectors. At the four outline corners where the vertical and the slanted edge of the two top
// pieces meet (270, 420.7; 368.9, 484.9; 750, 420.7; 651.1, 484.9) no rim stripe ends in a side longer than 3.2 px. (The stripes inside the rim end on the straight line from the corner of the piece to the corner of the
// face, the line that the user drew over the corners, "the red line is not followed"; the rim, drawn over them, ends along the bisector where the two outlines are one colour, so that they
// make one outline, and on the straight line too where they differ: the vertical edge's outline is mustard and the slanted one's orange at 270, 420.7, a side of 2.9 px that lies on the line,
// with no spike beyond it. The limit was 2.2 when every rim ended along the bisector.)
draftTest('emupedia-logo-v0.svg has no rim stripe ending in a long tip at the outline corners of the two top pieces', () => {
	const svg = fs.readFileSync(path.join(logoFolder, V0), 'utf8');
	const quads = bevelQuadsIn(svg);
	const corners = [[270, 420.7], [368.9, 484.9], [750, 420.7], [651.1, 484.9]];
	const near = (p, c) => Math.hypot(p[0] - c[0], p[1] - c[1]) < 0.4;
	const rims = quads.filter((q) => q.thick <= 1.2 && Math.hypot(q.p[1][0] - q.p[0][0], q.p[1][1] - q.p[0][1]) > 30);
	const tips = [];

	for (const corner of corners) {
		const here = rims.filter((q) => q.p.some((p) => near(p, corner)));

		assert.ok(here.length >= 1, `${here.length} rim stripes at the outline corner ${corner.join(', ')}`);

		for (const q of here) {
			for (const [a, b] of [[q.p[0], q.p[3]], [q.p[1], q.p[2]]]) { // the two end sides: first to fourth corner, second to third
				if ((near(a, corner) || near(b, corner)) && Math.hypot(a[0] - b[0], a[1] - b[1]) > 3.2) { tips.push(`${corner.join(', ')}: a side of ${Math.hypot(a[0] - b[0], a[1] - b[1]).toFixed(1)} px on a rim of ${q.thick.toFixed(1)}`); }
			}
		}
	}

	assert.equal(tips.length, 0, `rim stripes end in tips: ${tips.join('; ')}`);
});

// The bright ring on the disc of each ball has a dark line against its inner edge, its shadow (reported: "the circle highlight doesn't has a shadow"). Measured on the picture every
// 15 degrees round the left ball: the ring's brightest line lies at 0.860 of the ball's radius (48.7 of 56.6 px; an earlier drawing had it at 0.812 on all three, which is where
// the dark line of the top ball is), the dark line at 0.820, 2.3 px inside it, 1 to 1.5 px wide (the top ball, which is bigger in the picture, has them at 0.823 and 0.788); on the lit side it is a shade darker than the disc (255 186 0 against 255 196 0) and on the other side a dark red
// orange (221 77 0 against 236 108 0), and the ring itself is pale yellow where the light falls and orange on the other side.
test('emupedia-logo.svg draws the ring of each ball where the picture has it, with a thin dark shadow line against its inner edge that is darkest away from the light', () => {
	const svg = fs.readFileSync(path.join(logoFolder, 'emupedia-logo.svg'), 'utf8');
	const circles = [...svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="([^"]+)"(?: stroke="([^"]+)" stroke-width="([\d.]+)")?\/>/g)].map(([, cx, cy, r, fill, stroke, width]) => ({ at: cx + ' ' + cy, r: Number(r), fill, stroke, width: Number(width) }));
	const stops = (paint) => { // the colours of a gradient or of a flat colour, as [r, g, b]
		const text = paint.startsWith('url(') ? svg.match(new RegExp(`<linearGradient id="${paint.slice(5, -1)}"[\\s\\S]*?</linearGradient>`))[0] : `stop-color="${paint}"`;

		return [...text.matchAll(/(?:stop-color=")(#[0-9a-f]{6})/g)].map(([, c]) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
	};
	const balls = new Map();

	for (const circle of circles) { balls.set(circle.at, [...(balls.get(circle.at) || []), circle]); }

	for (const [at, list] of balls) { if (!list.some((c) => c.fill === 'none')) { balls.delete(at); } } // the soft highlight of a ball is a circle too, with its own centre

	assert.equal(balls.size, 3, 'three balls');

	for (const [at, list] of balls) {
		const rim = Math.max(...list.map((c) => c.r));
		const [shadow, ring, ...more] = list.filter((c) => c.fill === 'none' && c.r < rim - 2).sort((a, b) => a.r - b.r); // (the thin rim at the very edge of the ball is a circle with no fill too)

		assert.ok(shadow && ring && !more.length, `${at}: the ball has a ring and a shadow ring, two circles with no fill`);
		const [ringAt, shadowAt] = at.startsWith('510 ') ? [0.823, 0.788] : [0.86, 0.82]; // the top ball is bigger in the picture and its ring lies further out in its radius

		assert.ok(Math.abs(ring.r / rim - ringAt) < 0.006, `${at}: the ring lies at ${ringAt} of the radius, not ${(ring.r / rim).toFixed(3)}`);
		assert.ok(Math.abs(shadow.r / rim - shadowAt) < 0.006, `${at}: the shadow lies at ${shadowAt} of the radius, not ${(shadow.r / rim).toFixed(3)}`);
		assert.ok(shadow.width > 0 && shadow.width <= 2 && ring.width <= 3, `${at}: both are thin lines`);

		const gap = ring.r - ring.width / 2 - (shadow.r + shadow.width / 2); // between the inner edge of the ring and the outer edge of its shadow

		assert.ok(gap >= -0.1 && gap <= 1, `${at}: the shadow lies against the ring's inner edge (a gap of ${gap.toFixed(2)} px)`);

		const dark = stops(shadow.stroke).map(([, g]) => g); // the green channel at both ends of the shadow: low on the dark side, higher on the lit side
		const bright = stops(ring.stroke).map(([, g]) => g);

		assert.ok(Math.min(...dark) < 110, `${at}: the shadow is a dark red orange where it is darkest (green ${Math.min(...dark)})`);
		assert.ok(Math.max(...dark) - Math.min(...dark) > 40, `${at}: the shadow is much darker on the side away from the light than on the lit side`);
		assert.ok(Math.max(...bright) > 220, `${at}: the ring is pale yellow on the lit side (green ${bright.join(' and ')})`);

		if (!at.startsWith('510 ')) { assert.ok(Math.min(...bright) < 190, `${at}: the ring of a lower ball turns orange on the other side (green ${bright.join(' and ')}); the top ball stays yellow all round`); }
	}
});

test('every favicon, touch icon and share picture that the pages and the manifest name is a file, and a square of the size its name says', () => {
	const sizeOf = (file) => { const head = fs.readFileSync(file); return [head.readUInt32BE(16), head.readUInt32BE(20)]; };
	// the pages, their folders, and how many pictures they name (so that a page that loses its icons is noticed)
	const pages = [['index.html', emuos, 14], ['indexv2.html', emuos, 2], ['404.html', site, 12]];

	for (const [name, folder, least] of pages) {
		const text = fs.readFileSync(path.join(folder, name), 'utf8');
		const found = [...text.matchAll(/(?:href|content)="([^"]*(?:favicon|emupedia-logo|apple-touch-icon)[^"]*)"/g)].map((match) => match[1]);

		assert.ok(found.length >= least, `${name}: the icons the page names, found ${found.length}, at least ${least}`);

		for (const url of found) {
			const file = url.startsWith('https://emupedia.net/') ? path.join(site, url.slice('https://emupedia.net/'.length)) : url.startsWith('/') ? path.join(site, url) : path.join(folder, url);

			assert.ok(fs.existsSync(file), `${name}: ${url} is not a file`);

			const size = /-(\d+)\.png$/.exec(url);

			if (size) {
				assert.deepEqual(sizeOf(file), [Number(size[1]), Number(size[1])], `${name}: ${url} is a square of ${size[1]} px`);
			}
		}

		// the size the page says the share picture has
		const share = /property="og:image:width" content="(\d+)"/.exec(text);

		if (share) {
			assert.deepEqual(sizeOf(logoFile(256)), [Number(share[1]), Number(share[1])], `${name}: og:image:width is the width of the share picture`);
		}
	}

	const manifest = JSON.parse(fs.readFileSync(path.join(emuos, 'manifest.webmanifest'), 'utf8'));

	assert.ok(manifest.icons.length >= 18 && manifest.icons.some((icon) => icon.type === 'image/svg+xml'), 'the icons of the manifest, the SVG logo among them');

	for (const icon of manifest.icons) {
		const file = path.join(emuos, icon.src);

		assert.ok(fs.existsSync(file), `manifest: ${icon.src} is not a file`);

		// the SVG logo is every size
		if (icon.type === 'image/svg+xml') {
			assert.equal(icon.sizes, 'any', 'manifest: the SVG icon is of any size');
			assert.ok(/^<svg /.test(fs.readFileSync(file, 'utf8')), `manifest: ${icon.src} is an SVG file`);
			continue;
		}

		assert.equal(sizeOf(file).join('x'), icon.sizes, `manifest: ${icon.src} has the size ${icon.sizes}`);
	}
});

// The Windows logo with the Santa hat (scripts/make-windows-xmas-art.mjs). With Look and feel mode on (the default) the boot screens, the wallpapers, the Start button and the About dialog show
// the logo of Windows; at Christmas (the class emuos-xmas-logo) they show these twins, which are the same pictures with the hat on the logo, where the user drew it on the Windows 98
// logo: mostly above the right half of the flag, its fur lying over the top right corner of the flag, its pompom hanging out past the flag's right edge, about 0.64 of the flag wide. art.ui.test.mjs checks that
// the style sheets pick them.
const imagesFolder = path.join(emuos, 'assets/images');
const twinName = (file) => file.replace(/(\.[a-z]+)$/, '-xmas$1').replace('-1920x1080-xmas.png', '-xmas-1920x1080.png');
// each picture, the box that holds the hat in the coordinates of the plain picture (it may reach outside it: a twin can be grown by a clear margin to hold the whole hat, the boot card is), and the least number of red pixels the hat has there
const WINDOWS_TWINS = [
	['themes/boot/windows-3/win31.png', [175, -55, 350, 100], 3500],
	['themes/boot/windows-3/win31-remastered.png', [700, -220, 1400, 400], 40000],
	['themes/boot/windows-95/windows-95-transparent.png', [945, 160, 1290, 510], 18000],
	['themes/boot/windows-98/windows-98-transparent.png', [950, 125, 1320, 495], 15000],
	['themes/boot/windows-me/windows-me-transparent.png', [970, 200, 1155, 390], 4200],
	['themes/boot/windows-2000/windows-2000-remastered.png', [990, 140, 1180, 320], 6000],
	['themes/boot/windows-xp/windows-xp-remastered.png', [910, 340, 1015, 425], 1200],
	['themes/wallpapers/windows-98/windows-98-remastered-1920x1080.png', [1650, 730, 1910, 925], 5200],
	['themes/wallpapers/windows-me/windows-me-remastered-1920x1080.png', [1485, 745, 1615, 865], 1200],
	['themes/wallpapers/windows-2000/windows-2000.png', [918, 26, 958, 62], 100]
];

test('the Windows art has twins with the Santa hat on the logo: the same picture (with a clear margin round it where the hat needs room) but for the hat, which lies up and to the right of the flag', () => {
	for (const [file, box, redMin] of WINDOWS_TWINS) {
		const [plain, twin] = [readPng(path.join(imagesFolder, file)), readPng(path.join(imagesFolder, twinName(file)))];
		const [padX, padY] = [(twin.width - plain.width) / 2, (twin.height - plain.height) / 2];
		let [inside, outside, red] = [0, 0, 0];

		assert.ok(Number.isInteger(padX) && Number.isInteger(padY) && padX >= 0 && padY >= 0, `${file}: the twin is the picture with the same margin on both sides: ${twin.width} x ${twin.height} from ${plain.width} x ${plain.height}`);
		// (what is seen: the colours times the opacity, so that the colour of a clear pixel, which nothing shows, does not count)
		const seen = (c, k) => c[k] * c[3] / 255;

		for (let Y = 0; Y < twin.height; Y++) {
			for (let X = 0; X < twin.width; X++) {
				const [x, y] = [X - padX, Y - padY];
				const q = twin.pixel(X, Y);
				const p = x >= 0 && y >= 0 && x < plain.width && y < plain.height ? plain.pixel(x, y) : [0, 0, 0, 0];
				const inBox = x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3];

				if (Math.abs(seen(p, 0) - seen(q, 0)) + Math.abs(seen(p, 1) - seen(q, 1)) + Math.abs(seen(p, 2) - seen(q, 2)) + Math.abs(p[3] - q[3]) > 24) {
					if (inBox) {
						inside++;
					} else {
						outside++;
					}
				}

				if (q[3] > 200 && q[0] > 150 && q[1] < 70 && q[2] < 70 && inBox) {
					red++;
				}
			}
		}

		assert.equal(outside, 0, `${file}: ${outside} pixels differ from the plain picture outside the box ${box.join(', ')} where the hat is`);
		assert.ok(inside > redMin, `${file}: ${inside} pixels differ inside the box, the hat is missing`);
		assert.ok(red >= redMin, `${file}: ${red} red pixels in the box, the hat has at least ${redMin}`);
	}
});

// The flag of the XP boot screen has a wavy top, over which a hat of the size of the others floated. Its hat is about half as wide as the flag, and its fur lies on the green pane.
test('the Christmas hat on the XP boot screen is small, and no black shows between it and the flag under it', () => {
	const file = 'themes/boot/windows-xp/windows-xp-remastered.png';
	const [plain, twin] = [readPng(path.join(imagesFolder, file)), readPng(path.join(imagesFolder, twinName(file)))];
	const [left, top, right, bottom] = [815, 355, 981, 510]; // the flag, on black
	const lit = (p) => Math.max(p[0], p[1], p[2]) > 60;
	const hat = (x, y) => [0, 1, 2].reduce((sum, c) => sum + Math.abs(plain.pixel(x, y)[c] - twin.pixel(x, y)[c]), 0) > 60;
	let [from, to] = [Infinity, -Infinity];
	const gaps = [];

	for (let x = left - 100; x < right + 100; x++) {
		let lowest = null;

		for (let y = top - 100; y < bottom; y++) {
			if (hat(x, y)) {
				lowest = y;
			}
		}

		if (lowest === null) {
			continue;
		}

		[from, to] = [Math.min(from, x), Math.max(to, x)];

		let flag = top;

		while (flag < bottom && !lit(plain.pixel(x, flag))) {
			flag++;
		}

		if (x >= left && x < right && flag < bottom && flag - lowest > 1) {
			gaps.push(x);
		}
	}

	assert.ok(to - from + 1 <= 0.6 * (right - left), `the hat is ${to - from + 1} px wide on a flag of ${right - left} px`);
	assert.deepEqual(gaps, [], 'columns with black between the hat and the flag under it');
});

// the picture of the wallpaper of Windows 98 has 256 colours; a hat put on it as it is gets the nearest of them (an orange red), so the twin is made a picture of all colours first
test('the wallpaper of Windows 98 with the hat has the red of the hat (206, 36, 39), not the nearest colour of the 256 of the plain picture', () => {
	const twin = readPng(path.join(imagesFolder, twinName('themes/wallpapers/windows-98/windows-98-remastered-1920x1080.png')));
	let hat = 0;

	for (let y = 730; y < 925; y++) {
		for (let x = 1650; x < 1910; x++) {
			const p = twin.pixel(x, y);

			if (p[3] > 200 && Math.abs(p[0] - 206) < 12 && Math.abs(p[1] - 36) < 12 && Math.abs(p[2] - 39) < 12) {
				hat++;
			}
		}
	}

	assert.ok(hat >= 3000, `${hat} pixels of the red of the cap, the hat has more than 3000 (a hat in the colours of the plain picture has none)`);
});

// The card with the hat is as big as the card without it (the owner does not want the logo to look smaller at Christmas): the same percent of the screen high as the plain card (90). The hat needs more room
// over the card than the centred card has, so the picture is put at the top of the screen, and the margin of the picture under the card falls off the screen.
test('the boot card of Windows 3.1 with the hat is shown as big as the plain card, at the top of the screen, and the whole card is on the screen', () => {
	const [plain, twin] = [readPng(path.join(imagesFolder, 'themes/boot/windows-3/win31-remastered.png')), readPng(path.join(imagesFolder, 'themes/boot/windows-3/win31-remastered-xmas.png'))];
	const html = fs.readFileSync(path.join(emuos, 'index.html'), 'utf8');
	const base = /emuos.boot.theme-windows-3 .emuos-boot {[^}]*background-size: auto ([0-9.]+)%/.exec(html);
	const rule = /emuos-xmas-logo.theme-windows-3.lookandfeel-on .emuos-boot {([^}]*)}/.exec(html);
	const size = rule && /background-size: auto ([0-9.]+)%/.exec(rule[1]);
	const padTop = (twin.height - plain.height) / 2;

	assert.ok(base && size, 'a rule that sizes the plain card, and one that sizes the card with the hat');
	assert.ok(/background-position: center top;/.test(rule[1]), 'the picture is put at the top of the screen');

	const percent = Number(size[1]) * plain.height / twin.height;

	assert.ok(Math.abs(percent - Number(base[1])) < 0.1, `the card is ${percent.toFixed(1)} percent of the screen high, the plain card ${base[1]}`);
	// the card's bottom edge (the picture's top margin and the card, in percent of the screen) is on the screen
	assert.ok((padTop + plain.height) * Number(size[1]) / twin.height <= 100, `the card ends at ${((padTop + plain.height) * Number(size[1]) / twin.height).toFixed(1)} percent of the screen high`);
});

// The Windows 3.1 card is pixelated overall (8 colours, hard edges, hard shadows), so its hat is too: a few colours of its own, no anti-aliasing, and the flat shadow of the card under it (the
// hat of the EmuOS card is made the same way). A smooth hat on that card looks out of place.
test('the Windows 3.1 card with the hat is pixelated like the card: at most 16 colours, no half-transparent pixel, a flat shadow under the hat', () => {
	const folder = path.join(imagesFolder, 'themes/boot/windows-3');
	const [plain, twin] = [readPng(path.join(folder, 'win31.png')), readPng(path.join(folder, 'win31-xmas.png'))];
	const padY = (twin.height - plain.height) / 2;
	let shadow = 0;

	assert.ok(twin.colors.length <= 16, `${twin.colors.length} colours, at most 16: ${twin.colors.join(' ')}`);
	assert.deepEqual(twin.partial, [], 'half-transparent pixels (anti-aliasing)');

	// pixels of the colour of the card's shadows that the plain card does not have: the shadow of the hat
	for (let y = 0; y < plain.height; y++) {
		for (let x = 0; x < plain.width; x++) {
			if (twin.pixel(x, y + padY).join() === '63,135,163,255' && plain.pixel(x, y).join() !== '63,135,163,255') {
				shadow++;
			}
		}
	}

	assert.ok(shadow >= 150, `${shadow} pixels of the card's shadow colour (#3f87a3) are new in the twin: the hat has a flat shadow`);
});

test('the Windows logos of the wallpaper of Windows 3.1 and of the About dialog have SVG twins with the hat: the same drawing, a box that only grows, the hat a group of its own paths', () => {
	const files = ['themes/wallpapers/windows-3x/winlogo.svg', ...['windows-3x', 'windows-me', 'windows-2002-2012'].map((name) => `logos/windows/${name}.svg`)];
	const boxOf = (root) => {
		const view = /viewBox="([^"]+)"/.exec(root);
		const size = (name) => Number((new RegExp('\\s' + name + '="([0-9.e+-]+)').exec(root) || [])[1]);

		return (view ? view[1].split(/[\s,]+/).map(Number) : [0, 0, size('width'), size('height')]);
	};

	for (const file of files) {
		const plain = fs.readFileSync(path.join(imagesFolder, file), 'utf8').replace(/^﻿/, '');
		const twin = fs.readFileSync(path.join(imagesFolder, twinName(file)), 'utf8');
		const [plainRoot, twinRoot] = [/<svg\b[^>]*>/.exec(plain)[0], /<svg\b[^>]*>/.exec(twin)[0]];
		const body = plain.slice(plain.indexOf(plainRoot) + plainRoot.length).replace(/<\/svg>\s*$/, '');
		const [a, b] = [boxOf(plainRoot), boxOf(twinRoot)];

		assert.ok(twin.includes(body), `${file}: the drawing is in the twin as it is`);
		assert.ok(/<g id="hat" transform="translate\([^)]*\) rotate\((8|0)\) scale\(-[0-9.]+ [0-9.]+\) translate\(-256 -256\)">/.test(twin), `${file}: the hat is a group with the transform of the hat as drawn on the Windows logo (flipped, turned 8 degrees, or not turned on the Me wordmark)`);
		assert.ok((twin.match(/<path id="hat-/g) || []).length >= 10, `${file}: the paths of the hat have ids that start with hat-`);
		assert.ok(!/<image\b|data:image\//.test(twin.slice(twin.indexOf('<g id="hat"'))), `${file}: the hat is paths, no picture`);
		assert.ok(b[0] <= a[0] && b[1] <= a[1] && b[0] + b[2] >= a[0] + a[2] && b[1] + b[3] >= a[1] + a[3], `${file}: the box of the twin ${b.join(' ')} holds the box of the drawing ${a.join(' ')}`);
		assert.ok(b[3] > a[3], `${file}: the box grew upwards, for the hat`);
	}

	// the wallpaper of Windows 3.1 keeps the flag where it was: the box grew equally on every side, and the style sheet shows it that much bigger than the card was (40 percent)
	const plainBox = boxOf(/<svg\b[^>]*>/.exec(fs.readFileSync(path.join(imagesFolder, 'themes/wallpapers/windows-3x/winlogo.svg'), 'utf8'))[0]);
	const twinBox = boxOf(/<svg\b[^>]*>/.exec(fs.readFileSync(path.join(imagesFolder, 'themes/wallpapers/windows-3x/winlogo-xmas.svg'), 'utf8'))[0]);
	const css = fs.readFileSync(path.join(emuos, 'assets/styles/css/themes/seasonal/xmas/logo.css'), 'utf8');
	const size = /winlogo-xmas\.svg[\s\S]*?background-size: ([0-9.]+)% ([0-9.]+)%, auto;/.exec(css);

	assert.ok(size, 'the style sheet sizes the wallpaper of the twin');
	assert.deepEqual([twinBox[0] + twinBox[2] / 2, twinBox[1] + twinBox[3] / 2], [plainBox[0] + plainBox[2] / 2, plainBox[1] + plainBox[3] / 2], 'the card is still in the middle of its box');
	assert.ok(Math.abs(Number(size[1]) - 40 * twinBox[2] / plainBox[2]) < 0.06 && Math.abs(Number(size[2]) - 40 * twinBox[3] / plainBox[3]) < 0.06, `the style sheet shows the twin ${size[1]}% by ${size[2]}%, the box grew to ${(40 * twinBox[2] / plainBox[2]).toFixed(1)}% by ${(40 * twinBox[3] / plainBox[3]).toFixed(1)}% of what the card had`);
});

// The About dialog shows the twins of the Windows logos as big as the plain ones: logo.css makes the box of a twin as big as the twin is at the scale of the plain logo (about.ui.test.mjs checks the
// page). The sizes it works from are in the CSS, and must be the boxes of the SVG files, or the logo would be too small or too big the next time the hat is moved.
test('the Christmas rules of the About dialog hold the sizes of the twins of the logos: the numbers in logo.css are the boxes of the SVG files', () => {
	const css = fs.readFileSync(path.join(emuos, 'assets/styles/css/themes/seasonal/xmas/logo.css'), 'utf8');
	const boxOfFile = (file) => {
		const root = /<svg\b[^>]*>/.exec(fs.readFileSync(path.join(imagesFolder, file), 'utf8').replace(/^﻿/, ''))[0];
		const view = /viewBox="([^"]+)"/.exec(root);
		const size = (key) => Number(new RegExp('\\s' + key + '="([0-9.]+)').exec(root)[1]);

		return view ? view[1].split(/[\s,]+/).map(Number) : [0, 0, size('width'), size('height')];
	};

	for (const [name, layout] of [['windows-3x', 'win31'], ['windows-2002-2012', 'winxp']]) {
		const [plain, twin] = [boxOfFile(`logos/windows/${name}.svg`), boxOfFile(`logos/windows/${name}-xmas.svg`)];
		const expected = { uw: plain[2], uh: plain[3], a: plain[0] - twin[0], b: plain[1] - twin[1], tw: twin[2], th: twin[3] };
		const block = new RegExp(`emuos-about-brand-windows\\.emuos-about-${layout},[^{]*\\{([^}]*)\\}`).exec(css);

		assert.ok(block, `${name}: the rule that holds its sizes`);

		for (const [key, value] of Object.entries(expected)) {
			const written = new RegExp(`--x-${key}: ([0-9.]+);`).exec(block[1]);

			assert.ok(written && Math.abs(Number(written[1]) - value) < 0.01, `${name}: --x-${key} is ${written && written[1]} in logo.css, the SVG files say ${value}`);
		}
	}

	// Windows Me: the twin of the wordmark is 54 * th / uh px high (the plain one is 54), and the banner has the 7 px under it and the room above that the hat needs
	const [plain, twin] = [boxOfFile('logos/windows/windows-me.svg'), boxOfFile('logos/windows/windows-me-xmas.svg')];
	const me = /emuos-about-winme \.emuos-about-banner \{([^}]*)\}/.exec(css);
	const size = me && /background-size: auto calc\(54px \* ([0-9.]+) \/ ([0-9.]+)\);/.exec(me[1]);
	const height = me && /height: ([0-9.]+)px;/.exec(me[1]);

	assert.ok(size && height, 'a rule for the banner of Windows Me');
	assert.deepEqual([Number(size[1]), Number(size[2])], [twin[3], plain[3]], 'the size of the picture of the Me banner: the heights of the twin and of the plain wordmark');
	assert.ok(Math.abs(Number(height[1]) - (7 + 54 * twin[3] / plain[3])) < 1.5, `the Me banner is ${height[1]} px high, the picture is ${(54 * twin[3] / plain[3]).toFixed(1)} px with 7 px under it`);
});

test('the flag of the Start button of Windows has a twin with the hat: 16 px, the flag as it was, a hat over its top right corner', () => {
	const [plain, twin] = [readPng(path.join(imagesFolder, 'themes/icons/windows-9x/start.png')), readPng(path.join(imagesFolder, 'themes/icons/windows-9x/start-xmas.png'))];
	let [red, white] = [0, 0];

	assert.deepEqual([twin.width, twin.height], [16, 16]);

	for (let y = 0; y < 16; y++) {
		for (let x = 0; x < 16; x++) {
			const q = twin.pixel(x, y);

			if (q[3] > 160 && q[0] > 150 && q[1] < 90 && q[2] < 90 && y < 8 && x > 5) { red++; }

			if (q[3] > 160 && q[0] > 200 && q[1] > 200 && q[2] > 200 && y < 8 && x > 5 && plain.pixel(x, y)[0] < 100) { white++; }
		}
	}

	assert.ok(red >= 8, `${red} red pixels in the upper right of the twin, the hat`);
	assert.ok(white >= 3, `${white} pale pixels of the fur over what was dark in the flag`);
});
