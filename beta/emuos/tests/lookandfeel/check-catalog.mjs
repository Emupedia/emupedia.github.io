// Checks a catalog for Look and feel problems. Usage: node beta/emuos/tests/lookandfeel/check-catalog.mjs [catalog.json]
// Defaults to beta/emuos/assets/data/desktop.json. Prints every problem and exits 1, or prints OK and exits 0.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LookAndFeel = createRequire(import.meta.url)('../../assets/js/lookandfeel.js');
const Featured = createRequire(import.meta.url)('../../assets/js/featured.js');
const file = process.argv[2] || path.join(emuos, 'assets/data/desktop.json');
const catalog = JSON.parse(fs.readFileSync(file, 'utf8'));
const problems = [
	...LookAndFeel.validate(catalog, { iconExists: (iconFile) => fs.existsSync(path.join(emuos, iconFile)) }),
	...Featured.validate(catalog)
];

if (problems.length) {
	console.log(problems.join('\n'));
	process.exitCode = 1;
} else {
	console.log('OK: no Look and feel problems');
}
