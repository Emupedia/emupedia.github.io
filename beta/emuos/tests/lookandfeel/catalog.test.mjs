import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// What the real catalog (assets/data/desktop.json) holds: the Office and Adobe suites and what they show under each theme, the sub-folders of Console Games, single entries (Future Cop,
// Halo) and the folder icons of each era. No page: the page shows what these say.

const here = path.dirname(fileURLToPath(import.meta.url));
const emuos = path.resolve(here, '../..');
const LookAndFeel = createRequire(import.meta.url)('../../assets/js/lookandfeel.js');
const real = JSON.parse(fs.readFileSync(path.join(emuos, 'assets/data/desktop.json'), 'utf8'));

// ---- suites
{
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

	test('the suite names are used only once in the catalog, so they stay usable as keys', () => {
		const seen = new Map();

		LookAndFeel.walk(real.icons, (entry) => seen.set(entry.name, (seen.get(entry.name) || 0) + 1));

		for (const name of [...SUITES.map(([suite]) => suite), ...OFFICE.concat(ADOBE).map((app) => app[0])]) {
			assert.equal(seen.get(name), 1, name + ' appears ' + seen.get(name) + ' times');
		}
	});

	test('Word and Animate keep the looks that were checked in the demo: a year between two looks shows the earlier one', () => {
		const word = folder('Office Suite').items[0];
		const animate = folder('ArtCraft Suite').items.find((item) => item.name === 'AniCraft');

		// (the eras themselves are the lists of FROMS above)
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
}

// ---- consolefolders
{
	// Console Games is sorted by the system a game first came out on: a sub-folder for each of Arcade, Nintendo (NES), PlayStation 1 and Xbox. A multiplayer version stays with its game.
	const consoles = real.icons.find((icon) => icon.name === 'Console Games');

	const GROUPS = {
		'Arcade': ['Pac-Man', 'Street Fighter Alpha', 'Street Fighter Multiplayer'],
		'Nintendo (NES)': ['Mario', 'Mario Multiplayer', 'Zelda'],
		'PlayStation 1': ['Future Cop: L.A.P.D.'],
		'Xbox': ['Halo: Combat Evolved']
	};

	test('Console Games holds four sub-folders and nothing loose: Arcade, Nintendo (NES), PlayStation 1, Xbox', () => {
		assert.ok(consoles, 'the folder exists');
		assert.deepEqual(consoles.items.map((item) => item.name), Object.keys(GROUPS));

		for (const folder of consoles.items) {
			assert.equal(folder.folder, true, folder.name + ' is a folder');
			assert.equal(folder.title, 'Folder', folder.name);
			assert.equal(folder.icon, 'assets/images/icons/desktop/folder', folder.name + ': the plain folder icon, which Look and feel mode draws for each era');
			assert.ok(folder.width >= 400 && folder.height >= 300, folder.name + ' window size');
			assert.ok(typeof folder.description === 'string' && folder.description.length > 20, folder.name + ' says what it holds');
			assert.ok(Array.isArray(folder.items) && folder.items.length > 0, folder.name + ' is not empty');
		}
	});

	test('each game sits in the folder of the system it first came out on', () => {
		for (const folder of consoles.items) {
			assert.deepEqual(folder.items.map((item) => item.name), GROUPS[folder.name], folder.name);
			assert.ok(folder.items.every((item) => !item.folder && typeof item.link === 'string' && item.link !== ''), folder.name + ': only games, each with a link');
		}
	});

	test('Console Games describes how it is sorted', () => {
		for (const name of Object.keys(GROUPS)) {
			assert.ok(consoles.description.includes(name), 'the description of Console Games names ' + name);
		}
	});
}

// ---- futurecop
{
	// Future Cop: L.A.P.D. (the browser port at /emupedia-game-future-cop-lapd/): a game in Windows Games and in Console Games (it came out on the PlayStation), like Halo. Which sub-folder of Console Games
	// it is in is told in the consolefolders part above. Whether it is new or featured is not pinned: those badges are taken off after a while, and then this would fail for nothing.
	const NAME = 'Future Cop: L.A.P.D.';

	const where = (items, name, path = [], found = []) => {
		for (const item of items || []) {
			if (item.name === name && item.link) {
				found.push({ folder: path.join('/') || '(desktop)', item });
			}

			where(item.items, name, [...path, item.name], found);
		}

		return found;
	};

	test('Future Cop: L.A.P.D. is in Windows Games and Console Games, as the same entry, with a window for a 4:3 game', () => {
		const entries = where(real.icons, NAME);

		assert.deepEqual(entries.map((entry) => entry.folder).sort(), ['Console Games/PlayStation 1', 'Windows Games']);

		for (const { item } of entries) {
			assert.equal(item.link, '/emupedia-game-future-cop-lapd/');
			assert.equal(item.icon, 'assets/images/icons/desktop/future-cop-lapd');
			assert.equal(item.newtab, true, 'it can be opened in a tab of its own');
			assert.equal(item.share, true);
			assert.ok(item.width >= 640 && item.height >= 480, 'a window for a 4:3 game: ' + item.width + ' x ' + item.height);
		}

		assert.deepEqual(entries[0].item, entries[1].item, 'the two copies are the same');
	});

	test('the icon is an .ico and a .png, and the credits name the port, the native port it is built on and the game\'s owner', () => {
		const { item } = where(real.icons, NAME)[0];

		for (const extension of ['.ico', '.png']) {
			assert.ok(fs.existsSync(path.join(emuos, item.icon + extension)), item.icon + extension);
		}

		assert.match(item.credits, /github\.com\/Emupedia\/emupedia-game-future-cop-lapd/, 'the Emupedia port');
		assert.match(item.credits, /github\.com\/RadiatorTwo\/future_rust_cop/, 'the native port');
		assert.match(item.credits, /Electronic Arts/, 'the game');
		assert.match(item.title, /Chrome or Edge 137/, 'what it needs, shown on hover');
	});
}

// ---- halowindow
{
	// The window that Halo: Combat Evolved opens in: 940 wide and 590 high, wherever the catalog lists it (its folders).

	const find = (items, name, found = []) => {
		for (const item of items || []) {
			if (item.name === name && item.link) {
				found.push(item);
			}

			find(item.items, name, found);
		}

		return found;
	};

	test('every Halo: Combat Evolved entry of the catalog opens a window of 940 x 590', () => {
		const entries = find(real.icons, 'Halo: Combat Evolved');

		assert.ok(entries.length >= 2, `${entries.length} entries: the two folders (the Recent Updates window shows a copy of them)`);

		for (const entry of entries) {
			assert.equal(entry.width, 940);
			assert.equal(entry.height, 590);
		}
	});
}

// ---- iconeras
{
	// iconEras: a table of the catalog, an icon (a path with no extension) to the looks it has in other times: { "<icon>": [{ "from": 1995, "to": 1996, "icon": "<another icon>" }] }. With Look and feel
	// mode on, the page shows the icon of the era it is at (the era chosen from the menu, else the year of the theme) wherever it would show <icon>: the plain folder looks like the Windows 95 folder
	// under the Windows 95 theme. LookAndFeel.iconFor says which icon.

	const FOLDER = 'assets/images/icons/desktop/folder';
	const OLD = 'assets/images/icons/lookandfeel/folder/1995';
	const table = { [FOLDER]: [{ from: 1995, to: 1996, icon: OLD }] };
	const at = (extra) => ({ enabled: true, choice: undefined, themeYear: undefined, looks: {}, ...extra });

	test('iconFor: the icon of the era of the theme, or of the era that was chosen', () => {
		assert.equal(LookAndFeel.iconFor(table, FOLDER, at({ themeYear: 1995 })), OLD, 'Windows 95');
		assert.equal(LookAndFeel.iconFor(table, FOLDER, at({ themeYear: 1996 })), OLD, 'the last year of the era');
		assert.equal(LookAndFeel.iconFor(table, FOLDER, at({ themeYear: 1998 })), FOLDER, 'Windows 98 is after it');
		assert.equal(LookAndFeel.iconFor(table, FOLDER, at({ themeYear: 1992 })), FOLDER, 'Windows 3.1 is before it');
		assert.equal(LookAndFeel.iconFor(table, FOLDER, at({ themeYear: 1998, choice: 1995 })), OLD, 'the era that was chosen wins over the theme');
		assert.equal(LookAndFeel.iconFor(table, FOLDER, at({ themeYear: 1995, choice: 2007 })), FOLDER, 'a chosen era that has no look of its own: the icon itself');
		assert.equal(LookAndFeel.iconFor(table, FOLDER, at({ themeYear: 1995, choice: 'default' })), FOLDER, 'Default is today');
		assert.equal(LookAndFeel.iconFor(table, FOLDER, at({})), FOLDER, 'a theme with no year (Basic)');
	});

	test('iconFor: the icon itself with the mode off, for an icon the table does not have, and for a table that is not one', () => {
		assert.equal(LookAndFeel.iconFor(table, FOLDER, at({ themeYear: 1995, enabled: false })), FOLDER);
		assert.equal(LookAndFeel.iconFor(table, 'assets/images/icons/desktop/joystick', at({ themeYear: 1995 })), 'assets/images/icons/desktop/joystick');
		assert.equal(LookAndFeel.iconFor(undefined, FOLDER, at({ themeYear: 1995 })), FOLDER);
		assert.equal(LookAndFeel.iconFor({ [FOLDER]: 'x' }, FOLDER, at({ themeYear: 1995 })), FOLDER);
		assert.equal(LookAndFeel.iconFor(table, FOLDER, undefined), FOLDER);
		assert.equal(LookAndFeel.iconFor({}, 'toString', at({ themeYear: 1995 })), 'toString', 'what every object has is not a key of the table');
		assert.equal(LookAndFeel.iconFor({}, '__proto__', at({ themeYear: 1995 })), '__proto__');
	});

	test('iconFor: an era with no end runs to the present, and the first era of a list that fits wins', () => {
		const open = { [FOLDER]: [{ from: 1998, icon: 'a' }, { from: 1995, to: 1997, icon: 'b' }] };

		assert.equal(LookAndFeel.iconFor(open, FOLDER, at({ themeYear: 2020 })), 'a');
		assert.equal(LookAndFeel.iconFor(open, FOLDER, at({ themeYear: 1996 })), 'b');
		assert.equal(LookAndFeel.iconFor({ [FOLDER]: [{ icon: 'no year' }, { from: 1990, to: 1999, icon: 'c' }] }, FOLDER, at({ themeYear: 1995 })), 'c', 'an era without a year is skipped');
	});

	test('validate: what is wrong with iconThemes is said', () => {
		const NEW = 'assets/images/icons/classic/folder';
		const files = [FOLDER + '.ico', FOLDER + '.png', NEW + '.svg'];
		const check = (iconThemes) => LookAndFeel.validate({ icons: [], iconThemes }, { iconExists: (file) => files.includes(file) });

		assert.deepEqual(check({ classic: { [FOLDER]: NEW }, xp: {} }), []);
		assert.deepEqual(check(undefined), []);
		assert.deepEqual(check([]), ['iconThemes: must be an object']);
		assert.deepEqual(check({ xp: 'no' }), ['iconThemes: xp must be an object']);
		assert.deepEqual(check({ classic: { [FOLDER]: 5 } }), ['iconThemes classic: ' + FOLDER + ' has no icon']);
		assert.deepEqual(check({ xp: { [FOLDER]: NEW + '-not' } }), ['iconThemes xp: icon file missing: ' + NEW + '-not.svg, or ' + NEW + '-not.ico and ' + NEW + '-not.png']);
	});

	test('validate: what is wrong with iconEras is said', () => {
		const exists = (set) => ({ iconExists: (file) => set.includes(file) });
		const files = [FOLDER + '.ico', FOLDER + '.png', OLD + '.ico', OLD + '.png'];
		const check = (iconEras, options) => LookAndFeel.validate({ icons: [], iconEras }, options);

		assert.deepEqual(check(table, exists(files)), []);
		assert.deepEqual(check(undefined), []);
		assert.deepEqual(check([]), ['iconEras: must be an object']);
		assert.deepEqual(check({ [FOLDER]: [] }), ['iconEras: ' + FOLDER + ' must be a non-empty list']);
		assert.deepEqual(check({ [FOLDER]: [{ to: 1996, icon: OLD }] }), ['iconEras: ' + FOLDER + ': era 0 has no integer from']);
		assert.deepEqual(check({ [FOLDER]: [{ from: 1995, to: 1990, icon: OLD }] }), ['iconEras: ' + FOLDER + ': era 1995 ends before it starts (to 1990)']);
		assert.deepEqual(check({ [FOLDER]: [{ from: 1998, icon: OLD }, { from: 1995, icon: OLD }] }), ['iconEras: ' + FOLDER + ': eras are not sorted by from (1995 after 1998)']);
		assert.deepEqual(check({ [FOLDER]: [{ from: 1995, to: 1997, icon: OLD }, { from: 1997, icon: OLD }] }), ['iconEras: ' + FOLDER + ': era 1995 overlaps era 1997']);
		assert.deepEqual(check({ [FOLDER]: [{ from: 1995 }] }), ['iconEras: ' + FOLDER + ': era 1995 has no icon']);
		assert.deepEqual(check(table, exists([FOLDER + '.ico', FOLDER + '.png'])), ['iconEras: icon file missing: ' + OLD + '.svg, or ' + OLD + '.ico and ' + OLD + '.png']);
		assert.deepEqual(check(table, exists([FOLDER + '.ico', FOLDER + '.png', OLD + '.png'])), ['iconEras: icon file missing: ' + OLD + '.ico']);
		assert.deepEqual(check(table, exists([OLD + '.ico', OLD + '.png'])), ['iconEras: icon file missing: ' + FOLDER + '.svg, or ' + FOLDER + '.ico and ' + FOLDER + '.png'], 'the icon the table is for has to exist too');
	});

	test('the real catalog: the folder, the open folder and Recent Updates look like Windows 95 under the Windows 95 and Windows 3.1 themes and in the eras up to 1996, and like themselves under Windows 98 and ME', () => {
		const KEYS = ['folder', 'folder-open', 'folder-gray', 'emupedia-tv', 'recent-updates'].map((name) => 'assets/images/icons/desktop/' + name);
		const OLDER = Object.fromEntries(['folder', 'folder-open', 'folder-gray', 'emupedia-tv', 'recent-updates'].map((name) => ['assets/images/icons/desktop/' + name, name + '/1995']));

		// every icon that a folder of the catalog has (the plain one, the gray one of Incomplete Games, the TV of Emupedia TV, Recent Updates) and the open folder have a look
		const used = new Set();

		LookAndFeel.walk(real.icons, (entry) => { if (entry.folder === true || Array.isArray(entry.items)) { used.add(entry.icon); } });
		used.add('assets/images/icons/desktop/folder-open');
		assert.deepEqual([...used].sort(), KEYS.slice().sort(), 'the icons that folders use are the icons of the table');
		const themes = real.lookandfeelThemes;

		assert.deepEqual(Object.keys(real.iconEras).sort(), KEYS.slice().sort());

		for (const key of KEYS) {
			const old = 'assets/images/icons/lookandfeel/' + OLDER[key];

			assert.equal(LookAndFeel.iconFor(real.iconEras, key, at({ themeYear: themes['windows-95'] })), old, key + ' under Windows 95');
			assert.equal(LookAndFeel.iconFor(real.iconEras, key, at({ themeYear: themes['windows-98'] })), key, key + ' under Windows 98');
			assert.equal(LookAndFeel.iconFor(real.iconEras, key, at({ themeYear: themes['windows-me'] })), key, key + ' under Windows ME');
			// Windows 3.x has no folder icons of its own in the pictures that we have: the Windows 95 ones are nearer to it than the Windows 98 ones, and so is every era before 1995
			assert.equal(LookAndFeel.iconFor(real.iconEras, key, at({ themeYear: themes['windows-3'] })), old, key + ' under Windows 3.1');
			assert.equal(LookAndFeel.iconFor(real.iconEras, key, at({ choice: 1988, themeYear: themes['windows-98'] })), old, key + ' in the 1988 era');
			assert.equal(LookAndFeel.iconFor(real.iconEras, key, at({ choice: 1996 })), old, key + ' in the 1996 era');
			assert.equal(LookAndFeel.iconFor(real.iconEras, key, at({ choice: 1997 })), key, key + ' in the 1997 era (Windows 98 is the plain icon)');
			assert.equal(LookAndFeel.iconFor(real.iconEras, key, at({ themeYear: themes['windows-95'], enabled: false })), key, key + ' with the mode off');
		}

		// (that the catalog as a whole is valid, with its icon files, is the validate part of lookandfeel.test.mjs)
	});
}
