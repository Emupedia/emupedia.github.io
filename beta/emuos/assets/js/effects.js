// The screen effects of the Effects submenu: pure rules, no DOM. Loaded by EmuOS as the "effects" module and by the Node tests.
//
// They are the 21 screen effects of EmuShell (emupedia-shell.git, web/canvas-video.js), drawn by EmuShell's own shaders (assets/js/emushell/) over the pixels of the whole
// page. A page has no pixels of its own to give a shader; HTML-in-Canvas does: a canvas that draws its HTML children (assets/js/screeneffect.js wraps the page in one). A
// browser without it (supported() says) has the Effects menu, disabled. The browser keeps one key, "effect": missing is Off, and the key of one of the effects shows it.

(function (root, factory) {
	if (typeof define === 'function' && define.amd) {
		define([], factory);
	} else if (typeof module === 'object' && module.exports) {
		module.exports = factory();
	} else {
		root.Effects = factory();
	}
} (this, function () {
	// the groups of EmuShell's list, and its effects with the names of effect-shaders.js, in its order
	var GROUPS = ['CRT', 'LCD and handhelds', 'Colour', 'Image'];
	var LIST = [
		{ key: 'crt', title: 'CRT', group: 0 },
		{ key: 'flatcrt', title: 'Flat CRT', group: 0 },
		{ key: 'zfast', title: 'zfast CRT', group: 0 },
		{ key: 'dotmask', title: 'Dot mask', group: 0 },
		{ key: 'phosphor', title: 'Phosphor', group: 0 },
		{ key: 'tv', title: 'TV', group: 0 },
		{ key: 'tvzero', title: 'TV (interlaced)', group: 0 },
		{ key: 'lcd', title: 'LCD', group: 1 },
		{ key: 'monolcd', title: 'Monochrome LCD', group: 1 },
		{ key: 'bevel', title: 'Bevel', group: 1 },
		{ key: 'retro', title: 'Retro', group: 1 },
		{ key: 'bead', title: 'Bead', group: 1 },
		{ key: 'rgbprinter', title: 'Dot matrix', group: 1 },
		{ key: 'grayscale', title: 'Grey', group: 2 },
		{ key: 'gbgreen', title: 'Game Boy green', group: 2 },
		{ key: 'sgbgreen', title: 'Super Game Boy', group: 2 },
		{ key: 'neon', title: 'Neon', group: 3 },
		{ key: 'emboss', title: 'Emboss', group: 3 },
		{ key: 'kuwahara', title: 'Kuwahara', group: 3 },
		{ key: 'fxaafx', title: 'FXAA', group: 3 },
		{ key: 'fsrfx', title: 'FSR 1', group: 3 }
	];

	// What was saved, as a choice: the key of an effect, or undefined (Off) for anything else.
	function setting(value) {
		var i;

		if (typeof value !== 'string') {
			return undefined;
		}

		for (i = 0; i < LIST.length; i++) {
			if (LIST[i].key === value) {
				return value;
			}
		}

		return undefined;
	}

	// What the page needs from the browser: a canvas that draws its HTML children (the "content" attribute of Chrome 155 and later), the two methods that draw them and
	// redraw them when they change, and WebGL 2 for the shaders. `win` is the window; a browser that has none of it, or a stand-in for one, gives false for each.
	function capabilities(win) {
		var found = { drawable: false, drawElementImage: false, requestPaint: false, webgl2: false };
		var canvas;
		var context;
		var probe;
		var gl;
		var lose;

		try {
			canvas = win.HTMLCanvasElement.prototype;
			context = win.CanvasRenderingContext2D.prototype;
			found.drawable = 'content' in canvas;
			found.drawElementImage = typeof context.drawElementImage === 'function';
			found.requestPaint = typeof canvas.requestPaint === 'function';
		} catch (e) {
			return found;
		}

		try {
			probe = win.document.createElement('canvas');
			gl = probe.getContext('webgl2');
			found.webgl2 = !!gl;

			// the probe's context is not kept: a page has only so many
			lose = gl && typeof gl.getExtension === 'function' ? gl.getExtension('WEBGL_lose_context') : null;

			if (lose) {
				lose.loseContext();
			}
		} catch (e) {
			found.webgl2 = false;
		}

		return found;
	}

	// True when what capabilities() found is all there is to need.
	function supported(found) {
		return !!found && found.drawable === true && found.drawElementImage === true && found.requestPaint === true && found.webgl2 === true;
	}

	return {
		list: LIST,
		groups: GROUPS,
		setting: setting,
		capabilities: capabilities,
		supported: supported
	};
}));
