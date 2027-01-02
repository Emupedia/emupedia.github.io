// Puts the Santa hat (assets/images/logos/emupedia/hat/xmas-hat-v1.svg, the one that is on the Christmas Emupedia logo) on the Windows logo in the art that shows it, as a twin of each
// picture whose name ends in -xmas, next to the picture. With Look and feel mode on (the default) the boot screens, the wallpapers, the Start button and the About dialog show the logo of
// Windows, and in the Christmas season (see seasons.js, Seasons.logo, and themes/seasonal/xmas/logo.css) they show these twins:
//   assets/images/themes/boot/windows-3/win31-xmas.png                        the Windows 3.1 boot card
//   assets/images/themes/boot/windows-95/windows-95-transparent-xmas.png      the boot overlays of 95, 98 and Me (and the same for -98- and -me-)
//   assets/images/themes/wallpapers/windows-3x/winlogo-xmas.svg               the Windows 3.1 wallpaper (an SVG: the hat is drawn into it, and its box is made bigger, equally on
//                                                                             every side so that the card stays in the middle, to hold the hat)
//   assets/images/themes/wallpapers/windows-98/windows-98-remastered-xmas-1920x1080.png   the hat rests on the 98 of the logotype
//   assets/images/themes/wallpapers/windows-me/windows-me-remastered-xmas-1920x1080.png   the hat is on the flag in the green frame
//   assets/images/themes/wallpapers/windows-2000/windows-2000-xmas.png        the hat is on the flag in the orange frame
//   assets/images/themes/icons/windows-9x/start-xmas.png                       the flag of the Start button, 16 px
//   assets/images/themes/windows-xp/start-word-xmas.png, windows-7/orb-100-pm-xmas.png, windows-vista/orb-*-xmas.png   the Start buttons of XP, Vista and 7
//   assets/images/logos/windows/windows-<...>-xmas.svg                         the logos of the About dialog of 3.1 to 98, Me and XP to 7 (not of Windows 8, 10 and 11, see LATER)
// Each picture says where its hat goes: the middle of the hat's picture (the hat is 480 x 349 units inside 512 x 512), how wide its artwork is, and the turn, in the picture's own
// pixels (units, for an SVG). The hat is the one of the Emupedia logo, flipped the same way (the pompom hangs on the right) and turned as the owner drew it on the Windows logos.
// The pictures that are made of pixels are drawn by Chrome (the hat) and put together by photocraft-cli (the rest is not touched). Run: node scripts/make-windows-xmas-art.mjs [folder]
//   (with a folder, the twins go there, in the same folders as in the repository, to look at them first)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HAT_FILE, drawHat, photocraft } from './icon-tools.mjs';
import { readPng } from './png-tools.mjs';

const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const images = path.join(emuos, 'assets/images');
// The hat is flipped (the pompom hangs on the right) and turned clockwise as much as the owner turned it on the logos they drew it on. Found by laying the hat over their pictures (the overlap of
// the red of the cap is 98 percent at 8 degrees on the Windows 3.1 logo, where the flag stands upright, and 92 percent at 13 degrees on the Windows 98 logo, whose flag leans: the hat leans a
// little more on a flag that leans). (The hat on the Emupedia logo is turned 5.61 degrees the other way, see make-emuos-xmas-icons.mjs.)
const ROTATE = 8;
const LEANING = 13;
const folder = process.argv[2];
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'emuos-windows-xmas-'));
const twinOf = (file) => file.replace(/(\.[a-z]+)$/, '-xmas$1').replace(/-1920x1080-xmas\.png$/, '-xmas-1920x1080.png').replace(/-1680x1050-xmas\.png$/, '-xmas-1680x1050.png');

