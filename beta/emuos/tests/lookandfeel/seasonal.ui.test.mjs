import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from './harness.mjs';

// Which effects a day has (the calendar, Easter, what is saved) is arithmetic and is checked day by day in seasons.test.mjs without a page. These tests check
// that the page asks that rule and shows what it says: on a day of the calendar, for a saved choice, and for a choice from the menu.
const LABELS = ['Automatic', 'Off', 'Valentine\'s Day', 'April Fools\' Day', 'Easter', 'Halloween', 'Christmas', 'New Year'];
const NONE = { classes: [], snow: 0, xmasCountdown: 0, newyearCountdown: 0, fireworks: 0, popups: 0 };

// what the seasonal effects have put on the page
const effects = (page) => page.eval(`({
	classes: ['emuos-valentines', 'emuos-april1st', 'emuos-easter', 'emuos-halloween'].filter(function (name) { return $('html').hasClass(name); }),
	snow: $('.xmas-snow').length,
	xmasCountdown: $('.xmas-countdown').length,
	newyearCountdown: $('.newyear-countdown').length,
	fireworks: $('.fireworks-container').length,
	popups: $('.iframe[data-lookandfeel-key="april1st"]').length
})`);
const withEffects = (changes) => ({ ...NONE, ...changes });
const pick = async (page, label) => {
	await page.openDesktopMenu();
	await page.chooseMenu('Themes', 'Seasonal Effects', label);
};
const hasXmasPack = async (page) => (await page.desktopIcons()).some((icon) => icon.name === 'Xmas Pack');
const onDay = async (page, iso, storage = {}) => {
	// EmuOS does not finish starting without a theme in the saved state
	storage = { theme: 'windows-98', ...storage };
	await page.setDate(iso);
	await page.reload(storage);
};

test('Seasonal effects: Automatic follows the calendar, Off and the seasons override it', async (t) => {
	const page = await startPage();

	t.after(() => page.close());

	await t.test('an ordinary day has no effects, and Seasonal Effects lists the choices with Automatic ticked', async () => {
		assert.deepEqual(await effects(page), NONE);
		assert.equal(await hasXmasPack(page), false);

		await page.openDesktopMenu();
		assert.deepEqual(await page.submenu('Themes', 'Seasonal Effects'), LABELS);
		assert.deepEqual(await page.checked('Themes', 'Seasonal Effects'), ['Automatic']);
	});

	await t.test('Automatic shows what the calendar says: a day in December has snow, the countdown and the Christmas icon', async () => {
		await onDay(page, '2026-12-24T12:00:00Z');
		assert.deepEqual(await effects(page), withEffects({ snow: 1, xmasCountdown: 1 }));
		assert.equal(await hasXmasPack(page), true, 'the Christmas icon is on the desktop in December');
	});

	await t.test('Off shows nothing, not even the Christmas icon, on a day that has effects', async () => {
		await onDay(page, '2026-12-31T12:00:00Z', { season: 'off' });
		assert.deepEqual(await effects(page), NONE);
		assert.equal(await hasXmasPack(page), false);

		await page.openDesktopMenu();
		assert.deepEqual(await page.checked('Themes', 'Seasonal Effects'), ['Off']);
	});

	await t.test('a saved season is shown on any day, and an unknown one is ignored', async () => {
		await onDay(page, '2026-06-15T12:00:00Z', { season: 'halloween' });
		assert.deepEqual(await effects(page), withEffects({ classes: ['emuos-halloween'] }));

		await page.openDesktopMenu();
		assert.deepEqual(await page.checked('Themes', 'Seasonal Effects'), ['Halloween']);

		await page.reload({ theme: 'windows-98', season: 'bogus' });
		assert.deepEqual(await effects(page), NONE);
		await page.openDesktopMenu();
		assert.deepEqual(await page.checked('Themes', 'Seasonal Effects'), ['Automatic']);
	});

	await t.test('choosing a season takes effect at once and replaces the one before it', async () => {
		const before = page.errors.length;

		await onDay(page, '2026-06-15T12:00:00Z');

		await pick(page, 'Christmas');
		assert.deepEqual(await effects(page), withEffects({ snow: 1, xmasCountdown: 1 }));
		assert.equal((await page.storage()).season, 'christmas');
		assert.equal(await hasXmasPack(page), true);

		const days = Number(await page.eval("$('.xmas-countdown .countdown').text()"));

		assert.ok(days >= 190 && days <= 196, 'days until the next 25 December: ' + days);
		assert.equal(await page.eval("$('.xmas-countdown .message').text()"), 'Days \'til Xmas');

		await pick(page, 'New Year');
		assert.deepEqual(await effects(page), withEffects({ newyearCountdown: 1, fireworks: 1 }));
		assert.equal(await hasXmasPack(page), true);
		await page.waitFor("/^[1-9]\\d*$/.test($('#days').text())", 5000);

		for (const [label, cls] of [['Easter', 'emuos-easter'], ['Halloween', 'emuos-halloween'], ['Valentine\'s Day', 'emuos-valentines']]) {
			await pick(page, label);
			assert.deepEqual(await effects(page), withEffects({ classes: [cls] }), label);
			assert.equal(await hasXmasPack(page), false, label);
		}

		// the New Year clock stopped: an element with its id is left alone for longer than the clock's one second beat
		await page.run("$('body').append('<div id=\"days\">probe</div>')");
		await page.sleep(1100);
		assert.equal(await page.eval("$('#days').text()"), 'probe', 'the New Year clock is still running');
		await page.run("$('#days').remove()");

		assert.deepEqual(page.errors.slice(before), []);
	});

	await t.test('April Fools opens the popup each time it is chosen, and leaving it closes the popup', async () => {
		// a popup that is still loading takes the focus when it is done, and that closes a menu that is open at that moment
		const popupLoaded = "(function () { var f = $('.iframe[data-lookandfeel-key=\"april1st\"]').find('iframe').addBack('iframe').get(0); try { return !!f && f.contentDocument.readyState === 'complete'; } catch (e) { return false; } }())";

		await pick(page, 'April Fools\' Day');
		await page.waitFor("$('.iframe[data-lookandfeel-key=\"april1st\"]').length === 1");
		await page.waitFor(popupLoaded);
		assert.deepEqual(await effects(page), withEffects({ classes: ['emuos-april1st'], popups: 1 }));

		await pick(page, 'April Fools\' Day');
		await page.waitFor("$('.iframe[data-lookandfeel-key=\"april1st\"]').length === 1");
		await page.waitFor(popupLoaded);
		assert.deepEqual(await effects(page), withEffects({ classes: ['emuos-april1st'], popups: 1 }), 'chosen again: one popup, not two');

		await pick(page, 'Easter');
		assert.deepEqual(await effects(page), withEffects({ classes: ['emuos-easter'] }));
	});

	await t.test('Off and Automatic from the menu: Off clears everything, Automatic forgets the choice', async () => {
		await pick(page, 'Christmas');
		await pick(page, 'Off');
		assert.deepEqual(await effects(page), NONE);
		assert.equal((await page.storage()).season, 'off');
		assert.equal(await hasXmasPack(page), false);

		await pick(page, 'Automatic');
		assert.deepEqual(await effects(page), NONE);
		assert.equal((await page.storage()).season, undefined);
	});
});

