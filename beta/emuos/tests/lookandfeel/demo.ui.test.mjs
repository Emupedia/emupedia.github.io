import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

const find = (icons, name) => icons.find((icon) => icon.name === name);

test('the demo catalog follows the Windows themes with period-correct Flash looks', async (t) => {
	const page = await startPage({ catalog: 'demo', storage: { theme: 'windows-95', lookandfeel: true } });

	t.after(() => page.close());

	await t.test('Windows 95 (1995): FutureSplash did not exist yet, so AniCraft wears its first look, FutureSplash Animator', async () => {
		const ani = find(await page.desktopIcons(), 'AniCraft');

		assert.equal(ani.label, 'FutureSplash Animator');
		assert.ok(ani.iconUrl.endsWith('demo/icons/animate/1996.ico'), ani.iconUrl);
	});

	await t.test('Windows 98 (1998) and ME (2000): Macromedia Flash, with the FutureSplash look inherited until the Flash 2 to 5 icon exists', async () => {
		for (const theme of ['windows-98', 'windows-me']) {
			await page.reload({ theme, lookandfeel: true });

			const ani = find(await page.desktopIcons(), 'AniCraft');

			assert.equal(ani.label, 'Macromedia Flash', theme);
			assert.ok(ani.iconUrl.endsWith('demo/icons/animate/1996.ico'), theme + ' ' + ani.iconUrl);
		}
	});
});
