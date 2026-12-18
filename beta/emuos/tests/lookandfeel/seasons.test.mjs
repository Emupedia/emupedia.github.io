import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

// The seasonal effects: which effects a day has when the calendar decides (Automatic), and which when the user chose a season or Off. Pure rules, so they are
// checked here without a page, for many more days than a page could be started for. seasonal.ui.test.mjs checks that the page shows what these rules say.
const Seasons = createRequire(import.meta.url)('../../assets/js/seasons.js');

const NONE = { classes: [], popup: false, snow: false, xmasCountdown: false, newyearCountdown: false, fireworks: false, icons: false };
const AUTO = { ...NONE, icons: null };
const on = (year, month, day) => Seasons.effects(undefined, { year, month, day });

test('the seasons are listed in the order of the menu, with the titles it shows', () => {
	assert.deepEqual(Seasons.list.map((season) => season.key), ['valentines', 'april1st', 'easter', 'halloween', 'christmas', 'newyear']);
	assert.deepEqual(Seasons.list.map((season) => season.title), ['Valentine\'s Day', 'April Fools\' Day', 'Easter', 'Halloween', 'Christmas', 'New Year']);
});

test('what is saved: Off and the keys of the seasons count, anything else means Automatic', () => {
	assert.equal(Seasons.setting('off'), 'off');

	for (const season of Seasons.list) {
		assert.equal(Seasons.setting(season.key), season.key);
	}

	for (const value of [undefined, null, '', 'bogus', 'Off', 'OFF', 'Halloween', 'auto', 'constructor', '__proto__', 'toString', 0, 1, true, {}, ['off']]) {
		assert.equal(Seasons.setting(value), undefined, String(value));
	}
});

test('a chosen season shows on any day, with the same effects everywhere', () => {
	const days = [{ year: 2026, month: 6, day: 15 }, { year: 2026, month: 12, day: 31 }, { year: 2027, month: 2, day: 29 }, null];
	const expected = {
		valentines: { ...NONE, classes: ['emuos-valentines'] },
		april1st: { ...NONE, classes: ['emuos-april1st'], popup: true },
		easter: { ...NONE, classes: ['emuos-easter'] },
		halloween: { ...NONE, classes: ['emuos-halloween'] },
		christmas: { ...NONE, snow: true, xmasCountdown: true, icons: true },
		newyear: { ...NONE, newyearCountdown: true, fireworks: true, icons: true },
		off: NONE
	};

	for (const [setting, effects] of Object.entries(expected)) {
		for (const day of days) {
			assert.deepEqual(Seasons.effects(setting, day), effects, setting + ' on ' + JSON.stringify(day));
		}
	}
});

test('Automatic: an ordinary day has no effect, and the Christmas icons are left to the calendar (null)', () => {
	for (const [year, month, day] of [[2026, 6, 15], [2026, 1, 1], [2026, 3, 3], [2026, 11, 20], [2026, 8, 31]]) {
		assert.deepEqual(on(year, month, day), AUTO, `${year}-${month}-${day}`);
	}
});

test('Automatic without a clock shows nothing', () => {
	assert.deepEqual(Seasons.effects(undefined, null), AUTO);
});

test('Automatic: Valentine\'s Day is the 14th of February only', () => {
	assert.deepEqual(on(2026, 2, 14), { ...AUTO, classes: ['emuos-valentines'] });
	assert.deepEqual(on(2026, 2, 13), AUTO);
	assert.deepEqual(on(2026, 2, 15), AUTO);
	assert.deepEqual(on(2026, 3, 14), AUTO);
});

test('Automatic: April Fools\' Day is the 1st of April only, and it opens the popup', () => {
	assert.deepEqual(on(2026, 4, 1), { ...AUTO, classes: ['emuos-april1st'], popup: true });
	assert.deepEqual(on(2026, 3, 31), AUTO);
	assert.deepEqual(on(2026, 4, 2), AUTO);
	assert.deepEqual(on(2026, 5, 1), AUTO);
});

test('Automatic: Halloween is the 29th to the 31st of October', () => {
	for (const day of [29, 30, 31]) {
		assert.deepEqual(on(2026, 10, day), { ...AUTO, classes: ['emuos-halloween'] }, 'October ' + day);
	}

	assert.deepEqual(on(2026, 10, 28), AUTO);
	assert.deepEqual(on(2026, 11, 1), AUTO);
	assert.deepEqual(on(2026, 9, 30), AUTO);
});

