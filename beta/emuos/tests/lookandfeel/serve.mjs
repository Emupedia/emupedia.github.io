// A local server for trying Look and feel mode by hand.
// node beta/emuos/tests/lookandfeel/serve.mjs [port] [fixture|demo|real]
//   fixture (default): serves the repository with the Look and feel fixture catalog (WordCraft, AniCraft, SingleApp, Plain App, Fixture Folder)
//   demo: the same shape with real Word and Flash/Animate icons from Wikimedia Commons (see demo/SOURCES.md)
//   icons: apps with an svg icon, a png-only icon and an ico icon, for the icon format tests
//   start: folders that are listed in the Start menu, for the Start menu tests
//   big: one folder with 24 programs in the Start menu, for the tests of menus that must fit the screen
//   real: serves the repository with the real catalog
// Then open http://127.0.0.1:<port>/beta/emuos/index.html (or /beta/emuos/, and /beta/emuos and the bare address / are sent there)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../../..');
const port = Number(process.argv[2] || 8360);
const mode = process.argv[3] || 'fixture';
const catalogs = { fixture: path.join(here, 'fixture-desktop.json'), demo: path.join(here, 'demo-desktop.json'), icons: path.join(here, 'icons-desktop.json'), start: path.join(here, 'start-desktop.json'), big: path.join(here, 'big-desktop.json') };
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json' };

http.createServer((req, res) => {
	const url = new URL(req.url, 'http://x');

	// the repository's own root page is the Jekyll posts template, not EmuOS; the browser pane opens a server at its bare address, so that goes to EmuOS
	if (url.pathname === '/' || url.pathname === '/index.html') {
		res.writeHead(301, { Location: '/beta/emuos/' + url.search });
		res.end();
		return;
	}

	let file = path.join(root, decodeURIComponent(url.pathname));

	if (url.pathname === '/beta/emuos/assets/data/desktop.json' && catalogs[mode]) {
		file = catalogs[mode];
	}

	if (!file.startsWith(root)) {
		res.writeHead(403);
		res.end();
		return;
	}

	if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
		// a folder without the slash goes to the folder with it, as the real site does: the page's relative paths (assets/...) need the slash to resolve inside the folder
		if (!url.pathname.endsWith('/')) {
			res.writeHead(301, { Location: url.pathname + '/' + url.search });
			res.end();
			return;
		}

		file = path.join(file, 'index.html');
	}

	if (!fs.existsSync(file)) {
		res.writeHead(404);
		res.end('not found');
		return;
	}

	res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
	res.end(fs.readFileSync(file));
}).listen(port, '127.0.0.1', () => console.log(`serving the ${mode} catalog: http://127.0.0.1:${port}/beta/emuos/index.html  (Ctrl+C to stop)`));
