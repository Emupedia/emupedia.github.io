// Puts the Emupedia logo (drawn from the SVG by Chrome, see icon-tools.mjs) into the frame of the EmuOS Windows Me wallpaper, in place of the old logo, with photocraft-cli (C:\Program Files\PhotoCraft):
//   assets/images/themes/wallpapers/windows-me/emuos-me-remastered-1920x1080.png, and its twin with the Christmas logo, emuos-me-remastered-xmas-1920x1080.png
// The frame (green, in the lower right, 1380..1590 by 740..985) has a pure white inside. The old logo lay within it, 1422..1563 by 777..918, so two rectangles of white
// that stay inside the frame cover it, and the new logo goes on top, the same size and in the same middle. The file is changed in place, and running this again gives the
// same picture. Run: node scripts/make-emuos-me-wallpaper.mjs [out.png]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VARIANTS, massCentre, placeLogo } from './icon-tools.mjs';

const CLI = 'C:/Program Files/PhotoCraft/photocraft-cli.exe';
const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WALL = path.join(emuos, 'assets/images/themes/wallpapers/windows-me/emuos-me-remastered-1920x1080.png');
const OUT = process.argv[2] || WALL;

// The gear of the old logo was at (1502, 857) and the logo was turned 15 degrees clockwise (its spikes pointed to 74, 195 and 315 degrees, the upright new logo's to
// 90, 210 and 330): the new logo is put with its gear there (see icon-tools.mjs) and turned the same way about it. Turned, it fits the frame (3 px to spare) at 15 percent
// exactly there (upright it would have to shrink to 13 percent for that, or sit 8 px off).
const SCALE = { standard: 15, xmas: 13 };
// edit.transform turns by `rotate` degrees: TURN is +1 or -1, whichever of the two is clockwise (+1, checked on the boot screens)
const TURN = 1;
const gear = [1502, 857];
const white = (x, y, width, height) => [['select.rect', { x, y, width, height }], ['edit.fill', { contents: 'color', color: '#ffffff' }]];

for (const variant of VARIANTS) {
	const out = variant === 'xmas' ? OUT.replace(/(-1920x1080)?\.png$/, (tail) => '-xmas' + tail) : OUT;
	const center = massCentre(gear[0], gear[1], SCALE[variant]).map(Math.round);
	const steps = [
		...white(1430, 775, 127, 143),
		...white(1420, 862, 145, 62),
		['select.deselect'],
		placeLogo(variant, SCALE[variant], center), ['edit.transform', { rotate: TURN * 15, reference: gear }]
	];
	const args = ['run', WALL];

	for (const [cmd, params] of steps) {
		args.push('--cmd', cmd);

		if (params) {
			args.push('--params', JSON.stringify(params));
		}
	}

	// the program does not write over the file it has open: the picture is made beside it and moved over it
	const made = path.join(os.tmpdir(), 'emuos-me-wallpaper-' + variant + '-' + process.pid + '.png');

	args.push('--out', made);
	execFileSync(CLI, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
	fs.copyFileSync(made, out);
	fs.rmSync(made);
	console.log('written', out);
}
