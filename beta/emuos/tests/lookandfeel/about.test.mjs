import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// The rules of the About EmuOS dialog: which year it shows, which Windows layout that year gets, what each layout says, and the two numbers the old layouts
// show. Pure arithmetic and text, so it is checked here without a page; about.ui.test.mjs checks that the page draws what these rules say.
const About = createRequire(import.meta.url)('../../assets/js/about.js');

const info = { build: 'abc1234', date: '12/11/2026, 3:04:05 PM', buildYear: 2026, memoryKb: 2031616, resources: 83, engine: 'Blink' };

test('year: a chosen era wins when the mode is on', () => {
	assert.equal(About.year({ enabled: true, choice: 2003, themeYear: 1995, today: 2026 }), 2003);
	assert.equal(About.year({ enabled: true, choice: 1992, themeYear: undefined, today: 2026 }), 1992);
});

test('year: Follow theme (no choice) shows the theme year, Default shows today', () => {
	assert.equal(About.year({ enabled: true, choice: undefined, themeYear: 1998, today: 2026 }), 1998);
	assert.equal(About.year({ enabled: true, choice: 'default', themeYear: 1998, today: 2026 }), 2026);
});

test('year: with the mode off the theme year still decides, the chosen era does not', () => {
	assert.equal(About.year({ enabled: false, choice: 2003, themeYear: 1995, today: 2026 }), 1995);
	assert.equal(About.year({ enabled: false, choice: 'default', themeYear: 2000, today: 2026 }), 2000);
});

test('year: no theme year (Basic) and no choice is today', () => {
	assert.equal(About.year({ enabled: true, choice: undefined, themeYear: undefined, today: 2026 }), 2026);
	assert.equal(About.year({ enabled: false, choice: undefined, themeYear: undefined, today: 2027 }), 2027);
});

test('year: values that are not years are ignored', () => {
	for (const bad of ['2003', NaN, Infinity, 1850, 3200, 1995.5, null, {}, [], true]) {
		assert.equal(About.year({ enabled: true, choice: bad, themeYear: 1998, today: 2026 }), 1998, 'choice ' + String(bad));
		assert.equal(About.year({ enabled: true, choice: undefined, themeYear: bad, today: 2026 }), 2026, 'theme year ' + String(bad));
	}

	assert.equal(About.year({}), About.year({ today: undefined }), 'an empty context does not throw');
	assert.equal(About.year(undefined) >= 2025, true, 'no context at all gives a current year');
});

test('era: the boundaries of the six layouts', () => {
	const expected = { 1980: 'win31', 1990: 'win31', 1992: 'win31', 1994: 'win31', 1995: 'win9x', 1998: 'win9x', 1999: 'win9x', 2000: 'winme', 2001: 'winxp', 2006: 'winxp', 2007: 'aero', 2011: 'aero', 2012: 'flat', 2026: 'flat', 2999: 'flat' };

	for (const [year, era] of Object.entries(expected)) {
		assert.equal(About.era(Number(year)), era, year);
	}

	for (const bad of [NaN, undefined, null, 'x', '1998', Infinity]) {
		assert.equal(About.era(bad), 'flat', String(bad));
	}
});

test('memoryKb: from the heap, else from the device memory, else a fixed value', () => {
	assert.equal(About.memoryKb({ jsHeapLimit: 4294967296, jsHeapUsed: 52428800 }), 4143104);
	assert.equal(About.memoryKb({ jsHeapLimit: 1048576, jsHeapUsed: 2097152 }), 0, 'never negative');
	assert.equal(About.memoryKb({ deviceMemory: 8 }), 4194304);
	assert.equal(About.memoryKb({ deviceMemory: 0.5 }), 262144);
	assert.equal(About.memoryKb({}), 524288);
	assert.equal(About.memoryKb(undefined), 524288);
	assert.equal(About.memoryKb({ jsHeapLimit: 'x', jsHeapUsed: 3, deviceMemory: 4 }), 2097152, 'a heap that is not numbers is not used');
});