// The Christmas logo (Seasons.logo in seasons.js has the rule, seasons.test.mjs checks it day by day): the html element has emuos-xmas-logo, which the style sheets turn into the
// Christmas pictures (art.ui.test.mjs), and the icons of the page head are the Christmas ones. Here: the page asks the rule on a day of the calendar, for a saved choice and for a
// choice from the menu, and a change from the menu takes effect at once.
test('the Christmas logo follows the calendar and the Seasonal Effects menu', async (t) => {
	const page = await startPage();
	const STANDARD = { xmas: false, ico: 'favicon.ico', svg: 'assets/images/logos/emupedia/emupedia-logo.svg' };
	const CHRISTMAS = { xmas: true, ico: 'favicon-xmas.ico', svg: 'assets/images/logos/emupedia/emupedia-logo-xmas.svg' };
	const logo = () => page.eval(`({
		xmas: $('html').hasClass('emuos-xmas-logo'),
		ico: $('link[rel="icon"][type="image/x-icon"]').attr('href'),
		svg: $('link[rel="icon"][type="image/svg+xml"]').attr('href')
	})`);

	t.after(() => page.close());

	await t.test('Automatic: the Christmas logo from 20 December (19 in a leap year) to 31 December, the standard one before and from 1 January', async () => {
		for (const [iso, expected] of [['2026-06-15T12:00:00Z', STANDARD], ['2026-12-19T12:00:00Z', STANDARD], ['2026-12-20T12:00:00Z', CHRISTMAS], ['2026-12-31T12:00:00Z', CHRISTMAS], ['2027-01-01T12:00:00Z', STANDARD], ['2028-12-18T12:00:00Z', STANDARD], ['2028-12-19T12:00:00Z', CHRISTMAS]]) {
			await onDay(page, iso);
			assert.deepEqual(await logo(), expected, iso);
		}
	});

	await t.test('a saved choice decides: Christmas on any day, Off and the other seasons the standard logo even at Christmas', async () => {
		await onDay(page, '2026-06-15T12:00:00Z', { season: 'christmas' });
		assert.deepEqual(await logo(), CHRISTMAS, 'Christmas in June');

		for (const season of ['off', 'newyear', 'halloween']) {
			await onDay(page, '2026-12-25T12:00:00Z', { season });
			assert.deepEqual(await logo(), STANDARD, season + ' on Christmas Day');
		}
	});

	await t.test('choosing a season from the menu changes the logo at once, and Automatic goes back to the date', async () => {
		await onDay(page, '2026-12-25T12:00:00Z');
		assert.deepEqual(await logo(), CHRISTMAS, 'Christmas Day');

		await pick(page, 'Off');
		assert.deepEqual(await logo(), STANDARD, 'Off');

		await pick(page, 'Christmas');
		assert.deepEqual(await logo(), CHRISTMAS, 'Christmas');

		await pick(page, 'New Year');
		assert.deepEqual(await logo(), STANDARD, 'New Year has the standard logo');

		await pick(page, 'Automatic');
		assert.deepEqual(await logo(), CHRISTMAS, 'Automatic on Christmas Day');

		await onDay(page, '2026-06-15T12:00:00Z');
		await pick(page, 'Christmas');
		assert.deepEqual(await logo(), CHRISTMAS, 'Christmas in June');
		await pick(page, 'Automatic');
		assert.deepEqual(await logo(), STANDARD, 'Automatic in June');
	});
});
