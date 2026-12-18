// Makes the 360 degree GIFs of the logo, on a clear background (the old ones were emupedia-360-transparent.gif, 200 frames of 512 px, and empuedia-2025-360-transparent.gif,
// 100 frames of 600 px):
//   assets/images/logos/emupedia/emupedia-logo-360-transparent.gif        the standard logo (emupedia-logo.svg)
//   assets/images/logos/emupedia/emupedia-logo-xmas-360-transparent.gif   the Christmas logo, with the Santa hat (emupedia-logo-xmas.svg)
// Each is the logo as a card, a little thick, that turns once round the vertical line through the middle of its ink, seen in perspective: 200 frames of 512x512 px, 3 hundredths of
// a second each (a turn takes 6 seconds, 1.8 degrees a frame: the 200 frames of the old 512 px GIF were smoother than the 100 of the 600 px one), playing forever, the logo 444 px wide
// at its widest and 13 px thick. Both faces have the logo (seen from behind it is mirrored, as it would be on a card) and the edge is
// the logo's own shape in one dark orange. Chrome draws the frames (CSS 3D, the SVG as it is: photocraft-cli does not keep the place of the gradients, see icon-tools.mjs) and
// is driven through its debugging port; gif-tools.mjs writes the file: one palette of 255 colours for all the frames and one clear colour. A GIF has no partial transparency, so
// the edge of the logo is as hard as a pixel (a pixel that is less than half covered is clear); the colours are those of the logo, not mixed with a background.
// Run: node scripts/make-emuos-logo-gif.mjs [folder]   (with a folder, the files go there instead of the repository, to look at them first)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CHROME, SVG_SIZE, VARIANTS, drawSvg, logoSvg } from './icon-tools.mjs';
import { readPng } from './png-tools.mjs';
import { writeGif } from './gif-tools.mjs';

const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2] || path.join(emuos, 'assets/images/logos/emupedia');
const SIZE = 512; // the picture, in px
const FRAMES = 200;
const DELAY = 3; // hundredths of a second
const BOX = 444; // the logo's canvas (1024 units) shown this many px wide
const THICK = 13; // px, from the front face to the back one
const SLICES = 26; // the sides are this many copies of the logo between the faces (two to a pixel), so that no gap shows at the edge in perspective
const PERSPECTIVE = 1280; // px: how far the eye is from the card
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'emuos-gif-'));

// where the ink of a logo is, in the units of its canvas: drawn twice as big, the box of the pixels that are not all but clear
const inkOf = (svg) => {
	const file = path.join(work, 'ink.png');

	drawSvg(svg, file, SVG_SIZE * 2, 2);

	const seen = readPng(file);
	let [x0, y0, x1, y1] = [seen.width, seen.height, -1, -1];

	for (let y = 0; y < seen.height; y++) {
		for (let x = 0; x < seen.width; x++) {
			if (seen.pixels[(y * seen.width + x) * 4 + 3] >= 8) {
				[x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
			}
		}
	}

	return { middleX: (x0 + x1 + 1) / 4, middleY: (y0 + y1 + 1) / 4, width: (x1 - x0 + 1) / 2, height: (y1 - y0 + 1) / 2 };
};

// Chrome with its debugging port: a page that Chrome keeps, and a way to ask it things
const freePort = () => new Promise((resolve, reject) => {
	const server = net.createServer();

	server.listen(0, '127.0.0.1', () => { const { port } = server.address(); server.close(() => resolve(port)); });
	server.on('error', reject);
});
const killTree = (pid) => spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });

const startChrome = async () => {
	const port = await freePort();
	const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + path.join(work, 'chrome'), `--window-size=${SIZE},${SIZE}`, '--hide-scrollbars', '--force-device-scale-factor=1', '--allow-file-access-from-files', '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
	let target = null;

	for (let i = 0; i < 100 && !target; i++) {
		try {
			target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((entry) => entry.type === 'page');
		} catch (error) { /* not up yet */ }

		if (!target) {
			await sleep(100);
		}
	}

	if (!target) {
		killTree(chrome.pid);
		throw new Error('Chrome did not answer on its debugging port');
	}

	const socket = new WebSocket(target.webSocketDebuggerUrl);
	const pending = new Map();
	let id = 0;

	await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
	socket.onmessage = (event) => {
		const message = JSON.parse(event.data);

		if (message.id && pending.has(message.id)) {
			const { resolve, reject } = pending.get(message.id);

			pending.delete(message.id);
			message.error ? reject(new Error(message.error.message)) : resolve(message.result);
		}
	};

	return {
		send: (method, params = {}) => new Promise((resolve, reject) => { pending.set(++id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); }),
		close: () => { try { socket.close(); } catch (error) { /* gone */ } killTree(chrome.pid); }
	};
};

