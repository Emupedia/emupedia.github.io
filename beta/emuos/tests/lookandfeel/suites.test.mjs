import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = path.dirname(fileURLToPath(import.meta.url));
const emuos = path.resolve(here, '../..');
const LookAndFeel = createRequire(import.meta.url)('../../assets/js/lookandfeel.js');
const real = JSON.parse(fs.readFileSync(path.join(emuos, 'assets/data/desktop.json'), 'utf8'));

// [real name, repository slug, the name Look and feel mode shows today, the first year of its first era]
const OFFICE = [
	['WordCraft', 'wordcraft', 'Microsoft Word', 1983],
	['GridCraft', 'gridcraft', 'Microsoft Excel', 1985],
	['DeckCraft', 'deckcraft', 'Microsoft PowerPoint', 1987]
];
const ADOBE = [
	['PhotoCraft', 'photocraft', 'Adobe Photoshop', 1990],
	['VectorCraft', 'vectorcraft', 'Adobe Illustrator', 1987],
	['DesignCraft', 'designcraft', 'Adobe InDesign', 1999],
	['LightCraft', 'lightcraft', 'Adobe Lightroom', 2007],
	['FilmCraft', 'filmcraft', 'Adobe Premiere Pro', 1991],
	['EffectCraft', 'effectcraft', 'Adobe After Effects', 1995],
	['SoundCraft', 'soundcraft', 'Adobe Audition', 2003],
	['AniCraft', 'anicraft', 'Adobe Animate', 1996],
	['PDFCraft', 'pdfcraft', 'Adobe Acrobat', 1993],
	['TextureCraft', 'texturecraft', 'Adobe Substance 3D Painter', 2014],
	['MaterialCraft', 'materialcraft', 'Adobe Substance 3D Designer', 2010]
];
const SUITES = [['Office Suite', OFFICE], ['ArtCraft Suite', ADOBE]];
const folder = (name) => real.icons.find((entry) => entry.name === name);
const today = { enabled: true, looks: {}, choice: 2026, themeYear: undefined };

for (const [suite, apps] of SUITES) {
	test(suite + ': a desktop folder that holds its apps in order', () => {
		const entry = folder(suite);

		assert.ok(entry, suite + ' is on the desktop');
		assert.equal(entry.folder, true);
		assert.equal(entry.icon, 'assets/images/icons/desktop/folder');
		assert.deepEqual(entry.items.map((item) => item.name), apps.map((app) => app[0]));
	});

	test(suite + ': every app links to its own repository path, with its icon and credits', () => {
		for (const [name, slug] of apps) {
			const item = folder(suite).items.find((candidate) => candidate.name === name);

			assert.equal(item.link, '/emupedia-app-' + slug + '/', name);
			assert.equal(item.icon, 'assets/images/icons/desktop/' + slug, name);
			assert.ok(fs.existsSync(path.join(emuos, item.icon + '.ico')) && fs.existsSync(path.join(emuos, item.icon + '.png')), name + ' has its icon files');
			assert.match(item.credits, new RegExp('github\\.com/storytold/' + slug), name + ' credits name the upstream repository');
			assert.match(item.credits, /MIT/, name + ' credits name the licence');
			assert.equal(item.share, true, name);
		}
	});

	test(suite + ': Look and feel mode shows each app as the product, and the real name stays the key', () => {
		for (const [name, , shown, firstYear] of apps) {
			const item = folder(suite).items.find((candidate) => candidate.name === name);

			assert.equal(LookAndFeel.resolve(item, today).name, shown, name + ' today');
			assert.equal(LookAndFeel.eras(item)[0].from, firstYear, name + ' first era');

			const before = LookAndFeel.resolve(item, { ...today, choice: firstYear - 1 });

			assert.equal(before.name, LookAndFeel.eras(item)[0].name, name + ' before its first era shows its first look');
			assert.notEqual(before.name, name, name + ' does not show its real name before its first era');
			assert.equal(before.icon, 'assets/images/icons/lookandfeel/' + OLDEST_ICONS[name], name + ' before its first era shows its oldest icon');
		}
	});
}

