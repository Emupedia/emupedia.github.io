import test from 'node:test';
import assert from 'node:assert/strict';
import { writeGif, quantize, lzw } from '../../scripts/gif-tools.mjs';

// The GIF writer of scripts/gif-tools.mjs (the 360 degree GIFs of the logo are made with it, scripts/make-emuos-logo-gif.mjs). It is checked here against a reader written from
// the GIF89a format, not against the writer's own idea of it: every pixel of every frame has to come back, and Chrome reads the real files (art.ui.test.mjs).
const readGif = (buffer) => {
	assert.equal(buffer.toString('latin1', 0, 6), 'GIF89a');

	const [width, height] = [buffer.readUInt16LE(6), buffer.readUInt16LE(8)];
	const flags = buffer[10];
	const background = buffer[11];
	let at = 13;
	let palette = [];

	if (flags & 0x80) {
		const count = 1 << ((flags & 7) + 1);

		for (let i = 0; i < count; i++) {
			palette.push([buffer[at + i * 3], buffer[at + i * 3 + 1], buffer[at + i * 3 + 2]]);
		}

		at += count * 3;
	}

	const frames = [];
	let loops = null;
	let control = null;

	while (buffer[at] !== 0x3b) {
		const kind = buffer[at++];

		if (kind === 0x21) {
			const label = buffer[at++];
			const parts = [];

			while (buffer[at]) {
				parts.push(buffer.subarray(at + 1, at + 1 + buffer[at]));
				at += buffer[at] + 1;
			}

			at++;

			if (label === 0xf9) {
				control = { disposal: (parts[0][0] >> 2) & 7, transparent: parts[0][0] & 1 ? parts[0][3] : null, delay: parts[0].readUInt16LE(1) };
			}

			if (label === 0xff && parts[0].toString('latin1', 0, 11) === 'NETSCAPE2.0') {
				loops = parts[1].readUInt16LE(1);
			}
		} else if (kind === 0x2c) {
			const [left, top, w, h] = [buffer.readUInt16LE(at), buffer.readUInt16LE(at + 2), buffer.readUInt16LE(at + 4), buffer.readUInt16LE(at + 6)];
			const minSize = buffer[at + 9];
			const data = [];

			assert.equal(buffer[at + 8], 0, 'no local palette, no interlace');
			at += 10;

			while (buffer[at]) {
				data.push(buffer.subarray(at + 1, at + 1 + buffer[at]));
				at += buffer[at] + 1;
			}

			at++;
			frames.push({ left, top, width: w, height: h, indices: unpack(Buffer.concat(data), minSize, w * h), ...control });
		} else {
			assert.fail('block ' + kind + ' at ' + at);
		}
	}

	return { width, height, palette, background, frames, loops };
};

// the LZW decoder of the format: codes of a growing size, a table that is a string per code, a clear code and an end code
const unpack = (data, minSize, count) => {
	const clear = 1 << minSize;
	const end = clear + 1;
	const out = [];
	let table = [];
	let size = minSize + 1;
	let previous = null;
	let buffer = 0;
	let bits = 0;
	let position = 0;
	const reset = () => { table = Array.from({ length: end + 1 }, (_, code) => (code < clear ? [code] : [])); size = minSize + 1; previous = null; };

	reset();

	while (out.length < count) {
		while (bits < size) {
			buffer |= data[position++] << bits;
			bits += 8;
		}

		const code = buffer & ((1 << size) - 1);

		buffer >>>= size;
		bits -= size;

		if (code === clear) {
			reset();
			continue;
		}

		if (code === end) {
			break;
		}

		let entry;

		if (previous === null) {
			entry = table[code];
		} else {
			entry = code < table.length ? table[code] : [...table[previous], table[previous][0]];

			if (table.length < 4096) {
				table.push([...table[previous], entry[0]]);
			}

			if (table.length === (1 << size) && size < 12) {
				size++;
			}
		}

		out.push(...entry);
		previous = code;
	}

	assert.equal(out.length, count, 'the picture has all its pixels');

	return Uint8Array.from(out);
};

