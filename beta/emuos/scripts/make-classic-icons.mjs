// Makes the remastered icons of the Windows 95, 98 and ME themes from the Win98SE icon theme (github.com/nestoris/Win98SE, GPL-2.0), which redrew the icons of
// Windows 98 larger. Each icon is one svg that holds several of its drawings and shows the one that fits the size it is drawn at: the pixel art of 16 and 32 px
// where it is small, the redraws from 48 px up (a large redraw shrunk to 16 px loses its outlines).
// Run: node beta/emuos/scripts/make-classic-icons.mjs <a checkout of github.com/nestoris/Win98SE>
//   writes assets/images/icons/classic/<name>.svg and copies the theme's LICENSE there; then: node beta/emuos/scripts/icon-formats.mjs
// Which icon is used where: "iconThemes" in assets/data/desktop.json (desktop and folder windows) and themes/basic/start-menu.css (the Start menu).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// name here: the icon in the theme (folder and name, without the size), gray: drawn without its colour
const ICONS = {
	folder: 'places/folder',
	'folder-open': 'places/folder-open',
	'folder-gray': { from: 'places/folder', gray: true },
	'recent-updates': 'places/folder-favorites',
	joystick: 'devices/joystick',
	notepad: 'apps/accessories-text-editor',
	winamp: 'apps/multimedia-audio-player',
	computer: 'devices/computer',
	programs: 'categories/applications-other',
	documents: 'places/folder-documents',
	'my-documents': 'places/user-home',
	favorites: 'places/folder-favorites',
	settings: 'categories/preferences-other',
	'control-panel': 'apps/preferences-desktop',
	find: 'apps/system-search',
	help: 'apps/help-browser',
	run: 'actions/system-run',
	shutdown: 'actions/system-shutdown',
	logoff: 'actions/system-log-out',
	update: 'apps/system-software-update'
};
// the drawings taken, where the theme has them; the largest it has up to 256 px is always taken too
const SIZES = [16, 32, 48, 96, 256];

const source = process.argv[2] ? path.resolve(process.argv[2]) : '';

if (!source || !fs.existsSync(path.join(source, 'SE98'))) {
	console.error('usage: node beta/emuos/scripts/make-classic-icons.mjs <a checkout of github.com/nestoris/Win98SE>');
	process.exit(1);
}

const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(emuos, 'assets/images/icons/classic');
const fileOf = (icon, size) => path.join(source, 'SE98', path.dirname(icon), String(size), path.basename(icon) + '.png');

// The theme links many icons to one another. Where git checked a link out as a plain file, the file holds the path of its target.
const readPng = (file) => {
	for (let hops = 0; hops < 8; hops++) {
		const data = fs.readFileSync(file);

		if (data.subarray(1, 4).toString() === 'PNG') {
			return data;
		}

		file = path.resolve(path.dirname(file), data.toString('utf8').trim());
	}

	throw new Error('not a picture: ' + file);
};

// The svg of one icon. A drawing is shown up to a quarter over its own size, then the next one; on a screen of 1.5 pixels and more to a pixel of the page, where
// a drawing covers half as much of the page, up to half of that.
const svgOf = (drawings, gray) => {
	const rules = (divisor, select) => drawings.map(({ size }, index) => {
		const from = index ? Math.floor(drawings[index - 1].size * 1.25 / divisor) + 0.02 : 0;
		const to = index < drawings.length - 1 ? Math.floor(size * 1.25 / divisor) : 0;
		const range = [from ? `(min-width:${from}px)` : '', to ? `(max-width:${to}px)` : ''].filter(Boolean).join(' and ');

		return `@media ${select}${select && range ? ' and ' : ''}${range || (select ? '' : 'all')}{image.s${size}{display:inline}}`;
	}).join('\n');
	const images = drawings.map(({ size, data }) => `<image class="s${size}" data-size="${size}" width="256" height="256"${size <= 32 ? ' style="image-rendering:pixelated"' : ''} xlink:href="data:image/png;base64,${data.toString('base64')}"/>`).join('\n');

	return [
		'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 256 256">',
		'<style>',
		'image{display:none}',
		rules(1, ''),
		'@media (min-resolution:1.5dppx){image[class]{display:none}}',
		rules(2, '(min-resolution:1.5dppx)'),
		'</style>',
		gray ? '<filter id="gray" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="0.55" intercept="0.45"/><feFuncG type="linear" slope="0.55" intercept="0.45"/><feFuncB type="linear" slope="0.55" intercept="0.45"/></feComponentTransfer></filter>\n<g filter="url(#gray)">' : '<g>',
		images,
		'</g>',
		'</svg>',
		''
	].join('\n');
};

fs.mkdirSync(out, { recursive: true });

for (const [name, entry] of Object.entries(ICONS)) {
	const icon = typeof entry === 'string' ? entry : entry.from;
	const has = [16, 22, 24, 32, 48, 64, 72, 96, 128, 160, 192, 256].filter((size) => fs.existsSync(fileOf(icon, size)));
	const sizes = [...new Set([...SIZES.filter((size) => has.includes(size)), has[has.length - 1]])].sort((a, b) => a - b);
	const drawings = sizes.map((size) => ({ size, data: readPng(fileOf(icon, size)) }));

	fs.writeFileSync(path.join(out, name + '.svg'), svgOf(drawings, entry.gray === true));
	console.log('written', name, sizes.join(' '));
}

fs.copyFileSync(path.join(source, 'LICENSE'), path.join(out, 'LICENSE'));