test('resources: fewer percent for every open window, never below 10', () => {
	assert.equal(About.resources(0), 92);
	assert.equal(About.resources(1), 86);
	assert.equal(About.resources(5), 62);
	assert.equal(About.resources(13), 14);
	assert.equal(About.resources(14), 10);
	assert.equal(About.resources(500), 10);
	assert.equal(About.resources(-3), 92);
	assert.equal(About.resources(NaN), 92);
	assert.equal(About.resources(undefined), 92);
});

const pair = (label, value) => ({ label, value });
const noBanner = { banner: null, bannerNote: null, bannerBrand: null };
const noArt = { logo: null, bannerLogo: null, bannerImage: null, hero: null };

test('lines: Windows 3.1 has the licensed-to block between rules, the mode, the memory and the system resources in two columns', () => {
	assert.deepEqual(About.lines('win31', info), {
		title: 'About EmuOS',
		era: 'win31',
		product: 'EmuOS',
		version: 'Version 1.0 Beta',
		built: null,
		mode: 'Blink Enhanced Mode',
		copyright: 'Copyright © 2016-2026 Emupedia or its affiliates.',
		memory: pair('Memory:', '2,031,616 KB Free'),
		resources: pair('System Resources:', '83% Free'),
		licenseLead: 'This product is licensed to:',
		licenseName: 'Emupedia Visitor',
		licenseOrg: 'emupedia.net',
		paragraph: 'The source code of EmuOS is provided for non-commercial testing and evaluation.',
		...noBanner,
		order: ['product', 'version', 'copyright', 'licenseLead', 'licenseName', 'licenseOrg', 'paragraph', 'mode', 'memory', 'resources'],
		art: noArt
	});
});

test('lines: Windows 95 and 98 have the licensed-to block and the physical memory and resources in two columns', () => {
	assert.deepEqual(About.lines('win9x', info), {
		title: 'About EmuOS',
		era: 'win9x',
		product: 'EmuOS',
		version: 'Version 1.0 Beta (Build abc1234)',
		built: 'Built 12/11/2026, 3:04:05 PM',
		mode: null,
		copyright: 'Copyright © 2016-2026 Emupedia or its affiliates.',
		memory: pair('Physical memory available to EmuOS:', '2,031,616 KB'),
		resources: pair('System resources:', '83% Free'),
		licenseLead: 'This product is licensed to:',
		licenseName: 'Emupedia Visitor',
		licenseOrg: 'emupedia.net',
		paragraph: null,
		...noBanner,
		order: ['product', 'version', 'copyright', 'built', 'licenseLead', 'licenseName', 'licenseOrg', 'memory', 'resources'],
		art: noArt
	});
});

test('lines: Windows ME says what 98 says, under a banner with the brand', () => {
	const me = About.lines('winme', info);
	const nine = About.lines('win9x', info);

	assert.equal(me.era, 'winme');
	assert.equal(me.banner, 'EmuOS');
	assert.equal(me.bannerBrand, 'Emupedia');
	assert.equal(me.bannerNote, null);
	assert.deepEqual({ ...me, era: null, banner: null, bannerBrand: null }, { ...nine, era: null });
});

test('lines: Windows XP has the banner with its notes, the licence for testing and evaluation, the memory and no resources line', () => {
	const lines = About.lines('winxp', info);

	assert.equal(lines.banner, 'EmuOS');
	assert.equal(lines.bannerNote, 'Copyright © 2016-2026 Emupedia or its affiliates');
	assert.equal(lines.bannerBrand, 'Emupedia');
	assert.equal(lines.copyright, 'Copyright © 2016-2026 Emupedia or its affiliates');
	assert.equal(lines.version, 'Version 1.0 Beta (Build abc1234)');
	assert.deepEqual(lines.memory, pair('Physical memory available to EmuOS:', '2,031,616 KB'));
	assert.equal(lines.resources, null);
	assert.equal(lines.licenseLead, 'This product is licensed for non-commercial testing and evaluation to:');
	assert.equal(lines.licenseName, 'Emupedia Visitor');
	assert.equal(lines.licenseOrg, 'emupedia.net');
	assert.equal(lines.paragraph, null);
	assert.deepEqual(lines.order, ['product', 'version', 'copyright', 'built', 'licenseLead', 'licenseName', 'licenseOrg', 'memory']);
});