test('Automatic: it snows all December, the Christmas countdown runs 23 to 25, the New Year one from the 26th, fireworks on the 31st', () => {
	const december = (day) => on(2026, 12, day);

	for (let day = 1; day <= 22; day++) {
		assert.deepEqual(december(day), { ...AUTO, snow: true }, 'December ' + day);
	}

	for (const day of [23, 24, 25]) {
		assert.deepEqual(december(day), { ...AUTO, snow: true, xmasCountdown: true }, 'December ' + day);
	}

	for (const day of [26, 27, 28, 29, 30]) {
		assert.deepEqual(december(day), { ...AUTO, snow: true, newyearCountdown: true }, 'December ' + day);
	}

	assert.deepEqual(december(31), { ...AUTO, snow: true, newyearCountdown: true, fireworks: true });
	assert.deepEqual(on(2026, 11, 30), AUTO, 'no snow in November');
	assert.deepEqual(on(2027, 1, 1), AUTO, 'nothing on the 1st of January');
});

// The logo: the Christmas logo (emupedia-logo-xmas.svg and the pictures made with it) from the 354th day of the year, which is the 20th of December in a common year and the
// 19th in a leap year, to the 31st; the standard logo from the 1st of January. A season chosen from the menu decides on its own: Christmas shows the Christmas logo, any other
// choice (and Off) the standard one.
const dayOfYear = (year, month, day) => Math.round((Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 1)) / 86400000) + 1;
const logoOn = (year, month, day) => Seasons.logo(undefined, { year, month, day });

test('the logo, Automatic: the Christmas logo from the 354th day of the year (20 December, 19 December in a leap year) to the 31st, the standard one from 1 January', () => {
	const common = [2023, 2025, 2026, 2027, 2100, 2200];
	const leap = [2024, 2028, 2000, 2400, 2096];

	for (const year of [...common, ...leap]) {
		const first = leap.includes(year) ? 19 : 20;

		assert.equal(dayOfYear(year, 12, first), 354, year + ': the first day of the Christmas logo is the 354th day of the year');

		for (let day = 1; day < first; day++) {
			assert.equal(logoOn(year, 12, day), 'standard', year + ' December ' + day);
		}

		for (let day = first; day <= 31; day++) {
			assert.equal(logoOn(year, 12, day), 'xmas', year + ' December ' + day);
		}

		assert.equal(logoOn(year + 1, 1, 1), 'standard', year + ' reverts on 1 January');
	}
});

test('the logo, Automatic: the standard logo on every other day of the year, and without a clock', () => {
	for (const [year, month, day] of [[2026, 1, 1], [2026, 1, 31], [2026, 6, 15], [2026, 11, 30], [2026, 12, 19], [2024, 12, 18], [2026, 10, 31], [2026, 2, 14]]) {
		assert.equal(logoOn(year, month, day), 'standard', year + '-' + month + '-' + day);
	}

	assert.equal(Seasons.logo(undefined, null), 'standard');
});

test('the logo, chosen from the menu: Christmas shows the Christmas logo on any day, every other choice (and Off) the standard one, even on Christmas Day', () => {
	for (const day of [{ year: 2026, month: 6, day: 15 }, { year: 2026, month: 12, day: 25 }, { year: 2024, month: 12, day: 19 }, { year: 2027, month: 1, day: 1 }, null]) {
		assert.equal(Seasons.logo('christmas', day), 'xmas', 'Christmas on ' + JSON.stringify(day));

		for (const chosen of ['valentines', 'april1st', 'easter', 'halloween', 'newyear', 'off']) {
			assert.equal(Seasons.logo(chosen, day), 'standard', chosen + ' on ' + JSON.stringify(day));
		}
	}
});

