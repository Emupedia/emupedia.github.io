// The folder icons that are not the plain Windows 98 folder (assets/images/icons/desktop/folder.ico), drawn from pixel art that the user found on Logopedia (https://logos.fandom.com): the
// Windows 98 "Favorites" folder for the Recent Updates folder, and the Windows 95 look of the folders (the catalog's iconEras uses it for the eras up to 1996: Windows 95, and Windows 3.x as the nearest). They are pictures of Microsoft's, used here as the look of the Windows
// themes, like the other Windows icons of EmuOS.
//   desktop/recent-updates          Recent Updates today: the Windows 98 Favorites folder (scripts/art/favorites-win98.svg)
//   lookandfeel/folder/1995         the Windows 95 folder (scripts/art/folder-win95.pix)
//   lookandfeel/folder-open/1995    the Windows 95 open folder (scripts/art/folder-open-win95.pix)
//   lookandfeel/recent-updates/1995 Recent Updates with Windows 95: the Favorites folder of Windows Memphis, 1997, the nearest there is (scripts/art/favorites-memphis97.pix)
//   lookandfeel/folder-gray/1995    the gray folder of Incomplete Games with Windows 95: the Windows 95 folder with the yellow made light gray and the olive of the outline gray, the way
//                                   folder-gray.ico is the plain folder with its colours swapped
//   lookandfeel/emupedia-tv/1995    the folder of Emupedia TV with Windows 95: the TV of emupedia-tv.ico laid over the Windows 95 folder
// Each is a .png (192 x 192, on nothing) and an .ico with that picture at 192, 96, 48, 32 and 16 px (a PNG for each size), under assets/images/icons/.
// The pictures are pixel art, 48 or 32 pixels wide. A size that is a whole number of times the width is drawn exactly, every pixel of the picture a cell of whole pixels (at 192 px the 48
// wide ones are cells of 4 x 4, at 96 of 2 x 2, at 48 one to one; the 32 wide one 6, 3 and 1). The other sizes are the next bigger exact one shrunk by averaging the pixels each new pixel
// covers: as crisp as a shrunk picture gets, there is no drawing of Windows' own for them. Every picture stands where the plain folder (folder.ico, or folder-open.ico for the open one)
// stands in the frame of the same size: its bottom row on the plain one's bottom row, in the middle from left to right, so that the two sit side by side on the desktop as one set.
// The TV is not pixel art but a picture drawn smooth, made at 192 px only (emupedia-tv.ico was made from the plain folder and a TV, see make-emuos-icons.mjs): there the pixels of its 192 px
// frame that are the plain folder's are the Windows 95 folder's now, the rest (the TV) stay, and the other sizes are that picture shrunk.
// The tests check the exact sizes against the pictures and the places against the plain icons.
// Run: node scripts/make-folder-icons.mjs [folder]   (with a folder, the files go there instead of the repository, to look at them first)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pack } from './icon-tools.mjs';
import { readPng, writePng } from './png-tools.mjs';
import { readPix, readPixelSvg } from './pixel-art.mjs';

const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const icons = path.join(emuos, 'assets/images/icons');
const art = (file) => path.join(emuos, 'scripts/art', file);
const out = process.argv[2] || icons;
const SIZES = [192, 96, 48, 32, 16];

// the 32-bit frames of an .ico as { size: RGBA pixels }, the ones that are a DIB (folder.ico) and the ones that are a PNG (emupedia-tv.ico)
const readFrames = (file) => {
	const buffer = fs.readFileSync(file);
	const result = {};

	for (let i = 0; i < buffer.readUInt16LE(4); i++) {
		const entry = 6 + i * 16;
		const size = buffer[entry] || 256;
		const at = buffer.readUInt32LE(entry + 12);

		if (buffer.readUInt16LE(entry + 6) !== 32) {
			continue;
		}

		if (buffer.readUInt32LE(at) === 40 && buffer.readInt32LE(at + 4) === size) {
			const pixels = new Uint8Array(size * size * 4);

			// a DIB: the lines from the bottom up, each pixel blue, green, red, alpha
			for (let y = 0; y < size; y++) {
				for (let x = 0; x < size; x++) {
					const from = at + 40 + ((size - 1 - y) * size + x) * 4;

					pixels.set([buffer[from + 2], buffer[from + 1], buffer[from], buffer[from + 3]], (y * size + x) * 4);
				}
			}

			result[size] = pixels;
		} else if (buffer.readUInt32BE(at) === 0x89504e47) {
			const temp = path.join(os.tmpdir(), `folder-icons-${size}-${process.pid}.png`);

			fs.writeFileSync(temp, buffer.subarray(at, at + buffer.readUInt32LE(entry + 8)));

			try {
				result[size] = readPng(temp).pixels;
			} finally {
				fs.rmSync(temp);
			}
		}
	}

	return result;
};

