// The Christmas version of the Emupedia logo: the Santa hat (assets/images/logos/emupedia/hat/xmas-hat-v1.svg) on the logo (emupedia-logo.svg), as
//   assets/images/logos/emupedia/emupedia-logo-xmas.svg            the logo with the hat over it: the hat is moved, turned and scaled into the coordinates of the logo (the paths are changed, there is no transform
//                                                                   in the file), and its ids start with "hat-"
//   assets/images/logos/emupedia/emupedia-logo-xmas-<size>.png     sizes 16 24 32 48 58 64 72 96 114 128 144 152 168 180 192 256 512 1024, like emupedia-logo-<size>.png
// The pictures are made like those of the plain logo (scripts/make-emuos-web-icons.mjs): the ink of the plain logo is 96 percent of the width, in the middle, on nothing (transparent), and the logo and the hat
// are drawn by Chrome at that size and place, with one change: the hat rises above the top of the logo, so the whole picture is moved down (by a whole number of pixels, `dy`) until the ink is in the middle
// from top to bottom again. The gear is the plain logo's, the same size, at the same x, `dy` px lower (a picture of the plain logo moved down by `dy` and one of the Christmas logo laid over each other differ
// only by the hat). Chrome draws the 1024 picture, photocraft-cli makes the others from it. The hat has to lie inside the picture: that is checked, with a margin of 8 px.
// Where the hat is: the hat is a picture of 512 units, its artwork is 480 x 349 around its middle (256, 256). HAT puts that middle at (x, y) in the coordinates of the logo (the logo's viewBox is -2 -51 1024 1024),
// mirrored left to right when `flip` is true (the pompom hangs on the right), turned by `rotate` degrees (clockwise, so a negative number is counter-clockwise) and `scale` times as big. The numbers are the placement
// that was made by hand in VectorCraft (the hat group: middle of its box 647.917, 223.265 in the viewBox frame, box 572.514 x 396.634, a tilt of the box of 10.595 degrees): flipped, 5.61 degrees counter-clockwise,
// 1.181 times as big, over the top of the gear, hiding the spike on top of the logo and resting its left end on the plate under it. (Found by solving the box for the turning and the size of this hat, which agrees
// with laying the flipped hat over a picture of the placement: they overlap by 99 percent.)
// Run: node scripts/make-emuos-xmas-icons.mjs [folder]   (with a folder, the files go there instead of the repository, to look at them first)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { pack, photocraft } from './icon-tools.mjs';
import { readPng } from './png-tools.mjs';

const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const logos = path.join(emuos, 'assets/images/logos/emupedia');
const LOGO_FILE = path.join(logos, 'emupedia-logo.svg');
const HAT_FILE = path.join(logos, 'hat/xmas-hat-v1.svg');
const LOGO_SIZE = 1024; // the width and height of the SVGs: the drawing is 1024 units wide
const HAT = { x: 636.81, y: 175.79, rotate: -5.61, scale: 1.181, flip: true };
const folder = process.argv[2];
const out = folder || logos;
const SIZES = [1024, 512, 256, 192, 180, 168, 152, 144, 128, 114, 96, 72, 64, 58, 48, 32, 24, 16];
const INK = 0.96;
const MARGIN = 8; // px of the 1024 picture that the hat must stay away from the edge
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'emuos-xmas-icons-'));

// ---- the logo with the hat -----------------------------------------------------------------------------------------------------------------------------------------------------
const round = (v) => String(Math.round(v * 10) / 10);
const [cos, sin] = [Math.cos(HAT.rotate * Math.PI / 180), Math.sin(HAT.rotate * Math.PI / 180)];
// a point of the hat's picture into the logo: (x - 256, y - 256) scaled, turned, and moved to (HAT.x, HAT.y)
const place = (x, y) => { const [u, v] = [(HAT.flip ? 256 - x : x - 256) * HAT.scale, (y - 256) * HAT.scale]; return [HAT.x + u * cos - v * sin, HAT.y + u * sin + v * cos]; };
// the paths of the hat use absolute M, L, C and Z only: every pair of numbers is a point
const move = (d) => { const n = d.match(/-?\d*\.?\d+/g).map(Number); const p = []; for (let i = 0; i + 1 < n.length; i += 2) { p.push(place(n[i], n[i + 1])); } let k = 0; return d.replace(/-?\d*\.?\d+/g, () => { const q = p[Math.floor(k / 2)]; return round(q[k++ % 2]); }); };
const logoText = fs.readFileSync(LOGO_FILE, 'utf8');
const hatText = fs.readFileSync(HAT_FILE, 'utf8');
const hatPaths = [...hatText.matchAll(/<path id="([^"]+)" d="([^"]*)" fill="(#[0-9a-f]{6})"\/>/g)].map((m) => `<path id="hat-${m[1]}" d="${move(m[2])}" fill="${m[3]}"/>`);

if (hatPaths.length < 10 || !logoText.includes('</svg>')) {
	throw new Error('the hat or the logo is not what this script reads');
}

