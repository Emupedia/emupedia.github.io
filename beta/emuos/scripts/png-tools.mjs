// Reads and writes 8-bit RGBA PNG files (what photocraft-cli writes), and softens the white-matted edge band of a picture. Used by make-emuos-boot-art.mjs, make-xp-icons.mjs and make-aero-icons.mjs.
import fs from 'node:fs';
import zlib from 'node:zlib';

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const paeth = (a, b, c) => {
	const p = a + b - c;
	const pa = Math.abs(p - a);
	const pb = Math.abs(p - b);
	const pc = Math.abs(p - c);

	return pa <= pb && pa <= pc ? a : (pb <= pc ? b : c);
};

// { width, height, pixels: Uint8Array of RGBA, chunks: the chunks of the file in order, the image data as one chunk with the type 'IDAT' and no data }
export const readPng = (file) => {
	const buffer = fs.readFileSync(file);
	const chunks = [];
	const data = [];
	let header = null;

	for (let at = SIGNATURE.length; at < buffer.length;) {
		const length = buffer.readUInt32BE(at);
		const type = buffer.toString('latin1', at + 4, at + 8);
		const body = buffer.subarray(at + 8, at + 8 + length);

		if (type === 'IHDR') {
			header = body;
		}

		if (type === 'IDAT') {
			data.push(body);

			if (!chunks.some((chunk) => chunk.type === 'IDAT')) {
				chunks.push({ type: 'IDAT', data: null });
			}
		} else {
			chunks.push({ type, data: body });
		}

		at += 12 + length;
	}

	const width = header.readUInt32BE(0);
	const height = header.readUInt32BE(4);

	if (header[8] !== 8 || header[9] !== 6 || header[12] !== 0) {
		throw new Error(file + ': only 8-bit RGBA PNG files without interlacing are read (depth ' + header[8] + ', colour type ' + header[9] + ', interlace ' + header[12] + ')');
	}

	const raw = zlib.inflateSync(Buffer.concat(data));
	const stride = width * 4;
	const pixels = new Uint8Array(stride * height);

	for (let y = 0; y < height; y++) {
		const filter = raw[y * (stride + 1)];
		const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));

		for (let i = 0; i < stride; i++) {
			const left = i >= 4 ? pixels[y * stride + i - 4] : 0;
			const up = y > 0 ? pixels[(y - 1) * stride + i] : 0;
			const upLeft = y > 0 && i >= 4 ? pixels[(y - 1) * stride + i - 4] : 0;
			const predictor = [0, left, up, (left + up) >> 1, paeth(left, up, upLeft)][filter];

			pixels[y * stride + i] = (line[i] + predictor) & 255;
		}
	}

	return { width, height, pixels, chunks };
};

// the chunks of a picture that was not read from a file: 8-bit RGBA, without interlacing
const plainChunks = (width, height) => {
	const header = Buffer.alloc(13);

	header.writeUInt32BE(width, 0);
	header.writeUInt32BE(height, 4);
	header.set([8, 6, 0, 0, 0], 8);

	return [{ type: 'IHDR', data: header }, { type: 'IDAT', data: null }, { type: 'IEND', data: Buffer.alloc(0) }];
};

// the bytes of the picture as a png, with the chunks it was read with (the colour profile, the text), the image data made new; every line takes the filter that gives the smallest sum
export const encodePng = (image) => {
	const { width, height, pixels, chunks = plainChunks(width, height) } = image;
	const stride = width * 4;
	const raw = Buffer.alloc((stride + 1) * height);

	for (let y = 0; y < height; y++) {
		let best = null;

		for (let filter = 0; filter < 5; filter++) {
			const line = Buffer.alloc(stride);
			let sum = 0;

			for (let i = 0; i < stride; i++) {
				const value = pixels[y * stride + i];
				const left = i >= 4 ? pixels[y * stride + i - 4] : 0;
				const up = y > 0 ? pixels[(y - 1) * stride + i] : 0;
				const upLeft = y > 0 && i >= 4 ? pixels[(y - 1) * stride + i - 4] : 0;
				const predictor = [0, left, up, (left + up) >> 1, paeth(left, up, upLeft)][filter];

				line[i] = (value - predictor) & 255;
				sum += line[i] < 128 ? line[i] : 256 - line[i];
			}

			if (!best || sum < best.sum) {
				best = { filter, line, sum };
			}
		}

		raw[y * (stride + 1)] = best.filter;
		best.line.copy(raw, y * (stride + 1) + 1);
	}

	const chunk = (type, body) => {
		const head = Buffer.alloc(8);
		const tail = Buffer.alloc(4);

		head.writeUInt32BE(body.length, 0);
		head.write(type, 4, 'latin1');
		tail.writeUInt32BE(zlib.crc32(Buffer.concat([head.subarray(4), body])), 0);

		return Buffer.concat([head, body, tail]);
	};

	const idat = zlib.deflateSync(raw, { level: 9 });


	return Buffer.concat([SIGNATURE, ...chunks.map((one) => chunk(one.type, one.type === 'IDAT' ? idat : one.data))]);
};

export const writePng = (file, image) => fs.writeFileSync(file, encodePng(image));

