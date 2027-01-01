// Builds the EmuOS Windows 3.1 boot card (assets/images/themes/boot/emuos-3/emuos-31.png, 355x425, the size of windows-3/win31.png) with photocraft-cli
// (PhotoCraft's command-line tool), in the way of the original: win31.png has 8 colours, no anti-aliasing, hard shadows (#3f87a3) and
// slightly rounded corners. So: the frame of win31.png; the 2025 logo cut down to 8 colours with hard edges; "EMUPEDIA" and "EMUOS" in Bodoni MT Regular (the closest
// of the installed fonts to the thin high-contrast Windows 3.1 wordmark; the Bold is far too heavy), aliased, as capitals with a bigger first letter (E-mu-pedia, E-mu-OS: the small capitals are the lower case
// letters) and the same width; "Version 3.1"; a flat shadow under the logo and every text; the card saved as an indexed PNG with the four corners cut.
// Run: node scripts/make-emuos-31-card.mjs [out.png]. Environment: CARD_WIDTH (190, the width of both words), CARD_LOGO (200, the side of the logo's square: the gear in it is then nearly as
// large as the flag of win31.png), CARD_COLORS (8, colours of
// the logo), CARD_GAP_LOGO (0: the square has rows to spare under the gear), CARD_GAP_WORDS (14), CARD_GAP_VERSION (40), CARD_FONT, CARD_STYLE, CARD_FIRST (1.34, how much bigger the capitals are).
// The Christmas card (emuos-31-xmas.png) has the same logo as the plain card: the gear at the same size, in the same place, with the same colours; the hat is added over it, with a few colours
// of its own (CARD_HAT_COLORS, 6), and reaches a few pixels above the logo's square.
// It measures the words first, so it takes a minute or two.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VARIANTS, logoSquare, photocraft, placeLogo } from './icon-tools.mjs';
import { readPng, writePng } from './png-tools.mjs';

const CLI = 'C:/Program Files/PhotoCraft/photocraft-cli.exe';
const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.argv[2] || path.join(emuos, 'assets/images/themes/boot/emuos-3/emuos-31.png');
const FONT = process.env.CARD_FONT || 'Bodoni MT';
const STYLE = process.env.CARD_STYLE || 'Regular';
const INK = '#000000';
const LIGHT = '#77bed9';
const BLUE = '#3da0c7';
const SHADOW = '#3f87a3';
const TARGET_WIDTH = Number(process.env.CARD_WIDTH || 190);
const FIRST = Number(process.env.CARD_FIRST || 1.34);
const L = Number(process.env.CARD_LOGO || 200);
const COLORS = Number(process.env.CARD_COLORS || 8);
const HAT_COLORS = Number(process.env.CARD_HAT_COLORS || 6);
// the hat rises 26 of the 1024 units of the logo above the top of the logo's square, and the square gets this many rows more over it, for the hat
const HAT_ROWS = Math.ceil(26 / 1024 * L) + 2;
const GAP_LOGO = Number(process.env.CARD_GAP_LOGO || 0);
const GAP_WORDS = Number(process.env.CARD_GAP_WORDS || 14);
const GAP_VERSION = Number(process.env.CARD_GAP_VERSION || 40);
const WIDTH = 355;
const HEIGHT = 425;