const composite = logoText.replace(/<\/svg>\s*$/, `<g id="hat">${hatPaths.join('')}</g></svg>`);

fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'emupedia-logo-xmas.svg'), composite);

// ---- the pictures --------------------------------------------------------------------------------------------------------------------------------------------------------------
// An SVG drawn by Chrome on nothing (transparent), in a picture of size px: shown zoom times as big as it is, its top left corner at (left, top)
const draw = (svgFile, file, size, zoom, left, top) => {
	const page = path.join(work, 'page.html');
	const shown = LOGO_SIZE * zoom;

	fs.writeFileSync(page, `<!doctype html><body style="margin:0;background:transparent;overflow:hidden"><img src="${pathToFileURL(svgFile).href}" style="position:absolute;left:${left}px;top:${top}px;width:${shown}px;height:${shown}px"></body>`);
	execFileSync(CHROME, ['--headless=new', '--screenshot=' + file, '--window-size=' + size + ',' + size, '--default-background-color=00000000', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--user-data-dir=' + path.join(work, 'chrome'), pathToFileURL(page).href], { stdio: 'ignore', timeout: 60000 });
};
// the box of the pixels of a picture that are not all but clear
const inkBox = (file) => {
	const seen = readPng(file);
	let [x0, y0, x1, y1] = [seen.width, seen.height, -1, -1];

	for (let y = 0; y < seen.height; y++) {
		for (let x = 0; x < seen.width; x++) {
			if (seen.pixels[(y * seen.width + x) * 4 + 3] >= 8) {
				[x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
			}
		}
	}

	if (x1 < 0) {
		throw new Error('Chrome drew nothing from ' + file);
	}

	return { x0, y0, x1, y1, width: x1 - x0 + 1, height: y1 - y0 + 1, seen };
};

// where the ink of the plain logo is, in the units of the drawing: drawn twice as big (this is what make-emuos-web-icons.mjs does, so that the logo stands in the same place)
const probe = path.join(work, 'probe.png');

draw(LOGO_FILE, probe, LOGO_SIZE * 2, 2, 0, 0);

const box = inkBox(probe);
const ink = { width: box.width / 2, middleX: (box.x0 + box.x1 + 1) / 4, middleY: (box.y0 + box.y1 + 1) / 4 };
const zoom = INK * 1024 / ink.width;
const [left, top] = [512 - ink.middleX * zoom, 512 - ink.middleY * zoom];
const master = path.join(work, 'master.png');

draw(path.join(out, 'emupedia-logo-xmas.svg'), master, 1024, zoom, left, top);

// the hat rises above the logo: move everything down by whole pixels until the ink is in the middle from top to bottom
const wide = path.join(work, 'wide.png'); // (drawn in a bigger picture, so that the top of the hat is not cut off when it is above the picture)
draw(path.join(out, 'emupedia-logo-xmas.svg'), wide, 1280, zoom, left + 128, top + 128);

const first = inkBox(wide);
const dy = Math.round(512 - ((first.y0 - 128) + (first.y1 - 128) + 1) / 2);

if (dy !== 0) {
	draw(path.join(out, 'emupedia-logo-xmas.svg'), master, 1024, zoom, left, top + dy);
}

// the hat inside the picture, away from the edge
const mine = inkBox(master);
const margins = { left: mine.x0, top: mine.y0, right: 1023 - mine.x1, bottom: 1023 - mine.y1 };

if (Math.min(...Object.values(margins)) < MARGIN) {
	throw new Error('the logo with the hat comes too near the edge of the picture (margins in px: ' + JSON.stringify(margins) + ', at least ' + MARGIN + ' wanted): move or shrink the hat (HAT)');
}

for (const size of SIZES) {
	const file = path.join(out, `emupedia-logo-xmas-${size}.png`);

	if (size === 1024) {
		fs.copyFileSync(master, file);
	} else {
		photocraft(master, [['image.imageSize', { width: size, height: size, resample: 'lanczos' }]], file);
	}
}

// favicon-xmas.ico, the Christmas favicon (PNG inside the .ico, sizes 256 128 64 48 32 24 16 as favicon.ico has), here and in the site above beta/emuos, where favicon.ico is: the page
// head points the icon links at it in the Christmas season (index.html, $sys.setLogo)
const icoSizes = [256, 128, 64, 48, 32, 24, 16];
const ico = pack(icoSizes.map((size) => ({ size, data: fs.readFileSync(path.join(out, `emupedia-logo-xmas-${size}.png`)) })));

for (const target of folder ? [folder] : [emuos, path.resolve(emuos, '../..')]) {
	fs.writeFileSync(path.join(target, 'favicon-xmas.ico'), ico);
}

fs.rmSync(work, { recursive: true, force: true });
console.log('written emupedia-logo-xmas.svg and', SIZES.length, 'pictures in', out, '; margins of the 1024 picture (px):', JSON.stringify(margins), '; the drawing is shown', zoom.toFixed(4), 'times as big, its corner at', left.toFixed(2) + ',', (top + dy).toFixed(2), '(moved down', dy, 'px)');
