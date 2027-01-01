// Makes the icons of the Windows Vista and Windows 7 themes, one set for both: Windows 7's own, from the folder icons/win7 of github.com/Emupedia/emupedia-resources
// (.ico files that hold the drawings Windows has of 16, 32, 48 and 256 px). Each icon is one svg that holds those and a 96 px one shrunk from the 256, and shows the one
// that fits. Emupedia TV is Windows' folder with a monitor, with the logo of Emupedia on its screen.
// Run: node beta/emuos/scripts/make-aero-icons.mjs <the folder icons/win7 of a checkout of emupedia-resources>
//   writes assets/images/icons/aero/<name>.svg; then: node beta/emuos/scripts/icon-formats.mjs
// Which icon is used where: "iconThemes" in assets/data/desktop.json (desktop and folder windows) and themes/windows-vista|windows-7/start-menu.css (All Programs).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sizedSvg } from './sized-svg.mjs';
import { readFrames } from './icon-tools.mjs';
import { encodePng, shrink } from './png-tools.mjs';

// the sizes Windows drew, and the one in between that is shrunk from the largest
const OWN = [16, 32, 48, 256];
const SHRUNK = 96;
// name here: the .ico of the folder, gray: drawn without its colour, tv: with the logo of Emupedia on its screen
const ICONS = {
	folder: { from: 'folder-types/imageres_icon_3' },
	'folder-open': { from: 'folder-types/imageres_icon_5' },
	'folder-gray': { from: 'folder-types/imageres_icon_3', gray: true },
	'recent-updates': { from: 'folder-types/imageres_icon_1020' },
	'emupedia-tv': { from: 'folder-types/imageres_icon_183', tv: true },
	joystick: { from: 'input-devices/joy_icon_102' },
	notepad: { from: 'applications/notepad' },
	paint: { from: 'applications/paint' },
	computer: { from: 'applications/computer' }
};
// where the screen of the monitor is in the drawing of each size, in the 256 of the svg: its middle, the side of the logo on it, and the file of the logo that is near
// enough to the pixels it takes. The screen is turned away to the right, and the logo leans with it
const SCREEN = {
	16: { middle: [184, 167], side: 104, logo: 16 },
	32: { middle: [146, 161], side: 82, logo: 16 },
	48: { middle: [138, 155], side: 78, logo: 16 },
	96: { middle: [133, 160], side: 78, logo: 32 },
	256: { middle: [133, 160], side: 78, logo: 96 }
};
const LEAN = 9.6;

const source = process.argv[2] ? path.resolve(process.argv[2]) : '';

if (!source || !fs.existsSync(path.join(source, ICONS.folder.from + '.ico'))) {
	console.error('usage: node beta/emuos/scripts/make-aero-icons.mjs <the folder icons/win7 of a checkout of github.com/Emupedia/emupedia-resources>');
	process.exit(1);
}

const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(emuos, 'assets/images/icons/aero');
const logos = path.join(emuos, 'assets/images/logos/emupedia');

// the drawings of one .ico, smallest first: { size, data: a png }
const drawingsOf = (from) => {
	const frames = readFrames(path.join(source, from + '.ico'));
	const missing = OWN.filter((size) => !frames[size]);

	if (missing.length) {
		throw new Error(from + '.ico has no 32-bit drawing of ' + missing.join(', ') + ' px');
	}

	const own = OWN.map((size) => ({ size, data: encodePng({ width: size, height: size, pixels: Buffer.from(frames[size]) }) }));

	own.splice(OWN.indexOf(256), 0, shrink({ size: 256, pixels: Buffer.from(frames[256]) }, SHRUNK));

	return own;
};

const onScreen = (size) => {
	const { middle, side, logo } = SCREEN[size];

	return { x: -side / 2, y: -side / 2, size: side, transform: `translate(${middle.join(' ')}) skewY(${LEAN})`, data: fs.readFileSync(path.join(logos, `emupedia-logo-${logo}.png`)) };
};

fs.mkdirSync(out, { recursive: true });

for (const [name, entry] of Object.entries(ICONS)) {
	const drawings = drawingsOf(entry.from).map(({ size, data }) => ({ size, data, over: entry.tv ? onScreen(size) : null }));

	fs.writeFileSync(path.join(out, name + '.svg'), sizedSvg(drawings, { gray: entry.gray === true }));
	console.log('written', name);
}