// Where the hat goes. The owner drew it on the Windows 98 logo (the logo of the boot screen: the flag with its dots, and under it the name) and asked for that size, place and turn on all of
// them, saying that the hat before was too big for the logo. Measured on that drawing, with the hat fitted to it (the red of the cap, its turn, size and place found together, the drawing
// registered with the picture by the middles of the four panes): the hat's artwork, 480 units wide in its picture, is 0.644 W wide, W being the width of the flag (from its leftmost dot to the
// right edge of its frame), its middle (the middle of the hat's picture) is 0.943 W from the left of the flag, so a little short of its right edge, and 0.101 H above the top of the frame,
// H being the height of the flag (from the top of the frame to its lowest point). So the hat is mostly above the right half of the flag, the lower left of its fur band lies over the top
// right corner of the flag, and its pompom hangs out past its right edge. A picture gives its flag as a box, [left, top of the frame, right, bottom], in its own pixels or units, and the hat
// follows (the hat of a picture that has no flag is given: x, y, w). When the hat in that place and that size would reach over the top of the picture, the hat is made smaller about the top
// right corner of the flag, which keeps the way it lies on the corner: its offset from the corner shrinks with it (k is the factor, at most 1, or most); fit is the least distance of the hat
// from the top of the picture.
// A picture can instead be grown, with a clear margin round it, to hold the whole hat in its place, which is what the owner asked for ("the hat should be allowed to exist outside the box if
// needed"): grow is 'card' (a card in the middle of the screen: the margin is as wide as the hat needs on each side, and the style sheet shows the grown picture so that the card is smaller than
// it was, which gives the hat room above it) or 'screen' (a picture that is shown as big as fits the screen, contain: the margin has the proportions of the picture, so that it fits the screen
// in the same way, a little smaller).
const HAT_W = 0.644;
const HAT_X = 0.943;
const HAT_Y = 0.101;
const REACH = 0.24; // how far the hat reaches over the top of the frame besides the HAT_Y, in W
const example = ([left, top, right, bottom], { fit = 12, most = 1 } = {}) => {
	const [W, H] = [right - left, bottom - top];
	const k = Math.min(most, (top - fit) / (HAT_Y * H + REACH * W));

	return { x: Math.round((right + (HAT_X - 1) * W * k) * 100) / 100, y: Math.round((top - HAT_Y * H * k) * 100) / 100, w: Math.round(HAT_W * W * k * 100) / 100 };
};

// The hat on the Windows 3.1 boot card is what the owner took as the model for the other boot screens: its place, size and turn against the flag. The flags of 95, 98 and Me are the flag of
// 3.1 bigger and turned clockwise (their rows of panes go down to the right, those of 3.1 go a little up), so the hat is put on them as the flag is: onCard takes the centres of the four panes
// of a flag (top left, top right, bottom left, bottom right) and finds the scale and the turn that carry the four panes of the card onto them (a similarity, least squares), and carries the hat
// of the card the same way: its middle goes where the flag takes it, its artwork is that much bigger, and it is turned that much more than the 8 degrees it has on the card.
const CARD = { panes: [[190.6, 75.7], [239.9, 70.9], [190.4, 135.7], [240, 130.9]], hat: { x: 265.9, y: 18.6, w: 136.5 } };
const onCard = (panes) => {
	const mean = (p) => [p.reduce((sum, q) => sum + q[0], 0) / p.length, p.reduce((sum, q) => sum + q[1], 0) / p.length];
	const [from, to] = [mean(CARD.panes), mean(panes)];
	let [cross, dot, size] = [0, 0, 0];

	CARD.panes.forEach(([x, y], i) => {
		const [ax, ay, bx, by] = [x - from[0], y - from[1], panes[i][0] - to[0], panes[i][1] - to[1]];

		dot += ax * bx + ay * by;
		cross += ax * by - ay * bx;
		size += ax * ax + ay * ay;
	});

	const [scale, turn] = [Math.hypot(dot, cross) / size, Math.atan2(cross, dot)];
	const [dx, dy] = [CARD.hat.x - from[0], CARD.hat.y - from[1]];
	const round = (value) => Math.round(value * 100) / 100;

	return {
		hat: { x: round(to[0] + scale * (dx * Math.cos(turn) - dy * Math.sin(turn))), y: round(to[1] + scale * (dx * Math.sin(turn) + dy * Math.cos(turn))), w: round(CARD.hat.w * scale) },
		turn: round(ROTATE + turn * 180 / Math.PI)
	};
};