// a picture with a ramp from orange to yellow (190 colours, like the shading of the logo, so that the code table fills and is reset), a disc that is clear, and an opaque square of one colour
const picture = (width, height, shift) => {
	const pixels = new Uint8Array(width * height * 4);

	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const at = (y * width + x) * 4;
			const inDisc = (x - 70 - shift) ** 2 + (y - 60) ** 2 < 40 ** 2;
			const inSquare = x >= 120 && x < 150 && y >= 100 && y < 130;

			if (x < 20 || (inDisc && !inSquare)) {
				continue; // clear
			}

			if (inSquare) {
				pixels.set([200, 30, 30, 255], at);
			} else {
				const t = (x * 3 + y * 2 + shift) % 190;

				pixels.set([255 - Math.floor(t / 5), 40 + t, 20 + t % 4, 255], at);
			}
		}
	}

	return { width, height, pixels };
};

test('the GIF has the size, the delay, the endless loop and the clear colour that were asked for, and frames that cover only what shows', () => {
	const pictures = [picture(200, 160, 0), picture(200, 160, 12), picture(200, 160, 24)];
	const gif = readGif(writeGif(pictures, { delay: 5 }).file);

	assert.deepEqual([gif.width, gif.height], [200, 160]);
	assert.equal(gif.frames.length, 3);
	assert.equal(gif.loops, 0, 'forever');
	assert.ok(gif.palette.length === 256);

	for (const frame of gif.frames) {
		assert.equal(frame.delay, 5);
		assert.equal(frame.disposal, 2, 'wiped before the next');
		assert.ok(frame.transparent !== null && frame.transparent <= 255, 'a clear colour');
		assert.ok(frame.left >= 20 && frame.width <= 180 && frame.height <= 160, `the frame is the box of what shows: ${frame.left},${frame.top} ${frame.width}x${frame.height}`);
	}
});

test('every pixel comes back: the clear ones clear, the others the nearest of the palette, which holds a ramp of 190 colours to within a few points', () => {
	const pictures = [picture(200, 160, 0), picture(200, 160, 12)];
	const written = writeGif(pictures, { delay: 3 });
	const gif = readGif(written.file);
	let worst = 0;
	let total = 0;
	let opaque = 0;

	gif.frames.forEach((frame, n) => {
		const { width, pixels } = pictures[n];
		const clear = frame.transparent;

		for (let y = 0; y < 160; y++) {
			for (let x = 0; x < width; x++) {
				const at = (y * width + x) * 4;
				const inside = x >= frame.left && x < frame.left + frame.width && y >= frame.top && y < frame.top + frame.height;
				const index = inside ? frame.indices[(y - frame.top) * frame.width + (x - frame.left)] : clear;

				if (pixels[at + 3] < 128) {
					assert.equal(index, clear, `frame ${n} (${x}, ${y}) is clear`);
					continue;
				}

				assert.notEqual(index, clear, `frame ${n} (${x}, ${y}) shows`);

				const [r, g, b] = gif.palette[index];
				const distance = Math.hypot(r - pixels[at], g - pixels[at + 1], b - pixels[at + 2]);

				worst = Math.max(worst, distance);
				total += distance;
				opaque++;
			}
		}
	});

	assert.ok(total / opaque < 3, `a pixel is ${(total / opaque).toFixed(1)} off its colour on average`);
	assert.ok(worst < 9, `the worst pixel is ${worst.toFixed(1)} off its colour`);
});

test('a plain colour keeps its colour exactly, and the LZW code stream is read back for pictures long enough to fill the code table more than once', () => {
	const flat = { width: 64, height: 64, pixels: new Uint8Array(64 * 64 * 4).fill(255) };
	const { palette } = quantize([flat], 255);

	assert.deepEqual(palette, [[255, 255, 255]]);

	// a long run of random-looking indices: the table fills (4096 codes) and is reset several times
	let seed = 12345;
	const indices = Uint8Array.from({ length: 60000 }, () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 16) % 7 === 0 ? 3 : (seed >> 8) & 255; });
	const coded = lzw(indices, 8);

	assert.deepEqual(unpack(coded, 8, indices.length), indices);
});

test('a picture that is clear everywhere is a frame of one clear pixel', () => {
	const gif = readGif(writeGif([{ width: 10, height: 10, pixels: new Uint8Array(400) }, picture(10, 10, 0)], { delay: 2 }).file);

	assert.deepEqual([gif.frames[0].width, gif.frames[0].height], [1, 1]);
	assert.equal(gif.frames[0].indices[0], gif.frames[0].transparent);
});

