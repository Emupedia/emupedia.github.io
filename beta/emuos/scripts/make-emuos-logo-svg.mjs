// Makes the vector version of the 2025 Emupedia logo with vectorcraft-cli (C:\Program Files\VectorCraft), the file that the page names as its image/svg+xml icon and that the
// README shows:
//   assets/images/logos/emupedia/emupedia-logo.svg
// The 2025 logo exists as a picture only (assets/images/logos/emupedia/emupeda-2025-logo-v2-optimized.png, 1024 px), so VectorCraft traces it: a new 1024 px document, the
// picture placed on it, Image Trace in colour with gradients, then the anchors that the shapes can do without are taken away, and the document is exported as a minified SVG
// with one decimal. The framing is the picture's (viewBox 0 0 1024 1024, transparent, the ink 91 percent of the width).
// The settings were found by trying them (the mean distance from the picture over white, in 255, and the size): "abutting" gave 1.4 at 178 KB and thin gaps between shapes where
// the simplified edges of neighbours drifted apart, "overlapping" (each shape runs under its neighbour) gives 1.3 at 110 KB with no gaps; 12 colours were 72 KB and 1.5, with the
// shading of the balls in coarse steps. Simplifying with tolerance 60 cost 0.1 and a fifth of the size.
// Run: node scripts/make-emuos-logo-svg.mjs [out.svg]   (without an argument the file in the repository is replaced)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CLI = 'C:/Program Files/VectorCraft/vectorcraft-cli.exe';
const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOGO = path.join(emuos, 'assets/images/logos/emupedia/emupeda-2025-logo-v2-optimized.png');
const OUT = path.resolve(process.argv[2] || path.join(emuos, 'assets/images/logos/emupedia/emupedia-logo.svg'));
const trace = { mode: 'color', palette: 'automatic', colors: 20, colorDetail: 60, paths: 50, corners: 60, noise: 12, method: 'overlapping', gradients: true };
const steps = [
	['file.new', { width: 1024, height: 1024, units: 'Pixels', name: 'emupedia-logo' }],
	// not linked: the picture is only the source of the trace, and its pixels are dropped by the expand
	['file.place', { path: LOGO, link: false }],
	['imageTrace.makeAndExpand', { preset: 'High Fidelity Photo', params: trace }],
	['select.all', {}],
	['addon.cleanup.simplify', { tolerance: 60, protectCorners: true }],
	['document.export', { path: OUT, format: 'svg', svg: { decimals: 1, minify: true, objectIds: 'minimal', metadata: false, preserveEditing: false } }]
];
const args = ['run'];

for (const [command, params] of steps) {
	args.push('--cmd', command, '--params', JSON.stringify(params));
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });

const output = execFileSync(CLI, args, { encoding: 'utf8' }).split('\n').filter(Boolean).map((line) => JSON.parse(line));
const traced = output.find((line) => line.command === 'imageTrace.makeAndExpand').result;

if (traced.warnings.length) {
	console.warn('warnings of the trace:', traced.warnings.join('; '));
}

console.log('traced', traced.paths, 'paths with', traced.anchors, 'anchors in', traced.colors, 'colors');
console.log('written', OUT, (fs.statSync(OUT).size / 1024).toFixed(0) + ' KB');
