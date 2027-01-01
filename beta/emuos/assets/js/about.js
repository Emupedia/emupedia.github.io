// The rules of the About EmuOS dialog: pure logic, no DOM. Loaded by EmuOS as the "about" module and by the Node tests.
//
// The dialog imitates the About dialog of Windows in the year the desktop shows. year() works out that year, era() says which of six layouts the year has,
// and lines() says what the layout reads: EmuOS's own text, or, with Look and feel mode on (info.windows), the text and logo of the Windows of that year. The page
// only draws the lines.

(function (root, factory) {
	if (typeof define === 'function' && define.amd) {
		define([], factory);
	} else if (typeof module === 'object' && module.exports) {
		module.exports = factory();
	} else {
		root.About = factory();
	}
} (this, function () {
	var PRODUCT = 'EmuOS';
	var VERSION = '1.0 Beta';
	// the first commit of the project is from 2016
	var FIRST_YEAR = 2016;
	var VISITOR = 'Emupedia Visitor';
	var ORGANISATION = 'emupedia.net';
	var BRAND = 'Emupedia';
	var TESTING = 'This product is licensed for non-commercial testing and evaluation to:';
	var PARAGRAPH = 'The EmuOS desktop and its user interface are part of the Emupedia project. The source code is provided for non-commercial testing and evaluation.';

	// The Windows logos of the Windows layouts: key -> file, in assets/images/logos/windows (SOURCES.md there says where each comes from).
	var ART = ['windows-3x', 'windows-me', 'windows-2002-2012', 'windows-2012', 'windows-2021', 'windows-8-wordmark', 'windows-10-wordmark', 'windows-11-wordmark'];

	// The logos that have a twin with the Santa hat on them, for the Christmas season (scripts/make-windows-xmas-art.mjs makes them). The logos of Windows 8, 10 and 11 have none yet: the
	// project has no theme of those Windows, they are only shown when a year is chosen from the menu of eras. Add the twin and the key to this list when there is a theme.
	var XMAS_ART = ['windows-3x', 'windows-me', 'windows-2002-2012'];

	// The path of a logo from the page, or null for a key that is not one of the logos. In the Christmas season (xmas true) it is the twin of the logo that has the Santa hat on it, for
	// the logos that have one.
	function artPath(key, xmas) {
		return ART.indexOf(key) === -1 ? null : 'assets/images/logos/windows/' + key + (xmas && XMAS_ART.indexOf(key) !== -1 ? '-xmas' : '') + '.svg';
	}

	function isYear(value) {
		return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value >= 1900 && value <= 2999;
	}

	function currentYear() {
		return new Date().getFullYear();
	}

	// The year the dialog is drawn for. ctx: { enabled (Look and feel mode), choice (the era the user chose: a year, 'default' or undefined for Follow theme),
	// themeYear, today }. With the mode on, a chosen era wins and "default" means today; otherwise the year of the theme decides, and today when the theme has
	// none (Basic) or the mode is on with no choice and no theme year.
	function year(ctx) {
		ctx = ctx || {};

		var today = isYear(ctx.today) ? ctx.today : currentYear();

		if (ctx.enabled === true) {
			if (isYear(ctx.choice)) {
				return ctx.choice;
			}

			if (ctx.choice === 'default') {
				return today;
			}
		}

		return isYear(ctx.themeYear) ? ctx.themeYear : today;
	}

	// The layout of a year: win31, win9x (95 and 98), winme (ME, with its banner), winxp, aero (Vista and 7) or flat (8, 10 and 11).
	function era(value) {
		if (!isYear(value)) {
			return 'flat';
		}

		if (value <= 1994) {
			return 'win31';
		}

		if (value <= 1999) {
			return 'win9x';
		}

		if (value === 2000) {
			return 'winme';
		}

		if (value <= 2006) {
			return 'winxp';
		}

		if (value <= 2011) {
			return 'aero';
		}

		return 'flat';
	}

	function isNumber(value) {
		return typeof value === 'number' && isFinite(value);
	}

	// Free memory in KB: what the JavaScript heap has left where the browser tells (Chrome), else half of the device memory, else a fixed value.
	// sample: { jsHeapLimit, jsHeapUsed (bytes), deviceMemory (GB) }, anything may be missing.
	function memoryKb(sample) {
		sample = sample || {};

		if (isNumber(sample.jsHeapLimit) && isNumber(sample.jsHeapUsed)) {
			return Math.max(0, Math.floor((sample.jsHeapLimit - sample.jsHeapUsed) / 1024));
		}

		if (isNumber(sample.deviceMemory) && sample.deviceMemory > 0) {
			return Math.floor(sample.deviceMemory * 1048576 / 2);
		}

		return 524288;
	}

	// "System resources" free, in percent: every open window takes six, as programs did in Windows 3.x, down to a floor of ten.
	function resources(windowCount) {
		var count = isNumber(windowCount) && windowCount > 0 ? windowCount : 0;

		return Math.max(10, 92 - 6 * count);
	}

	function thousands(number) {
		return String(Math.floor(number)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
	}

	var USER = 'Windows User';
	var LEGAL = ' operating system and its user interface are protected by trademark and other pending or existing intellectual property rights in the United States and other countries/regions.';
	var TERMS = 'This product is licensed under the Microsoft Software License Terms to:';
	// the layout that has no year given gets the year of the Windows that the layout is for
	var DEFAULT_YEAR = { win31: 1992, win9x: 1998, winme: 2000, winxp: 2001, aero: 2009 };
	// Windows 10 and 11 by year: the version and the build their About dialog showed (the revision of a build is a typical one, not one that was looked up)
	var WINDOWS_10 = { 2015: '1511 (OS Build 10586.1176)', 2016: '1607 (OS Build 14393.5006)', 2017: '1709 (OS Build 16299.1127)', 2018: '1809 (OS Build 17763.6659)', 2019: '1909 (OS Build 18363.4046)', 2020: '20H2 (OS Build 19042.1889)' };
	var WINDOWS_11 = { 2021: '21H2 (OS Build 22000.2538)', 2022: '22H2 (OS Build 22621.3007)', 2023: '23H2 (OS Build 22631.4602)', 2024: '24H2 (OS Build 26100.2605)' };

	var WINDOWS_2000 = { product: 'Microsoft (R) Windows', version: 'Version 5.0 (Build 2195: Service Pack 4)', copyright: 'Copyright (C) 1981-1999 Microsoft Corp.', memory: 'Physical memory available to Windows:', resources: 'System resources:', banner: 'Windows 2000 Professional', art: { logo: 'windows-3x' } };

	// The Windows of a year, as its About dialog showed it: what it called itself, its version, its copyright, the labels of its memory lines, and its logos.
	function edition(year) {
		var rights = ' Microsoft Corporation. All rights reserved.';

		if (year <= 1994) {
			return { title: 'About Program Manager', product: 'Microsoft Windows Program Manager', version: 'Version 3.1', copyright: 'Copyright \u00A9 1985-1992 Microsoft Corp.', art: { logo: 'windows-3x' } };
		}

		if (year <= 1997) {
			return { product: 'Microsoft Windows', version: 'Windows 95', copyright: 'Copyright \u00A9 1981-' + (year === 1995 ? 1995 : 1996) + ' Microsoft Corp.', memory: 'Physical Memory Available to Windows:', resources: 'System Resources:', art: { logo: 'windows-3x' } };
		}

		if (year <= 1999) {
			return { product: 'Microsoft (R) Windows', version: 'Windows 98', copyright: 'Copyright (C) 1981-' + (year === 1998 ? 1997 : 1998) + ' Microsoft Corp.', memory: 'Physical memory available to Windows:', resources: 'System resources:', art: { logo: 'windows-3x' } };
		}

		if (year === 2000) {
			return { product: 'Microsoft (R) Windows', version: 'Windows Millennium Edition', copyright: 'Copyright (C) 1981-2000 Microsoft Corp.', memory: 'Physical memory available to Windows:', resources: 'System resources:', banner: 'Windows Millennium Edition', art: { bannerImage: 'windows-me' } };
		}

		if (year <= 2006) {
			return { product: 'Microsoft \u00AE Windows', version: year <= 2003 ? 'Version 5.1 (Build 2600.xpclient.010817-1148)' : 'Version 5.1 (Build 2600.xpsp_sp2_rtm.040803-2158: Service Pack 2)', copyright: 'Copyright \u00A9 1981-2001 Microsoft Corporation', memory: 'Physical memory available to Windows:', lead: 'This product is licensed under the terms of the End-User License Agreement to:', banner: 'Windows XP Professional', bannerNote: 'Copyright \u00A9 1985-2001 Microsoft Corporation', bannerBrand: 'Microsoft', art: { bannerLogo: 'windows-2002-2012' } };
		}

		if (year <= 2008) {
			return { product: 'Microsoft Windows', version: year === 2007 ? 'Version 6.0 (Build 6000)' : 'Version 6.0 (Build 6001: Service Pack 1)', copyright: 'Copyright \u00A9 2007' + rights, paragraph: 'The Windows Vista\u2122 Home Premium' + LEGAL, lead: TERMS, banner: 'Windows Vista', art: { logo: 'windows-2002-2012', bannerLogo: 'windows-2002-2012' } };
		}

		if (year <= 2011) {
			return { product: 'Microsoft Windows', version: year === 2009 ? 'Version 6.1 (Build 7600)' : 'Version 6.1 (Build 7601: Service Pack 1)', copyright: 'Copyright \u00A9 2009' + rights, paragraph: 'The Windows 7 Professional' + LEGAL, lead: TERMS, banner: 'Windows 7', art: { logo: 'windows-2002-2012', bannerLogo: 'windows-2002-2012' } };
		}

		if (year === 2012) {
			return { product: 'Microsoft Windows', version: 'Version 6.2 (Build 9200)', copyright: '\u00A9 2012' + rights, paragraph: 'The Windows 8 Pro' + LEGAL, lead: TERMS, art: { logo: 'windows-2012', hero: 'windows-8-wordmark' } };
		}

		if (year <= 2014) {
			return { product: 'Microsoft Windows', version: 'Version 6.3 (Build 9600)', copyright: '\u00A9 2013' + rights, paragraph: 'The Windows 8.1 Pro' + LEGAL, lead: TERMS, art: { logo: 'windows-2012', hero: 'windows-8-wordmark' } };
		}

		if (year <= 2020) {
			return { product: 'Microsoft Windows', version: 'Version ' + WINDOWS_10[year], copyright: '\u00A9' + rights, paragraph: 'The Windows 10 Pro' + LEGAL, lead: TERMS, art: { logo: 'windows-2012', hero: 'windows-10-wordmark' } };
		}

		return { product: 'Microsoft Windows', version: 'Version ' + (WINDOWS_11[year] || '25H2 (OS Build 26200.7462)'), copyright: '\u00A9' + rights, paragraph: 'The Windows 11 Pro' + LEGAL, lead: TERMS, art: { logo: 'windows-2021', hero: 'windows-11-wordmark' } };
	}

	// Puts the Windows of the year in place of EmuOS in the lines of a layout (Look and feel mode on): its name, version, copyright, licence, labels and logos.
	function asWindows(out, layout, info, memory, free) {
		var year = isYear(info.year) ? info.year : (DEFAULT_YEAR[layout] || currentYear());
		// 2000 is the year of two Windows: Windows 2000 under its theme, else Windows ME
		var windows = year === 2000 && info.theme === 'windows-2000' ? WINDOWS_2000 : edition(year);

		out.title = windows.title || 'About Windows';
		out.product = windows.product;
		out.version = windows.version;
		out.copyright = windows.copyright;
		out.built = null;
		out.banner = windows.banner || null;
		out.bannerNote = windows.bannerNote || null;
		out.bannerBrand = windows.bannerBrand || null;
		out.art = { logo: windows.art.logo || null, bannerLogo: windows.art.bannerLogo || null, bannerImage: windows.art.bannerImage || null, hero: windows.art.hero || null };

		if (layout === 'win31') {
			out.mode = '386 Enhanced Mode';
			out.memory = { label: 'Memory:', value: memory + ' KB Free' };
			out.resources = { label: 'System Resources:', value: free + '% Free' };
			out.licenseLead = 'This product is licensed to:';
			out.licenseName = USER;
			out.licenseOrg = BRAND;
			out.paragraph = 'Your serial number label is on the inside back cover of Getting Started with Microsoft Windows.';
		} else if (layout === 'win9x' || layout === 'winme') {
			out.memory = { label: windows.memory, value: memory + ' KB' };
			out.resources = { label: windows.resources, value: free + '% Free' };
			out.licenseLead = 'This product is licensed to:';
			out.licenseName = USER;
			out.licenseOrg = BRAND;
		} else if (layout === 'winxp') {
			out.memory = { label: windows.memory, value: memory + ' KB' };
			out.licenseLead = windows.lead;
			out.licenseName = USER;
			out.licenseOrg = BRAND;
		} else {
			out.paragraph = windows.paragraph;
			out.licenseLead = windows.lead;
			out.licenseName = USER;
			out.licenseOrg = null;
		}
	}

	// What a layout reads. layout: from era(). info: { build, date (the build date as text), buildYear, memoryKb, resources, engine }, anything may be missing.
	// Every text is plain text, the page must not take it for HTML. memory and resources are { label, value } (Windows shows them in two columns), order is the
	// order of the lines that the layout has, the keys of the text lines that are not empty.
	function lines(layout, info) {
		info = info || {};

		var layouts = ['win31', 'win9x', 'winme', 'winxp', 'aero', 'flat'];

		if (layouts.indexOf(layout) === -1) {
			layout = 'flat';
		}

		var build = info.build !== undefined && info.build !== null && info.build !== '' ? String(info.build) : '0';
		var buildYear = isYear(info.buildYear) ? info.buildYear : currentYear();
		var memory = thousands(isNumber(info.memoryKb) ? info.memoryKb : 524288);
		var free = isNumber(info.resources) ? Math.round(info.resources) : 92;
		var engine = info.engine ? String(info.engine) : 'Browser';
		var range = FIRST_YEAR + '-' + buildYear;
		var out = {
			title: 'About ' + PRODUCT,
			era: layout,
			product: PRODUCT,
			version: 'Version ' + VERSION + ' (Build ' + build + ')',
			built: info.date ? 'Built ' + info.date : null,
			mode: null,
			copyright: 'Copyright \u00A9 ' + range + ' Emupedia or its affiliates.',
			memory: null,
			resources: null,
			licenseLead: null,
			licenseName: null,
			licenseOrg: null,
			paragraph: null,
			banner: null,
			bannerNote: null,
			bannerBrand: null,
			art: { logo: null, bannerLogo: null, bannerImage: null, hero: null }
		};
		var order;

		if (layout === 'win31') {
			out.version = 'Version ' + VERSION;
			out.built = null;
			out.mode = engine + ' Enhanced Mode';
			out.memory = { label: 'Memory:', value: memory + ' KB Free' };
			out.resources = { label: 'System Resources:', value: free + '% Free' };
			out.licenseLead = 'This product is licensed to:';
			out.licenseName = VISITOR;
			out.licenseOrg = ORGANISATION;
			out.paragraph = 'The source code of ' + PRODUCT + ' is provided for non-commercial testing and evaluation.';
			order = ['product', 'version', 'copyright', 'licenseLead', 'licenseName', 'licenseOrg', 'paragraph', 'mode', 'memory', 'resources'];
		} else if (layout === 'win9x' || layout === 'winme') {
			out.memory = { label: 'Physical memory available to ' + PRODUCT + ':', value: memory + ' KB' };
			out.resources = { label: 'System resources:', value: free + '% Free' };
			out.licenseLead = 'This product is licensed to:';
			out.licenseName = VISITOR;
			out.licenseOrg = ORGANISATION;

			if (layout === 'winme') {
				out.banner = PRODUCT;
				out.bannerBrand = BRAND;
			}

			order = ['product', 'version', 'copyright', 'built', 'licenseLead', 'licenseName', 'licenseOrg', 'memory', 'resources'];
		} else if (layout === 'winxp') {
			out.copyright = 'Copyright \u00A9 ' + range + ' Emupedia or its affiliates';
			out.memory = { label: 'Physical memory available to ' + PRODUCT + ':', value: memory + ' KB' };
			out.licenseLead = TESTING;
			out.licenseName = VISITOR;
			out.licenseOrg = ORGANISATION;
			out.banner = PRODUCT;
			out.bannerNote = out.copyright;
			out.bannerBrand = BRAND;
			order = ['product', 'version', 'copyright', 'built', 'licenseLead', 'licenseName', 'licenseOrg', 'memory'];
		} else {
			out.copyright = layout === 'aero' ? 'Copyright \u00A9 ' + buildYear + ' Emupedia or its affiliates. All rights reserved.' : '\u00A9 Emupedia or its affiliates. All rights reserved.';
			out.licenseLead = TESTING;
			out.licenseName = VISITOR;
			out.paragraph = PARAGRAPH;
			out.banner = layout === 'aero' ? PRODUCT : null;
			order = ['product', 'version', 'copyright', 'built', 'paragraph', 'licenseLead', 'licenseName', 'licenseOrg'];
		}

		if (info.windows === true) {
			asWindows(out, layout, info, memory, free);
		}

		out.order = order.filter(function(key) {
			return out[key] !== null;
		});

		return out;
	}

	// The name of the Help menu item that opens the dialog, with the mnemonic marked by "&". With Look and feel mode on (windows === true) it is the name the Windows of
	// the year gave the item: Program Manager's "About Program Manager...", "About Windows 95" and "About Windows 98", and "About Windows" in every one after. Otherwise
	// it is EmuOS's own, whatever the year.
	function menuLabel(windows, year) {
		if (windows !== true) {
			return '&About ' + PRODUCT;
		}

		if (!isYear(year)) {
			return '&About Windows';
		}

		if (year <= 1994) {
			return '&About Program Manager...';
		}

		if (year <= 1997) {
			return '&About Windows 95';
		}

		return year <= 1999 ? '&About Windows 98' : '&About Windows';
	}

	return {
		year: year,
		era: era,
		artPath: artPath,
		memoryKb: memoryKb,
		resources: resources,
		lines: lines,
		menuLabel: menuLabel
	};
}));
