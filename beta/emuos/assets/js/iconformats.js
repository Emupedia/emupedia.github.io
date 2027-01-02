// Icon file formats: pure logic, no DOM. Loaded by EmuOS as the "iconformats" module and by the Node tests and scripts.
//
// An icon in the catalog is a path without an extension. The page shows the best file that exists, in the order svg, ico, png.
// Asking the server which files exist would cost a failed request for every icon that has no svg, so the catalog lists them instead:
// "iconFormats" maps an icon path to "svg" or "png" for every icon whose best file is not an .ico. An icon that is not listed has an .ico.
// The list is written by beta/emuos/scripts/icon-formats.mjs and checked against the icon folders by the tests.

(function (root, factory) {
	if (typeof define === 'function' && define.amd) {
		define([], factory);
	} else if (typeof module === 'object' && module.exports) {
		module.exports = factory();
	} else {
		root.IconFormats = factory();
	}
} (this, function () {
	var ORDER = ['svg', 'ico', 'png'];
	// where the catalog's icons live; the icon CSS of badges and ribbons names its files itself
	var FOLDERS = ['assets/images/icons/desktop', 'assets/images/icons/lookandfeel', 'assets/images/icons/classic', 'assets/images/icons/xp', 'assets/images/icons/aero', 'assets/images/icons/flat'];

	function isFormat(value) {
		return typeof value === 'string' && ORDER.indexOf(value) !== -1;
	}

	// The best of the formats that exist, or null when none of them is an icon format.
	function best(available) {
		if (!Array.isArray(available)) {
			return null;
		}

		for (var i = 0; i < ORDER.length; i++) {
			if (available.indexOf(ORDER[i]) !== -1) {
				return ORDER[i];
			}
		}

		return null;
	}

	// The format listed for an icon path, "ico" when it has none. Only the list's own entries count, never what every object inherits.
	function formatOf(icon, formats) {
		if (formats && typeof formats === 'object' && !Array.isArray(formats) && Object.prototype.hasOwnProperty.call(formats, icon) && isFormat(formats[icon])) {
			return formats[icon];
		}

		return 'ico';
	}

	// The extension of the file to show: .svg or .png as listed, otherwise .ico, which Internet Explorer cannot draw, so it gets the .png.
	function extension(icon, formats, isIE) {
		var format = formatOf(icon, formats);

		if (format === 'ico') {
			return isIE ? '.png' : '.ico';
		}

		return '.' + format;
	}

	function url(icon, formats, isIE) {
		return icon + extension(icon, formats, isIE);
	}

	// The list for a set of file paths (relative to the folder the catalog paths start in, with forward slashes): the icons whose best
	// file is not an .ico, sorted by path.
	function manifest(files) {
		var found = {};
		var out = {};
		var keys;
		var i;

		for (i = 0; i < files.length; i++) {
			var match = /^(.+)\.(svg|ico|png)$/.exec(files[i]);

			if (match && match[1] !== '__proto__') {
				if (!Object.prototype.hasOwnProperty.call(found, match[1])) {
					found[match[1]] = [];
				}

				found[match[1]].push(match[2]);
			}
		}

		keys = Object.keys(found).sort();

		for (i = 0; i < keys.length; i++) {
			var format = best(found[keys[i]]);

			if (format !== 'ico') {
				out[keys[i]] = format;
			}
		}

		return out;
	}

	return {
		order: ORDER.slice(),
		folders: FOLDERS.slice(),
		best: best,
		extension: extension,
		url: url,
		manifest: manifest
	};
}));
