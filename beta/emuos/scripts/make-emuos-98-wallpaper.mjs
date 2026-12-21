// Makes the EmuOS wallpaper of the Windows 98 theme with photocraft-cli (C:\Program Files\PhotoCraft), the one shown with Look and feel mode off:
// assets/images/themes/wallpapers/windows-98/emuos-98-remastered-1920x1080.png, 1920x1080, the picture of windows-98-remastered-1920x1080.png in the language of EmuOS.
// The original is four huge out-of-focus panes of the Windows flag on black, a faint "Windows" in the dark blue pane, and the logotype "Microsoft Windows 98" in the
// bottom right corner, over the yellow pane. Here the panes are the pieces of the Emupedia logo (drawn from the SVG by Chrome, see icon-tools.mjs), blown up and blurred the same way, "EmuOS" is the faint word,
// and the logotype reads "Emupedia EmuOS 98", with the same three weights (thin, heavy, thin) and the same places as the original.
// Its Christmas twin, emuos-98-remastered-xmas-1920x1080.png (with an out.png argument, out-xmas.png), is the same picture with the Santa hat on the 98 of the logotype, sharp, where the
// owner drew it on the Windows 98 wallpaper (the panes stay the plain logo: the hat is not blurred into them). Run: node scripts/make-emuos-98-wallpaper.mjs [out.png]. Environment (to try things): W98_SCALE (320, the logo, in percent of its 1024 px), W98_BLUR (46, the blur radius),
// W98_CX and W98_CY (the middle of the logo, 960 and 760: the logo drawn from the SVG has its mouth lower than the picture had, and at 700 the dark mouth reached under the logotype).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VARIANTS, drawHat, placeLogo } from './icon-tools.mjs';

const CLI = 'C:/Program Files/PhotoCraft/photocraft-cli.exe';
const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.argv[2] || path.join(emuos, 'assets/images/themes/wallpapers/windows-98/emuos-98-remastered-1920x1080.png');
const SCALE = Number(process.env.W98_SCALE || 320);
const BLUR = Number(process.env.W98_BLUR || 46);
const CX = Number(process.env.W98_CX || 960);
const CY = Number(process.env.W98_CY || 760);
// The hat is the one of the Windows 98 wallpaper (scripts/make-windows-xmas-art.mjs), in the same place on the 98: 217.4 px wide, turned 16 degrees the other way (the pompom level with the fur),
// and it hides as much of the 98 as there: about 4 percent of its pixels (the owner wants most of the 98 to show; the digits differ in shape, so the same distance from their tops would hide
// another share). There the hat is at (1774, 823), 59 px over the top of the 98 (y 882); here the 98 runs from x 1656 to 1814 and starts at y 872, and the hat is at (1747, 810).
const HAT = { x: 1747, y: 810, w: 217.4, turn: -16 };

const run = (source, steps, out) => {
	const args = ['run', '--new', JSON.stringify(source)];

	for (const [cmd, params] of steps) {
		args.push('--cmd', cmd);

		if (params) {
			args.push('--params', JSON.stringify(params));
		}
	}

	args.push('--out', out);

	return execFileSync(CLI, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter((line) => line.startsWith('{')).map((line) => JSON.parse(line));
};

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'emuos-98-'));

for (const variant of VARIANTS) {
	const out = variant === 'xmas' ? OUT.replace(/(-1920x1080)?\.png$/, (tail) => '-xmas' + tail) : OUT;
	const results = run({ width: 1920, height: 1080, background: '#000000', name: 'emuos-98' }, [
		// the panes: the logo, huge, and out of focus (the plain logo, also at Christmas)
		placeLogo('standard', SCALE, [CX, CY]),
		['filter.blur.gaussianBlur', { radius: BLUR }],
		// the faint word in the lower left, a little darker than the pane it lies on (all of it inside the bright part)
		['type.create', { x: 60, y: 880, text: 'EmuOS', font: 'Franklin Gothic Heavy', size: 170, color: '#b87300' }],
		// the logotype in the lower right: thin, heavy, thin
		['type.create', { x: 1100, y: 855, text: 'Emupedia', font: 'Franklin Gothic Book', size: 62, color: '#0a0a0a' }],
		['type.create', { x: 1155, y: 970, text: 'EmuOS', font: 'Franklin Gothic Heavy', size: 145, color: '#0a0a0a' }],
		['type.create', { x: 1650, y: 970, text: '98', font: 'Franklin Gothic Book', size: 145, color: '#0a0a0a' }],
		// at Christmas, the hat on the 98
		...(variant === 'xmas' ? [['file.placeEmbedded', { path: drawHat(path.join(work, 'hat.png'), HAT.w, HAT.turn), scale: 100, center: [HAT.x, HAT.y], smartObject: false }]] : [])
	], out);

	console.log('commands:', results.length, 'written', out);
}

fs.rmSync(work, { recursive: true, force: true });