// the page: a card of SLICES + 2 copies of the logo in 3D, turned about the vertical line through the middle of the ink, which is in the middle of the picture
const page = (svg, ink) => {
	const k = BOX / SVG_SIZE;
	const [ox, oy] = [ink.middleX * k, ink.middleY * k];
	const side = (z, extra) => `<img src="${pathToFileURL(svg).href}" style="position:absolute;left:0;top:0;width:${BOX}px;height:${BOX}px;transform-origin:${ox}px ${oy}px;${extra}transform:translateZ(${z}px)`;
	const slices = Array.from({ length: SLICES }, (_, i) => side(-THICK / 2 + THICK * (i + 1) / (SLICES + 1), 'filter:brightness(0) invert(.3) sepia(1) saturate(7);') + '">').join('');
	const back = side(-THICK / 2, '') + '">';
	const front = side(THICK / 2, '') + '">';

	return `<!doctype html><meta charset="utf-8"><body style="margin:0;background:transparent;overflow:hidden">` +
		`<div style="position:absolute;left:0;top:0;width:${SIZE}px;height:${SIZE}px;perspective:${PERSPECTIVE}px;perspective-origin:${SIZE / 2}px ${SIZE / 2}px">` +
		`<div id="card" style="position:absolute;left:${SIZE / 2 - ox}px;top:${SIZE / 2 - oy}px;width:${BOX}px;height:${BOX}px;transform-style:preserve-3d;transform-origin:${ox}px ${oy}px">${slices}${back}${front}</div></div>`;
};

const spin = async (variant) => {
	const svg = logoSvg(variant);
	const ink = inkOf(svg);
	const file = path.join(work, `${variant}.html`);
	const chrome = await startChrome();
	const pictures = [];

	fs.writeFileSync(file, page(svg, ink));

	try {
		await chrome.send('Page.enable');
		await chrome.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
		await chrome.send('Emulation.setDeviceMetricsOverride', { width: SIZE, height: SIZE, deviceScaleFactor: 1, mobile: false });
		await chrome.send('Page.navigate', { url: pathToFileURL(file).href });
		await chrome.send('Runtime.evaluate', { expression: 'Promise.all(Array.from(document.images).map(function (i) { return i.decode(); }))', awaitPromise: true });

		for (let n = 0; n < FRAMES; n++) {
			await chrome.send('Runtime.evaluate', { expression: `document.getElementById('card').style.transform = 'rotateY(${360 * n / FRAMES}deg)'; new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(r); }); })`, awaitPromise: true });

			const shot = await chrome.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
			const png = path.join(work, 'frame.png');

			fs.writeFileSync(png, Buffer.from(shot.data, 'base64'));

			const picture = readPng(png);

			if (picture.width !== SIZE || picture.height !== SIZE) {
				throw new Error(`a frame of ${picture.width}x${picture.height} px, ${SIZE}x${SIZE} wanted`);
			}

			pictures.push({ width: picture.width, height: picture.height, pixels: picture.pixels });
		}
	} finally {
		chrome.close();
	}

	return pictures;
};

fs.mkdirSync(out, { recursive: true });

try {
	for (const variant of VARIANTS) {
		const name = variant === 'xmas' ? 'emupedia-logo-xmas-360-transparent.gif' : 'emupedia-logo-360-transparent.gif';
		const { file, palette } = writeGif(await spin(variant), { delay: DELAY });

		fs.writeFileSync(path.join(out, name), file);
		console.log('written', path.join(out, name), (file.length / 1024).toFixed(0) + ' KB,', FRAMES, 'frames,', palette.length, 'colours');
	}
} finally {
	fs.rmSync(work, { recursive: true, force: true });
}