const run = (source, steps, out) => {
	const args = ['run', ...(typeof source === 'string' ? [source] : ['--new', JSON.stringify(source)])];

	for (const [cmd, params] of steps) {
		args.push('--cmd', cmd);

		if (params) {
			args.push('--params', JSON.stringify(params));
		}
	}

	if (out) {
		args.push('--out', out);
	}

	const text = execFileSync(CLI, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

	return text.split('\n').filter((line) => line.startsWith('{')).map((line) => JSON.parse(line));
};

// aliased text: the layer is made, then its anti-aliasing is turned off
const type = (text, size, x, y, extra = {}) => [
	['type.create', { x, y, text, font: extra.font || FONT, fontStyle: extra.style || STYLE, size, color: INK }],
	['type.antiAlias.none']
];

// a flat, hard-edged shadow, down and to the right
const shadow = (distance) => ['layer.layerStyle.dropShadow', { enabled: true, color: SHADOW, opacity: 100, blend: 'normal', angle: 135, useGlobalLight: false, distance, size: 0, spread: 0, antiAlias: false }];

// a word is a list of runs, a run is [text, big]; its width at a size of the small letters
const WORDS = { EMUPEDIA: [['E', true], ['MUPEDIA', false]], EMUOS: [['E', true], ['MU', false], ['OS', true]] };
const memo = new Map();
const bounds = (text, size) => {
	const key = text + '@' + size;

	if (!memo.has(key)) {
		memo.set(key, run({ width: 700, height: 300, background: 'white' }, [...type(text, size, 10, 200)])[0].result.bounds);
	}

	return memo.get(key);
};
const sizes = (small) => ({ small, big: Math.round(small * FIRST * 10) / 10 });
const layout = (name, small) => {
	const s = sizes(small);
	let x = 0;
	const runs = WORDS[name].map(([text, big]) => {
		const size = big ? s.big : s.small;
		const b = bounds(text, size);
		// the run is measured with its anchor at x = 10, so its ink starts (b[0] - 10) pixels right of an anchor: the anchor goes that much left of where the ink should be
		const run = { text, size, left: x - (b[0] - 10), width: b[2] - b[0] + 1, height: b[3] - b[1] };

		x += run.width + 1;

		return run;
	});

	return { runs, width: x - 1, cap: bounds('E', s.big)[3] - bounds('E', s.big)[1] };
};
const fit = (name) => {
	let small = 20;

	for (let i = 0; i < 3; i++) {
		small = Math.round(small * TARGET_WIDTH / layout(name, small).width * 10) / 10;
	}

	return small;
};

const words = {};

for (const name of Object.keys(WORDS)) {
	words[name] = layout(name, fit(name));
}

console.log(JSON.stringify(Object.fromEntries(Object.entries(words).map(([name, w]) => [name, { width: w.width, cap: w.cap, runs: w.runs.map((r) => r.text + '@' + r.size) }]))));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'emuos-card-'));