// the icon file (under assets/images/icons/lookandfeel/) that Look and feel mode shows for each app today
const TODAY_ICONS = {
	WordCraft: 'word/2025', GridCraft: 'excel/2025', DeckCraft: 'powerpoint/2025',
	PhotoCraft: 'photoshop/2025', VectorCraft: 'illustrator/2025', DesignCraft: 'indesign/2025', LightCraft: 'lightroom/2025', FilmCraft: 'premiere-pro/2025', EffectCraft: 'after-effects/2025',
	SoundCraft: 'audition/2025', AniCraft: 'animate/2025', PDFCraft: 'acrobat/2020', TextureCraft: 'substance-3d/2021', MaterialCraft: 'substance-3d/2021'
};

// the oldest icon file of each app: the looks before it take it, so a product name is never shown with the ArtCraft animal
const OLDEST_ICONS = {
	WordCraft: 'word/1987', GridCraft: 'excel/1990', DeckCraft: 'powerpoint/1988',
	PhotoCraft: 'photoshop/2007', VectorCraft: 'illustrator/2007', DesignCraft: 'indesign/2007', LightCraft: 'lightroom/2007', FilmCraft: 'premiere-pro/2003', EffectCraft: 'after-effects/2007',
	SoundCraft: 'audition/2007', AniCraft: 'animate/1996', PDFCraft: 'acrobat/2006', TextureCraft: 'substance-3d/2021', MaterialCraft: 'substance-3d/2021'
};

// the first year of every look of every app, in order
const FROMS = {
	WordCraft: [1983, 1987, 1991, 1995, 1997, 2000, 2007, 2010, 2013, 2019, 2025],
	GridCraft: [1985, 1990, 1995, 1997, 2000, 2007, 2013, 2019, 2025],
	DeckCraft: [1987, 1988, 1995, 1997, 2000, 2007, 2013, 2019, 2025],
	PhotoCraft: [1990, 2007, 2008, 2010, 2012, 2013, 2015, 2020, 2025],
	VectorCraft: [1987, 2007, 2008, 2010, 2012, 2013, 2020, 2025],
	DesignCraft: [1999, 2007, 2008, 2010, 2012, 2013, 2020, 2025],
	LightCraft: [2007, 2008, 2010, 2012, 2017, 2020, 2025],
	FilmCraft: [1991, 2003, 2005, 2007, 2008, 2010, 2012, 2013, 2020, 2025],
	EffectCraft: [1995, 2007, 2008, 2010, 2012, 2013, 2020, 2025],
	SoundCraft: [2003, 2007, 2010, 2012, 2013, 2020, 2025],
	AniCraft: [1996, 1997, 2002, 2005, 2007, 2012, 2016, 2019, 2020, 2025],
	PDFCraft: [1993, 2006, 2008, 2012, 2015, 2020],
	TextureCraft: [2014, 2021],
	MaterialCraft: [2010, 2021]
};

