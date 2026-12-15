import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

const freePort = () => new Promise((resolve) => {
	const probe = net.createServer().listen(0, '127.0.0.1', () => {
		const { port } = probe.address();

		probe.close(() => resolve(port));
	});
});

// starts serve.mjs on a free port (the real catalog), waits until it says it serves, and hands over a get(pathname) that does not follow redirects
const withServer = async (body) => {
	const port = await freePort();
	const server = spawn(process.execPath, [path.join(here, 'serve.mjs'), String(port), 'real'], { stdio: ['ignore', 'pipe', 'inherit'] });

	try {
		await new Promise((resolve, reject) => {
			server.once('error', reject);
			server.once('exit', (code) => reject(new Error('serve.mjs stopped with ' + code)));
			server.stdout.on('data', (chunk) => String(chunk).includes('serving') && resolve());
		});

		await body((pathname) => fetch(`http://127.0.0.1:${port}${pathname}`, { redirect: 'manual' }));
	} finally {
		server.kill();
	}
};

// serve.mjs is the server the Look and feel mode is tried with by hand (and by the browser pane): its address for the page is a folder, like on the real site, where
// /beta/emuos is answered with a redirect to /beta/emuos/ and that with index.html. Serving index.html at /beta/emuos itself (as it did) makes the page resolve its
// stylesheets and scripts against /beta/, and every one of them is a 404: a white page.
test('serve.mjs sends a folder without a slash to the folder with a slash, and serves index.html there', () => withServer(async (get) => {
	const bare = await get('/beta/emuos');

	assert.equal(bare.status, 301, '/beta/emuos is redirected');
	assert.equal(new URL(bare.headers.get('location'), 'http://x').pathname, '/beta/emuos/', '... to the folder with a slash');

	const withQuery = await get('/beta/emuos?x=1');

	assert.equal(new URL(withQuery.headers.get('location'), 'http://x').search, '?x=1', 'the query string stays');

	for (const pathname of ['/beta/emuos/', '/beta/emuos/index.html']) {
		const page = await get(pathname);

		assert.equal(page.status, 200, pathname);
		assert.match(await page.text(), /<title>EmuOS/, pathname + ' is the page of EmuOS');
	}

	assert.equal((await get('/beta/emuos/assets/js/defines.js')).status, 200, 'a file in the folder');
	assert.equal((await get('/beta/emuos/no-such-folder')).status, 404, 'a path that is not there is still a 404');
}));

// The browser pane opens a server at its address with nothing after it, and the repository's own root page is the Jekyll posts template (raw {% for %} tags): not EmuOS.
// This server exists to try EmuOS, so its root goes there.
test('serve.mjs sends its root address to EmuOS', () => withServer(async (get) => {
	for (const pathname of ['/', '/index.html']) {
		const root = await get(pathname);

		assert.equal(root.status, 301, pathname + ' is redirected');
		assert.equal(new URL(root.headers.get('location'), 'http://x').pathname, '/beta/emuos/', pathname + ' goes to EmuOS');
	}

	const withQuery = await get('/?x=1');

	assert.equal(new URL(withQuery.headers.get('location'), 'http://x').search, '?x=1', 'the query string stays');
	assert.equal((await get('/favicon.ico')).status, 200, 'the other files of the repository are still served');
}));