test('lines: Vista and 7 have a banner, a paragraph and the licence line, and no memory lines', () => {
	assert.deepEqual(About.lines('aero', info), {
		title: 'About EmuOS',
		era: 'aero',
		product: 'EmuOS',
		version: 'Version 1.0 Beta (Build abc1234)',
		built: 'Built 12/11/2026, 3:04:05 PM',
		mode: null,
		copyright: 'Copyright © 2026 Emupedia or its affiliates. All rights reserved.',
		memory: null,
		resources: null,
		licenseLead: 'This product is licensed for non-commercial testing and evaluation to:',
		licenseName: 'Emupedia Visitor',
		licenseOrg: null,
		paragraph: 'The EmuOS desktop and its user interface are part of the Emupedia project. The source code is provided for non-commercial testing and evaluation.',
		banner: 'EmuOS',
		bannerNote: null,
		bannerBrand: null,
		order: ['product', 'version', 'copyright', 'built', 'paragraph', 'licenseLead', 'licenseName'],
		art: noArt
	});
});

test('lines: Windows 8, 10 and 11 say the same as Vista and 7 without the banner and the year', () => {
	const flat = About.lines('flat', info);
	const aero = About.lines('aero', info);

	assert.equal(flat.copyright, '© Emupedia or its affiliates. All rights reserved.');
	assert.equal(flat.banner, null);
	assert.deepEqual({ ...flat, copyright: null, banner: null, era: null }, { ...aero, copyright: null, banner: null, era: null });
});

test('lines: every layout is titled About EmuOS and lists only lines that it has', () => {
	for (const era of ['win31', 'win9x', 'winme', 'winxp', 'aero', 'flat']) {
		const lines = About.lines(era, info);

		assert.equal(lines.title, 'About EmuOS', era);
		assert.equal(lines.era, era);

		for (const key of lines.order) {
			assert.notEqual(lines[key], null, era + ': ' + key + ' is listed but empty');
		}
	}
});

test('lines: a missing build, engine or date has a sensible text', () => {
	const bare = About.lines('win9x', { memoryKb: 512, resources: 40 });

	assert.equal(bare.version, 'Version 1.0 Beta (Build 0)');
	assert.equal(bare.built, null, 'no build date, no "Built" line');
	assert.deepEqual(bare.memory, pair('Physical memory available to EmuOS:', '512 KB'), 'a number below 1000 has no comma');
	assert.deepEqual(bare.resources, pair('System resources:', '40% Free'));
	assert.equal(About.lines('win31', { memoryKb: 512, resources: 40 }).mode, 'Browser Enhanced Mode');
	assert.match(bare.copyright, /^Copyright © 2016-\d{4} Emupedia/, 'the build year defaults to a current year');
	assert.ok(!About.lines('win9x', { memoryKb: 512, resources: 40 }).order.includes('built'), 'the built line is not listed when it is empty');
});

test('lines: an unknown layout is the flat one, and a build string with markup is returned as it was given', () => {
	assert.equal(About.lines('nonsense', info).era, 'flat');
	assert.equal(About.lines('flat', { ...info, build: '<b>x</b>' }).version, 'Version 1.0 Beta (Build <b>x</b>)');
});