// [app, a year, the icon file shown that year]: the icon of the look that is current, or the one before it when the look has none
const ICON_AT = [
	['PhotoCraft', 2009, 'photoshop/2008'], ['PhotoCraft', 2014, 'photoshop/2012'], ['PhotoCraft', 2016, 'photoshop/2015'], ['PhotoCraft', 2022, 'photoshop/2020'],
	['VectorCraft', 2007, 'illustrator/2007'], ['VectorCraft', 2009, 'illustrator/2008'], ['VectorCraft', 2016, 'illustrator/2013'], ['VectorCraft', 2022, 'illustrator/2013'], ['VectorCraft', 2025, 'illustrator/2025'],
	['GridCraft', 1992, 'excel/1990'], ['GridCraft', 1995, 'excel/1995'], ['GridCraft', 1998, 'excel/1995'], ['GridCraft', 2000, 'excel/2000'],
	['DeckCraft', 1992, 'powerpoint/1988'], ['DeckCraft', 1995, 'powerpoint/1995'], ['DeckCraft', 1998, 'powerpoint/1995'], ['DeckCraft', 2000, 'powerpoint/2000'], ['DeckCraft', 2007, 'powerpoint/2007'], ['DeckCraft', 2011, 'powerpoint/2007'], ['DeckCraft', 2013, 'powerpoint/2013'],
	['DesignCraft', 2011, 'indesign/2010'], ['DesignCraft', 2015, 'indesign/2012'], ['DesignCraft', 2022, 'indesign/2020'],
	['LightCraft', 2009, 'lightroom/2008'], ['LightCraft', 2018, 'lightroom/2017'], ['LightCraft', 2021, 'lightroom/2020'],
	['FilmCraft', 2004, 'premiere-pro/2003'], ['FilmCraft', 2006, 'premiere-pro/2005'], ['FilmCraft', 2015, 'premiere-pro/2013'], ['FilmCraft', 2021, 'premiere-pro/2020'],
	['EffectCraft', 2011, 'after-effects/2010'], ['EffectCraft', 2016, 'after-effects/2013'], ['EffectCraft', 2021, 'after-effects/2020'],
	['SoundCraft', 2008, 'audition/2007'], ['SoundCraft', 2011, 'audition/2010'], ['SoundCraft', 2021, 'audition/2020'],
	['AniCraft', 2014, 'animate/2012'], ['AniCraft', 2017, 'animate/2016'], ['AniCraft', 2021, 'animate/2020'], ['AniCraft', 2025, 'animate/2025'],
	['PDFCraft', 2007, 'acrobat/2006'], ['PDFCraft', 2010, 'acrobat/2008'], ['PDFCraft', 2013, 'acrobat/2012'], ['PDFCraft', 2016, 'acrobat/2015'], ['PDFCraft', 2021, 'acrobat/2020']
];

test('no year shows an icon from a later year, except the first icon an app has', () => {
	const items = SUITES.flatMap(([suite]) => folder(suite).items);

	for (const item of items) {
		const years = [...new Set([].concat(...LookAndFeel.eras(item).map((era) => [era.from, era.to === null ? 2026 : era.to])))];
		const oldest = LookAndFeel.resolve(item, { ...today, choice: LookAndFeel.eras(item)[0].from }).icon;

		for (let year = LookAndFeel.eras(item)[0].from; year <= 2026; year++) {
			const icon = LookAndFeel.resolve(item, { ...today, choice: year }).icon;
			const iconYear = Number(/\/(\d{4})$/.exec(icon)[1]);

			assert.ok(iconYear <= year || icon === oldest, item.name + ' in ' + year + ' shows ' + icon + ', an icon from ' + iconYear);
		}

		assert.ok(years.length > 0);
	}
});

test('every app has the looks of the history, and each year shows the icon of its time', () => {
	const item = (name) => SUITES.flatMap(([suite]) => folder(suite).items).find((candidate) => candidate.name === name);

	for (const [name, froms] of Object.entries(FROMS)) {
		assert.deepEqual(LookAndFeel.eras(item(name)).map((era) => era.from), froms, name);
	}

	for (const [name, year, file] of ICON_AT) {
		assert.equal(LookAndFeel.resolve(item(name), { ...today, choice: year }).icon, 'assets/images/icons/lookandfeel/' + file, name + ' in ' + year);
	}
});

test('the PowerPoint 2007 icon is credited to its author, as its licence asks', () => {
	const credits = folder('Office Suite').items.find((item) => item.name === 'DeckCraft').credits;

	assert.match(credits, /Sking/);
	assert.match(credits, /CC BY-NC-ND 3.0/);
});

