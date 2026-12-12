// Writes the "iconFormats" list of the catalog: for every icon in the catalog's icon folders (see folders in iconformats.js) whose best file is not an .ico
// (the order is svg, ico, png), the format the page has to ask for. Run it after adding or removing an icon file:
//   node beta/emuos/scripts/icon-formats.mjs          rewrites assets/data/desktop.json when the list changed
//   node beta/emuos/scripts/icon-formats.mjs --check  changes nothing, prints what is out of date and exits 1
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const Icons = createRequire(import.meta.url)('../assets/js/iconformats.js');
const catalogFile = path.join(emuos, 'assets/data/desktop.json');
const files = [];

const walk = (dir) => {
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		if (entry.isDirectory()) {
			walk(path.join(dir, entry.name));
		} else {
			files.push(path.relative(emuos, path.join(dir, entry.name)).split(path.sep).join('/'));
		}
	}
};

Icons.folders.forEach((folder) => walk(path.join(emuos, folder)));

const wanted = Icons.manifest(files);
const text = fs.readFileSync(catalogFile, 'utf8');
const current = JSON.parse(text).iconFormats || {};
const keys = Object.keys(wanted);
const block = keys.length ? '\t"iconFormats": {\n' + keys.map((key) => '\t\t' + JSON.stringify(key) + ': ' + JSON.stringify(wanted[key])).join(',\n') + '\n\t},\n' : '\t"iconFormats": {},\n';

if (JSON.stringify(current) === JSON.stringify(wanted)) {
	console.log('iconFormats is up to date (' + keys.length + ' icons that are not .ico)');
} else if (process.argv.includes('--check')) {
	const added = keys.filter((key) => current[key] !== wanted[key]);
	const removed = Object.keys(current).filter((key) => !(key in wanted));

	console.log('iconFormats is out of date. To add or change: ' + (added.join(', ') || 'none') + '. To remove: ' + (removed.join(', ') || 'none') + '.');
	process.exitCode = 1;
} else {
	const existing = /^\t"iconFormats": (?:\{\},|\{\n(?:\t\t.*\n)*?\t\},)\n/m;
	const before = /^\t"icons": \[/m;

	if (existing.test(text)) {
		fs.writeFileSync(catalogFile, text.replace(existing, () => block));
	} else if (before.test(text)) {
		fs.writeFileSync(catalogFile, text.replace(before, (found) => block + found));
	} else {
		throw new Error('the catalog has no "icons" list to put iconFormats before');
	}

	console.log('iconFormats written (' + keys.length + ' icons that are not .ico)');
}
