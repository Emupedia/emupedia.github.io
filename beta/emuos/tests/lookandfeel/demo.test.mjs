import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// The demo catalog (demo-desktop.json, which serve.mjs shows by hand) follows the Windows themes with period-correct Flash looks. The page only shows what resolve says (display.ui.test.mjs
// checks that it does), so this asks resolve, with no page.
const here = path.dirname(fileURLToPath(import.meta.url));
const LookAndFeel = createRequire(import.meta.url)('../../assets/js/lookandfeel.js');
const demo = JSON.parse(fs.readFileSync(path.join(here, 'demo-desktop.json'), 'utf8'));
const find = (list, name) => { for (const entry of list) { const hit = entry.name === name ? entry : entry.items && find(entry.items, name); if (hit) { return hit; } } return null; };
const animate = find(demo.icons, 'AniCraft');
const look = (theme) => LookAndFeel.resolve(animate, { enabled: true, looks: {}, choice: undefined, themeYear: demo.lookandfeelThemes[theme] });

test('Windows 95 (1995): FutureSplash did not exist yet, so AniCraft wears its first look, FutureSplash Animator', () => {
	const ani = look('windows-95');

	assert.equal(ani.name, 'FutureSplash Animator');
	assert.ok(ani.icon.endsWith('demo/icons/animate/1996'), ani.icon);
});

test('Windows 98 (1998) and ME (2000): Macromedia Flash, with the FutureSplash look inherited until the Flash 2 to 5 icon exists', () => {
	for (const theme of ['windows-98', 'windows-me']) {
		const ani = look(theme);

		assert.equal(ani.name, 'Macromedia Flash', theme);
		assert.ok(ani.icon.endsWith('demo/icons/animate/1996'), theme + ' ' + ani.icon);
	}
});
