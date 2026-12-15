// Puts the 2025 Emupedia logo into the pictures of the web page head and the site, in place of the old logo (a sun with a black outline), with photocraft-cli:
//   assets/images/logos/emupedia/emupedia-logo-<size>.png   sizes 16 24 32 48 58 64 72 96 114 128 144 152 168 180 192 256 512 1024: the touch icons, the share
//                                                            pictures (og:image and twitter:image are the 256), the icons of manifest.webmanifest
//   favicon.ico                                              sizes 256 128 64 48 32 24 16 (PNG inside the .ico, which every browser reads)
//   ../../favicon.ico and ../../apple-touch-icon.png         the same favicon and the 256 picture for the site above beta/emuos (404.html, README.md)
// Every picture is the logo with its ink 96 percent as wide as the picture, in the middle, on nothing (transparent): the 1024 picture is made first and the others are
// made from it. emupedia-logo.svg is not made here: the 2025 logo only exists as a picture, and an SVG file that wraps a picture is not a vector drawing, so the vector
// file stays as it is. Run: node scripts/make-emuos-web-icons.mjs [folder]   (with a folder, the files go there instead of the repository, to look at them first:
// folder/emupedia-logo-*.png, folder/favicon.ico, folder/apple-touch-icon.png)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INK_WIDTH, centre, pack, photocraft } from './icon-tools.mjs';

const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOGO = path.join(emuos, 'assets/images/logos/emupedia/emupeda-2025-logo-v2-optimized.png');
const folder = process.argv[2];
const logos = folder || path.join(emuos, 'assets/images/logos/emupedia');
const favicons = folder ? [folder] : [emuos, path.resolve(emuos, '../..')];
const touch = folder || path.resolve(emuos, '../..');
const SIZES = [1024, 512, 256, 192, 180, 168, 152, 144, 128, 114, 96, 72, 64, 58, 48, 32, 24, 16];
const ICO_SIZES = [256, 128, 64, 48, 32, 24, 16];
const INK = 0.96;
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'emuos-web-icons-'));

// the 1024 picture: the ink of the logo is 96 percent of the width, in the middle
const scale = INK * 1024 / INK_WIDTH * 100;
const master = path.join(work, 'master.png');

photocraft({ width: 1024, height: 1024, background: 'transparent', name: 'emupedia-logo' }, [['file.placeEmbedded', { path: LOGO, scale, center: centre(512, 512, scale), smartObject: false }]], master);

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
