// Makes the icons of the Windows XP theme, the pictures of its Explorer toolbar and the small icons of its Start menu.
// The small drawings are Windows XP's own pixel art, from Bevel95 (github.com/madkmedia/Bevel95, art/assets/xp4/icons: raw RGBA squares), and the gamepad and the star from
// the Luna icons of github.com/rozniak/xfce-winxp-tc. The large ones, the toolbar and the Start menu's are shrunk from the 1024 px redraws of the "Windows XP High Resolution Icon Pack" by
// March Mountain Productions (marchmountain on DeviantArt). The TV of Emupedia TV is xp-tv.svg beside this script: XP's monitor with antennas and the logo of Emupedia. Each
// icon is one svg that holds its drawings of 16, 32, 96 and 256 px and shows the one that fits.
// Run: node beta/emuos/scripts/make-xp-icons.mjs <a checkout of Bevel95> <a checkout of xfce-winxp-tc> <the folder "Windows XP Icons" of the pack>
//   writes assets/images/icons/xp/<name>.svg, assets/images/themes/windows-xp/toolbar/<name>.png and .../windows-xp/menu-right-icons.png; then: node beta/emuos/scripts/icon-formats.mjs
// Which icon is used where: "iconThemes" in assets/data/desktop.json (desktop and folder windows) and themes/windows-xp/start-menu.css (the Start menu).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sizedSvg } from './sized-svg.mjs';
import { encodePng, readPng, shrink } from './png-tools.mjs';

const OWN = [16, 32];
const REDRAWN = [96, 256];
// name here: own: the icon of Bevel95 (the name without the size), or of Luna ("luna:"), redrawn: the same one in the pack, gray: drawn without its colour,
// over: a picture laid on the front, tv: with the TV of Emupedia TV on it
const FOLDER = { own: 'folder', redrawn: 'Folder Closed' };
const ICONS = {
	folder: FOLDER,
	'folder-open': { own: 'folder-open', redrawn: 'Folder Opened' },
	'folder-gray': { ...FOLDER, gray: true },
	'folder-programs': { own: 'folder-programs', redrawn: 'Start Menu Programs' },
	// XP had no folder with a star: its folder, with the star of Favorites on it, where the other themes' folder has its asterisk
	'recent-updates': { ...FOLDER, over: { own: 'luna:fave', redrawn: 'Favorites' } },
	'emupedia-tv': { ...FOLDER, tv: true },
	joystick: { own: 'luna:gamepad', redrawn: 'Game Controller' },
	notepad: { own: 'notepad', redrawn: 'Notepad' },
	paint: { own: 'paint', redrawn: 'Paint' },
	computer: { own: 'my-computer', redrawn: 'My Computer' }
};
// where the star sits on the folder, in the 256 of the svg
const OVER = { x: 104, y: 104, size: 136 };
// where the TV stands on the folder: xp-tv.svg is drawn in the 256 of its monitor, with the antennas above it
const TV_PLACE = 'translate(54 67.5) scale(0.7)';
// Explorer's toolbar, each at twice the size it is shown at
const TOOLBAR = {
	40: { back: 'Back', forward: 'Forward', up: 'Up', views: 'Icon View' },
	32: { cut: 'Cut', copy: 'Copy', paste: 'Paste', undo: 'Undo', delete: 'Explorer Delete', properties: 'explorer properties' }
};

// the right column of the Start menu, from the top, as themes/windows-xp/start-menu.css places them: one above the other, each at twice the 24 px it is shown at
const MENU = ['My Documents', 'Recent Documents', 'My Pictures', 'My Music', 'My Computer', 'Control Panel', 'Printers and Faxes', 'Help and Support', 'Search', 'Run'];
const MENU_SIZE = 48;

const [bevel, luna, pack] = [2, 3, 4].map((at) => process.argv[at] ? path.resolve(process.argv[at]) : '');
const bevelIcons = path.join(bevel, 'art/assets/xp4/icons');
const lunaIcons = path.join(luna, 'icons/luna/res');

if (!bevel || !luna || !pack || !fs.existsSync(bevelIcons) || !fs.existsSync(lunaIcons) || !fs.existsSync(path.join(pack, FOLDER.redrawn + '.png'))) {
	console.error('usage: node beta/emuos/scripts/make-xp-icons.mjs <a checkout of Bevel95> <a checkout of xfce-winxp-tc> <the folder "Windows XP Icons" of the High Resolution Icon Pack>');
	process.exit(1);
}