// ---- Look and feel mode on: the dialog is the Windows of the year (name, version, copyright and licence as that Windows showed them, its logo) ----
const windows = (year, extra = {}) => About.lines(About.era(year), { ...info, windows: true, year, ...extra });
const pick = (lines, keys) => Object.fromEntries(keys.map((key) => [key, lines[key]]));
const SAYS = ['title', 'product', 'version', 'copyright'];

test('windows: what each year says first, as the Windows of that year said it', () => {
	const expected = {
		1992: { title: 'About Program Manager', product: 'Microsoft Windows Program Manager', version: 'Version 3.1', copyright: 'Copyright © 1985-1992 Microsoft Corp.' },
		1994: { title: 'About Program Manager', product: 'Microsoft Windows Program Manager', version: 'Version 3.1', copyright: 'Copyright © 1985-1992 Microsoft Corp.' },
		1995: { title: 'About Windows', product: 'Microsoft Windows', version: 'Windows 95', copyright: 'Copyright © 1981-1995 Microsoft Corp.' },
		1996: { title: 'About Windows', product: 'Microsoft Windows', version: 'Windows 95', copyright: 'Copyright © 1981-1996 Microsoft Corp.' },
		1998: { title: 'About Windows', product: 'Microsoft (R) Windows', version: 'Windows 98', copyright: 'Copyright (C) 1981-1997 Microsoft Corp.' },
		1999: { title: 'About Windows', product: 'Microsoft (R) Windows', version: 'Windows 98', copyright: 'Copyright (C) 1981-1998 Microsoft Corp.' },
		2000: { title: 'About Windows', product: 'Microsoft (R) Windows', version: 'Windows Millennium Edition', copyright: 'Copyright (C) 1981-2000 Microsoft Corp.' },
		2001: { title: 'About Windows', product: 'Microsoft \u00AE Windows', version: 'Version 5.1 (Build 2600.xpclient.010817-1148)', copyright: 'Copyright © 1981-2001 Microsoft Corporation' },
		2005: { title: 'About Windows', product: 'Microsoft \u00AE Windows', version: 'Version 5.1 (Build 2600.xpsp_sp2_rtm.040803-2158: Service Pack 2)', copyright: 'Copyright © 1981-2001 Microsoft Corporation' },
		2007: { title: 'About Windows', product: 'Microsoft Windows', version: 'Version 6.0 (Build 6000)', copyright: 'Copyright © 2007 Microsoft Corporation. All rights reserved.' },
		2008: { title: 'About Windows', product: 'Microsoft Windows', version: 'Version 6.0 (Build 6001: Service Pack 1)', copyright: 'Copyright © 2007 Microsoft Corporation. All rights reserved.' },
		2009: { title: 'About Windows', product: 'Microsoft Windows', version: 'Version 6.1 (Build 7600)', copyright: 'Copyright © 2009 Microsoft Corporation. All rights reserved.' },
		2011: { title: 'About Windows', product: 'Microsoft Windows', version: 'Version 6.1 (Build 7601: Service Pack 1)', copyright: 'Copyright © 2009 Microsoft Corporation. All rights reserved.' },
		2012: { title: 'About Windows', product: 'Microsoft Windows', version: 'Version 6.2 (Build 9200)', copyright: '© 2012 Microsoft Corporation. All rights reserved.' },
		2013: { title: 'About Windows', product: 'Microsoft Windows', version: 'Version 6.3 (Build 9600)', copyright: '© 2013 Microsoft Corporation. All rights reserved.' },
		2015: { title: 'About Windows', product: 'Microsoft Windows', version: 'Version 1511 (OS Build 10586.1176)', copyright: '© Microsoft Corporation. All rights reserved.' },
		2020: { title: 'About Windows', product: 'Microsoft Windows', version: 'Version 20H2 (OS Build 19042.1889)', copyright: '© Microsoft Corporation. All rights reserved.' },
		2021: { title: 'About Windows', product: 'Microsoft Windows', version: 'Version 21H2 (OS Build 22000.2538)', copyright: '© Microsoft Corporation. All rights reserved.' },
		2024: { title: 'About Windows', product: 'Microsoft Windows', version: 'Version 24H2 (OS Build 26100.2605)', copyright: '© Microsoft Corporation. All rights reserved.' },
		2026: { title: 'About Windows', product: 'Microsoft Windows', version: 'Version 25H2 (OS Build 26200.7462)', copyright: '© Microsoft Corporation. All rights reserved.' }
	};

	for (const [year, says] of Object.entries(expected)) {
		assert.deepEqual(pick(windows(Number(year)), SAYS), says, year);
	}
});

