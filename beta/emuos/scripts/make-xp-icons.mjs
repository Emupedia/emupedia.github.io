// Makes the icons of the Windows XP theme: Windows XP's own from Bevel95 (github.com/madkmedia/Bevel95, art/assets/xp4/icons: raw RGBA squares), and the gamepad and
// the star from the Luna icons of github.com/rozniak/xfce-winxp-tc; the TV of Emupedia TV is the one of desktop/emupedia-tv.ico. Each icon is one svg that holds its drawings of 16, 32 and 48 px and shows the one that fits.
// Run: node beta/emuos/scripts/make-xp-icons.mjs <a checkout of github.com/madkmedia/Bevel95> <a checkout of github.com/rozniak/xfce-winxp-tc>
//   writes assets/images/icons/xp/<name>.svg; then: node beta/emuos/scripts/icon-formats.mjs
// Which icon is used where: "iconThemes" in assets/data/desktop.json (desktop and folder windows) and themes/windows-xp/start-menu.css (the Start menu).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { sizedSvg } from './sized-svg.mjs';
import { readFrames } from './icon-tools.mjs';

const SIZES = [16, 32, 48];
// name here: the icon of Bevel95 (the name without the size), or of Luna ("luna:"), gray: drawn without its colour, over: a picture of Luna laid on the front,
// tv: with the TV of Emupedia TV on it
const ICONS = {
	folder: 'folder',
	'folder-open': 'folder-open',
	'folder-gray': { from: 'folder', gray: true },
	'folder-programs': 'folder-programs',
	// XP had no folder with a star: its folder, with the star of Favorites on it, where the other themes' folder has its asterisk
	'recent-updates': { from: 'folder', over: 'fave' },
	'emupedia-tv': { from: 'folder', tv: true },
	joystick: 'luna:gamepad',
	notepad: 'notepad',
	paint: 'paint',
	computer: 'my-computer'
};
// where the star sits on the folder, in the 256 of the svg
const OVER = { x: 104, y: 104, size: 136 };

const [bevel, luna] = [process.argv[2], process.argv[3]].map((dir) => dir ? path.resolve(dir) : '');
const bevelIcons = path.join(bevel, 'art/assets/xp4/icons');
const lunaIcons = path.join(luna, 'icons/luna/res');

if (!bevel || !luna || !fs.existsSync(bevelIcons) || !fs.existsSync(lunaIcons)) {
	console.error('usage: node beta/emuos/scripts/make-xp-icons.mjs <a checkout of github.com/madkmedia/Bevel95> <a checkout of github.com/rozniak/xfce-winxp-tc>');
	process.exit(1);
}

const chunk = (type, data) => {
	const body = Buffer.concat([Buffer.from(type), data]);
	const out = Buffer.alloc(body.length + 8);

	out.writeUInt32BE(data.length, 0);
	body.copy(out, 4);
	out.writeUInt32BE(zlib.crc32(body), body.length + 4);

	return out;
};

// a png of a raw RGBA square
const png = (size, rgba) => {
	if (rgba.length !== size * size * 4) {
		throw new Error('not a square of ' + size + ' px');
	}

	const header = Buffer.alloc(13);
	const rows = Buffer.alloc(size * (size * 4 + 1));

	header.writeUInt32BE(size, 0);
	header.writeUInt32BE(size, 4);
	header.set([8, 6, 0, 0, 0], 8);

	for (let y = 0; y < size; y++) {
		rgba.copy(rows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
	}

	return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
};

const lunaPng = (name, size) => fs.readFileSync(path.join(lunaIcons, size + 'x' + size, name + '.png'));
const picture = (icon, size) => icon.startsWith('luna:') ? lunaPng(icon.slice(5), size) : png(size, fs.readFileSync(path.join(bevelIcons, icon + '-' + size + '.rgba')));

const icons = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'assets/images/icons');
const out = path.join(icons, 'xp');

// the TV by itself: what the 192 px frame of emupedia-tv.ico has where the plain folder does not, on nothing
const television = () => {
	const tv = readFrames(path.join(icons, 'desktop/emupedia-tv.ico'))[192];
	const plain = readFrames(path.join(icons, 'desktop/folder.ico'))[192];
	const pixels = new Uint8Array(tv);

	for (let i = 0; i < pixels.length; i += 4) {
		if ([0, 1, 2, 3].every((c) => tv[i + c] === plain[i + c])) {
			pixels.fill(0, i, i + 4);
		}
	}

	return png(192, Buffer.from(pixels));
};

fs.mkdirSync(out, { recursive: true });

for (const [name, entry] of Object.entries(ICONS)) {
	const icon = typeof entry === 'string' ? entry : entry.from;
	const drawings = SIZES.map((size) => ({
		size,
		data: picture(icon, size),
		over: entry.over ? { ...OVER, data: lunaPng(entry.over, size) } : null
	}));

	fs.writeFileSync(path.join(out, name + '.svg'), sizedSvg(drawings, { gray: entry.gray === true, top: entry.tv ? television() : null }));
	console.log('written', name);
}
