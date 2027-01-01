// Makes the small pictures of Look and feel with photocraft-cli (C:\Program Files\PhotoCraft): the EmuOS Start button icon, the three EmuOS Start menu banners, the logo
// of the Windows 3.1 wallpaper (the logo comes from the SVG, drawn by Chrome, see icon-tools.mjs; each picture with the logo has a twin with the Christmas logo, -xmas), and the
// Start menu banners of Windows 95 and Windows Me (shown with the mode on, like the one of Windows 98 that the project had). They
// are smooth (anti-aliased); only the Windows 3.1 boot card is pixelated like the original, see make-emuos-31-card.mjs. The EmuOS Windows 98 wallpaper: make-emuos-98-wallpaper.mjs.
// Run: node scripts/make-emuos-theme-art.mjs
//   assets/images/themes/icons/emuos/start.png, start-xmas.png   32x32, the Start button icon (the logo), shown at 16 px
//   assets/images/themes/emuos/start-95.png, -98, -me         21x105, white "EmuOS" and the number of the theme, reading from the bottom up
//   assets/images/themes/wallpapers/windows-3x/emuos-logo.png, emuos-logo-xmas.png   400x400 (the Christmas one 400x426: 13 rows more over and under, the hat is in the upper ones), the logo over the bricks
//                                                                                    of the Windows 3.1 wallpaper
//   assets/images/themes/windows-95/win95start.png, windows-me/winmestart.png   21x105, white "Windows" and "95" or "Me", as windows-98/win98start.png
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VARIANTS, logoSquare, logoWithRoom } from './icon-tools.mjs';

const CLI = 'C:/Program Files/PhotoCraft/photocraft-cli.exe';
const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const images = path.join(emuos, 'assets/images/themes');

const run = (source, steps, out) => {
	const args = ['run', ...(typeof source === 'string' ? [source] : ['--new', JSON.stringify(source)])];

	for (const [cmd, params] of steps) {
		args.push('--cmd', cmd);

		if (params) {
			args.push('--params', JSON.stringify(params));
		}
	}

	args.push('--out', out);

	return execFileSync(CLI, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter((line) => line.startsWith('{')).map((line) => JSON.parse(line));
};

for (const variant of VARIANTS) {
	const twin = variant === 'xmas' ? '-xmas' : '';

	logoSquare(variant, 32, path.join(images, `icons/emuos/start${twin}.png`));
	// the wallpaper shows the picture at its own size, in the middle: the Christmas one is as high as the plain one and 2 * 13 rows more (the hat rises 26 of 1024 units, 10 px of 400, over the logo),
	// so the gear stands where it stood and is as big as it was
	if (variant === 'xmas') {
		logoWithRoom(variant, 400, 13, path.join(images, `wallpapers/windows-3x/emuos-logo${twin}.png`));
	} else {
		logoSquare(variant, 400, path.join(images, `wallpapers/windows-3x/emuos-logo${twin}.png`));
	}
}

// the banner: a 105x21 document with the text, turned a quarter to the left. "EmuOS" is 61 px wide at 19 pt, the number follows it after two pixels.
for (const [number, left] of [['95', 68], ['98', 68], ['Me', 68]]) {
	run({ width: 105, height: 21, background: 'transparent' }, [
		['type.create', { x: 4, y: 17, text: 'EmuOS', font: 'Franklin Gothic Demi', size: 19, color: '#ffffff' }],
		['type.create', { x: left, y: 17, text: number, font: 'Franklin Gothic Book', size: 19, color: '#ffffff' }],
		['image.imageRotation.90ccw']
	], path.join(images, `emuos/start-${number.toLowerCase()}.png`));
}

// The banners of Windows 95 and Windows Me for Look and feel mode (the one of Windows 98 came with the project, themes/windows-98/win98start.png, and is the model:
// 21x105, white, "Windows" in a heavy sans and the number in a light one, 14 px high, rows 0 to 99, reading from the bottom up). "Windows" is about 76 px wide in
// Franklin Gothic Heavy at 18 pt (17 pt on the Me banner, where the number is wider); the number follows it after a gap of two pixels.
fs.mkdirSync(path.join(images, 'windows-95'), { recursive: true });
fs.mkdirSync(path.join(images, 'windows-me'), { recursive: true });

for (const [folder, file, number, windowsSize, numberSize, numberLeft] of [['windows-95', 'win95start', '95', 18, 19, 82], ['windows-me', 'winmestart', 'Me', 17, 18, 78]]) {
	run({ width: 105, height: 21, background: 'transparent' }, [
		['type.create', { x: 5, y: 17, text: 'Windows', font: 'Franklin Gothic Heavy', size: windowsSize, color: '#ffffff' }],
		['type.create', { x: numberLeft, y: 17, text: number, font: 'Franklin Gothic Book', size: numberSize, color: '#ffffff' }],
		['image.imageRotation.90ccw']
	], path.join(images, `${folder}/${file}.png`));
}

// The EmuOS banner of Windows 2000: as the menu of its items is taller, it is longer than the ones of 95 to Me (with the mode on the theme shows Windows 2000's
// own banner, themes/windows-2000/start-menu-banner.png).
run({ width: 118, height: 21, background: 'transparent' }, [
	['type.create', { x: 4, y: 17, text: 'EmuOS', font: 'Franklin Gothic Demi', size: 19, color: '#ffffff' }],
	['type.create', { x: 68, y: 17, text: '2000', font: 'Franklin Gothic Book', size: 19, color: '#ffffff' }],
	['image.imageRotation.90ccw']
], path.join(images, 'emuos/start-2000.png'));

console.log('done');
