// Puts the Emupedia logo into the two desktop icons that have it, with photocraft-cli (C:\Program Files\PhotoCraft), once with the standard logo and once, as a twin whose name ends in
// -xmas, with the Christmas logo (the logo comes from the SVG, drawn by Chrome: see icon-tools.mjs):
//   assets/images/icons/desktop/emupedia.png and .ico        256x256, the logo; sizes in the .ico: 256, 128, 64, 48, 32, 24, 16 (the icon of the About dialog's title bar)
//   assets/images/icons/desktop/emupedia-tv.png and .ico     192x192, the folder with the TV: the logo on the blue screen is painted over, the new one put there;
//                                                            sizes in the .ico: 192, 96, 48, 32, 16
// (and emupedia-xmas.png, emupedia-xmas.ico, emupedia-tv-xmas.png, emupedia-tv-xmas.ico)
// The .ico files are packed here, one picture per size (PNG inside the .ico, which every browser reads). The TV icon is changed from the file that is there, and
// running this again gives the same picture (the blue patch covers the new logo as it covered the old one).
// Run: node scripts/make-emuos-icons.mjs [folder]   (with a folder, the four files go there instead of the repository, to look at them first)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VARIANTS, inkCentre, pack, photocraft, placeLogo } from './icon-tools.mjs';

const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const icons = path.join(emuos, 'assets/images/icons/desktop');
const out = process.argv[2] || icons;
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'emuos-icons-'));

// writes name.png (the biggest size) and name.ico (all the sizes) from a picture that is made at the biggest size
const write = (name, big, sizes) => {
	const pictures = sizes.map((size) => {
		const file = path.join(work, `${name}-${size}.png`);

		if (size === sizes[0]) {
			fs.copyFileSync(big, file);
		} else {
			photocraft(big, [['image.imageSize', { width: size, height: size, resample: 'lanczos' }]], file);
		}

		return { size, data: fs.readFileSync(file) };
	});

	fs.mkdirSync(out, { recursive: true });
	fs.writeFileSync(path.join(out, name + '.png'), pictures[0].data);
	fs.writeFileSync(path.join(out, name + '.ico'), pack(pictures));
	console.log('written', path.join(out, name + '.png'), 'and .ico with', sizes.join(', '));
};

for (const variant of VARIANTS) {
	const twin = variant === 'xmas' ? '-xmas' : '';

	// the Emupedia icon: the logo, its ink 246 px wide, in the middle of 256x256 with nothing around
	const bigIcon = path.join(work, `emupedia${twin}-256.png`);

	photocraft({ width: 256, height: 256, background: 'transparent', name: 'emupedia' }, [placeLogo(variant, 26.5, inkCentre(variant, 128, 128, 26.5))], bigIcon);
	write('emupedia' + twin, bigIcon, [256, 128, 64, 48, 32, 24, 16]);

	// the Emupedia TV icon: the screen is blue (#0000ff) from x 63 to 116 and y 81 to 119, with a cyan bar in its corner at x 69..71, y 84..92; the old logo was
	// painted over it, 67..113 by 80..120. Three blue rectangles that leave the bar alone cover it, the new logo (ink 39x37) is put on the screen.
	const tv = path.join(work, `emupedia-tv${twin}-192.png`);
	const paint = (color) => (x, y, width, height) => [['select.rect', { x, y, width, height }], ['edit.fill', { contents: 'color', color }]];
	const blue = paint('#0000ff');

	// the old logo also reached the black row above the screen (its top spike, y 79 and 80) and the dark blue row under it (y 120)
	photocraft(path.join(icons, 'emupedia-tv.png'), [
		...blue(73, 81, 44, 39),
		...blue(63, 93, 10, 27),
		...blue(63, 81, 10, 3),
		...paint('#000000')(85, 78, 11, 3),
		...paint('#000080')(66, 120, 49, 1),
		['select.deselect'],
		placeLogo(variant, 4.2, inkCentre(variant, 91, 100, 4.2))
	], tv);
	write('emupedia-tv' + twin, tv, [192, 96, 48, 32, 16]);
}

fs.rmSync(work, { recursive: true, force: true });
