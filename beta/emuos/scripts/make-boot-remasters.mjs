// Makes the remastered boot screens of Windows 2000 and Windows XP, 1680x1050 like the ones of 95 to Me, each with Windows' art (Look and feel mode on) and EmuOS's (mode off).
// They are drawn again by Chrome after the screens as they were (the measures are in the pixels of those: 640x480 for 2000, 1024x768 for XP; the content keeps its
// place in the middle, the corner marks keep their distance to the corners): the flag of XP and the words "Microsoft Windows" are the vectors of assets/images/logos/windows,
// the other words are set in Franklin Gothic, the slanted flag of 2000, the Microsoft and Emupedia marks and the words "Emupedia EmuOS" are cut out of the Windows Me screens.
// And the remastered boot cards of Windows 3.1, 1420x1700: the pixel cards (windows-3/win31.png, emuos-3/emuos-31.png, which stay) drawn four times as large, smooth.
// The EmuOS ones have their Christmas twins here (the logo with the hat). The Windows ones get the hat from make-windows-xmas-art.mjs.
// Needs Chrome, Franklin Gothic and Bodoni (they come with Windows and Office).
// Run: node scripts/make-boot-remasters.mjs [folder]   (with a folder, the files go there instead of the repository, to look at them first)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { drawHtml } from './icon-tools.mjs';

const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const images = path.join(emuos, 'assets/images');
const out = process.argv[2] ? path.resolve(process.argv[2]) : path.join(images, 'themes/boot');
const url = (file) => pathToFileURL(path.join(images, file)).href;
const svg = (file) => fs.readFileSync(path.join(images, file), 'utf8').replace(/<\?xml[^>]*\?>|<!--[\s\S]*?-->/g, '');

// the faces of Franklin Gothic by their own names: asked for by family, Chrome does not find them all
const FACES = ['Book', 'Demi', 'Heavy'].map((face) => `@font-face{font-family:'Franklin ${face}';src:local('Franklin Gothic ${face}'),local('FranklinGothic-${face}')}`).join('') +
	"@font-face{font-family:'Card Bodoni';src:local('Bodoni MT'),local('BodoniMT')}";
const text = (x, y, size, family, words, { width, fill = '#000', weight = 400, anchor = 'start' } = {}) =>
	`<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="'${family}'" font-size="${size}" font-weight="${weight}" fill="${fill}" xml:space="preserve"${width ? ` textLength="${width}" lengthAdjust="spacingAndGlyphs"` : ''}>${words}</text>`;