// flag: the box of the flag in the picture (its leftmost dot to the right edge of its frame, the top of the frame to its lowest point); turn: LEANING where the flag leans, else ROTATE;
// rgb: the picture has 256 colours and is made a picture of all colours; pixelated: the picture is pixelated overall (8 colours, hard edges, hard shadows), so the hat is too: cut down to a few
// colours with hard edges and given the shadow of the card, as the Emupedia logo is on the EmuOS card (make-emuos-31-card.mjs)
export const PICTURES = [
	// (the card has no room over the flag, its frame is at 13 px and the flag's top at 35: it is grown)
	{ file: 'themes/boot/windows-3/win31.png', flag: [66, 35, 278, 197], grow: 'card', pixelated: true },
	// (the remastered card of make-boot-remasters.mjs, which is this one four times as large: its hat is smooth)
	{ file: 'themes/boot/windows-3/win31-remastered.png', flag: [264, 140, 1112, 788], grow: 'card' },
	// (the other boot screens have the hat of the card, carried onto their flags: the centres of the four panes of each flag)
	{ file: 'themes/boot/windows-95/windows-95-transparent.png', ...onCard([[921.6, 367.6], [1035.4, 403.1], [862.3, 510.5], [976.2, 546.5]]) },
	{ file: 'themes/boot/windows-98/windows-98-transparent.png', ...onCard([[928.2, 350.4], [1049.5, 384.9], [868.7, 507.3], [988, 542.1]]) },
	{ file: 'themes/boot/windows-me/windows-me-transparent.png', ...onCard([[967.5, 311], [1021.9, 328], [939, 380], [993.5, 396.8]]) },
	// (the remastered screens of make-boot-remasters.mjs: the flag of 2000 is the one of Me, moved)
	{ file: 'themes/boot/windows-2000/windows-2000-remastered.png', ...onCard([[988.5, 249], [1042.9, 266], [960, 318], [1014.5, 334.8]]) },
	// (the top of XP's flag is wavy: the hat of the card, carried onto it, was as wide as the flag and floated over the dip of the green pane. Its own hat is about half as wide as the flag and
	// lies on that pane, the fur over the whole of its top edge, so that no black shows between the two)
	{ file: 'themes/boot/windows-xp/windows-xp-remastered.png', hat: { x: 963, y: 379, w: 88 }, turn: 12 },
	// (no flag: the hat rests on the 98 of the logotype, where the owner drew it: fitted to their drawing, the turn is 16 degrees the other way, which puts the pompom level with the fur; 3 px
	// higher than in the drawing, so that as much of the 98 shows as on the EmuOS wallpaper: the hat hides about 4 percent of the pixels of the 98 on both (the digits differ in shape, so the same
	// distance from their tops would hide a different share: 8 percent here at the drawn place))
	{ file: 'themes/wallpapers/windows-98/windows-98-remastered-1920x1080.png', hat: { x: 1774, y: 823, w: 217.4 }, turn: -16, rgb: true },
	{ file: 'themes/wallpapers/windows-me/windows-me-remastered-1920x1080.png', flag: [1422, 812, 1562, 910], turn: LEANING },
	// (the wallpaper of Windows 2000 has the flag of Me again, 16 px high: the hat of the card is carried onto its four panes, as on the boot screens)
	{ file: 'themes/wallpapers/windows-2000/windows-2000.png', ...onCard([[921.3, 50.1], [929.9, 51.9], [918.1, 61.2], [926.7, 63]]) }
];
// the Start button is 16 px: the flag stays as it is and the hat, as big as the corner allows, is over its top right corner
export const START_HAT = { x: 11.5, y: 3.5, w: 9, turn: LEANING };
// The Start buttons of XP, Vista and 7 have the flag of Windows in their pictures: every frame of them (the states, one under the other) gets the hat, over the flag
export const BUTTONS = [
	{ file: 'themes/windows-xp/start-word.png', size: [72, 90], frames: 3, hat: { x: 17, y: 8, w: 13 } },
	{ file: 'themes/windows-7/orb-100-pm.png', size: [54, 162], frames: 3, hat: { x: 34, y: 17, w: 18 } },
	...['normal', 'hover', 'pressed'].map((state) => ({ file: `themes/windows-vista/orb-${state}.png`, size: [60, 38], frames: 1, hat: { x: 37, y: 10, w: 18 } }))
];
// symmetric: the box grows by the same on both sides (the wallpaper is centred and sized by its box), otherwise only where the hat needs room
export const SVGS = [
	{ file: 'themes/wallpapers/windows-3x/winlogo.svg', flag: [7.7, 0, 196.4, 152], symmetric: true },
	{ file: 'logos/windows/windows-3x.svg', flag: [0, 0, 506, 388] },
	// (no flag in this one, the hat is over the M of Me, where the owner drew it on the wordmark: fitted to their drawing, flipped and not turned, and mostly over the top of the picture, which grows)
	{ file: 'logos/windows/windows-me.svg', hat: { x: 530.7, y: -14.1, w: 123.2 }, turn: 0 },
	{ file: 'logos/windows/windows-2002-2012.svg', flag: [0, 18, 170, 150] }
];
// The logos of Windows 8, 10 and 11 have no twin yet: the project has no theme of those Windows, so their About dialogs are only shown when a year is chosen from the menu of eras. When
// there is a theme, move them to SVGS (and the keys to XMAS_ART in assets/js/about.js): their flags are the logos at the left (the wordmarks) or the whole picture.
export const LATER = [
	{ file: 'logos/windows/windows-2012.svg', flag: [0, 0, 88, 88] },
	{ file: 'logos/windows/windows-2021.svg', flag: [0, 0, 4875, 4875] },
	{ file: 'logos/windows/windows-8-wordmark.svg', flag: [0, 0, 33, 32.7] },
	{ file: 'logos/windows/windows-10-wordmark.svg', flag: [0, 0, 88, 88] },
	{ file: 'logos/windows/windows-11-wordmark.svg', flag: [0, 0, 48, 48] }
];
// an SVG can grow its box, so its hat is never made smaller
const hatOf = (picture, grows) => picture.hat || example(picture.flag, grows || picture.grow ? { ...picture, fit: -Infinity } : picture);