test('windows: nothing of EmuOS or Emupedia is in the text, except the licence line of the old dialogs and what is real (memory, build date)', () => {
	for (const year of [1992, 1995, 1998, 2000, 2003, 2008, 2010, 2013, 2018, 2023, 2026]) {
		const lines = windows(year);
		const said = lines.order.filter((key) => key !== 'licenseOrg').map((key) => (typeof lines[key] === 'object' ? lines[key].label + ' ' + lines[key].value : lines[key])).concat(lines.title, lines.banner || '', lines.bannerNote || '', lines.bannerBrand || '');

		assert.deepEqual(said.filter((text) => /EmuOS|Emupedia|1\.0 Beta|abc1234/i.test(text)), [], String(year));
		assert.equal(lines.built, null, year + ': no EmuOS build date line');
	}
});

test('windows: Windows 3.1 has the 3.1 mode line, the serial number paragraph, the licence block and the two columns', () => {
	assert.deepEqual(windows(1993), {
		title: 'About Program Manager',
		era: 'win31',
		product: 'Microsoft Windows Program Manager',
		version: 'Version 3.1',
		built: null,
		mode: '386 Enhanced Mode',
		copyright: 'Copyright © 1985-1992 Microsoft Corp.',
		memory: pair('Memory:', '2,031,616 KB Free'),
		resources: pair('System Resources:', '83% Free'),
		licenseLead: 'This product is licensed to:',
		licenseName: 'Windows User',
		licenseOrg: 'Emupedia',
		paragraph: 'Your serial number label is on the inside back cover of Getting Started with Microsoft Windows.',
		...noBanner,
		order: ['product', 'version', 'copyright', 'licenseLead', 'licenseName', 'licenseOrg', 'paragraph', 'mode', 'memory', 'resources'],
		art: { logo: 'windows-3x', bannerLogo: null, bannerImage: null, hero: null }
	});
});

test('windows: 95 and 98 differ in the capitals of their labels, as they did', () => {
	const w95 = windows(1995);
	const w98 = windows(1998);

	assert.deepEqual(w95.memory, pair('Physical Memory Available to Windows:', '2,031,616 KB'));
	assert.deepEqual(w95.resources, pair('System Resources:', '83% Free'));
	assert.deepEqual(w98.memory, pair('Physical memory available to Windows:', '2,031,616 KB'));
	assert.deepEqual(w98.resources, pair('System resources:', '83% Free'));

	for (const lines of [w95, w98]) {
		assert.equal(lines.licenseLead, 'This product is licensed to:');
		assert.equal(lines.licenseName, 'Windows User');
		assert.equal(lines.licenseOrg, 'Emupedia');
		assert.deepEqual(lines.order, ['product', 'version', 'copyright', 'licenseLead', 'licenseName', 'licenseOrg', 'memory', 'resources']);
		assert.deepEqual(lines.art, { logo: 'windows-3x', bannerLogo: null, bannerImage: null, hero: null });
	}
});

test('windows: Windows ME has its banner as a picture, and the lines of 98', () => {
	const me = windows(2000);

	assert.equal(me.era, 'winme');
	assert.equal(me.banner, 'Windows Millennium Edition');
	assert.equal(me.bannerBrand, null);
	assert.deepEqual(me.art, { logo: null, bannerLogo: null, bannerImage: 'windows-me', hero: null });
	assert.deepEqual(me.memory, pair('Physical memory available to Windows:', '2,031,616 KB'));
	assert.deepEqual(me.resources, pair('System resources:', '83% Free'));
});

