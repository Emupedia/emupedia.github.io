// Writes animated GIF files with a transparent colour (what make-emuos-logo-gif.mjs uses): a palette shared by all the frames (median cut), the pixels mapped to it with no
// dithering (so that a still part of a picture is the same in every frame and the file stays small), and the LZW coding of the GIF format. No library: the pictures are
// the logo, a few smooth gradients, and a GIF has to hold them in 255 colours and a transparent one.

// A palette of at most `colors` colours for pictures ({ width, height, pixels: RGBA bytes }): median cut on the colours cut down to 5 bits a channel, weighted by how many pixels
// have them; a pixel that is less than half opaque has no say. Returns { palette: [[r, g, b], ...], index(r, g, b) }.
export const quantize = (pictures, colors) => {
	const bins = new Map();

	for (const { pixels } of pictures) {
		for (let i = 0; i < pixels.length; i += 4) {
			if (pixels[i + 3] < 128) {
				continue;
			}

			const key = ((pixels[i] >> 3) << 10) | ((pixels[i + 1] >> 3) << 5) | (pixels[i + 2] >> 3);
			const bin = bins.get(key);

			if (bin) {
				bin.n++;
				bin.r += pixels[i];
				bin.g += pixels[i + 1];
				bin.b += pixels[i + 2];
			} else {
				bins.set(key, { key, n: 1, r: pixels[i], g: pixels[i + 1], b: pixels[i + 2] });
			}
		}
	}

	const all = [...bins.values()].map((bin) => ({ key: bin.key, n: bin.n, c: [bin.r / bin.n, bin.g / bin.n, bin.b / bin.n] }));
	const spread = (box) => {
		const lo = [255, 255, 255];
		const hi = [0, 0, 0];

		for (const bin of box) {
			for (let k = 0; k < 3; k++) {
				lo[k] = Math.min(lo[k], bin.c[k]);
				hi[k] = Math.max(hi[k], bin.c[k]);
			}
		}

		const range = hi.map((value, k) => value - lo[k]);
		const channel = range.indexOf(Math.max(...range));

		return { channel, range: range[channel] };
	};
	const boxes = [all];

	while (boxes.length < colors) {
		// the box that is worth cutting most: many pixels over a wide range of one channel
		let best = -1;
		let bestScore = 0;

		boxes.forEach((box, at) => {
			if (box.length < 2) {
				return;
			}

			const score = box.reduce((sum, bin) => sum + bin.n, 0) * spread(box).range;

			if (score > bestScore) {
				best = at;
				bestScore = score;
			}
		});

		if (best < 0) {
			break;
		}

		const box = boxes[best];
		const { channel } = spread(box);
		const total = box.reduce((sum, bin) => sum + bin.n, 0);

		box.sort((a, b) => a.c[channel] - b.c[channel]);

		let seen = 0;
		let cut = 1;

		for (let i = 0; i < box.length - 1; i++) {
			seen += box[i].n;
			cut = i + 1;

			if (seen >= total / 2) {
				break;
			}
		}

		boxes.splice(best, 1, box.slice(0, cut), box.slice(cut));
	}

	const palette = boxes.map((box) => {
		const total = box.reduce((sum, bin) => sum + bin.n, 0);

		return [0, 1, 2].map((k) => Math.round(box.reduce((sum, bin) => sum + bin.c[k] * bin.n, 0) / total));
	});
	// the nearest palette colour of each of the colours that occur
	const nearest = new Uint8Array(32768);

	for (const bin of all) {
		let best = 0;
		let bestDistance = Infinity;

		palette.forEach((p, at) => {
			const distance = (p[0] - bin.c[0]) ** 2 + (p[1] - bin.c[1]) ** 2 + (p[2] - bin.c[2]) ** 2;

			if (distance < bestDistance) {
				best = at;
				bestDistance = distance;
			}
		});
		nearest[bin.key] = best;
	}

	return { palette, index: (r, g, b) => nearest[((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)] };
};

// The LZW coding of a GIF picture: indices (bytes, each below 1 << minSize) in, the bytes of the code stream out (before they are cut into blocks of 255).
export const lzw = (indices, minSize) => {
	const clear = 1 << minSize;
	const end = clear + 1;
	const out = [];
	const dict = new Map();
	let size = minSize + 1;
	let next = end + 1;
	let buffer = 0;
	let bits = 0;
	const emit = (code) => {
		buffer |= code << bits;
		bits += size;

		while (bits >= 8) {
			out.push(buffer & 255);
			buffer >>>= 8;
			bits -= 8;
		}
	};

	emit(clear);

	let prefix = indices[0];

	for (let i = 1; i < indices.length; i++) {
		const k = indices[i];
		const key = (prefix << 8) | k;
		const found = dict.get(key);

		if (found !== undefined) {
			prefix = found;
			continue;
		}

		emit(prefix);

		if (next < 4096) {
			dict.set(key, next++);

			if (next > (1 << size) && size < 12) {
				size++;
			}
		} else {
			emit(clear);
			dict.clear();
			size = minSize + 1;
			next = end + 1;
		}

		prefix = k;
	}

	emit(prefix);
	emit(end);

	if (bits > 0) {
		out.push(buffer & 255);
	}

	return Buffer.from(out);
};

const word = (value) => Buffer.from([value & 255, value >> 8]);
const blocks = (data) => {
	const parts = [];

	for (let at = 0; at < data.length; at += 255) {
		const block = data.subarray(at, at + 255);

		parts.push(Buffer.from([block.length]), block);
	}

	parts.push(Buffer.from([0]));

	return Buffer.concat(parts);
};

// The file: pictures ([{ width, height, pixels: RGBA bytes }], all the size of the screen) as the frames of an animation that plays forever, delay in hundredths of a second, a
// pixel that is less than half opaque clear. Every frame covers only the box of its visible pixels and is wiped before the next (disposal 2). Returns { file, palette, frames }.
export const writeGif = (pictures, { delay, colors = 255 } = {}) => {
	const { width, height } = pictures[0];
	const { palette, index } = quantize(pictures, colors);
	const clear = palette.length;
	const table = Buffer.alloc(768);

	palette.forEach((p, at) => { table[at * 3] = p[0]; table[at * 3 + 1] = p[1]; table[at * 3 + 2] = p[2]; });

	const parts = [
		Buffer.from('GIF89a'), word(width), word(height), Buffer.from([0xf7, clear, 0]), table,
		Buffer.from([0x21, 0xff, 0x0b]), Buffer.from('NETSCAPE2.0'), Buffer.from([3, 1, 0, 0, 0])
	];
	const boxes = [];

	for (const { pixels } of pictures) {
		let [x0, y0, x1, y1] = [width, height, -1, -1];

		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				if (pixels[(y * width + x) * 4 + 3] >= 128) {
					[x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
				}
			}
		}

		if (x1 < 0) {
			[x0, y0, x1, y1] = [0, 0, 0, 0];
		}

		const [w, h] = [x1 - x0 + 1, y1 - y0 + 1];
		const indices = Buffer.alloc(w * h);

		for (let y = 0; y < h; y++) {
			for (let x = 0; x < w; x++) {
				const at = ((y0 + y) * width + x0 + x) * 4;

				indices[y * w + x] = pixels[at + 3] < 128 ? clear : index(pixels[at], pixels[at + 1], pixels[at + 2]);
			}
		}

		boxes.push([x0, y0, w, h]);
		parts.push(
			Buffer.from([0x21, 0xf9, 4, (2 << 2) | 1]), word(delay), Buffer.from([clear, 0]),
			Buffer.from([0x2c]), word(x0), word(y0), word(w), word(h), Buffer.from([0]),
			Buffer.from([8]), blocks(lzw(indices, 8))
		);
	}

	parts.push(Buffer.from([0x3b]));

	return { file: Buffer.concat(parts), palette, boxes };
};