// Western (Gregorian) and Orthodox Easter Sunday, from the published tables
const WESTERN = { 2019: [4, 21], 2020: [4, 12], 2021: [4, 4], 2022: [4, 17], 2023: [4, 9], 2024: [3, 31], 2025: [4, 20], 2026: [4, 5], 2027: [3, 28], 2028: [4, 16], 2029: [4, 1], 2030: [4, 21], 2031: [4, 13], 2032: [3, 28] };
const ORTHODOX = { 2019: [4, 28], 2020: [4, 19], 2021: [5, 2], 2022: [4, 24], 2023: [4, 16], 2024: [5, 5], 2025: [4, 20], 2026: [4, 12], 2027: [5, 2], 2028: [4, 16], 2029: [4, 8], 2030: [4, 28], 2031: [4, 13], 2032: [5, 2] };
test('Easter: the Orthodox Easter is right in every year of the table', () => {
	for (const [year, dates] of Object.entries(ORTHODOX)) {
		const found = Seasons.easter(year);

		assert.deepEqual([found.orthodox.month, found.orthodox.day], dates, year);
	}
});

// Found when these rules were first checked for more than one year: the Western (Gregorian) formula of the old getEaster was wrong in most years (2024 gave
// no date at all). The table has 2019 to 2032, and a formula that is right for these has to be right for the whole Gregorian calendar, so a long run of years is
// compared with a second, independent method as well.
test('Easter: the Western Easter is right in every year of the table', () => {
	for (const [year, dates] of Object.entries(WESTERN)) {
		const found = Seasons.easter(year);

		assert.deepEqual([found.gregorian.month, found.gregorian.day], dates, year);
	}
});

test('Automatic: Easter is both Easter Sundays, and no other day', () => {
	assert.deepEqual(on(2026, 4, 5), { ...AUTO, classes: ['emuos-easter'] }, 'Western 2026');
	assert.deepEqual(on(2026, 4, 12), { ...AUTO, classes: ['emuos-easter'] }, 'Orthodox 2026');
	assert.deepEqual(on(2026, 4, 4), AUTO);
	assert.deepEqual(on(2026, 4, 6), AUTO);
	assert.deepEqual(on(2027, 5, 2), { ...AUTO, classes: ['emuos-easter'] }, 'Orthodox 2027');
	assert.deepEqual(on(2025, 4, 20), { ...AUTO, classes: ['emuos-easter'] }, 'both on one day in 2025');
	// the years in which the old Western formula was wrong
	assert.deepEqual(on(2024, 3, 31), { ...AUTO, classes: ['emuos-easter'] }, 'Western 2024');
	assert.deepEqual(on(2027, 3, 28), { ...AUTO, classes: ['emuos-easter'] }, 'Western 2027');
	assert.deepEqual(on(2027, 4, 18), AUTO, 'the day the old formula gave for 2027');
	assert.deepEqual(on(2025, 4, 13), AUTO, 'the day the old formula gave for 2025');
});

test('a day that is two things has both: Easter on the 1st of April', () => {
	// Western Easter was on the 1st of April in 2018 and is again in 2029
	assert.deepEqual(on(2018, 4, 1), { ...AUTO, classes: ['emuos-april1st', 'emuos-easter'], popup: true });
	assert.deepEqual(on(2029, 4, 1), { ...AUTO, classes: ['emuos-april1st', 'emuos-easter'], popup: true });
});

// The Anonymous Gregorian algorithm (Meeus / Jones / Butcher), written out here separately from the code that is tested
const butcher = (year) => {
	const a = year % 19;
	const b = Math.floor(year / 100);
	const c = year % 100;
	const d = Math.floor(b / 4);
	const e = b % 4;
	const f = Math.floor((b + 8) / 25);
	const g = Math.floor((b - f + 1) / 3);
	const h = (19 * a + b - d - g + 15) % 30;
	const i = Math.floor(c / 4);
	const k = c % 4;
	const l = (32 + 2 * e + 2 * i - h - k) % 7;
	const m = Math.floor((a + 11 * h + 22 * l) / 451);
	const month = Math.floor((h + l - 7 * m + 114) / 31);
	const day = ((h + l - 7 * m + 114) % 31) + 1;

	return [month, day];
};

test('Easter: the Western Easter agrees with an independent method for every year from 1900 to 2100', () => {
	for (let year = 1900; year <= 2100; year++) {
		const found = Seasons.easter(year);

		assert.deepEqual([found.gregorian.month, found.gregorian.day], butcher(year), String(year));
	}
});