// the square [left, top, side] of a square picture { size, pixels }, shrunk to size x size: every new pixel is the mean of what it covers, the colours weighed by their
// alpha; what lies outside the picture is clear. Returns { size, pixels, data: its png }
export const shrink = (source, size, [left, top, side] = [0, 0, source.size]) => {
	const pixels = Buffer.alloc(size * size * 4);
	const step = side / size;
	const covered = (start, at) => Math.min(start + step, at + 1) - Math.max(start, at);

	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			const [x0, y0] = [left + x * step, top + y * step];
			const sum = [0, 0, 0, 0];

			for (let sy = Math.max(Math.floor(y0), 0); sy < Math.min(y0 + step, source.size); sy++) {
				for (let sx = Math.max(Math.floor(x0), 0); sx < Math.min(x0 + step, source.size); sx++) {
					const from = (sy * source.size + sx) * 4;
					const alpha = source.pixels[from + 3] * covered(x0, sx) * covered(y0, sy);

					sum[0] += source.pixels[from] * alpha;
					sum[1] += source.pixels[from + 1] * alpha;
					sum[2] += source.pixels[from + 2] * alpha;
					sum[3] += alpha;
				}
			}

			if (sum[3]) {
				pixels.set([sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3], sum[3] / (step * step)].map(Math.round), (y * size + x) * 4);
			}
		}
	}

	return { size, pixels, data: encodePng({ width: size, height: size, pixels }) };
};

const AROUND = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

// A picture that was drawn smooth against white and then cut out of it has a band along its edge of opaque pixels that are a mix of the picture's colour and white, standing
// in for anti-aliasing, and showing as a thin white outline on a dark background. The band is two pixels deep (the edge of a turned picture is smeared over two pixels), and
// the first of them can be nearly white. This turns the band into what it stands for. The pixels are counted from the clear area: depth 1 touches a clear pixel, depth 2
// touches depth 1. Every opaque pixel of depth 1 or 2 is looked at against the colour just inside (the nearest opaque pixels of depth 3 or more); when it is lighter than that
// colour and sits on the line between that colour and white, it becomes that colour with the coverage (how much of it is not white) as its alpha, so the picture is the same
// on white and smooth on any other background. Pixels that are not lighter than the colour inside (dark text, the outline of the logo) or that do not sit on that line are left
// alone.
// `crisp` lists boxes [x0, y0, x1, y1] where the edges are straight and axis-aligned (the two panes of the Me screen): partial transparency there would only make a straight
// edge dim and a corner look shaved, so a pixel of the band is snapped instead, to the colour inside and fully opaque when its coverage is a half or more, to clear when it is less.
// Returns how many pixels were changed.
export const soften = ({ width, height, pixels }, { crisp = [], keep = 0.98, residual = 24 } = {}) => {
	const before = pixels.slice();
	const depth = new Uint8Array(width * height);
	const inside = (x, y) => x >= 0 && y >= 0 && x < width && y < height;
	const alphaOf = (x, y) => inside(x, y) ? before[(y * width + x) * 4 + 3] : 0;

	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			if (alphaOf(x, y) > 0 && AROUND.some(([dx, dy]) => alphaOf(x + dx, y + dy) === 0)) {
				depth[y * width + x] = 1;
			}
		}
	}

	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			if (alphaOf(x, y) > 0 && !depth[y * width + x]) {
				depth[y * width + x] = AROUND.some(([dx, dy]) => inside(x + dx, y + dy) && depth[(y + dy) * width + x + dx] === 1) ? 2 : 3;
			}
		}
	}

	const inCrisp = (x, y) => crisp.some(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
	const RADIUS = 3;
	let changed = 0;

	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const at = (y * width + x) * 4;
			const level = depth[y * width + x];

			if (before[at + 3] !== 255 || level < 1 || level > 2) {
				continue;
			}

			// the colour just inside: the nearest opaque pixels of depth 3 or more
			const near = [];
			let nearest = Infinity;

			for (let dy = -RADIUS; dy <= RADIUS; dy++) {
				for (let dx = -RADIUS; dx <= RADIUS; dx++) {
					const nx = x + dx;
					const ny = y + dy;
					const distance = dx * dx + dy * dy;

					if (distance <= nearest && inside(nx, ny) && depth[ny * width + nx] === 3 && before[(ny * width + nx) * 4 + 3] === 255) {
						if (distance < nearest) {
							near.length = 0;
							nearest = distance;
						}

						near.push((ny * width + nx) * 4);
					}
				}
			}

			if (!near.length) {
				continue;
			}

			const colour = [0, 1, 2].map((c) => near.reduce((sum, from) => sum + before[from + c], 0) / near.length);
			let num = 0;
			let den = 0;

			for (let c = 0; c < 3; c++) {
				num += (255 - before[at + c]) * (255 - colour[c]);
				den += (255 - colour[c]) * (255 - colour[c]);
			}

			if (den < 1) {
				continue;
			}

			// (255 - pixel) = coverage * (255 - colour inside), fitted over the three channels
			const coverage = Math.max(num / den, 0);

			if (coverage >= keep) {
				continue;
			}

			let off = 0;

			for (let c = 0; c < 3; c++) {
				off = Math.max(off, Math.abs((255 - before[at + c]) - coverage * (255 - colour[c])));
			}

			if (off > residual) {
				continue;
			}

			pixels[at] = Math.round(colour[0]);
			pixels[at + 1] = Math.round(colour[1]);
			pixels[at + 2] = Math.round(colour[2]);
			pixels[at + 3] = inCrisp(x, y) ? (coverage >= 0.5 ? 255 : 0) : Math.round(coverage * 255);
			changed++;
		}
	}

	return changed;
};
