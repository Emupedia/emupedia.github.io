// Puts the Emupedia logo (assets/images/logos/emupedia/emupedia-logo.svg) into the pictures of the web page head and the site: Chrome draws the 1024 picture from the SVG and photocraft-cli makes the others from it:
//   assets/images/logos/emupedia/emupedia-logo-<size>.png   sizes 16 24 32 48 58 64 72 96 114 128 144 152 168 180 192 256 512 1024: the touch icons, the share
//                                                            pictures (og:image and twitter:image are the 256), the icons of manifest.webmanifest
//   favicon.ico                                              sizes 256 128 64 48 32 24 16 (PNG inside the .ico, which every browser reads)
//   ../../favicon.ico and ../../apple-touch-icon.png         the same favicon and the 256 picture for the site above beta/emuos (404.html, README.md)
// Every picture is the logo with its ink 96 percent as wide as the picture, in the middle, on nothing (transparent): the 1024 picture is made first and the others are
// made from it. emupedia-logo.svg is not made here: scripts/make-emuos-logo-svg.mjs draws it. Chrome draws it and not photocraft-cli because photocraft-cli keeps the stops and the direction of a gradient but not its place, and the bevels of the logo are gradients with a place of their own. Run: node scripts/make-emuos-web-icons.mjs [folder]   (with a folder, the files go there instead of the repository, to look at them first:
// folder/emupedia-logo-*.png, folder/favicon.ico, folder/apple-touch-icon.png)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { pack, photocraft } from './icon-tools.mjs';
import { readPng } from './png-tools.mjs';

const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const LOGO = pathToFileURL(path.join(emuos, 'assets/images/logos/emupedia/emupedia-logo.svg')).href;
const LOGO_SIZE = 1024; // the width and height of the SVG: the drawing is 1024 units wide
const folder = process.argv[2];
const logos = folder || path.join(emuos, 'assets/images/logos/emupedia');
const favicons = folder ? [folder] : [emuos, path.resolve(emuos, '../..')];
const touch = folder || path.resolve(emuos, '../..');
const SIZES = [1024, 512, 256, 192, 180, 168, 152, 144, 128, 114, 96, 72, 64, 58, 48, 32, 24, 16];
const ICO_SIZES = [256, 128, 64, 48, 32, 24, 16];
const INK = 0.96;
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'emuos-web-icons-'));

// The SVG drawn by Chrome on nothing (transparent), in a picture of size px: shown zoom times as big as it is, its top left corner at (left, top)
const draw = (file, size, zoom, left, top) => {
	const page = path.join(work, 'page.html');
	const shown = LOGO_SIZE * zoom;

	fs.writeFileSync(page, `<!doctype html><body style="margin:0;background:transparent;overflow:hidden"><img src="${LOGO}" style="position:absolute;left:${left}px;top:${top}px;width:${shown}px;height:${shown}px"></body>`);
	execFileSync(CHROME, ['--headless=new', '--screenshot=' + file, '--window-size=' + size + ',' + size, '--default-background-color=00000000', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--user-data-dir=' + path.join(work, 'chrome'), pathToFileURL(page).href], { stdio: 'ignore', timeout: 60000 });
};

// where the ink of the logo is, in the units of the drawing: drawn twice as big, the box of the pixels that are not all but clear
const probe = path.join(work, 'probe.png');

draw(probe, LOGO_SIZE * 2, 2, 0, 0);

const seen = readPng(probe);
let [x0, y0, x1, y1] = [seen.width, seen.height, -1, -1];

for (let y = 0; y < seen.height; y++) {
	for (let x = 0; x < seen.width; x++) {
		if (seen.pixels[(y * seen.width + x) * 4 + 3] >= 8) {
			[x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
		}
	}
}

if (x1 < 0) {
	throw new Error('Chrome drew nothing from ' + LOGO);
}

const ink = { width: (x1 - x0 + 1) / 2, middleX: (x0 + x1 + 1) / 4, middleY: (y0 + y1 + 1) / 4 };

// the 1024 picture: the ink of the logo is 96 percent of the width, in the middle
const zoom = INK * 1024 / ink.width;
const master = path.join(work, 'master.png');

draw(master, 1024, zoom, 512 - ink.middleX * zoom, 512 - ink.middleY * zoom);

const files = {};

for (const size of SIZES) {
	const file = path.join(work, size + '.png');

	if (size === 1024) {
		fs.copyFileSync(master, file);
	} else {
		photocraft(master, [['image.imageSize', { width: size, height: size, resample: 'lanczos' }]], file);
	}

	files[size] = fs.readFileSync(file);
}

fs.mkdirSync(logos, { recursive: true });

for (const size of SIZES) {
	fs.writeFileSync(path.join(logos, `emupedia-logo-${size}.png`), files[size]);
}

const ico = pack(ICO_SIZES.map((size) => ({ size, data: files[size] })));

for (const target of favicons) {
	fs.mkdirSync(target, { recursive: true });
	fs.writeFileSync(path.join(target, 'favicon.ico'), ico);
}

fs.mkdirSync(touch, { recursive: true });
fs.writeFileSync(path.join(touch, 'apple-touch-icon.png'), files[256]);
fs.rmSync(work, { recursive: true, force: true });
console.log('written', SIZES.length, 'pictures,', favicons.map((target) => path.join(target, 'favicon.ico')).join(', '), 'and', path.join(touch, 'apple-touch-icon.png'));
