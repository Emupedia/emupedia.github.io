import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPng } from '../../scripts/png-tools.mjs';
import { readPix, readPixelSvg } from '../../scripts/pixel-art.mjs';

// The folder icons that scripts/make-folder-icons.mjs draws from pixel art (Windows 98 Favorites for Recent Updates, and the Windows 95 folder, open folder and Recent Updates): every size that
// is a whole number of times the width of the picture is the picture exactly, and each icon stands where the plain folder stands in its frame, bottom on the same row.
const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const icons = path.join(emuos, 'assets/images/icons');
const art = (file) => path.join(emuos, 'scripts/art', file);
const SIZES = [192, 96, 48, 32, 16];

// the SVG has its row 37 twice (the dots at the bottom of the folder's front stand two high): without it the picture is 40 rows, like the plain folder
const MADE = [
	{ file: 'desktop/recent-updates', picture: () => readPixelSvg(art('favorites-win98.svg'), { dropRows: [37] }), plain: 'folder', size: [48, 40] },
	{ file: 'lookandfeel/folder/1995', picture: () => readPix(art('folder-win95.pix')), plain: 'folder', size: [48, 40] },
	{ file: 'lookandfeel/folder-open/1995', picture: () => readPix(art('folder-open-win95.pix')), plain: 'folder-open', size: [32, 27] },
	{ file: 'lookandfeel/recent-updates/1995', picture: () => readPix(art('favorites-memphis97.pix')), plain: 'folder', size: [48, 41] },
	// Incomplete Games has the gray folder: the same picture as the plain folder with its colours swapped (folder-gray.ico is folder.ico with ffff99 -> f3f3f3, ffcc99 -> d5d5d5, 999900 -> 888888,
	// cccc66 -> c0c0c0); here the Windows 95 folder with its yellow made f3f3f3 and its olive 808080, and its silver, white and black as they were
	{ file: 'lookandfeel/folder-gray/1995', picture: () => recolored(readPix(art('folder-win95.pix')), { ffff00: 'f3f3f3', '808000': '808080' }), plain: 'folder-gray', size: [48, 40] }
];