const rect = (x, y, width, height, fill) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`;
// a part of a picture (box: left, top, width, height in it) put at (x, y), scale times as big; its white is clear on a light ground, or the other way round on a dark one
//   clip: the points of the part to keep, in the picture, where the box holds more than what is wanted
const cut = (file, [left, top, width, height], x, y, scale = 1, dark = false, clip = '') =>
	(clip ? `<clipPath id="keep" clipPathUnits="userSpaceOnUse"><polygon points="${clip}"/></clipPath>` : '') +
	`<svg x="${x}" y="${y}" width="${width * scale}" height="${height * scale}" viewBox="${left} ${top} ${width} ${height}" style="mix-blend-mode:${dark ? 'screen' : 'multiply'}">` +
	`<image href="${url(file)}" width="1680" height="1050"${dark ? ' style="filter:invert(1)"' : ''}${clip ? ' clip-path="url(#keep)"' : ''}/></svg>`;
// a drawing of an svg file, or of paths, in the box of what is drawn: fit() below sets the viewBox once the page knows how big that is
const fitted = (id, x, y, width, height, content) => `<svg id="${id}" data-fit x="${x}" y="${y}" width="${width}" height="${height}" preserveAspectRatio="none" overflow="visible">${content}</svg>`;
const inner = (file) => svg(file).replace(/^[\s\S]*?<svg[^>]*>|<\/svg>\s*$/g, '');

// the slanted flag of 95 to Me, as the Me screen has it: 302 x 261 px from (778, 214), 2000 has it this large with its middle at (950, 282)
// (without the corners of the green frame round it)
const FLAG = { file: 'themes/boot/windows-me/windows-me-transparent.png', box: [776, 206, 306, 277], at: [797, 144], clip: '777,206 1082,206 1082,483 790,483 777,380' };
const MS_MARK = { file: 'themes/boot/windows-me/windows-me-remastered.png', box: [1383, 43, 243, 56] };
const EMUPEDIA_MARK = { file: 'themes/boot/emuos-me/emuos-me.png', box: [1376, 43, 258, 55] };
const EMUOS_WORDS = { file: 'themes/boot/emuos-me/emuos-me.png', box: [405, 700, 680, 190] };
const logo = (xmas, x, y, size) => `<image href="${url('logos/emupedia/emupedia-logo' + (xmas ? '-xmas' : '') + '.svg')}" x="${x}" y="${y}" width="${size}" height="${size}"/>`;

// Windows 2000, measured on a 640x480 screen: the screen is 2.1875 times as big here, its content 140 from the left
const windows2000 = (windows, xmas) => {
	const fade = (id, x1, y1, x2, y2, stops) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(([at, colour, opacity = 1]) => `<stop offset="${at}" stop-color="${colour}" stop-opacity="${opacity}"/>`).join('')}</linearGradient>`;
	// the squares behind the flag: blue, then yellow turning green, then the two orange frames, each fading out where it leaves the picture
	const emblem = '<defs>' +
		fade('blue', 0, 91, 0, 230, [[0, '#ffffff'], [0.1, '#0099ff'], [1, '#00299c']]) +
		fade('yellow', 0, 181, 0, 197, [[0, '#ffce00', 0], [1, '#ffce00']]) +
		fade('green', 300, 0, 425, 0, [[0, '#ffce00'], [0.17, '#008500'], [0.84, '#008500'], [1, '#00299c']]) +
		fade('left', 0, 135, 0, 157, [[0, '#da5800', 0], [1, '#da5800']]) +
		fade('top', 373, 0, 391, 0, [[0, '#da5800', 0], [1, '#da5800']]) +
		fade('right', 0, 70, 0, 158, [[0, '#da5800'], [0.6, '#fae5da'], [1, '#da5800']]) +
		'</defs>' +
		rect(322, 91, 153, 149, 'url(#blue)') +
		rect(266, 181, 20, 49, 'url(#yellow)') + rect(266, 217, 159, 13, 'url(#green)') +
		rect(446, 57, 6, 166, '#d73b00') + rect(286, 217, 166, 6, '#d73b00') +
		rect(286, 57, 146, 146, '#ffffff') +
		rect(273, 135, 13, 68, 'url(#left)') + rect(373, 44, 73, 13, 'url(#top)') + rect(432, 44, 14, 173, 'url(#right)') + rect(273, 203, 173, 14, '#da5800');
	const words = windows
		? fitted('words', 118, 240, 286, 63, inner('logos/windows/windows-me.svg'))
		: '';

	return rect(0, 0, 1680, 1050, '#ffffff') +
		`<defs><linearGradient id="strip" x1="0" x2="1" y1="0" y2="0">${[[0.1875, '#00299c'], [0.39, '#0073de'], [0.61, '#0073de'], [0.8125, '#00299c']].map(([at, colour]) => `<stop offset="${at}" stop-color="${colour}"/>`).join('')}</linearGradient></defs>` +
		rect(0, 910, 1680, 22, 'url(#strip)') + rect(0, 932, 1680, 118, '#c0c0c0') +
		'<g transform="translate(140 0) scale(2.1875)">' +
			emblem +
			(windows ? text(421, 189, 6, 'Tahoma', '®') : logo(xmas, 285, 55, 150)) +
			words +
			text(411, 302, 50, 'Franklin Book', '2000', { width: 99 }) +
			text(260, 339, 45, 'Franklin Heavy', 'Professional', { width: 247 }) +
			text(341, 356, 12.5, 'Verdana', windows ? 'Built on NT Technology' : 'Built on Web Technology', { width: 165, weight: 700 }) +
			text(201, 445, 11, 'Tahoma', 'Starting up...', { width: 66 }) +
			(windows ? text(196, 466, 11, 'Tahoma', 'Copyright © 1985-1999  Microsoft Corporation', { width: 247 }) : text(320, 466, 11, 'Tahoma', 'Copyright © Emupedia', { anchor: 'middle' })) +
		'</g>' +
		// the trough of the bar: dark above and to the left, light below and to the right
		rect(737, 954, 361, 22, '#ffffff') + rect(737, 954, 359, 20, '#808080') + rect(739, 956, 357, 18, '#c0c0c0') +
		(windows ? cut(FLAG.file, FLAG.box, ...FLAG.at, 1, false, FLAG.clip) : '') +
		(windows ? cut(MS_MARK.file, MS_MARK.box, 1383, 43) : cut(EMUPEDIA_MARK.file, EMUPEDIA_MARK.box, 1376, 43) + cut(EMUOS_WORDS.file, EMUOS_WORDS.box, 389, 492, 0.95));
};

