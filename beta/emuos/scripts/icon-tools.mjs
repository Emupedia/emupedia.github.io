// What the scripts that make icons and art share: photocraft-cli (C:\Program Files\PhotoCraft), Chrome (it draws the SVG logos: photocraft-cli keeps the stops and the direction of
// a gradient but not its place, and the bevels of the logo are gradients with a place of their own), a packer for .ico files and the place of the logo in a picture.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readPng } from './png-tools.mjs';

export const CLI = 'C:/Program Files/PhotoCraft/photocraft-cli.exe';
export const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

// The two logos: the standard one, and the Christmas one (the same drawing with the Santa hat). Both are 1024 units wide (SVG_SIZE) and keep the viewBox "-2 -51 1024 1024", which
// moves the drawing into the middle of its canvas: a point of the picture the drawing was made from, (x, y), is at (x + 2, y + 51) in the canvas.
export const VARIANTS = ['standard', 'xmas'];
export const SVG_SIZE = 1024;
const LOGOS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../assets/images/logos/emupedia');

export const logoSvg = (variant) => path.join(LOGOS, variant === 'xmas' ? 'emupedia-logo-xmas.svg' : 'emupedia-logo.svg');

// Chrome draws an SVG on nothing (transparent) in a square picture of size px, shown zoom times as big as it is, its top left corner at (left, top), and writes the PNG.
export const drawSvg = (svg, file, size, zoom = 1, left = 0, top = 0) => {
	const shown = SVG_SIZE * zoom;

	drawHtml(`<img src="${pathToFileURL(svg).href}" style="position:absolute;left:${left}px;top:${top}px;width:${shown}px;height:${shown}px">`, file, size, size);
};