const hatText = fs.readFileSync(HAT_FILE, 'utf8');
const hatPaths = [...hatText.matchAll(/<path id="([^"]+)" d="([^"]*)" fill="(#[0-9a-f]{6})"\/>/g)].map((m) => `<path id="hat-${m[1]}" d="${m[2]}" fill="${m[3]}"/>`);

if (hatPaths.length < 10) {
	throw new Error('the hat file is not what this script reads');
}

const where = (file) => path.join(folder || images, twinOf(file));

// the hat as a PNG, flipped and turned, as big as its artwork says: a square of 512 units, the hat's middle in the middle
const hatPicture = (w, turn = ROTATE) => drawHat(path.join(work, `hat-${w}-${turn}.png`), w, turn);

// the size of a PNG file, from its header
const sizeOfPng = (file) => { const head = fs.readFileSync(file); return [head.readUInt32BE(16), head.readUInt32BE(20)]; };
const MARGIN = 4; // px of clear picture left between the hat and the edge of a grown picture

// A pixelated picture gets a pixelated hat: the hat as the picture would have drawn it (the size it has there, a few colours, no anti-aliasing, no dither, a transparent colour: what the card
// of EmuOS has for the Emupedia logo), on a whole pixel, with the flat shadow of the card (the colour of the shadows of win31.png, 4 px down and to the right).
const PIXEL_COLORS = 6;
const SHADOW = '#3f87a3';
const pixelate = (file) => {
	const out = file.replace(/\.png$/, '-pixels.png');

	photocraft(file, [['image.mode.indexedColor', { palette: 'adaptive', colors: PIXEL_COLORS, dither: 'none', transparency: true, forced: 'none' }], ['image.mode.rgb']], out);

	return out;
};