// the bottom row of the picture in each frame of an .ico (the last row that is not clear)
const bottoms = (file) => {
	const result = {};

	for (const [size, pixels] of Object.entries(readFrames(file))) {
		for (let y = size - 1; y >= 0 && result[size] === undefined; y--) {
			for (let x = 0; x < size; x++) {
				if (pixels[(y * size + x) * 4 + 3] > 0) {
					result[size] = y;
					break;
				}
			}
		}
	}

	return result;
};

// the picture with colours swapped: map says "rrggbb": "rrggbb"
const recolor = (image, map) => {
	const pixels = new Uint8Array(image.pixels);

	for (let i = 0; i < pixels.length; i += 4) {
		const to = pixels[i + 3] ? map[[pixels[i], pixels[i + 1], pixels[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('')] : undefined;

		if (to) {
			pixels.set([parseInt(to.slice(0, 2), 16), parseInt(to.slice(2, 4), 16), parseInt(to.slice(4, 6), 16)], i);
		}
	}

	return { ...image, pixels };
};

// the picture at a whole number of px for each pixel, its bottom row on row bottom of a square of size px, in the middle from left to right
const square = (picture, size, bottom) => {
	const scale = size / picture.width;
	const pixels = new Uint8Array(size * size * 4);
	const [top, left] = [bottom + 1 - picture.height * scale, (size - picture.width * scale) / 2];

	if (top < 0) {
		throw new Error(`the picture does not fit in ${size} px with its bottom on row ${bottom}`);
	}

	for (let y = 0; y < picture.height * scale; y++) {
		for (let x = 0; x < picture.width * scale; x++) {
			const from = (Math.floor(y / scale) * picture.width + Math.floor(x / scale)) * 4;

			pixels.set(picture.pixels.subarray(from, from + 4), ((top + y) * size + left + x) * 4);
		}
	}

	return pixels;
};

// the same picture smaller, each new pixel the average of what it covers (weighted by how much of each old pixel it covers; colours weighted by their alpha)
const shrink = (pixels, from, to) => {
	const result = new Uint8Array(to * to * 4);
	const f = from / to;

	for (let y = 0; y < to; y++) {
		for (let x = 0; x < to; x++) {
			const sum = [0, 0, 0, 0];

			for (let sy = Math.floor(y * f); sy < Math.ceil((y + 1) * f); sy++) {
				for (let sx = Math.floor(x * f); sx < Math.ceil((x + 1) * f); sx++) {
					const weight = (Math.min((x + 1) * f, sx + 1) - Math.max(x * f, sx)) * (Math.min((y + 1) * f, sy + 1) - Math.max(y * f, sy));
					const alpha = pixels[(sy * from + sx) * 4 + 3] / 255;

					sum[0] += pixels[(sy * from + sx) * 4] * alpha * weight;
					sum[1] += pixels[(sy * from + sx) * 4 + 1] * alpha * weight;
					sum[2] += pixels[(sy * from + sx) * 4 + 2] * alpha * weight;
					sum[3] += alpha * weight;
				}
			}

			const at = (y * to + x) * 4;

			if (sum[3] > 0) {
				result[at] = Math.round(sum[0] / sum[3]);
				result[at + 1] = Math.round(sum[1] / sum[3]);
				result[at + 2] = Math.round(sum[2] / sum[3]);
				result[at + 3] = Math.round(sum[3] / (f * f) * 255);
			}
		}
	}

	return result;
};

const png = (file, size, pixels) => {
	const header = Buffer.alloc(13);

	header.writeUInt32BE(size, 0);
	header.writeUInt32BE(size, 4);
	header[8] = 8;
	header[9] = 6;
	writePng(file, { width: size, height: size, pixels, chunks: [{ type: 'IHDR', data: header }, { type: 'IDAT', data: null }, { type: 'IEND', data: Buffer.alloc(0) }] });
};

// the frames of a picture of pixel art, standing where the plain icon plain does: exact where the size is a whole number of times its width, the others shrunk from the next bigger exact one
const framesOf = (image, plain) => {
	const placed = bottoms(path.join(icons, `desktop/${plain}.ico`));
	const frames = {};
	const exact = SIZES.filter((size) => size % image.width === 0);

	for (const size of exact) {
		frames[size] = square(image, size, placed[size]);
	}

	for (const size of SIZES.filter((one) => !exact.includes(one))) {
		frames[size] = shrink(frames[Math.min(...exact.filter((one) => one > size))], Math.min(...exact.filter((one) => one > size)), size);
	}

	return { frames, note: `${image.width} x ${image.height} px picture, exact at ${exact.join(', ')}, shrunk to ${SIZES.filter((one) => !exact.includes(one)).join(', ')}` };
};

// The SVG has its row 37 twice (a row of the dither of the folder's front, the same as row 36, so the dots at the bottom stand two high): it is 41 rows, the plain folder of folder.ico is
// 40 high. Without the repeat it is 40 rows and has the box of the plain folder.
// The gray folder: yellow ffff00 (the fill) becomes f3f3f3, olive 808000 (the outline) becomes 808080; silver, white and black stay.
const MADE = [
	{ file: 'desktop/recent-updates', make: () => framesOf(readPixelSvg(art('favorites-win98.svg'), { dropRows: [37] }), 'folder') },
	{ file: 'lookandfeel/folder/1995', make: () => framesOf(readPix(art('folder-win95.pix')), 'folder') },
	{ file: 'lookandfeel/folder-open/1995', make: () => framesOf(readPix(art('folder-open-win95.pix')), 'folder-open') },
	{ file: 'lookandfeel/recent-updates/1995', make: () => framesOf(readPix(art('favorites-memphis97.pix')), 'folder') },
	{ file: 'lookandfeel/folder-gray/1995', make: () => framesOf(recolor(readPix(art('folder-win95.pix')), { ffff00: 'f3f3f3', '808000': '808080' }), 'folder-gray') },
	{
		file: 'lookandfeel/emupedia-tv/1995',
		make: (done) => {
			const tv = readFrames(path.join(icons, 'desktop/emupedia-tv.ico'))[192];
			const plain = readFrames(path.join(icons, 'desktop/folder.ico'))[192];
			const folder = done['lookandfeel/folder/1995'][192];
			const big = new Uint8Array(tv);

			// what the TV icon has where the plain folder is, the Windows 95 folder has
			for (let i = 0; i < 192 * 192 * 4; i += 4) {
				if ([0, 1, 2, 3].every((c) => tv[i + c] === plain[i + c])) {
					big.set(folder.subarray(i, i + 4), i);
				}
			}

			const frames = { 192: big };

			for (const size of SIZES.slice(1)) {
				frames[size] = shrink(big, 192, size);
			}

			return { frames, note: 'the TV of emupedia-tv.ico over the Windows 95 folder at 192 px, the other sizes shrunk from it' };
		}
	}
];

const done = {};

for (const { file, make } of MADE) {
	const { frames, note } = make(done);

	done[file] = frames;
	fs.mkdirSync(path.dirname(path.join(out, file)), { recursive: true });

	const work = SIZES.map((size) => ({ size, file: path.join(out, size === 192 ? file + '.png' : `${file}-${size}.tmp.png`) }));

	for (const { size, file: target } of work) {
		png(target, size, frames[size]);
	}

	fs.writeFileSync(path.join(out, file + '.ico'), pack(work.map(({ size, file: target }) => ({ size, data: fs.readFileSync(target) }))));

	for (const { size, file: target } of work) {
		if (size !== 192) {
			fs.rmSync(target);
		}
	}

	console.log(`wrote ${file}.png and ${file}.ico: ${note}`);
}