// Chrome draws the body of a page on nothing (transparent), in a picture of width x height px, and writes the PNG. The body is positioned by the caller (absolute), the page has no margin.
export const drawHtml = (body, file, width, height) => {
	const work = fs.mkdtempSync(path.join(os.tmpdir(), 'emuos-html-'));
	const page = path.join(work, 'page.html');

	fs.writeFileSync(page, `<!doctype html><body style="margin:0;background:transparent;overflow:hidden">${body}</body>`);
	execFileSync(CHROME, ['--headless=new', '--screenshot=' + file, `--window-size=${width},${height}`, '--default-background-color=00000000', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--user-data-dir=' + path.join(work, 'chrome'), pathToFileURL(page).href], { stdio: 'ignore', timeout: 60000 });
	fs.rmSync(work, { recursive: true, force: true });
};

// The Santa hat (hat/xmas-hat-v1.svg: the hat of the Christmas logo, in a square of 512 units, its artwork 480 units wide in the middle) as a PNG on nothing (transparent): its artwork w px
// wide, flipped (the pompom hangs on the right) and turned turn degrees clockwise, in a square of 512 * w / 480 px, the middle of the hat in the middle. Writes file and returns it.
export const HAT_FILE = path.join(LOGOS, 'hat/xmas-hat-v1.svg');

export const drawHat = (file, w, turn) => {
	const scale = w / 480;

	drawHtml(`<img src="${pathToFileURL(HAT_FILE).href}" style="position:absolute;left:0;top:0;width:${512 * scale}px;height:${512 * scale}px;transform-origin:50% 50%;transform:rotate(${turn}deg) scaleX(-1)">`, file, Math.ceil(512 * scale), Math.ceil(512 * scale));

	return file;
};

// The logo as a PNG in the frame of the 2025 logo picture (emupeda-2025-logo-v2-optimized.png, which the art was made from), with PAD px more on every side, because the Santa hat
// reaches 26 px above that frame. The middle of the picture is the middle of the 2025 frame and the logo is as big as it was there, so a point of that picture is at the same place
// here, the gear (its hub) stands where it stood, and the numbers below (INK_WIDTH, centre, massCentre) hold for it, once a scale is multiplied by LOGO_FIT (placeLogo does that).
// The drawing is shown at its own size, moved by the viewBox. The PNG is kept in the temp folder, named by the SVG's contents, so the scripts that run one after another draw it once.
export const PAD = 32;
export const LOGO_PX = 1024 + 2 * PAD;
export const LOGO_FIT = 1024 / LOGO_PX;

export const logoPicture = (variant) => {
	const svg = logoSvg(variant);
	const key = crypto.createHash('sha1').update(fs.readFileSync(svg)).digest('hex').slice(0, 12);
	const file = path.join(os.tmpdir(), `emuos-logo-${variant}-${LOGO_PX}-${key}.png`);
	const part = file.replace(/\.png$/, '.part.png');

	if (!fs.existsSync(file)) {
		drawSvg(svg, part, LOGO_PX, 1, -2 + PAD, -51 + PAD);
		fs.renameSync(part, file);
	}

	return file;
};

// The step of photocraft-cli that puts the logo picture on a document: scale is a percent of the 1024 px of the 2025 frame (what the scripts always used), center is where the middle
// of the picture goes.
export const placeLogo = (variant, scale, center) => ['file.placeEmbedded', { path: logoPicture(variant), scale: scale * LOGO_FIT, center, smartObject: false }];

// The Christmas logo is 26 px higher than the other, over the top of the 2025 frame, so a picture that shows the whole frame in a square (a small icon, the card) shows it this much
// smaller, to leave room for the hat: the middle of the frame stays in the middle.
export const XMAS_FIT = 0.95;

// The logo in a transparent square of size px, the 2025 frame as the square: what resizing the 2025 picture to size px gave. Writes file.
export const logoSquare = (variant, size, file) => {
	const scale = size / 1024 * 100 * (variant === 'xmas' ? XMAS_FIT : 1);

	photocraft({ width: size, height: size, background: 'transparent', name: 'logo' }, [placeLogo(variant, scale, [size / 2, size / 2])], file);
};

// The logo as big as logoSquare would make the plain one, in a picture with room for the hat: size px wide, size + 2 * rows high, the 2025 frame in the middle of it (so that centred, the gear
// stands where the plain logo's gear stands), the hat in the rows over it. For a picture that is shown at its own size, where the logo must not look smaller with the hat. Writes file.
export const logoWithRoom = (variant, size, rows, file) => {
	photocraft({ width: size, height: size + 2 * rows, background: 'transparent', name: 'logo' }, [placeLogo(variant, size / 1024 * 100, [size / 2, rows + size / 2])], file);
};

// Runs photocraft-cli on a picture (a file name) or on a new one (an object: width, height, background, name) with a list of [command, params] steps, and writes file.
export const photocraft = (source, steps, file) => {
	const args = ['run', ...(typeof source === 'string' ? [source] : ['--new', JSON.stringify(source)])];

	for (const [cmd, params] of steps) {
		args.push('--cmd', cmd);

		if (params) {
			args.push('--params', JSON.stringify(params));
		}
	}

	args.push('--out', file);
	execFileSync(CLI, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
};

// An .ico with a PNG picture for each size, the biggest first (pictures: [{ size, data }], the data is the PNG file).
export const pack = (pictures) => {
	const header = Buffer.alloc(6);
	const entries = Buffer.alloc(16 * pictures.length);
	let offset = 6 + entries.length;

	header.writeUInt16LE(1, 2);
	header.writeUInt16LE(pictures.length, 4);

	pictures.forEach(({ size, data }, index) => {
		const at = index * 16;

		entries[at] = size === 256 ? 0 : size;
		entries[at + 1] = size === 256 ? 0 : size;
		entries.writeUInt16LE(1, at + 4);
		entries.writeUInt16LE(32, at + 6);
		entries.writeUInt32LE(data.length, at + 8);
		entries.writeUInt32LE(offset, at + 12);
		offset += data.length;
	});

	return Buffer.concat([header, entries, ...pictures.map((picture) => picture.data)]);
};

// The 2025 logo (assets/images/logos/emupedia/old-2025/emupeda-2025-logo-v2-optimized.png) is a 1024 px picture whose ink is 930x890, from (45, 15) to (975, 905): the middle of
// the ink is 2 px left of the middle of the picture and 52 px above it. centre() gives the place of the middle of the picture (for file.placeEmbedded) that puts the
// middle of the ink at (inkX, inkY), when the picture is shown at scale percent.
export const centre = (inkX, inkY, scale) => [inkX + 2 * scale / 100, inkY + 52 * scale / 100];

// The same for the logos drawn from the SVGs, in the picture of logoPicture(): the middle of the ink is 2 px left of the middle of the picture and 52 px above it (the standard
// logo, ink 932 px wide, from x 44 to 975 and from y 13 to 907 of the 2025 frame), or 71 px above it (the Christmas logo, whose hat makes the ink 26 px taller, from y -26).
export const INK_MIDDLE = { standard: [-2, -52], xmas: [-2, -71] };
export const inkCentre = (variant, inkX, inkY, scale) => [inkX - INK_MIDDLE[variant][0] * scale / 100, inkY - INK_MIDDLE[variant][1] * scale / 100];

// The width of the ink of the logo at 100 percent
export const INK_WIDTH = 930;

// The place of a logo is the middle of its gear, which is the centre of mass of its orange and yellow pixels (the three spikes are alike). In the 2025 logo that point
// is 1.1 px right of and 58 px below the middle of the 1024 px picture, 109 px below the middle of its ink. The old logo was tilted and its box says nothing about
// where its gear was, so a new logo is put where the old gear was: massCentre(x, y, scale) gives the place of the middle of the picture (for file.placeEmbedded)
// that puts the centre of mass at (x, y), when the picture is shown at scale percent. The logo drawn from the SVG (the chosen version, v2, has some features of the old logo: its bar
// is joined to the piece at the side and the arm under the mouth is another shape) has the mass 4.1 px left of and 60.4 px below the middle of the picture; the Christmas logo, whose
// hat covers part of the gear, has it elsewhere (5.7 px left, 90.7 px below), so it is put where the standard logo is, and the gear stands in one place in both.
export const massCentre = (x, y, scale) => [x + 4.1 * scale / 100, y - 60.4 * scale / 100];

// the 32-bit frames of an .ico as { size: RGBA pixels }, the ones that are a DIB (folder.ico) and the ones that are a PNG (emupedia-tv.ico)
export const readFrames = (file) => {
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
			const temp = path.join(os.tmpdir(), `ico-frame-${size}-${process.pid}.png`);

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