// a picture of XP's own, as { size, pixels, data: its png }
const own = (icon, size) => {
	if (icon.startsWith('luna:')) {
		const file = path.join(lunaIcons, size + 'x' + size, icon.slice(5) + '.png');

		return { size, pixels: readPng(file).pixels, data: fs.readFileSync(file) };
	}

	const pixels = fs.readFileSync(path.join(bevelIcons, icon + '-' + size + '.rgba'));

	if (pixels.length !== size * size * 4) {
		throw new Error(icon + ': not a square of ' + size + ' px');
	}

	return { size, pixels, data: encodePng({ width: size, height: size, pixels }) };
};

// where the ink of a square picture is, as parts of its side: [left, top, right, bottom]
const inkBox = ({ size, pixels }) => {
	let [left, top, right, bottom] = [size, size, 0, 0];

	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			if (pixels[(y * size + x) * 4 + 3] > 40) {
				[left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x + 1), Math.max(bottom, y + 1)];
			}
		}
	}

	return [left / size, top / size, right / size, bottom / size];
};

// the square of the pack's picture that puts its ink where XP's own 48 px drawing has it, as [left, top, side] in its pixels: an icon then does not move or grow when
// it is shown larger. The smaller of the two ratios is taken, so that nothing is cut off
const fit = (ownBox, redrawn) => {
	const box = inkBox(redrawn);
	const scale = Math.min((ownBox[2] - ownBox[0]) / (box[2] - box[0]), (ownBox[3] - ownBox[1]) / (box[3] - box[1]));
	const start = (axis) => ((box[axis] + box[axis + 2]) / 2 - (ownBox[axis] + ownBox[axis + 2]) / 2 / scale) * redrawn.size;

	return [start(0), start(1), redrawn.size / scale];
};

const redrawnFile = (name) => {
	const { width, height, pixels } = readPng(path.join(pack, name + '.png'));

	if (width !== height) {
		throw new Error(name + ': not square');
	}

	return { size: width, pixels };
};

const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const icons = path.join(emuos, 'assets/images/icons');
const out = path.join(icons, 'xp');
const toolbar = path.join(emuos, 'assets/images/themes/windows-xp/toolbar');

// the TV of Emupedia TV, with the logo put on its screen, set on the lower right of the folder
const television = () => {
	const art = fs.readFileSync(path.join(emuos, 'scripts/xp-tv.svg'), 'utf8');
	const logo = fs.readFileSync(path.join(emuos, 'assets/images/logos/emupedia/emupedia-logo-128.png')).toString('base64');
	const inside = art.slice(art.indexOf('>', art.indexOf('<svg')) + 1, art.lastIndexOf('</svg>')).replace(/<!--[\s\S]*?-->\r?\n?/g, '');

	return '<g transform="' + TV_PLACE + '">' + inside.replace('{logo}', 'data:image/png;base64,' + logo).trim() + '</g>';
};

// the drawings of one picture: XP's own at the small sizes, the pack's at the large ones, fitted to the own one of 48 px
const drawingsOf = (entry) => {
	const redrawn = redrawnFile(entry.redrawn);
	const square = fit(inkBox(own(entry.own, 48)), redrawn);

	return { own: (size) => own(entry.own, size), redrawn: (size) => shrink(redrawn, size, square) };
};

fs.mkdirSync(out, { recursive: true });
fs.mkdirSync(toolbar, { recursive: true });

for (const [name, entry] of Object.entries(ICONS)) {
	const icon = drawingsOf(entry);
	const star = entry.over ? drawingsOf(entry.over) : null;
	const drawings = [...OWN.map((size) => ['own', size]), ...REDRAWN.map((size) => ['redrawn', size])].map(([kind, size]) => ({
		size,
		data: icon[kind](size).data,
		// the redrawn star is as many pixels as the place it takes on the drawing
		over: star ? { ...OVER, data: star[kind](kind === 'own' ? size : Math.round(size * OVER.size / 256)).data } : null
	}));

	fs.writeFileSync(path.join(out, name + '.svg'), sizedSvg(drawings, { gray: entry.gray === true, top: entry.tv ? television() : null }));
	console.log('written', name);
}

for (const [size, pictures] of Object.entries(TOOLBAR)) {
	for (const [name, redrawn] of Object.entries(pictures)) {
		fs.writeFileSync(path.join(toolbar, name + '.png'), shrink(redrawnFile(redrawn), Number(size)).data);
		console.log('written toolbar', name);
	}
}

const column = Buffer.concat(MENU.map((name) => shrink(redrawnFile(name), MENU_SIZE).pixels));

fs.writeFileSync(path.join(toolbar, '../menu-right-icons.png'), encodePng({ width: MENU_SIZE, height: MENU_SIZE * MENU.length, pixels: column }));
console.log('written Start menu column');