for (const picture of PICTURES) {
	const { file } = picture;
	const hat = hatOf(picture);
	const out = where(file);
	const hatFile = hatPicture(hat.w, picture.turn);
	// the steps that put the hat on a picture that was moved by dx, dy
	const hatSteps = (dx, dy) => {
		if (!picture.pixelated) {
			return [['file.placeEmbedded', { path: hatFile, scale: 100, center: [hat.x + dx, hat.y + dy], smartObject: false }]];
		}

		// (the picture of the hat is a square of n px: its corner is put on a whole pixel, or the hat is drawn smooth again)
		const n = readPng(hatFile).width;
		const centre = (v) => Math.round(v - n / 2) + n / 2;

		return [
			['file.placeEmbedded', { path: pixelate(hatFile), scale: 100, center: [centre(hat.x + dx), centre(hat.y + dy)], smartObject: false }],
			['layer.layerStyle.dropShadow', { enabled: true, color: SHADOW, opacity: 100, blend: 'normal', angle: 135, useGlobalLight: false, distance: 4, size: 0, spread: 0, antiAlias: false }]
		];
	};

	fs.mkdirSync(path.dirname(out), { recursive: true });

	if (!picture.grow) {
		// (a picture of 256 colours is made a picture of all colours first: the red of the hat is not one of its colours)
		photocraft(path.join(images, file), [...(picture.rgb ? [['image.mode.rgb']] : []), ...hatSteps(0, 0)], out);
		console.log('written', out);
		continue;
	}

	// the extent of the hat as it is drawn (the box of its visible pixels), and how far it is outside the picture on each side (the shadow of a pixelated hat is 4 px more to the right and below)
	const [W, H] = sizeOfPng(path.join(images, file));
	const drawn = readPng(hatFile);
	const shadow = picture.pixelated ? 4 : 0;
	let [x0, y0, x1, y1] = [drawn.width, drawn.height, -1, -1];

	for (let y = 0; y < drawn.height; y++) {
		for (let x = 0; x < drawn.width; x++) {
			if (drawn.pixels[(y * drawn.width + x) * 4 + 3] >= 8) {
				[x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
			}
		}
	}

	const [left, top, right, bottom] = [hat.x + x0 - drawn.width / 2, hat.y + y0 - drawn.height / 2, hat.x + x1 + 1 - drawn.width / 2 + shadow, hat.y + y1 + 1 - drawn.height / 2 + shadow];
	const over = { left: MARGIN - left, top: MARGIN - top, right: right + MARGIN - W, bottom: bottom + MARGIN - H };
	let padY = Math.ceil(Math.max(0, over.top, over.bottom));
	let padX = Math.ceil(Math.max(0, over.left, over.right));

	if (picture.grow === 'screen') {
		// the same proportions as the picture, so that it is fitted to the screen in the same way
		padY = Math.max(padY, Math.ceil(padX * H / W));
		padX = Math.ceil(padY * W / H);
	}

	photocraft({ width: W + 2 * padX, height: H + 2 * padY, background: 'transparent', name: 'twin' }, [
		['file.placeEmbedded', { path: path.join(images, file), scale: 100, center: [(W + 2 * padX) / 2, (H + 2 * padY) / 2], smartObject: false }],
		...hatSteps(padX, padY),
		// a pixelated picture is one layer with hard edges and a few colours, as the card is
		...(picture.pixelated ? [['layer.mergeVisible'], ['image.mode.indexedColor', { palette: 'exact', colors: 256, dither: 'none', transparency: true, forced: 'none' }]] : [])
	], out);
	console.log('written', out, 'grown by', padX, 'and', padY, 'to', (W + 2 * padX) + ' x ' + (H + 2 * padY));
}

// the flag of the Start button is 16 px, pixel art: it is kept as it is, with a hat of 9 px over its top right corner
{
	const out = where('themes/icons/windows-9x/start.png');

	fs.mkdirSync(path.dirname(out), { recursive: true });
	photocraft({ width: 16, height: 16, background: 'transparent', name: 'start' }, [
		['file.placeEmbedded', { path: path.join(images, 'themes/icons/windows-9x/start.png'), scale: 100, center: [8, 8], smartObject: false }],
		['file.placeEmbedded', { path: hatPicture(START_HAT.w, START_HAT.turn), scale: 100, center: [START_HAT.x, START_HAT.y], smartObject: false }]
	], out);
	console.log('written', out);
}

for (const button of BUTTONS) {
	const out = where(button.file);
	const [width, height] = button.size;

	fs.mkdirSync(path.dirname(out), { recursive: true });
	photocraft({ width, height, background: 'transparent', name: 'button' }, [
		['file.placeEmbedded', { path: path.join(images, button.file), scale: 100, center: [width / 2, height / 2], smartObject: false }],
		...Array.from({ length: button.frames }, (_, frame) => ['file.placeEmbedded', { path: hatPicture(button.hat.w, LEANING), scale: 100, center: [button.hat.x, button.hat.y + frame * height / button.frames], smartObject: false }])
	], out);
	console.log('written', out);
}

// an SVG: the hat is a group with its own transform, drawn last; the box (viewBox, width, height) is made bigger where the hat needs room (on every side by as much as it needs on
// its most needing one when the picture is to stay in the middle of its box). A file with no viewBox gets one from its width and height. The width and height keep their units.
const growSvg = (file, hat, symmetric, turn = ROTATE) => {
	const text = fs.readFileSync(path.join(images, file), 'utf8').replace(/^\uFEFF/, '');
	const root = /<svg\b[^>]*>/.exec(text)[0];
	const size = (name) => { const m = new RegExp('\\s' + name + '="([0-9.e+-]+)([a-z%]*)"').exec(root); return m ? { value: Number(m[1]), unit: m[2] } : null; };
	const [width, height] = [size('width'), size('height')];
	const [vx, vy, vw, vh] = /viewBox="([^"]+)"/.test(root) ? /viewBox="([^"]+)"/.exec(root)[1].split(/[\s,]+/).map(Number) : [0, 0, width.value, height.value];
	const scale = hat.w / 480;
	const [cos, sin] = [Math.cos(turn * Math.PI / 180), Math.sin(turn * Math.PI / 180)];
	const corners = [[-240, -174.5], [240, -174.5], [240, 174.5], [-240, 174.5]].map(([u, v]) => [hat.x + (u * cos - v * sin) * scale, hat.y + (u * sin + v * cos) * scale]);
	const [mx, my] = [vx + vw / 2, vy + vh / 2];
	const round = (value) => Math.round(value * 100) / 100;
	let box;

	if (symmetric) {
		const half = [Math.max(vw / 2, ...corners.map((c) => Math.abs(c[0] - mx))), Math.max(vh / 2, ...corners.map((c) => Math.abs(c[1] - my)))].map(Math.ceil);

		box = [mx - half[0], my - half[1], 2 * half[0], 2 * half[1]];
	} else {
		const [x0, y0] = [Math.min(vx, ...corners.map((c) => c[0])), Math.min(vy, ...corners.map((c) => c[1]))];
		const [x1, y1] = [Math.max(vx + vw, ...corners.map((c) => c[0])), Math.max(vy + vh, ...corners.map((c) => c[1]))];

		box = [Math.floor(x0), Math.floor(y0), Math.ceil(x1) - Math.floor(x0), Math.ceil(y1) - Math.floor(y0)];
	}

	const group = `<g id="hat" transform="translate(${hat.x} ${hat.y}) rotate(${turn}) scale(${-Math.round(scale * 100000) / 100000} ${Math.round(scale * 100000) / 100000}) translate(-256 -256)">${hatPaths.join('')}</g>`;
	let grown = root;

	if (/viewBox="[^"]+"/.test(grown)) {
		grown = grown.replace(/viewBox="[^"]+"/, `viewBox="${box.join(' ')}"`);
	} else {
		grown = grown.replace('<svg', `<svg viewBox="${box.join(' ')}"`);
	}

	if (width) { grown = grown.replace(/(\swidth=")[^"]+"/, `$1${round(width.value * box[2] / vw)}${width.unit}"`); }

	if (height) { grown = grown.replace(/(\sheight=")[^"]+"/, `$1${round(height.value * box[3] / vh)}${height.unit}"`); }

	const out = where(file);

	fs.mkdirSync(path.dirname(out), { recursive: true });
	fs.writeFileSync(out, text.replace(root, grown).replace(/<\/svg>\s*$/, group + '</svg>\n'));
	console.log('written', out, 'viewBox', box.join(' '), 'grew by', (box[3] / vh).toFixed(3), 'in height and', (box[2] / vw).toFixed(3), 'in width');
};

for (const picture of SVGS) {
	growSvg(picture.file, hatOf(picture, true), picture.symmetric, picture.turn);
}

fs.rmSync(work, { recursive: true, force: true });