const recolored = (image, map) => {
	const pixels = new Uint8Array(image.pixels);

	for (let i = 0; i < pixels.length; i += 4) {
		const to = pixels[i + 3] ? map[[pixels[i], pixels[i + 1], pixels[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('')] : undefined;

		if (to) {
			pixels.set([parseInt(to.slice(0, 2), 16), parseInt(to.slice(2, 4), 16), parseInt(to.slice(4, 6), 16)], i);
		}
	}

	return { ...image, pixels };
};

// the frames of an .ico: { size: { alpha or rgba pixels } }, the 32-bit ones that are a DIB (folder.ico) and the ones that are a PNG (the icons made here)
const frames = (file) => {
	const ico = fs.readFileSync(file);
	const result = {};

	for (let i = 0; i < ico.readUInt16LE(4); i++) {
		const entry = 6 + i * 16;
		const size = ico[entry] || 256;
		const at = ico.readUInt32LE(entry + 12);
		const length = ico.readUInt32LE(entry + 8);

		if (ico.readUInt16LE(entry + 6) !== 32) {
			continue;
		}

		if (ico.readUInt32LE(at) === 40) {
			const pixels = new Uint8Array(size * size * 4);

			for (let y = 0; y < size; y++) {
				for (let x = 0; x < size; x++) {
					const from = at + 40 + ((size - 1 - y) * size + x) * 4;

					pixels.set([ico[from + 2], ico[from + 1], ico[from], ico[from + 3]], (y * size + x) * 4);
				}
			}

			result[size] = { size, pixels };
		} else {
			const temp = path.join(os.tmpdir(), `foldericons-${size}-${process.pid}.png`);

			fs.writeFileSync(temp, ico.subarray(at, at + length));

			try {
				result[size] = { size, pixels: readPng(temp).pixels };
			} finally {
				fs.rmSync(temp);
			}
		}
	}

	return result;
};
const box = ({ size, pixels }) => {
	let [x0, y0, x1, y1] = [size, size, -1, -1];

	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			if (pixels[(y * size + x) * 4 + 3] > 0) {
				[x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
			}
		}
	}

	return { x0, y0, x1, y1 };
};
// how many pixels of the frame are not the picture drawn at scale px for each pixel, its bottom row on row bottom, in the middle from left to right
const different = (frame, picture, bottom) => {
	const scale = frame.size / picture.width;
	const top = bottom + 1 - picture.height * scale;
	const left = (frame.size - picture.width * scale) / 2;
	let count = 0;

	for (let y = 0; y < frame.size; y++) {
		for (let x = 0; x < frame.size; x++) {
			const [sx, sy] = [Math.floor((x - left) / scale), Math.floor((y - top) / scale)];
			const inside = x >= left && y >= top && sx < picture.width && sy < picture.height;

			for (let c = 0; c < 4; c++) {
				if (frame.pixels[(y * frame.size + x) * 4 + c] !== (inside ? picture.pixels[(sy * picture.width + sx) * 4 + c] : 0)) {
					count++;
					break;
				}
			}
		}
	}

	return count;
};

test('the pictures are the sizes they are said to be, and the SVG of Windows 98 Favorites has a row twice that is dropped', () => {
	const svg = art('favorites-win98.svg');

	assert.deepEqual([readPixelSvg(svg).width, readPixelSvg(svg).height], [48, 41]);
	assert.throws(() => readPixelSvg(svg, { dropRows: [38] }), /not a repeat of the row above/, 'only a repeat can be dropped');

	for (const { picture, size, file } of MADE) {
		const one = picture();

		assert.deepEqual([one.width, one.height], size, file);
		assert.ok(one.pixels.some((value, i) => i % 4 === 3 && value === 255), file + ' has a picture');
	}
});

for (const { file, picture, plain } of MADE) {
	test(`${file}: a .png of 192 px and an .ico of ${SIZES.join(', ')} px, exact where the size is a whole number of times the picture, and standing where the plain folder stands`, () => {
		const image = picture();
		const base = path.join(icons, file);
		const plainFrames = frames(path.join(icons, `desktop/${plain}.ico`));
		const made = frames(base + '.ico');
		const png = readPng(base + '.png');

		assert.deepEqual(Object.keys(made).map(Number).sort((a, b) => b - a), SIZES, 'the frames of the .ico');
		assert.deepEqual([png.width, png.height], [192, 192]);
		assert.equal(different({ size: 192, pixels: png.pixels }, image, box(plainFrames[192]).y1), 0, 'the .png');

		for (const size of SIZES) {
			const bottom = box(plainFrames[size]).y1;

			if (size % image.width === 0) {
				assert.equal(different(made[size], image, bottom), 0, `the ${size} px frame is the picture`);
			} else {
				// shrunk: the same place to within a pixel
				assert.ok(Math.abs(box(made[size]).y1 - bottom) <= 1, `the ${size} px frame stands on the plain folder's line (${box(made[size]).y1} and ${bottom})`);
				assert.ok(made[size].pixels.some((value, i) => i % 4 === 3 && value === 255), `the ${size} px frame has a picture`);
			}
		}
	});
}

test('lookandfeel/emupedia-tv/1995: the TV of Emupedia TV laid over the Windows 95 folder: what differs from the plain folder in the 192 px frame is the TV, the rest is the Windows 95 folder', () => {
	const tv = frames(path.join(icons, 'desktop/emupedia-tv.ico'));
	const plain = frames(path.join(icons, 'desktop/folder.ico'));
	const folder95 = frames(path.join(icons, 'lookandfeel/folder/1995.ico'));
	const mine = frames(path.join(icons, 'lookandfeel/emupedia-tv/1995.ico'));
	let overlay = 0;
	let wrong = 0;

	assert.deepEqual(Object.keys(mine).map(Number).sort((a, b) => b - a), SIZES);

	for (let i = 0; i < 192 * 192; i++) {
		const same = [0, 1, 2, 3].every((c) => tv[192].pixels[i * 4 + c] === plain[192].pixels[i * 4 + c]);
		const wanted = same ? folder95[192].pixels : tv[192].pixels;

		if (!same) {
			overlay++;
		}

		if (![0, 1, 2, 3].every((c) => mine[192].pixels[i * 4 + c] === wanted[i * 4 + c])) {
			wrong++;
		}
	}

	assert.ok(overlay > 3000 && overlay < 12000, `the TV is a part of the picture: ${overlay} pixels`);
	assert.equal(wrong, 0, 'pixels of the 192 px frame that are not what they should be');

	for (const size of SIZES) {
		const [a, b] = [box(mine[size]), box(tv[size])];

		assert.ok(['x0', 'y0', 'x1', 'y1'].every((key) => Math.abs(a[key] - b[key]) <= 1), `the ${size} px frame is in the box of the TV icon: ${JSON.stringify(a)} and ${JSON.stringify(b)}`);
	}
});

test('the pictures that came as Logopedia SVGs are in scripts/art with where they came from, and every one of them is used', () => {
	const files = fs.readdirSync(path.join(emuos, 'scripts/art'));

	for (const pix of files.filter((name) => name.endsWith('.pix'))) {
		assert.match(fs.readFileSync(art(pix), 'utf8'), /https:\/\/static\.wikia\.nocookie\.net\/logopedia\//, pix + ' says where it came from');
	}

	assert.deepEqual(files.sort(), ['favorites-memphis97.pix', 'favorites-win98.svg', 'folder-open-win95.pix', 'folder-win95.pix']);
});

test('readPix: the colours, the rows between bars, a space is clear, and a mistake is said', () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pix-'));
	const write = (name, text) => { fs.writeFileSync(path.join(dir, name), text); return path.join(dir, name); };

	try {
		const good = readPix(write('good.pix', '# a note\na #ff0000\nb #00ff00\n---\n|a |\n| b|\n|aa|\n'));

		assert.deepEqual([good.width, good.height], [2, 3]);
		assert.deepEqual(Array.from(good.pixels), [255, 0, 0, 255, 0, 0, 0, 0, 0, 0, 0, 0, 0, 255, 0, 255, 255, 0, 0, 255, 255, 0, 0, 255]);
		assert.equal(readPix(write('drop.pix', 'a #ff0000\n---\n|a|\n|a|\n|a|\n'), { dropRows: [1] }).height, 2);
		assert.throws(() => readPix(write('letter.pix', 'a #ff0000\n---\n|b|\n')), /letter b, which has no colour/);
		assert.throws(() => readPix(write('width.pix', 'a #ff0000\n---\n|aa|\n|a|\n')), /not 2 characters between bars/);
		assert.throws(() => readPix(write('nodivider.pix', 'a #ff0000\n|a|\n')), /no --- line/);
		assert.throws(() => readPix(write('colour.pix', 'a red\n---\n|a|\n')), /not a colour line/);
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});
