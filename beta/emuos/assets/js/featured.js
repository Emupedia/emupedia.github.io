// The Recent Updates window: pure rules, no DOM. Loaded by EmuOS as the "featured" module and by the Node tests.
//
// An entry of the catalog (desktop.json) that is worth showing first says "featured": true; it stays in its own folder, and nothing is copied by hand. A folder that says
// "collect": "featured" holds no items of its own: list() finds every featured entry wherever it is, fill() puts a copy of each in that folder, and EmuOS shows the folder
// as the Recent Updates window. The folder's updatedOn ("2026-12-22") is the day the list was last changed, written by hand when something is featured or un-featured; the window shows it. An entry that is listed in two folders (Halo is) counts once, by its link.
// The browser keeps one key, "recentUpdatesClosed": the signature() of the list that the visitor closed the window with, so that the window opens at the start only when it holds
// something that visitor has not seen.

(function (root, factory) {
	if (typeof define === 'function' && define.amd) {
		define([], factory);
	} else if (typeof module === 'object' && module.exports) {
		module.exports = factory();
	} else {
		root.Featured = factory();
	}
} (this, function () {
	var COLLECT = 'featured';

	function isFolder(entry) {
		return entry && (entry.folder === true || Array.isArray(entry.items));
	}

	function collects(entry) {
		return !!entry && entry.collect === COLLECT;
	}

	// what tells two entries apart: the address, or the name for an entry that has none
	function keyOf(entry) {
		return typeof entry.link === 'string' && entry.link !== '' ? 'link:' + entry.link : 'name:' + entry.name;
	}

	// The featured entries, in the order of the catalog, once per key. The items of a folder that collects are not looked at: they are copies.
	function list(icons) {
		var found = [];
		var seen = {};

		(function walk(entries) {
			(entries || []).forEach(function(entry) {
				if (!entry || collects(entry)) {
					return;
				}

				if (entry.featured === true && !seen[keyOf(entry)]) {
					seen[keyOf(entry)] = true;
					found.push(entry);
				}

				if (Array.isArray(entry.items)) {
					walk(entry.items);
				}
			});
		}(icons));

		return found;
	}

	var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

	// A day of the catalog ("2026-12-22") as it reads in the window ("December 22, 2026"); the empty text for anything that is not a real day.
	function dateLabel(day) {
		var found = typeof day === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(day) : null;
		var year;
		var month;
		var date;
		var checked;

		if (!found) {
			return '';
		}

		year = parseInt(found[1], 10);
		month = parseInt(found[2], 10);
		date = parseInt(found[3], 10);
		checked = new Date(Date.UTC(year, month - 1, date));

		if (month < 1 || month > 12 || checked.getUTCFullYear() !== year || checked.getUTCMonth() !== month - 1 || checked.getUTCDate() !== date) {
			return '';
		}

		return MONTHS[month - 1] + ' ' + date + ', ' + year;
	}

	// "Last updated <day>" in the title and at the end of the description of a folder that has a valid updatedOn; once, however often it is called.
	function stamp(folder) {
		var label = dateLabel(folder.updatedOn);
		var text = 'Last updated ' + label;
		var description = typeof folder.description === 'string' ? folder.description : '';

		if (label === '') {
			return;
		}

		folder.title = text;

		if (description.slice(-text.length) !== text) {
			folder.description = description === '' ? text : description + '<br /><br />' + text;
		}
	}

	// Puts a copy of every featured entry in each folder that collects them, and returns the list it was given. A copy, so that what is done to an icon of the window (a look
	// of Look and feel mode, say) does not reach the same entry in its own folder. The folder also says when it was last updated (its updatedOn): in its tooltip, which is its title,
	// and under its description.
	function fill(icons) {
		var featured = list(icons);

		(function walk(entries) {
			(entries || []).forEach(function(entry) {
				if (!entry) {
					return;
				}

				if (collects(entry)) {
					entry.items = featured.map(function(item) {
						return JSON.parse(JSON.stringify(item));
					});
					stamp(entry);

					return;
				}

				if (Array.isArray(entry.items)) {
					walk(entry.items);
				}
			});
		}(icons));

		return icons;
	}

	// A short text for a list of entries, the same for the same entries in any order (FNV-1a over their keys): what the browser keeps to know that a visitor has seen the list.
	function signature(entries) {
		var keys = (entries || []).map(keyOf).sort();
		var text = keys.join('\n');
		var hash = 0x811c9dc5;
		var i;

		for (i = 0; i < text.length; i++) {
			hash ^= text.charCodeAt(i);
			hash = Math.imul(hash, 0x01000193) >>> 0;
		}

		return ('00000000' + hash.toString(16)).slice(-8);
	}

	// What is wrong in a catalog (the file as it is written, before fill()), one line each.
	function validate(catalog) {
		var problems = [];
		var first = null;

		(function walk(entries) {
			(entries || []).forEach(function(entry) {
				var name;

				if (!entry || typeof entry !== 'object') {
					return;
				}

				name = typeof entry.name === 'string' ? entry.name : '(no name)';

				if (typeof entry.featured !== 'undefined' && typeof entry.featured !== 'boolean') {
					problems.push(name + ': featured must be true or false');
				}

				if (typeof entry.collect !== 'undefined') {
					if (entry.collect !== COLLECT) {
						problems.push(name + ': collect must be "' + COLLECT + '"');
					} else {
						if (Array.isArray(entry.items) && entry.items.length) {
							problems.push(name + ': a folder that collects holds no items of its own');
						}

						if (entry.featured === true) {
							problems.push(name + ': a folder that collects cannot be featured');
						}

						// the day the list was last changed is written by hand, and shown as "Last updated": it has to be there, and be a day
						if (dateLabel(entry.updatedOn) === '') {
							problems.push(name + ': updatedOn must be the day the list was last changed, like 2026-12-22');
						}

						if (first !== null) {
							problems.push(name + ': only one folder can collect the featured entries (' + first + ' does already)');
						} else {
							first = name;
						}
					}

					return;
				}

				if (isFolder(entry)) {
					walk(entry.items);
				}
			});
		}(catalog && catalog.icons));

		return problems;
	}

	return {
		list: list,
		fill: fill,
		signature: signature,
		dateLabel: dateLabel,
		validate: validate,
		collects: collects
	};
}));
