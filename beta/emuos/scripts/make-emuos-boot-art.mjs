// Makes the EmuOS boot overlays of the Windows 95, 98 and Me themes with the Emupedia logo (drawn from the SVG by Chrome, see icon-tools.mjs), with photocraft-cli (C:\Program Files\PhotoCraft),
// each with the standard logo and, as a twin whose name ends in -xmas (emuos-95-transparent-xmas.png), with the Christmas logo:
//   assets/images/themes/boot/emuos-95/emuos-95-transparent.png
//   assets/images/themes/boot/emuos-98/emuos-98-transparent.png
//   assets/images/themes/boot/emuos-me/emuos-me-transparent.png
// They come from the source of the boot screens, assets/images/themes/boot/boot.psd (1680x1050, 67 layers): the layers that made the shipped overlays are switched on
// (rendering them as they were reproduced the old overlays to the pixel, apart from 77 pixels of edge noise on the Me one), the layer with the old logo is switched off,
// and the 2025 logo is put where the old one was, with the soft shadow the old one had on the 95 and 98 screens (the Me one sat flat in its frame).
// Run: node scripts/make-emuos-boot-art.mjs [folder]   (with a folder, the three files go there instead of the repository, to look at them first)
// A layer is named by its id in the PSD (photocraft-cli info boot.psd). The ids: 95 = group 21 (Emupedia 95 = group 18, old logo 16), 98 = group 40 (Emupedia 98 = group 37,
// old logo 36, the starburst 35), Me = group 57 (Emupedia ME = group 55, old logo 51, the frame and the panes 44).
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CLI, VARIANTS, massCentre, placeLogo } from './icon-tools.mjs';
import { readPng, soften, writePng } from './png-tools.mjs';

const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PSD = path.join(emuos, 'assets/images/themes/boot/boot.psd');
const folder = process.argv[2];

// The logo is put so that the middle of its gear (the centre of mass of its orange and yellow, see icon-tools.mjs) lies where the middle of the old logo's gear lay.
// The old logo was tilted, so the middle of its box is not that point; the old gears were measured on the old overlays: 95 and 98 at (889, 489), Me at (963, 347).
const place = (x, y, scale) => massCentre(x, y, scale).map(Math.round);
// The old logo was turned clockwise on the boot screens, 23 degrees on all three (its spikes pointed to 66, 187 and 307 degrees, the upright new logo's to 90, 210 and 330),
// so the new logo is turned the same way about its gear. edit.transform turns by `rotate` degrees: TURN is +1 or -1, whichever of the two is clockwise.
const TURN = 1;
const shadow = { enabled: true, color: '#000000', opacity: 40, blend: 'multiply', angle: 125, useGlobalLight: false, distance: 10, size: 16, spread: 0 };

const screens = [
	{
		file: 'boot/emuos-95/emuos-95-transparent.png',
		on: [21, 18, 17, 15, 14, 13],
		off: [22, 2, 19, 20, 12, 40, 57, 16],
		// the old logo was 622..1058 by 240..708 with its gear at (889, 489); the new one has its gear there too, and its lower tips stop 16 px above the word Emupedia
		logo: { scale: 50, gear: [889, 489], rotate: 23, shadow }
	},
	{
		file: 'boot/emuos-98/emuos-98-transparent.png',
		on: [40, 37, 35, 34, 32, 31],
		off: [57, 2, 22, 21, 39, 38, 30, 33, 36],
		logo: { scale: 50, gear: [889, 489], rotate: 23, shadow }
	},
	{
		file: 'boot/emuos-me/emuos-me-transparent.png',
		on: [57, 55, 54, 53, 52, 45, 44, 43, 42],
		off: [40, 21, 22, 2, 56, 50, 41, 51],
		// the frame and the panes (layer 44) were cut out of white: along their edges is a band of opaque pixels that are a mix of the colour and white, 1007 of them near-white,
		// a thin white outline on a dark background. soften() turns the band of the frame into partial transparency (see png-tools.mjs). layer.matting.defringe takes the white
		// away too but leaves a hard stair-stepped edge, because the band was the anti-aliasing. The edges of the two panes are straight and axis-aligned, where partial
		// transparency only makes the edge dim and a corner look shaved, so the `crisp` boxes make their band pixels fully opaque in the pane colour (half covered or more)
		// or clear. The boxes are the edges of the panes that touch the clear area (the frame lies over the rest): the whole of the orange one, 550..690 by 265..467, and the
		// left, bottom and right edges of the blue one, 606..921 by 467..677, which must stay clear of the frame's own edges
		soften: { crisp: [[548, 263, 692, 469], [603, 468, 609, 679], [603, 672, 923, 679], [917, 600, 923, 679]] },
		// the old logo filled the white of the frame, 788..1074 by 184..491, its gear at (963, 347) with a long spike to the left and a short one to the right. The new logo has
			// spikes as long to every side, and with its gear at (963, 347) its right ones would reach out of the frame (searched on the shape of the frame, with 6 px to spare:
			// 33 percent fits 26 px from there, 29 percent 7 px, 27 percent on the spot), so it is 29 percent, 12 percent smaller
		logo: { scale: 31, gear: [963, 347], rotate: 23, shadow: null }
	}
];

for (const variant of VARIANTS) for (const screen of screens) {
	const twin = variant === 'xmas' ? '-xmas' : '';
	const args = ['run', PSD];
	const command = (cmd, params) => args.push('--cmd', cmd, ...(params ? ['--params', JSON.stringify(params)] : []));

	for (const id of screen.on) {
		command('layer.setProps', { layer: id, visible: true });
	}

	for (const id of screen.off) {
		command('layer.setProps', { layer: id, visible: false });
	}

	command(...placeLogo(variant, screen.logo.scale, place(...screen.logo.gear, screen.logo.scale)));
	command('edit.transform', { rotate: TURN * screen.logo.rotate, reference: screen.logo.gear });

	if (screen.logo.shadow) {
		command('layer.layerStyle.dropShadow', screen.logo.shadow);
	}

	const file = screen.file.replace(/\.png$/, twin + '.png');
	const out = folder ? path.join(folder, path.basename(file)) : path.join(emuos, 'assets/images/themes', file);

	args.push('--out', out);
	execFileSync(CLI, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
	console.log('written', out);

	if (screen.soften) {
		const image = readPng(out);

		console.log('softened', soften(image, screen.soften), 'pixels of the edge band');
		writePng(out, image);
	}
}
