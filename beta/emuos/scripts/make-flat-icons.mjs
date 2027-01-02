// The flat folders of the Basic theme (assets/images/icons/flat), drawn for EmuOS: one vector drawing each, on a square of 48. Run: node scripts/make-flat-icons.mjs
//   folder, folder-open (the header of an open window), folder-gray (the same without colour, Incomplete Games), recent-updates (a star on it) and emupedia-tv (a television with
//   the logo of Emupedia on its screen). The catalog's iconThemes (set "flat") names them for the icons of the desktop; after adding one run scripts/icon-formats.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const folder = path.join(emuos, 'assets/images/icons/flat');
const logo = fs.readFileSync(path.join(emuos, 'assets/images/logos/emupedia/emupedia-logo-128.png')).toString('base64');

const amber = { back: '#e3a12f', front: '#ffc94a', edge: '#ffdc85' };
const gray = { back: '#98a2b2', front: '#c6cdd8', edge: '#dde2ea' };

const shape = (fill, d) => `<path fill="${fill}" d="${d}"/>`;
const back = (colours) => shape(colours.back, 'M4 11a3 3 0 0 1 3-3h11.2a3 3 0 0 1 2.2 1l3.2 3.6H41a3 3 0 0 1 3 3V37a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z');
const closed = (colours) => back(colours)
	+ shape(colours.front, 'M4 18a3 3 0 0 1 3-3h34a3 3 0 0 1 3 3v19a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z')
	+ shape(colours.edge, 'M4 18a3 3 0 0 1 3-3h34a3 3 0 0 1 3 3v.4a3 3 0 0 0-3-2.4H7a3 3 0 0 0-3 2.4z');

const drawings = {
	'folder': closed(amber),
	'folder-gray': closed(gray),
	// the front leans forward and a sheet stands in it
	'folder-open': back(amber)
		+ shape('#ffffff', 'M9 15h30a1.5 1.5 0 0 1 1.5 1.5V30h-33V16.5A1.5 1.5 0 0 1 9 15z')
		+ shape(amber.front, 'M3.2 22.6A2.2 2.2 0 0 1 5.4 20h37.2a2.2 2.2 0 0 1 2.2 2.6l-2.9 15a3 3 0 0 1-2.9 2.4H9a3 3 0 0 1-2.9-2.4z')
		+ shape(amber.edge, 'M5.4 20h37.2a2.2 2.2 0 0 1 2.1 1.4H3.3A2.2 2.2 0 0 1 5.4 20z'),
	'recent-updates': closed(amber) + shape('#0b6fe0', 'M24 18.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z'),
	'emupedia-tv': closed(amber)
		+ '<path fill="none" stroke="#374151" stroke-width="2" stroke-linecap="round" d="M24 19l-6-7M24 19l6-7"/>'
		+ '<rect x="10" y="18" width="28" height="19" rx="3" fill="#374151"/>'
		+ '<rect x="12.5" y="20.5" width="23" height="14" rx="1.5" fill="#eef4ff"/>'
		+ `<image x="17.5" y="21" width="13" height="13" href="data:image/png;base64,${logo}"/>`
};

fs.mkdirSync(folder, { recursive: true });

for (const [name, drawing] of Object.entries(drawings)) {
	const file = path.join(folder, name + '.svg');

	fs.writeFileSync(file, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">${drawing}</svg>\n`);
	console.log('written', path.relative(emuos, file));
}