// The two 360 degree GIFs of the logo (scripts/make-emuos-logo-gif.mjs): the logo on a clear background, turning once round the vertical line through the middle of its ink, in 200
// frames of 512x512 px, 3 hundredths of a second each, forever. The frames are read back here, pixel by pixel, with the reader above; art.ui.test.mjs has Chrome read them too.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const logos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../assets/images/logos/emupedia');
const spun = (name) => readGif(fs.readFileSync(path.join(logos, name)));
// a frame as the picture it shows: the box of what shows (frame.indices are the pixels of the frame's own rectangle), and how many of those pixels are red (the hat)
const look = (gif, frame) => {
	let [x0, y0, x1, y1, red, shown] = [gif.width, gif.height, -1, -1, 0, 0];

	for (let y = 0; y < frame.height; y++) {
		for (let x = 0; x < frame.width; x++) {
			const index = frame.indices[y * frame.width + x];

			if (index === frame.transparent) {
				continue;
			}

			const [r, g, b] = gif.palette[index];

			shown++;
			[x0, y0, x1, y1] = [Math.min(x0, frame.left + x), Math.min(y0, frame.top + y), Math.max(x1, frame.left + x), Math.max(y1, frame.top + y)];

			if (r > 150 && g < 70 && b < 70) {
				red++;
			}
		}
	}

	return { x0, y0, x1, y1, width: x1 - x0 + 1, height: y1 - y0 + 1, middleX: (x0 + x1 + 1) / 2, middleY: (y0 + y1 + 1) / 2, red, shown };
};

for (const [name, hat] of [['emupedia-logo-360-transparent.gif', false], ['emupedia-logo-xmas-360-transparent.gif', true]]) {
	test(`${name}: 200 frames of 512x512 px, 3 hundredths of a second each, forever, on a clear background, and the logo turns once ${hat ? 'with its hat' : 'without one'}`, () => {
		const gif = spun(name);

		assert.deepEqual([gif.width, gif.height], [512, 512]);
		assert.equal(gif.frames.length, 200);
		assert.equal(gif.loops, 0, 'plays forever');

		for (const frame of gif.frames) {
			assert.equal(frame.delay, 3);
			assert.equal(frame.disposal, 2, 'each frame is wiped before the next, or the turn would smear');
			assert.notEqual(frame.transparent, null, 'a clear colour');
		}

		const at = (n) => look(gif, gif.frames[n]);
		const front = at(0);

		// the front, upright: the logo is in the middle of the picture, as wide as it is made (444 px canvas, the ink 91 percent of it) and the corners are clear
		assert.ok(Math.abs(front.middleX - 256) <= 4 && Math.abs(front.middleY - 256) <= 6, `the logo is in the middle: ${front.middleX}, ${front.middleY}`);
		assert.ok(front.width >= 395 && front.width <= 415, `the logo is ${front.width} px wide`);
		assert.ok(front.x0 >= 25 && front.y0 >= 15 && front.x1 <= 487 && front.y1 <= 497, 'the logo has room on every side');

		// a quarter turn: seen from the edge it is a thin line, a half turn: the back is as big as the front, three quarters: the edge again, and 200 frames later the start again
		assert.ok(at(50).width <= 36, `at a quarter turn it is ${at(50).width} px wide, an edge`);
		assert.ok(at(150).width <= 36, `at three quarters it is ${at(150).width} px wide`);
		assert.ok(Math.abs(at(100).width - front.width) <= 21, `at a half turn it is ${at(100).width} px wide, the front is ${front.width}`);
		assert.ok(at(24).width < front.width * 0.85 && at(24).width > 130, `at 43 degrees it is narrower: ${at(24).width}`);
		assert.ok(at(176).width < front.width * 0.85 && at(176).width > 130, `at 317 degrees it is narrower too: ${at(176).width}`);

		// the hat is red: the Christmas logo has plenty of red on the front and on the back, the standard one has none to speak of
		for (const n of [0, 100]) {
			const frame = at(n);

			if (hat) {
				assert.ok(frame.red > 1800, `frame ${n}: ${frame.red} red pixels, the hat`);
			} else {
				assert.ok(frame.red < 220, `frame ${n}: ${frame.red} red pixels, there is no hat`);
			}
		}

		// the corners of every frame are clear: a frame's rectangle never reaches a corner of the picture that shows something
		for (const frame of gif.frames) {
			const corners = [[0, 0], [511, 0], [0, 511], [511, 511]];

			for (const [x, y] of corners) {
				const inside = x >= frame.left && x < frame.left + frame.width && y >= frame.top && y < frame.top + frame.height;

				assert.ok(!inside || frame.indices[(y - frame.top) * frame.width + (x - frame.left)] === frame.transparent, 'a corner shows something');
			}
		}
	});
}
