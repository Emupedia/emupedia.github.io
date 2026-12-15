// What the scripts that make icons share: photocraft-cli (C:\Program Files\PhotoCraft), a packer for .ico files and the place of the 2025 Emupedia logo.
import { execFileSync } from 'node:child_process';

export const CLI = 'C:/Program Files/PhotoCraft/photocraft-cli.exe';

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

// The 2025 logo (assets/images/logos/emupedia/emupeda-2025-logo-v2-optimized.png) is a 1024 px picture whose ink is 930x890, from (45, 15) to (975, 905): the middle of
// the ink is 2 px left of the middle of the picture and 52 px above it. centre() gives the place of the middle of the picture (for file.placeEmbedded) that puts the
// middle of the ink at (inkX, inkY), when the picture is shown at scale percent.
export const centre = (inkX, inkY, scale) => [inkX + 2 * scale / 100, inkY + 52 * scale / 100];

// The width of the ink of the logo at 100 percent
export const INK_WIDTH = 930;

// The place of a logo is the middle of its gear, which is the centre of mass of its orange and yellow pixels (the three spikes are alike). In the 2025 logo that point
// is 1.1 px right of and 58 px below the middle of the 1024 px picture, 109 px below the middle of its ink. The old logo was tilted and its box says nothing about
// where its gear was, so a new logo is put where the old gear was: massCentre(x, y, scale) gives the place of the middle of the picture (for file.placeEmbedded)
// that puts the centre of mass at (x, y), when the picture is shown at scale percent.
export const massCentre = (x, y, scale) => [x - 1.1 * scale / 100, y - 58 * scale / 100];