test('every app shows a Commons icon today, and its first look takes its oldest icon', () => {
	for (const [suite, apps] of SUITES) {
		for (const [name] of apps) {
			const item = folder(suite).items.find((candidate) => candidate.name === name);

			assert.equal(LookAndFeel.resolve(item, today).icon, 'assets/images/icons/lookandfeel/' + TODAY_ICONS[name], name + ' today');
			assert.equal(LookAndFeel.resolve(item, { ...today, choice: LookAndFeel.eras(item)[0].from }).icon, 'assets/images/icons/lookandfeel/' + OLDEST_ICONS[name], name + ' in its first era');
		}
	}
});

test('under every theme every app shows a disguise name and a disguise icon, never the ArtCraft animal or its real name', () => {
	const themes = [1992, 1995, 1998, 2000];

	for (const [suite, apps] of SUITES) {
		for (const [name] of apps) {
			const item = folder(suite).items.find((candidate) => candidate.name === name);

			for (const year of themes) {
				const shown = LookAndFeel.resolve(item, { ...today, choice: undefined, themeYear: year });

				assert.ok(typeof shown.name === 'string' && shown.name !== name, name + ' in ' + year + ' shows the name ' + shown.name);
				assert.match(shown.icon, /^assets\/images\/icons\/lookandfeel\//, name + ' in ' + year + ' shows the icon ' + shown.icon);
			}
		}
	}
});

test('every icon in the Look and feel icon folders has a row in SOURCES.md, and every row has its files', () => {
	const dir = path.join(emuos, 'assets/images/icons/lookandfeel');
	const listed = [...fs.readFileSync(path.join(dir, 'SOURCES.md'), 'utf8').matchAll(/^\| `([a-z0-9-]+\/\d{4})` \|/gm)].map((match) => match[1]).sort();
	const files = new Set();

	for (const slug of fs.readdirSync(dir).filter((entry) => fs.statSync(path.join(dir, entry)).isDirectory())) {
		for (const file of fs.readdirSync(dir + '/' + slug).filter((entry) => /\.(ico|svg)$/.test(entry))) {
			files.add(slug + '/' + file.replace(/\.(ico|svg)$/, ''));
		}
	}

	assert.deepEqual([...files].sort(), listed);

	// an icon is an svg, or an ico with its png
	for (const key of listed) {
		assert.ok(fs.existsSync(path.join(dir, key + '.svg')) || (fs.existsSync(path.join(dir, key + '.ico')) && fs.existsSync(path.join(dir, key + '.png'))), key + ' has an .svg, or an .ico and a .png');
	}
});

test('Word, Excel and PowerPoint show the icon of their time under the Windows themes', () => {
	const office = folder('Office Suite').items;
	const shown = (name, year) => LookAndFeel.resolve(office.find((item) => item.name === name), { ...today, choice: undefined, themeYear: year });
	const icon = (file) => 'assets/images/icons/lookandfeel/' + file;

	assert.deepEqual(shown('WordCraft', 1992), { name: 'Microsoft Word', icon: icon('word/1991') }, 'Windows 3.1');
	assert.deepEqual(shown('WordCraft', 1995), { name: 'Microsoft Word 95', icon: icon('word/1995') }, 'Windows 95');
	assert.deepEqual(shown('WordCraft', 1998), { name: 'Microsoft Word 97', icon: icon('word/1995') }, 'Windows 98');
	assert.deepEqual(shown('WordCraft', 2000), { name: 'Microsoft Word 2000', icon: icon('word/2000') }, 'Windows ME');
	assert.deepEqual(shown('GridCraft', 1992), { name: 'Microsoft Excel', icon: icon('excel/1990') }, 'Excel under Windows 3.1');
	assert.deepEqual(shown('GridCraft', 1995), { name: 'Microsoft Excel 95', icon: icon('excel/1995') }, 'Excel under Windows 95');
	assert.deepEqual(shown('GridCraft', 1998), { name: 'Microsoft Excel 97', icon: icon('excel/1995') }, 'Excel under Windows 98');
	assert.deepEqual(shown('GridCraft', 2000), { name: 'Microsoft Excel 2000', icon: icon('excel/2000') }, 'Excel under Windows ME');
	assert.deepEqual(shown('DeckCraft', 1992), { name: 'Microsoft PowerPoint', icon: icon('powerpoint/1988') }, 'PowerPoint under Windows 3.1');
	assert.deepEqual(shown('DeckCraft', 1995), { name: 'Microsoft PowerPoint 95', icon: icon('powerpoint/1995') }, 'PowerPoint under Windows 95');
	assert.deepEqual(shown('DeckCraft', 1998), { name: 'Microsoft PowerPoint 97', icon: icon('powerpoint/1995') }, 'PowerPoint under Windows 98');
	assert.deepEqual(shown('DeckCraft', 2000), { name: 'Microsoft PowerPoint 2000', icon: icon('powerpoint/2000') }, 'PowerPoint under Windows ME');
});

test('the two suites ask for a place under Programs in the Start menu, under the names a Windows computer shows', () => {
	assert.equal(folder('Office Suite').startMenu, 'Microsoft Office');
	assert.equal(folder('ArtCraft Suite').startMenu, 'Adobe');
});

test('the suite names are used only once in the catalog, so they stay usable as keys', () => {
	const seen = new Map();

	LookAndFeel.walk(real.icons, (entry) => seen.set(entry.name, (seen.get(entry.name) || 0) + 1));

	for (const name of [...SUITES.map(([suite]) => suite), ...OFFICE.concat(ADOBE).map((app) => app[0])]) {
		assert.equal(seen.get(name), 1, name + ' appears ' + seen.get(name) + ' times');
	}
});

test('Word and Animate keep the eras with icons that were checked in the demo', () => {
	const word = folder('Office Suite').items[0];
	const animate = folder('ArtCraft Suite').items.find((item) => item.name === 'AniCraft');

	assert.deepEqual(LookAndFeel.eras(word).map((era) => era.from), [1983, 1987, 1991, 1995, 1997, 2000, 2007, 2010, 2013, 2019, 2025]);
	assert.deepEqual(LookAndFeel.eras(animate).map((era) => era.from), [1996, 1997, 2002, 2005, 2007, 2012, 2016, 2019, 2020, 2025]);
	assert.equal(LookAndFeel.resolve(word, { ...today, choice: 2008 }).name, 'Microsoft Office Word 2007');
	assert.equal(LookAndFeel.resolve(animate, { ...today, choice: 1999 }).name, 'Macromedia Flash');
});

// What the folders of the two suites show under each Windows theme, worked out from the real catalog (the page only shows what resolve says; real.ui.test.mjs
// checks that it does, for one theme)
const underTheme = (theme, suite) => folder(suite).items.map((item) => LookAndFeel.resolve(item, { enabled: true, looks: {}, choice: undefined, themeYear: real.lookandfeelThemes[theme] }));
const shownNames = (theme, suite) => underTheme(theme, suite).map((look) => look.name);

test('the Office suite shows the products of the era of the theme: Windows 95, 98 and ME', () => {
	assert.deepEqual(shownNames('windows-95', 'Office Suite'), ['Microsoft Word 95', 'Microsoft Excel 95', 'Microsoft PowerPoint 95']);
	assert.deepEqual(shownNames('windows-98', 'Office Suite'), ['Microsoft Word 97', 'Microsoft Excel 97', 'Microsoft PowerPoint 97']);
	assert.deepEqual(shownNames('windows-me', 'Office Suite'), ['Microsoft Word 2000', 'Microsoft Excel 2000', 'Microsoft PowerPoint 2000']);
});

test('the Adobe suite under Windows ME: Animate is Macromedia Flash in the year 2000, and an app that did not exist yet wears its first look', () => {
	const names = shownNames('windows-me', 'ArtCraft Suite');

	assert.equal(names.length, 11);
	assert.ok(names.includes('Macromedia Flash'), names.join(' | '));
	assert.ok(names.includes('Adobe Photoshop'), names.join(' | '));
	assert.ok(names.includes('Adobe Photoshop Lightroom'), 'Lightroom came in 2007, its first look shows: ' + names.join(' | '));
	assert.deepEqual(names.filter((name) => /Craft$/.test(name)), [], 'no real name is left: ' + names.join(' | '));
});

test('under every Windows theme every icon of both suites is a disguise, never an ArtCraft animal and never a real name', () => {
	for (const theme of Object.keys(real.lookandfeelThemes)) {
		for (const [suite] of SUITES) {
			const looks = underTheme(theme, suite);

			assert.ok(looks.length >= 3, suite + ' has its apps under ' + theme);

			for (const look of looks) {
				assert.doesNotMatch(look.name, /Craft$/, theme + ': ' + look.name);
				assert.match(look.icon, /^assets\/images\/icons\/lookandfeel\//, theme + ': ' + look.name + ' shows ' + look.icon);
			}
		}
	}
});

test('with Look and feel mode off both suites show the real names, in the order of the catalog', () => {
	const off = (suite) => folder(suite).items.map((item) => {
		const look = LookAndFeel.resolve(item, { enabled: false, looks: {}, choice: undefined, themeYear: real.lookandfeelThemes['windows-me'] });

		return typeof look.name === 'string' ? look.name : item.name;
	});

	assert.deepEqual(off('Office Suite'), ['WordCraft', 'GridCraft', 'DeckCraft']);
	assert.deepEqual(off('ArtCraft Suite'), ['PhotoCraft', 'VectorCraft', 'DesignCraft', 'LightCraft', 'FilmCraft', 'EffectCraft', 'SoundCraft', 'AniCraft', 'PDFCraft', 'TextureCraft', 'MaterialCraft']);
});

// With Look and feel mode off the folders carry no brand: "Office Suite" and "ArtCraft Suite" (the apps in them are WordCraft and PhotoCraft, not Word and Photoshop). With the
// mode on they are the folders that hold the products, "Microsoft Office Suite" and "Adobe Suite", under every theme: one era each (no "Look and feel" menu on a folder),
// starting in a year that another entry starts one in, so the periods of the era menu stay as they were.
test('the suite folders are called Office Suite and ArtCraft Suite, and Microsoft Office Suite and Adobe Suite only with Look and feel mode on', () => {
	const periods = LookAndFeel.periods(real.icons).map((period) => period.from);
	const expected = [['Office Suite', 'Microsoft Office Suite', 'Microsoft Office'], ['ArtCraft Suite', 'Adobe Suite', 'Adobe']];

	for (const [name, shown, startMenu] of expected) {
		const entry = folder(name);

		assert.ok(entry, name + ' is on the desktop');
		assert.doesNotMatch(entry.name, /Microsoft|Adobe/, name + ' is the real name, without a brand');
		assert.deepEqual(LookAndFeel.resolve(entry, { enabled: false, looks: {}, choice: undefined, themeYear: real.lookandfeelThemes['windows-me'] }), {}, name + ': mode off shows the real name');
		assert.equal(LookAndFeel.eras(entry).length, 1, name + ' has one era, so no Look and feel menu');
		assert.ok(periods.includes(LookAndFeel.eras(entry)[0].from), name + ' starts in a year that is a boundary already');
		assert.equal(entry.startMenu, startMenu, name + ': the Start menu label with the mode on');

		for (const theme of Object.keys(real.lookandfeelThemes)) {
			const look = LookAndFeel.resolve(entry, { enabled: true, looks: {}, choice: undefined, themeYear: real.lookandfeelThemes[theme] });

			assert.deepEqual(look, { name: shown }, `${name} under ${theme}: the folder icon stays, the name is ${shown}`);
		}

		assert.deepEqual(LookAndFeel.resolve(entry, { ...today, choice: 1999 }), { name: shown }, name + ' under a chosen era');
		assert.deepEqual(LookAndFeel.resolve(entry, { ...today, choice: 'default', themeYear: undefined }), { name: shown }, name + ' with the default era');
	}
});