test('windows: under the Windows 2000 theme the year 2000 is Windows 2000, not Windows ME', () => {
	const w2k = About.lines('winme', { ...info, windows: true, year: 2000, theme: 'windows-2000' });

	assert.equal(w2k.product, 'Microsoft (R) Windows');
	assert.equal(w2k.version, 'Version 5.0 (Build 2195: Service Pack 4)');
	assert.equal(w2k.copyright, 'Copyright (C) 1981-1999 Microsoft Corp.');
	assert.equal(w2k.banner, 'Windows 2000 Professional');
	assert.deepEqual(w2k.art, { logo: 'windows-3x', bannerLogo: null, bannerImage: null, hero: null });
	assert.equal(About.lines('winme', { ...info, windows: true, year: 2000, theme: 'windows-me' }).banner, 'Windows Millennium Edition');
	// another year under that theme is that year's Windows
	assert.equal(About.lines('win9x', { ...info, windows: true, year: 1998, theme: 'windows-2000' }).version, 'Windows 98');
});

test('windows: XP has its banner with the flag, the notes of its banner and the licence agreement sentence', () => {
	const xp = windows(2003);

	assert.equal(xp.banner, 'Windows XP Professional');
	assert.equal(xp.bannerNote, 'Copyright © 1985-2001 Microsoft Corporation');
	assert.equal(xp.bannerBrand, 'Microsoft');
	assert.equal(xp.licenseLead, 'This product is licensed under the terms of the End-User License Agreement to:');
	assert.equal(xp.licenseName, 'Windows User');
	assert.deepEqual(xp.memory, pair('Physical memory available to Windows:', '2,031,616 KB'));
	assert.equal(xp.resources, null);
	assert.deepEqual(xp.art, { logo: null, bannerLogo: 'windows-2002-2012', bannerImage: null, hero: null });
});

test('windows: Vista and 7 name their edition in the paragraph and have the flag in banner and body', () => {
	const vista = windows(2007);
	const seven = windows(2010);

	assert.equal(vista.banner, 'Windows Vista');
	assert.equal(vista.paragraph, 'The Windows Vista\u2122 Home Premium operating system and its user interface are protected by trademark and other pending or existing intellectual property rights in the United States and other countries/regions.');
	assert.equal(seven.banner, 'Windows 7');
	assert.equal(seven.paragraph, 'The Windows 7 Professional operating system and its user interface are protected by trademark and other pending or existing intellectual property rights in the United States and other countries/regions.');

	for (const lines of [vista, seven]) {
		assert.equal(lines.licenseLead, 'This product is licensed under the Microsoft Software License Terms to:');
		assert.equal(lines.licenseName, 'Windows User');
		assert.equal(lines.licenseOrg, null);
		assert.equal(lines.memory, null);
		assert.deepEqual(lines.art, { logo: 'windows-2002-2012', bannerLogo: 'windows-2002-2012', bannerImage: null, hero: null });
	}
});

test('windows: 8, 8.1, 10 and 11 have their own head and panes and name their edition in the paragraph', () => {
	const cases = [
		[2012, 'Windows 8 Pro', 'windows-2012', 'windows-8-wordmark'],
		[2014, 'Windows 8.1 Pro', 'windows-2012', 'windows-8-wordmark'],
		[2018, 'Windows 10 Pro', 'windows-2012', 'windows-10-wordmark'],
		[2022, 'Windows 11 Pro', 'windows-2021', 'windows-11-wordmark']
	];

	for (const [year, edition, logo, hero] of cases) {
		const lines = windows(year);

		assert.equal(lines.era, 'flat');
		assert.equal(lines.banner, null);
		assert.equal(lines.paragraph, `The ${edition} operating system and its user interface are protected by trademark and other pending or existing intellectual property rights in the United States and other countries/regions.`, String(year));
		assert.equal(lines.licenseLead, 'This product is licensed under the Microsoft Software License Terms to:');
		assert.equal(lines.licenseName, 'Windows User');
		assert.deepEqual(lines.art, { logo, bannerLogo: null, bannerImage: null, hero }, String(year));
	}
});

