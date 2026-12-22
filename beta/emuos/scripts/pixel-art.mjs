// Reads the pixel art that make-folder-icons.mjs draws icons from. Both readers return { width, height, pixels: Uint8Array of RGBA }, nothing drawn is clear (transparent).
//
// readPixelSvg(file): an SVG that draws every pixel as a piece of a 1 px line, such as scripts/art/favorites-win98.svg: a viewBox "0 -0.5 W H", and paths that say stroke="#rrggbb" and
//   d="M x y h n M x y h n ...", a line of n pixels at column x and row y (the -0.5 of the viewBox puts the middle of the line of row y on y). Later paths are drawn over earlier ones.
//   Anything else in the file is an error, so that it cannot be misread.
// readPix(file): a text file, for art that came as an SVG that is not made of lines (shapes, patterns) or is much bigger than its picture. Lines that start with # are notes, then a
//   line for each colour, a letter and "#rrggbb", then a line of ---, then the rows between bars (| and |: a space between them is clear).
// options.dropRows (both): rows to leave out, each of them a row that is exactly like the row above it (anything else is an error): a picture that has a row twice by mistake.
import fs from 'node:fs';

const hex = (color) => [parseInt(color.slice(0, 2), 16), parseInt(color.slice(2, 4), 16), parseInt(color.slice(4, 6), 16)];

const dropped = (image, dropRows, file) => {
	if (!dropRows || !dropRows.length) {
		return image;
	}

	const { width, height, pixels } = image;
	const row = (y) => pixels.subarray(y * width * 4, (y + 1) * width * 4);
	const kept = [];

	for (let y = 0; y < height; y++) {
		if (dropRows.includes(y)) {
			if (y === 0 || !row(y).every((value, i) => value === row(y - 1)[i])) {
				throw new Error(file + `: row ${y} is not a repeat of the row above it, so it is not dropped`);
			}

			continue;
		}

		kept.push(row(y));
	}

	const result = new Uint8Array(kept.length * width * 4);

	kept.forEach((one, y) => result.set(one, y * width * 4));

	return { width, height: kept.length, pixels: result };
};

export const readPixelSvg = (file, { dropRows = [] } = {}) => {
	const text = fs.readFileSync(file, 'utf8');
	const box = /viewBox="0 -0\.5 (\d+) (\d+)"/.exec(text);

	if (!box) {
		throw new Error(file + ': the viewBox is not "0 -0.5 W H"');
	}

	const width = Number(box[1]);
	const height = Number(box[2]);
	const pixels = new Uint8Array(width * height * 4);
	const paths = [...text.matchAll(/<path stroke="#([0-9a-f]{6})" d="([^"]*)"\/>/gi)];

	if (!paths.length || text.replace(/<path stroke="#[0-9a-f]{6}" d="[^"]*"\/>/gi, '').replace(/<svg[^>]*>|<\/svg>|\s+/g, '') !== '') {
		throw new Error(file + ': there is something besides paths with a stroke and a d');
	}

	for (const [, color, d] of paths) {
		const rest = d.replace(/M(\d+) (\d+)h(\d+)/g, (_, x, y, n) => {
			for (let i = 0; i < Number(n); i++) {
				const [px, py] = [Number(x) + i, Number(y)];

				if (px >= width || py >= height) {
					throw new Error(file + `: a pixel at ${px}, ${py} is outside the ${width} x ${height} picture`);
				}

				const at = (py * width + px) * 4;

				pixels.set([...hex(color), 255], at);
			}

			return '';
		});

		if (rest !== '') {
			throw new Error(file + ': a path has more than M and h: ' + rest.slice(0, 40));
		}
	}

	return dropped({ width, height, pixels }, dropRows, file);
};

export const readPix = (file, { dropRows = [] } = {}) => {
	const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((line) => !line.startsWith('#'));
	const divider = lines.indexOf('---');

	if (divider < 0) {
		throw new Error(file + ': there is no --- line between the colours and the rows');
	}

	const colors = {};

	for (const line of lines.slice(0, divider).filter((one) => one.trim() !== '')) {
		const found = /^(\S) #([0-9a-f]{6})$/i.exec(line);

		if (!found || colors[found[1]]) {
			throw new Error(file + ': not a colour line (a letter, a space, #rrggbb), or a letter twice: ' + line);
		}

		colors[found[1]] = hex(found[2]);
	}

	const rows = lines.slice(divider + 1).filter((line) => line !== '');
	const width = rows.length ? rows[0].length - 2 : 0;
	const pixels = new Uint8Array(width * rows.length * 4);

	rows.forEach((line, y) => {
		const match = /^\|(.*)\|$/.exec(line);

		if (!match || match[1].length !== width) {
			throw new Error(file + `: row ${y} is not ${width} characters between bars`);
		}

		[...match[1]].forEach((letter, x) => {
			if (letter === ' ') {
				return;
			}

			if (!colors[letter]) {
				throw new Error(file + `: row ${y} uses the letter ${letter}, which has no colour`);
			}

			pixels.set([...colors[letter], 255], (y * width + x) * 4);
		});
	});

	return dropped({ width, height: rows.length, pixels }, dropRows, file);
};
