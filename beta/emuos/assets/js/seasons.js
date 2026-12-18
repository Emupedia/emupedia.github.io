// The seasonal effects: pure rules, no DOM. Loaded by EmuOS as the "seasons" module and by the Node tests.
//
// The browser keeps one key, "season": missing is Automatic (the calendar decides), "off" shows no effect, and the key of one of the seasons shows that season on
// any day. effects() says what to put on the page; EmuOS puts it there.

(function (root, factory) {
	if (typeof define === 'function' && define.amd) {
		define([], factory);
	} else if (typeof module === 'object' && module.exports) {
		module.exports = factory();
	} else {
		root.Seasons = factory();
	}
} (this, function () {
	// the seasons of the Seasonal Effects menu, in the order it lists them
	var LIST = [
		{ key: 'valentines', title: 'Valentine\'s Day' },
		{ key: 'april1st', title: 'April Fools\' Day' },
		{ key: 'easter', title: 'Easter' },
		{ key: 'halloween', title: 'Halloween' },
		{ key: 'christmas', title: 'Christmas' },
		{ key: 'newyear', title: 'New Year' }
	];

	function getEaster(year) {

		year = parseInt(year);

		var f = Math.floor;
		var jDay = 0;
		var jMonth = 0;
		var oDay = 0;
		var oMonth = 0;
		var wDay = 0;
		var wMonth = 0;

		function EasterJulian() {
			// noinspection JSUnusedAssignment
			var g = 0;
			// noinspection JSUnusedAssignment
			var i = 0;
			// noinspection JSUnusedAssignment
			var j = 0;
			// noinspection JSUnusedAssignment
			var p = 0;

			g = year % 19;
			i = (19 * g + 15) % 30;
			j = (year + f(year / 4) + i) % 7;
			p = i - j;

			jMonth = 3 + f((p + 40) / 44);
			jDay = p + 28 - 31 * f(jMonth / 4);
		}

		// The Anonymous Gregorian algorithm (Meeus / Jones / Butcher). The formula that stood here before was wrong in most years: it divided by zero in
		// some (2024 had no Easter at all) and put the date a week off in others.
		function EasterGregorian() {
			var a = year % 19;
			var b = f(year / 100);
			var c = year % 100;
			var d = f(b / 4);
			var e = b % 4;
			var g = f((b - f((b + 8) / 25) + 1) / 3);
			var h = (19 * a + b - d - g + 15) % 30;
			var i = f(c / 4);
			var k = c % 4;
			var l = (32 + 2 * e + 2 * i - h - k) % 7;
			var m = f((a + 11 * h + 22 * l) / 451);

			wMonth = f((h + l - 7 * m + 114) / 31);
			wDay = ((h + l - 7 * m + 114) % 31) + 1;
		}

		function EasterOrthodox () {
			var extra = 0;
			var tmp = 0;

			oDay = 0;
			oMonth = 0;

			if ((year > 1582) && (year <= 4099)) {
				extra = 10;

				if (year > 1600) {
					tmp = f(year / 100) - 16;
					extra = extra + tmp - f(tmp / 4);
				}

				oDay = jDay + extra;
				oMonth = jMonth;

				if ((oMonth === 3) && (oDay > 31)) {
					oMonth = 4;
					oDay = oDay - 31;
				}

				if ((oMonth === 4) && (oDay > 30)) {
					oMonth = 5;
					oDay = oDay - 30;
				}
			}
		}

		EasterJulian()
		EasterGregorian()
		EasterOrthodox()

		return {
			julian: {
				month: jMonth || -1,
				day: jDay || -1
			},
			gregorian: {
				month: wMonth || -1,
				day: wDay || -1
			},
			orthodox: {
				month: oMonth || -1,
				day: oDay || -1
			}
		}
	}

	// What the user chose: undefined for Automatic, 'off', or the key of a season. Anything else that was stored is ignored.
	function setting(value) {
		if (value === 'off') {
			return value;
		}

		for (var i = 0; i < LIST.length; i++) {
			if (LIST[i].key === value) {
				return value;
			}
		}

		return undefined;
	}

	// What to put on the page: html classes, the April popup, snow, the two countdowns, fireworks, and whether Christmas icons show (true or false, or null to
	// let the calendar decide). chosen: from setting(). date: { year, month (1 to 12), day } of today, or null when there is no clock. Automatic is the
	// calendar, the same days as ever.
	function effects(chosen, date) {
		var forced = {
			valentines: { classes: ['emuos-valentines'] },
			april1st: { classes: ['emuos-april1st'], popup: true },
			easter: { classes: ['emuos-easter'] },
			halloween: { classes: ['emuos-halloween'] },
			christmas: { snow: true, xmasCountdown: true, icons: true },
			newyear: { newyearCountdown: true, fireworks: true, icons: true }
		};
		var result = { classes: [], popup: false, snow: false, xmasCountdown: false, newyearCountdown: false, fireworks: false, icons: false };
		var key;
		var month;
		var day;
		var easter;

		if (typeof chosen === 'string') {
			if (Object.prototype.hasOwnProperty.call(forced, chosen)) {
				for (key in forced[chosen]) {
					if (Object.prototype.hasOwnProperty.call(forced[chosen], key)) {
						result[key] = forced[chosen][key];
					}
				}
			}

			return result;
		}

		result.icons = null;

		if (!date) {
			return result;
		}

		month = date.month;
		day = date.day;
		easter = getEaster(date.year);

		if (month === 2 && day === 14) {
			result.classes.push('emuos-valentines');
		}

		if (month === 4 && day === 1) {
			result.classes.push('emuos-april1st');
			result.popup = true;
		}

		if ((month === easter.gregorian.month && day === easter.gregorian.day) || (month === easter.orthodox.month && day === easter.orthodox.day)) {
			result.classes.push('emuos-easter');
		}

		if (month === 10 && day >= 29) {
			result.classes.push('emuos-halloween');
		}

		if (month === 12) {
			result.snow = true;
			result.xmasCountdown = day >= 23 && day <= 25;
			result.newyearCountdown = day >= 26;
			result.fireworks = day === 31;
		}

		return result;
	}

	// Which logo to show: 'xmas' (the Christmas logo, with the Santa hat) or 'standard'. Automatic: the Christmas logo from the 354th day of the year, which is the 20th of
	// December in a common year and the 19th in a leap year, to the 31st; the standard one from the 1st of January. A season chosen from the menu decides on its own:
	// Christmas shows the Christmas logo on any day, every other choice (and Off) the standard one. chosen and date are as for effects().
	function logo(chosen, date) {
		var year;

		if (typeof chosen === 'string') {
			return chosen === 'christmas' ? 'xmas' : 'standard';
		}

		if (!date) {
			return 'standard';
		}

		year = date.year;

		return date.month === 12 && date.day >= (((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0) ? 19 : 20) ? 'xmas' : 'standard';
	}

	return {
		list: LIST,
		easter: getEaster,
		setting: setting,
		effects: effects,
		logo: logo
	};
}));