test('windows: a layout asked for without a year gets the Windows that the layout is for', () => {
	const asked = (layout) => About.lines(layout, { ...info, windows: true });

	assert.equal(asked('win31').version, 'Version 3.1');
	assert.equal(asked('win9x').version, 'Windows 98');
	assert.equal(asked('winme').version, 'Windows Millennium Edition');
	assert.match(asked('winxp').version, /^Version 5\.1 /);
	assert.match(asked('aero').version, /^Version 6\.1 /);
	assert.match(asked('flat').version, /^Version 25H2 /);
});

test('the EmuOS dialog has no Windows art, and the file of every art key is a file of the logos folder', () => {
	for (const era of ['win31', 'win9x', 'winme', 'winxp', 'aero', 'flat']) {
		assert.deepEqual(About.lines(era, info).art, { logo: null, bannerLogo: null, bannerImage: null, hero: null }, era);
	}

	for (const key of ['windows-3x', 'windows-me', 'windows-2002-2012', 'windows-2012', 'windows-2021', 'windows-8-wordmark', 'windows-10-wordmark', 'windows-11-wordmark']) {
		assert.equal(About.artPath(key), `assets/images/logos/windows/${key}.svg`);
		assert.equal(About.artPath(key, false), `assets/images/logos/windows/${key}.svg`);
		// at Christmas: the twin with the Santa hat on the logo, for the logos that have one (the project has no theme of Windows 8, 10 or 11 yet, so those have none)
		const twin = ['windows-3x', 'windows-me', 'windows-2002-2012'].includes(key);

		assert.equal(About.artPath(key, true), `assets/images/logos/windows/${key}${twin ? '-xmas' : ''}.svg`);
		assert.equal(fs.existsSync(path.join(emuos, `assets/images/logos/windows/${key}-xmas.svg`)), twin, key + (twin ? ' has a Christmas twin' : ' has no Christmas twin, and the file of the plain logo is asked for'));
		assert.ok(fs.existsSync(path.join(emuos, About.artPath(key, true))), key + ': the file asked for at Christmas is there');
	}

	assert.equal(About.artPath(null), null);
	assert.equal(About.artPath(null, true), null);
	assert.equal(About.artPath('../../x'), null, 'only the logos that exist');
	assert.equal(About.artPath('../../x', true), null, 'also at Christmas');
});

// ---- the name of the Help menu item that opens the dialog ----
test('menuLabel: EmuOS names it About EmuOS, whatever the year', () => {
	for (const year of [1992, 1998, 2003, 2026, undefined, NaN]) {
		assert.equal(About.menuLabel(false, year), '&About EmuOS', String(year));
	}

	assert.equal(About.menuLabel(undefined, 1995), '&About EmuOS', 'anything but true is not Windows mode');
});

test('menuLabel: with Look and feel mode on the item is named as the Windows of the year named it', () => {
	const expected = {
		1992: '&About Program Manager...', 1994: '&About Program Manager...',
		1995: '&About Windows 95', 1997: '&About Windows 95',
		1998: '&About Windows 98', 1999: '&About Windows 98',
		2000: '&About Windows', 2003: '&About Windows', 2009: '&About Windows', 2015: '&About Windows', 2026: '&About Windows'
	};

	for (const [year, label] of Object.entries(expected)) {
		assert.equal(About.menuLabel(true, Number(year)), label, year);
	}

	assert.equal(About.menuLabel(true, undefined), '&About Windows', 'no year is today');
	assert.equal(About.menuLabel(true, 'x'), '&About Windows');
});
