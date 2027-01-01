// Makes the remastered icons of the Windows 95, 98 and ME themes from the Win98SE icon theme (github.com/nestoris/Win98SE, GPL-2.0), which redrew the icons of
// Windows 98 larger. Each icon is one svg that holds several of its drawings and shows the one that fits the size it is drawn at: the pixel art of 16 and 32 px
// where it is small, the redraws from 48 px up (a large redraw shrunk to 16 px loses its outlines).
// Run: node beta/emuos/scripts/make-classic-icons.mjs <a checkout of github.com/nestoris/Win98SE>
//   writes assets/images/icons/classic/<name>.svg and copies the theme's LICENSE there; then: node beta/emuos/scripts/icon-formats.mjs
// Which icon is used where: "iconThemes" in assets/data/desktop.json (desktop and folder windows) and themes/basic/start-menu.css (the Start menu).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sizedSvg } from './sized-svg.mjs';

// name here: the icon in the theme (folder and name, without the size), gray: drawn without its colour, padded: one of the Start menu's, see paddedSvg
const ICONS = {
	folder: 'places/folder',
	'folder-open': 'places/folder-open',
	'folder-gray': { from: 'places/folder', gray: true },
	'recent-updates': 'places/folder-favorites',
	joystick: 'devices/joystick',
	notepad: 'apps/accessories-text-editor',
	computer: 'devices/computer',
	programs: { from: 'categories/applications-other', padded: true },
	documents: { from: 'places/folder-documents', padded: true },
	'my-documents': 'places/user-home',
	favorites: { from: 'places/folder-favorites', padded: true },
	settings: { from: 'categories/preferences-other', padded: true },
	'control-panel': 'apps/preferences-desktop',
	find: { from: 'apps/system-search', padded: true },
	help: { from: 'apps/help-browser', padded: true },
	run: { from: 'actions/system-run', padded: true },
	shutdown: { from: 'actions/system-shutdown', padded: true },
	logoff: 'actions/system-log-out',
	update: { from: 'apps/system-software-update', padded: true }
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

// The icons of most Start menu items were drawings of 24 px with 4 px clear round them, in pictures of 32, and the fly-outs show them full at 16 px. The remastered
// ones keep to that: at 32 px the theme's drawing of 24 in the middle (the drawing of 48 on a dense screen), at 16 px the drawing of 16, filling it.
const paddedSvg = (drawing) => {
	const image = (size, inset) => `<image class="s${size}" data-size="${size}" x="${inset}" y="${inset}" width="${256 - 2 * inset}" height="${256 - 2 * inset}"${size <= 32 ? ' style="image-rendering:pixelated"' : ''} xlink:href="data:image/png;base64,${drawing(size).toString('base64')}"/>`;

	return [
		'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 256 256">',
		'<style>',
		'image{display:none}',
		'@media (max-width:20px){image.s16{display:inline}}',
		'@media (min-width:20.02px){image.s24{display:inline}}',
		'@media (min-resolution:1.5dppx){image[class]{display:none}}',
		'@media (min-resolution:1.5dppx) and (max-width:10px){image.s16{display:inline}}',
		'@media (min-resolution:1.5dppx) and (min-width:10.02px) and (max-width:20px){image.s32{display:inline}}',
		'@media (min-resolution:1.5dppx) and (min-width:20.02px){image.s48{display:inline}}',
		'</style>',
		'<g>',
		image(16, 0),
		image(24, 32),
		image(32, 0),
		image(48, 32),
		'</g>',
		'</svg>',
		''
	].join('\n');
};

fs.mkdirSync(out, { recursive: true });

for (const [name, entry] of Object.entries(ICONS)) {
	const icon = typeof entry === 'string' ? entry : entry.from;

	if (entry.padded) {
		fs.writeFileSync(path.join(out, name + '.svg'), paddedSvg((size) => readPng(fileOf(icon, size))));
		console.log('written', name, 'padded');
		continue;
	}

	const has = [16, 22, 24, 32, 48, 64, 72, 96, 128, 160, 192, 256].filter((size) => fs.existsSync(fileOf(icon, size)));
	const sizes = [...new Set([...SIZES.filter((size) => has.includes(size)), has[has.length - 1]])].sort((a, b) => a - b);
	const drawings = sizes.map((size) => ({ size, data: readPng(fileOf(icon, size)) }));

	fs.writeFileSync(path.join(out, name + '.svg'), sizedSvg(drawings, { gray: entry.gray === true, pixelatedUpTo: 32 }));
	console.log('written', name, sizes.join(' '));
}

fs.copyFileSync(path.join(source, 'LICENSE'), path.join(out, 'LICENSE'));
