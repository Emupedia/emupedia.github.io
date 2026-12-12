import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

test('Look and feel module and fixture catalog', async (t) => {
	const page = await startPage({ storage: { theme: 'windows-98' } });

	t.after(() => page.close());

	await t.test('lookandfeel module is loaded and the page has no errors', async () => {
		assert.equal(await page.eval("typeof requirejs('lookandfeel').hasAny"), 'function');
		assert.deepEqual(page.errors, []);
	});

	await t.test('with Look and feel off every entry shows its real name and icon', async () => {
		const icons = await page.desktopIcons();
		const labels = icons.map((icon) => icon.label);

		for (const name of ['WordCraft', 'AniCraft', 'SingleApp', 'Plain App', 'Fixture Folder']) {
			assert.ok(labels.includes(name), name + ' is on the desktop: ' + labels.join(', '));
		}

		assert.ok(icons.find((icon) => icon.name === 'WordCraft').iconUrl.endsWith('icons/desktop/joystick.ico'));
	});
});