// Windows XP, measured on a 1024x768 screen: 1.3671875 times as big here, its content 140 from the left
const windowsXp = (windows, xmas) => {
	const paths = [...svg('logos/windows/windows-2002-2012.svg').matchAll(/<path d="([^"]+)" fill="(#[0-9a-f]+)"/g)];
	// the panes in the colours of the boot screen, lit from the upper left
	const PANES = { '#f8682c': ['#f06a20', '#aa3004'], '#91c300': ['#8fdc00', '#5f9400'], '#00b4f1': ['#869ef3', '#2838c7'], '#ffc300': ['#f0bc1c', '#c89400'] };
	const flag = '<defs>' + Object.entries(PANES).map(([key, [light, deep]]) => `<linearGradient id="p${key.slice(1)}" x1="0" y1="0" x2="1" y2="1"><stop offset="0.15" stop-color="${light}"/><stop offset="1" stop-color="${deep}"/></linearGradient>`).join('') + '</defs>' +
		paths.map(([, d, fill]) => `<path d="${d}" fill="url(#p${fill.slice(1)})"/>`).join('');
	const white = { fill: '#ffffff' };
	const orange = { fill: '#f0601c' };
	const name = windows
		? text(402, 370, 17, 'Franklin Book', 'Microsoft', { ...white, width: 72 }) + text(475, 363, 7, 'Arial', '®', white) +
			text(401, 412, 54, 'Franklin Demi', 'Windows', { ...white, width: 196 }) + text(598, 389, 10, 'Arial', '®', white) +
			text(610, 397, 34, 'Franklin Demi', 'xp', { ...orange, width: 37 })
		: text(404, 370, 17, 'Franklin Book', 'Emupedia', white) +
			text(401, 412, 54, 'Franklin Demi', `EmuOS<tspan dx="8" dy="-15" font-size="34" fill="${orange.fill}">xp</tspan>`, white);

	return rect(0, 0, 1680, 1050, '#000000') +
		'<g transform="translate(140 0) scale(1.3671875)">' +
			(windows ? fitted('flag', 497, 267, 115, 103, flag) + text(596, 365, 6, 'Arial', '™', white) : logo(xmas, 487, 246, 138)) +
			name +
			text(412, 440, 31, 'Franklin Book', 'Professional', { ...white, width: 164 }) +
			'<rect x="447.5" y="495.5" width="125" height="14" rx="3.5" fill="none" stroke="#b2b2b2"/><rect x="448.5" y="496.5" width="123" height="12" rx="2.5" fill="none" stroke="#414141"/>' +
		'</g>' +
		text(123, 967, 18, 'Arial', windows ? 'Copyright © 1985-2001' : 'Copyright © Emupedia', white) +
		(windows ? text(123, 987, 18, 'Arial', 'Microsoft Corporation', white) : '') +
		(windows ? cut(MS_MARK.file, MS_MARK.box, 1466, 962, 0.44, true) : cut(EMUPEDIA_MARK.file, EMUPEDIA_MARK.box, 1456, 962, 0.44, true));
};

// The boot card of Windows 3.1 in the units of the pixel card (355x425), where everything is measured: its bevel, the groove inside it, and on it the logo, the words and
// their flat shadows.
const SHADE = '#3f87a3';
const LIGHT = '#77bed9';
const cardFrame = () => rect(0, 0, 355, 425, '#3da0c7') +
	`<path d="M0 0H355L352 3H3V422L0 425Z" fill="${LIGHT}"/><path d="M355 0V425H0L3 422H352V3Z" fill="${SHADE}"/>` +
	`<rect x="12.5" y="12.5" width="329" height="399" fill="none" stroke="${SHADE}"/><rect x="13.5" y="13.5" width="329" height="399" fill="none" stroke="${LIGHT}"/>`;
// something with its shadow: the same, in the shadow's colour, as far down as to the right
const shaded = (distance, draw) => `<g class="shadow" transform="translate(${distance} ${distance})">${draw({ fill: SHADE })}</g>` + draw({ fill: '#000000' });
const TIMES = 'Times New Roman';

// Windows' card: the flag and the words are the vector of the 3.1 logo, each part in the box it has on the pixel card (fitted to it by overlap). The first letter of each
// word is a part of its own: on the pixel card it is taller against the others than in the vector.
const windowsCard = () => {
	const logo3x = inner('logos/windows/windows-3x.svg');
	const part = (name, x, y, width, height) => () => `<svg data-fit data-part="${name}" x="${x}" y="${y}" width="${width}" height="${height}" preserveAspectRatio="none" overflow="visible">${logo3x}</svg>`;

	return cardFrame() +
		shaded(4, part('flag', 67.5, 27, 208.25, 168)) + shaded(4, (ink) => text(269.5, 192, 5.5, 'Arial', 'TM', { ...ink, weight: 700 })) +
		shaded(4, part('microsoft-first', 62, 207, 42.25, 34)) + shaded(4, part('microsoft-rest', 101.5, 211.5, 173.5, 30)) + shaded(4, (ink) => text(276, 241, 11, TIMES, '®', ink)) +
		shaded(4, part('windows-first', 58.25, 245, 58.25, 42.75)) + shaded(4, part('windows-rest', 107.5, 252.25, 166.5, 34.5)) + shaded(4, (ink) => text(277, 286, 6, 'Arial', 'TM', { ...ink, weight: 700 })) +
		shaded(2, (ink) => text(119, 333, 27, TIMES, 'Version 3.1', { ...ink, width: 112 }));
};

// EmuOS's card: the logo in place of the flag, and its words in Bodoni with a bigger first letter, as make-emuos-31-card.mjs sets them on the pixel card
const emuosCard = (xmas) => {
	// the drawing's ink (from 46,65 of its 1024, 932 wide) goes where the pixel card has the logo: from 93,50, 170 wide
	const size = 170 * 1024 / 932;
	const drawing = (shift = 0) => logo(xmas, 93 - 46 * size / 1024 + shift, 50.4 - 65 * size / 1024 + shift, size);
	const word = (x, y, size, letters, width, ink) => text(x, y, size, 'Card Bodoni', letters, { ...ink, width });

	return '<defs><clipPath id="corners"><rect width="355" height="425" rx="3.5"/></clipPath>' +
		`<filter id="flat" x="-20%" y="-20%" width="140%" height="140%"><feFlood flood-color="${SHADE}"/><feComposite in2="SourceAlpha" operator="in"/></filter></defs>` +
		'<g clip-path="url(#corners)">' + cardFrame() +
		`<g filter="url(#flat)">${drawing(4)}</g>` + drawing() +
		shaded(3, (ink) => word(83, 271, 44.6, 'E', 26, ink) + word(113, 271, 33.8, 'MUPEDIA', 158, ink)) +
		shaded(3, (ink) => word(83, 328, 64.6, 'E', 38, ink) + word(123, 328, 47.7, 'MU', 73, ink) + word(198, 328, 64.6, 'OS', 74, ink)) +
		shaded(2, (ink) => text(127, 368, 24, TIMES, 'Version 3.1', { ...ink, width: 99 })) +
		'</g>';
};

// Gives every fitted drawing the box of what it draws. Of the words of Windows Me only "Microsoft Windows" stays: not the green "Me Millennium Edition", not what is
// under it. Of the 3.1 logo each part keeps its own: the flag is above 400, "Microsoft" above 510, "Windows" under it; the first letter of a word is the one at the left.
const FIT = `<style>.shadow path{fill:#3f87a3}</style><script>
	for (const words of document.querySelectorAll('#words')) {
		words.querySelectorAll('g[fill="#59bf45"]').forEach((green) => green.remove());
		[...words.querySelectorAll('path')].forEach((path) => { if (path.getBBox().y > 110) { path.remove(); } });
	}
	// the part of the logo's paths, by where they start: from and to down it, from and to across
	const PARTS = {
		flag: [-Infinity, 400], 'microsoft-first': [400, 510, -Infinity, 50], 'microsoft-rest': [400, 510, 50], 'windows-first': [510, Infinity, -Infinity, 100], 'windows-rest': [510, Infinity, 100]
	};
	for (const part of document.querySelectorAll('svg[data-part]')) {
		const [from, to, left = -Infinity, right = Infinity] = PARTS[part.dataset.part];

		[...part.querySelectorAll('path')].filter((path) => { const { x, y } = path.getBBox(); return y < from || y >= to || x < left || x >= right; }).forEach((path) => path.remove());
	}
	for (const drawing of document.querySelectorAll('svg[data-fit]')) {
		const box = drawing.getBBox();

		drawing.setAttribute('viewBox', [box.x, box.y, box.width, box.height].join(' '));
	}
</script>`;

// content, in units of which the picture is width / scale wide and height / scale high
const draw = (name, content, width = 1680, height = 1050, scale = 1) => {
	const file = path.join(out, name);

	fs.mkdirSync(path.dirname(file), { recursive: true });
	// (without the charset Chrome guesses, and reads a copyright sign as two letters now and then)
	drawHtml(`<meta charset="utf-8"><svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width / scale} ${height / scale}" style="display:block;isolation:isolate"><style>${FACES}</style>${content}</svg>${FIT}`, file, width, height);
	console.log('written', name);
};

draw('windows-3/win31-remastered.png', windowsCard(), 1420, 1700, 4);
draw('emuos-3/emuos-31-remastered.png', emuosCard(false), 1420, 1700, 4);
draw('emuos-3/emuos-31-remastered-xmas.png', emuosCard(true), 1420, 1700, 4);

for (const [version, screen] of [['2000', windows2000], ['xp', windowsXp]]) {
	draw(`windows-${version}/windows-${version}-remastered.png`, screen(true, false));
	draw(`emuos-${version}/emuos-${version}-remastered.png`, screen(false, false));
	draw(`emuos-${version}/emuos-${version}-remastered-xmas.png`, screen(false, true));
}
