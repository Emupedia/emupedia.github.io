// Look and feel mode: pure era logic, no DOM. Loaded by EmuOS as the "lookandfeel" module and by the Node tests.

(function (root, factory) {
	if (typeof define === 'function' && define.amd) {
		define([], factory);
	} else if (typeof module === 'object' && module.exports) {
		module.exports = factory();
	} else {
		root.LookAndFeel = factory();
	}
} (this, function () {
	function isYear(value) {
		return typeof value === 'number' && isFinite(value) && Math.floor(value) === value;
	}

	// The eras of an entry with the end of each period worked out and a missing name or icon inherited from the previous era.
	// The eras before the first icon take that first icon, so a product name never shows with the real app icon while any icon exists.
	// An era without an integer "from" is skipped. "to" is null for an era that runs to the present.
	function eras(entry) {
		var list = [];
		var out = [];
		var name;
		var icon;
		var first;
		var i;

		if (!entry || !Array.isArray(entry.lookandfeel)) {
			return out;
		}

		for (i = 0; i < entry.lookandfeel.length; i++) {
			if (entry.lookandfeel[i] && isYear(entry.lookandfeel[i].from)) {
				list.push(entry.lookandfeel[i]);
			}
		}

		for (i = 0; i < list.length; i++) {
			if (typeof list[i].name === 'string') {
				name = list[i].name;
			}

			if (typeof list[i].icon === 'string') {
				icon = list[i].icon;
			}

			out.push({
				from: list[i].from,
				to: isYear(list[i].to) ? list[i].to : (i + 1 < list.length ? list[i + 1].from - 1 : null),
				name: name,
				icon: icon
			});
		}

		// the eras before the first icon take it (when no era has an icon there is nothing to take)
		for (first = 0; first < out.length && typeof out[first].icon !== 'string'; first++) { /* find the first era with an icon */ }

		for (i = 0; i < first && first < out.length; i++) {
			out[i].icon = out[first].icon;
		}

		return out;
	}

	function hasEras(entry) {
		return eras(entry).length > 0;
	}

	function eraFor(entry, year) {
		var list = eras(entry);

		for (var i = 0; i < list.length; i++) {
			if (year >= list[i].from && (list[i].to === null || year <= list[i].to)) {
				return list[i];
			}
		}

		return null;
	}

	// The year an entry is shown at, first match wins: its own pick, the chosen era, the theme year (unless the choice is "default"),
	// its lookandfeelDefault, its newest era.
	function yearFor(entry, ctx) {
		var list = eras(entry);
		var looks;

		if (!list.length) {
			return null;
		}

		ctx = ctx || {};
		looks = ctx.looks && typeof ctx.looks === 'object' && !Array.isArray(ctx.looks) ? ctx.looks : {};

		if (typeof entry.name === 'string' && Object.prototype.hasOwnProperty.call(looks, entry.name) && isYear(looks[entry.name]) && eraFor(entry, looks[entry.name]) !== null) {
			return looks[entry.name];
		}

		if (isYear(ctx.choice)) {
			return ctx.choice;
		}

		if (ctx.choice !== 'default' && isYear(ctx.themeYear)) {
			return ctx.themeYear;
		}

		if (isYear(entry.lookandfeelDefault)) {
			return entry.lookandfeelDefault;
		}

		return list[list.length - 1].from;
	}

	// {} means show the real name and icon.
	// A year before the first era shows that first era, so that a theme from before a product existed does not show the real app next to
	// the disguised ones. A gap between eras and the time after an ended product show the real name and icon.
	function resolve(entry, ctx) {
		var out = {};
		var year;
		var era;
		var first;

		if (!ctx || ctx.enabled !== true) {
			return out;
		}

		year = yearFor(entry, ctx);

		if (year === null) {
			return out;
		}

		era = eraFor(entry, year);

		if (!era) {
			first = eras(entry)[0];

			if (first && year < first.from) {
				era = first;
			}
		}

		if (!era) {
			return out;
		}

		if (typeof era.name === 'string') {
			out.name = era.name;
		}

		if (typeof era.icon === 'string') {
			out.icon = era.icon;
		}

		return out;
	}

	// The icon to show where the page would show icon (a path with no extension): the catalog's iconEras table maps an icon to the looks it has in other times,
	// { "<icon>": [{ "from": 1995, "to": 1996, "icon": "<another icon>" }] } ("to" missing: to the present). With the mode on, the year is the era that was chosen
	// (not "default"), else the year of the theme; the first era that holds it gives its icon. No table, no entry, no era for the year, or the mode off: the icon itself.
	function iconFor(table, icon, ctx) {
		var list = table && typeof table === 'object' && Object.prototype.hasOwnProperty.call(table, icon) ? table[icon] : null;
		var year = null;
		var i;

		if (!ctx || ctx.enabled !== true || !Array.isArray(list)) {
			return icon;
		}

		if (isYear(ctx.choice)) {
			year = ctx.choice;
		} else if (ctx.choice !== 'default' && isYear(ctx.themeYear)) {
			year = ctx.themeYear;
		}

		if (year === null) {
			return icon;
		}

		for (i = 0; i < list.length; i++) {
			if (list[i] && isYear(list[i].from) && year >= list[i].from && (!isYear(list[i].to) || year <= list[i].to) && typeof list[i].icon === 'string') {
				return list[i].icon;
			}
		}

		return icon;
	}

	// Calls visit(entry) for every entry in the catalog, going into the items of folders.
	function walk(icons, visit) {
		if (!Array.isArray(icons)) {
			return;
		}

		for (var i = 0; i < icons.length; i++) {
			if (icons[i] && typeof icons[i] === 'object') {
				visit(icons[i]);
				walk(icons[i].items, visit);
			}
		}
	}

	function hasAny(icons) {
		var found = false;

		walk(icons, function (entry) {
			if (hasEras(entry)) {
				found = true;
			}
		});

		return found;
	}

	// The periods between the years in which any entry's era starts or ends, newest first. The newest one has to: null.
	function periods(icons) {
		var seen = {};
		var bounds = [];
		var out = [];
		var i;

		walk(icons, function (entry) {
			var list = eras(entry);

			for (var j = 0; j < list.length; j++) {
				seen[list[j].from] = true;

				if (list[j].to !== null) {
					seen[list[j].to + 1] = true;
				}
			}
		});

		for (i in seen) {
			if (Object.prototype.hasOwnProperty.call(seen, i)) {
				bounds.push(parseInt(i, 10));
			}
		}

		bounds.sort(function (a, b) {
			return a - b;
		});

		for (i = bounds.length - 1; i >= 0; i--) {
			out.push({ from: bounds[i], to: i + 1 < bounds.length ? bounds[i + 1] - 1 : null });
		}

		return out;
	}

	function periodLabel(period) {
		if (period.to === null) {
			return period.from + '–present';
		}

		return period.to === period.from ? String(period.from) : period.from + '–' + period.to;
	}

	// Groups entries that have a numeric "from" by decade, newest decade first, keeping the input order inside a group.
	function decadeGroups(entries) {
		var byDecade = {};
		var decades = [];
		var out = [];
		var i;

		for (i = 0; i < entries.length; i++) {
			var decade = Math.floor(entries[i].from / 10) * 10;

			if (!byDecade[decade]) {
				byDecade[decade] = [];
				decades.push(decade);
			}

			byDecade[decade].push(entries[i]);
		}

		decades.sort(function (a, b) {
			return b - a;
		});

		for (i = 0; i < decades.length; i++) {
			out.push({ label: decades[i] + 's', entries: byDecade[decades[i]] });
		}

		return out;
	}

	// The problems in a catalog ({icons, lookandfeelThemes, iconEras}) as a list of messages, empty when it is clean.
	// options.iconExists(file) is asked about "<icon>.svg", "<icon>.ico" and "<icon>.png" for every era icon, and for every icon of iconEras and its eras, when given:
	// an era icon needs an .svg, or both an .ico and a .png.
	function validate(catalog, options) {
		var problems = [];
		var links = {};
		var iconExists = options && typeof options.iconExists === 'function' ? options.iconExists : null;
		var themes;
		var id;

		// an icon needs an .svg, or both an .ico and a .png
		function checkFiles(label, icon) {
			var hasIco;
			var hasPng;

			if (!iconExists || iconExists(icon + '.svg')) {
				return;
			}

			hasIco = iconExists(icon + '.ico');
			hasPng = iconExists(icon + '.png');

			if (!hasIco && !hasPng) {
				problems.push(label + ': icon file missing: ' + icon + '.svg, or ' + icon + '.ico and ' + icon + '.png');
			} else if (!hasIco) {
				problems.push(label + ': icon file missing: ' + icon + '.ico');
			} else if (!hasPng) {
				problems.push(label + ': icon file missing: ' + icon + '.png');
			}
		}

		walk(catalog && catalog.icons, function (entry) {
			var name = typeof entry.name === 'string' ? entry.name : '(unnamed)';
			var raw = entry.lookandfeel;
			var prev = null;
			var data;
			var era;
			var i;

			if (typeof raw !== 'undefined') {
				if (!Array.isArray(raw) || !raw.length) {
					problems.push(name + ': lookandfeel must be a non-empty list');
				} else {
					for (i = 0; i < raw.length; i++) {
						era = raw[i];

						if (!era || !isYear(era.from)) {
							problems.push(name + ': era ' + i + ' has no integer from');
							continue;
						}

						if (prev !== null) {
							if (era.from <= prev.from) {
								problems.push(name + ': eras are not sorted by from (' + era.from + ' after ' + prev.from + ')');
							} else if (isYear(prev.to) && prev.to >= era.from) {
								problems.push(name + ': era ' + prev.from + ' overlaps era ' + era.from);
							}
						}

						if (isYear(era.to) && era.to < era.from) {
							problems.push(name + ': era ' + era.from + ' ends before it starts (to ' + era.to + ')');
						}

						if (typeof era.icon === 'string') {
							checkFiles(name, era.icon);
						}

						prev = era;
					}

					if (typeof entry.lookandfeelDefault !== 'undefined' && (!isYear(entry.lookandfeelDefault) || !eraFor(entry, entry.lookandfeelDefault))) {
						problems.push(name + ': lookandfeelDefault ' + entry.lookandfeelDefault + ' is not inside any era');
					}
				}
			}

			if (typeof entry.link === 'string') {
				data = JSON.stringify([entry.lookandfeel, entry.lookandfeelDefault]);

				if (!Object.prototype.hasOwnProperty.call(links, entry.link)) {
					links[entry.link] = data;
				} else if (links[entry.link] !== data) {
					problems.push(name + ': copies with link ' + entry.link + ' carry different lookandfeel data');
				}
			}
		});

		if (catalog && typeof catalog.iconEras !== 'undefined') {
			if (!catalog.iconEras || typeof catalog.iconEras !== 'object' || Array.isArray(catalog.iconEras)) {
				problems.push('iconEras: must be an object');
			} else {
				Object.keys(catalog.iconEras).forEach(function (key) {
					var list = catalog.iconEras[key];
					var label = 'iconEras: ' + key;
					var last = null;
					var era;
					var i;

					checkFiles('iconEras', key);

					if (!Array.isArray(list) || !list.length) {
						problems.push(label + ' must be a non-empty list');
						return;
					}

					for (i = 0; i < list.length; i++) {
						era = list[i];

						if (!era || !isYear(era.from)) {
							problems.push(label + ': era ' + i + ' has no integer from');
							continue;
						}

						if (last !== null) {
							if (era.from <= last.from) {
								problems.push(label + ': eras are not sorted by from (' + era.from + ' after ' + last.from + ')');
							} else if (isYear(last.to) && last.to >= era.from) {
								problems.push(label + ': era ' + last.from + ' overlaps era ' + era.from);
							}
						}

						if (isYear(era.to) && era.to < era.from) {
							problems.push(label + ': era ' + era.from + ' ends before it starts (to ' + era.to + ')');
						}

						if (typeof era.icon !== 'string') {
							problems.push(label + ': era ' + era.from + ' has no icon');
						} else {
							checkFiles('iconEras', era.icon);
						}

						last = era;
					}
				});
			}
		}

		if (catalog && typeof catalog.iconThemes !== 'undefined') {
			if (!catalog.iconThemes || typeof catalog.iconThemes !== 'object' || Array.isArray(catalog.iconThemes)) {
				problems.push('iconThemes: must be an object');
			} else {
				Object.keys(catalog.iconThemes).forEach(function (name) {
					var set = catalog.iconThemes[name];
					var where = 'iconThemes ' + name;

					if (!set || typeof set !== 'object' || Array.isArray(set)) {
						problems.push('iconThemes: ' + name + ' must be an object');
						return;
					}

					Object.keys(set).forEach(function (key) {
						// the icon that is replaced is one the page has a file of
						if (iconExists && !iconExists(key + '.svg') && !iconExists(key + '.ico') && !iconExists(key + '.png')) {
							problems.push(where + ': icon file missing: ' + key);
						}

						if (typeof set[key] !== 'string') {
							problems.push(where + ': ' + key + ' has no icon');
						} else {
							checkFiles(where, set[key]);
						}
					});
				});
			}
		}

		if (catalog && typeof catalog.lookandfeelThemes !== 'undefined') {
			themes = catalog.lookandfeelThemes;

			if (!themes || typeof themes !== 'object' || Array.isArray(themes)) {
				problems.push('lookandfeelThemes: must be an object');
			} else {
				for (id in themes) {
					if (Object.prototype.hasOwnProperty.call(themes, id) && (!isYear(themes[id]) || themes[id] < 1980 || themes[id] > 2100)) {
						problems.push('lookandfeelThemes: ' + id + ' must be a year between 1980 and 2100');
					}
				}
			}
		}

		return problems;
	}

	return {
		isYear: isYear,
		hasEras: hasEras,
		eras: eras,
		eraFor: eraFor,
		yearFor: yearFor,
		resolve: resolve,
		iconFor: iconFor,
		walk: walk,
		hasAny: hasAny,
		periods: periods,
		periodLabel: periodLabel,
		decadeGroups: decadeGroups,
		validate: validate
	};
}));