// the card with each of the two logos (the Christmas one is the card's twin, emuos-31-xmas.png)
for (const variant of VARIANTS) {
	// the logo, cut down to a few colours with hard edges (indexed colour, no dither, a transparent colour)
	const logoFile = path.join(tmp, `logo-${variant}.png`);
	const squareFile = path.join(tmp, `square-${variant}.png`);

	// (rgb: the picture is made a picture of all colours again, to be read and put together here)
	const quantise = (file, colors, out, rgb = false) => run(file, [['image.mode.indexedColor', { palette: 'adaptive', colors, dither: 'none', transparency: true, forced: 'none' }], ...(rgb ? [['image.mode.rgb']] : [])], out);
	const rows = variant === 'xmas' ? HAT_ROWS : 0;

	if (variant === 'xmas') {
		// the plain logo and the Christmas logo, both as big as the plain card shows its logo, in a picture with the rows for the hat over it; what the Christmas logo has more or other than
		// the plain one is the hat; the gear is cut down to the colours of the plain card, the hat to colours of its own, and the two are put together
		const [plainFile, xmasFile, hatFile, gearFile, hatCutFile] = ['plain', 'xmas', 'hat', 'gear', 'hat-cut'].map((name) => path.join(tmp, name + '.png'));

		for (const [which, file] of [['standard', plainFile], ['xmas', xmasFile]]) {
			photocraft({ width: L, height: L + rows, background: 'transparent', name: which }, [placeLogo(which, L / 1024 * 100, [L / 2, rows + L / 2])], file);
		}

		const [plain, xmas] = [readPng(plainFile), readPng(xmasFile)];
		const hat = new Uint8Array(xmas.pixels.length);

		for (let at = 0; at < xmas.pixels.length; at += 4) {
			const [a, b] = [plain.pixels.subarray(at, at + 4), xmas.pixels.subarray(at, at + 4)];
			const seen = (c, k) => c[k] * c[3] / 255;

			if (b[3] >= 8 && (a[3] < 8 || Math.abs(seen(a, 0) - seen(b, 0)) + Math.abs(seen(a, 1) - seen(b, 1)) + Math.abs(seen(a, 2) - seen(b, 2)) + Math.abs(a[3] - b[3]) > 30)) {
				hat.set(b, at);
			}
		}

		writePng(hatFile, { ...xmas, pixels: hat });
		quantise(plainFile, COLORS, gearFile, true);
		quantise(hatFile, HAT_COLORS, hatCutFile, true);

		const [gear, cut] = [readPng(gearFile), readPng(hatCutFile)];

		for (let at = 0; at < gear.pixels.length; at += 4) {
			if (cut.pixels[at + 3] > 0) {
				gear.pixels.set(cut.pixels.subarray(at, at + 4), at);
			}
		}

		writePng(logoFile, gear);
	} else {
		logoSquare(variant, L, squareFile);
		quantise(squareFile, COLORS, logoFile);
	}

	// the vertical layout: the block sits in the middle of the room inside the groove (y 13..412), never closer than 34 px to the top edge
	const contentH = L + GAP_LOGO + words.EMUPEDIA.cap + GAP_WORDS + words.EMUOS.cap + GAP_VERSION + 18;
	const logoTop = Math.max(34, Math.round(13 + (399 - contentH) / 2));
	const base1 = logoTop + L + GAP_LOGO + words.EMUPEDIA.cap;
	const base2 = base1 + GAP_WORDS + words.EMUOS.cap;
	const base3 = base2 + GAP_VERSION;

	console.log(JSON.stringify({ logoTop, base1, base2, base3, contentH }));

	const steps = [];
	const rect = (x, y, w, h, color) => steps.push(['select.rect', { x, y, width: w, height: h }], ['edit.fill', { contents: 'color', color }]);

	// the card and its frame, as in win31.png: light at the top and left, dark at the bottom and right, and a groove inside
	rect(0, 0, WIDTH, HEIGHT, BLUE);
	rect(0, 0, 355, 3, LIGHT); rect(0, 0, 3, 425, LIGHT); rect(0, 422, 355, 3, SHADOW); rect(352, 0, 3, 425, SHADOW);
	rect(12, 12, 330, 1, SHADOW); rect(12, 12, 1, 400, SHADOW); rect(12, 411, 330, 1, SHADOW); rect(341, 12, 1, 400, SHADOW);
	rect(13, 13, 330, 1, LIGHT); rect(13, 13, 1, 400, LIGHT); rect(13, 412, 330, 1, LIGHT); rect(342, 13, 1, 400, LIGHT);
	steps.push(['select.deselect']);

	steps.push(['file.placeEmbedded', { path: logoFile, scale: 100, center: [177.5, logoTop + L / 2 - rows / 2], smartObject: false }], shadow(4));

	// a word: its runs on one baseline, the whole centred on the card
	const place = (name, baseline) => {
		const w = words[name];
		const left = Math.round(WIDTH / 2 - w.width / 2);

		for (const r of w.runs) {
			steps.push(...type(r.text, r.size, left + r.left, baseline), shadow(3));
		}
	};

	place('EMUPEDIA', base1);
	place('EMUOS', base2);
	steps.push(['type.create', { box: [0, base3 - 15, WIDTH, 34], align: 'center', text: 'Version 3.1', font: 'Times New Roman', size: 23, color: INK }], ['type.antiAlias.none'], shadow(2));

	// the corners: a step of three, one and one pixels, as in the original's frame
	const cut = (x, y, w, h) => steps.push(['select.rect', { x, y, width: w, height: h }], ['edit.clear']);

	steps.push(['layer.flattenImage']);
	steps.push(['layer.new.layerFromBackground', { name: 'card' }]);
	cut(0, 0, 3, 1); cut(0, 1, 1, 2); cut(352, 0, 3, 1); cut(354, 1, 1, 2);
	cut(0, 424, 3, 1); cut(0, 422, 1, 2); cut(352, 424, 3, 1); cut(354, 422, 1, 2);
	steps.push(['select.deselect'], ['image.mode.indexedColor', { palette: 'exact', colors: 256, dither: 'none', transparency: true, forced: 'none' }]);

	const out = variant === 'xmas' ? OUT.replace(/\.png$/, '-xmas.png') : OUT;
	const results = run({ width: WIDTH, height: HEIGHT, background: 'white', name: 'emuos-31' }, steps, out);

	console.log('commands:', results.length, 'written', out, fs.existsSync(out));
}

fs.rmSync(tmp, { recursive: true, force: true });

