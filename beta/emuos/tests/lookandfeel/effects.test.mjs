import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const Effects = createRequire(import.meta.url)('../../assets/js/effects.js');

// The Effects submenu of the Themes menu has the screen effects of EmuShell (emupedia-shell.git, web/canvas-video.js and effect-shaders.js), drawn by EmuShell's own shaders.
// They need the pixels of the page, which HTML-in-Canvas gives (a canvas that draws its HTML children), so the menu is there, but disabled, in a browser without it.
// The rules (what is listed, what is saved, whether the browser can do it) are here, where Node tests them; effects.ui.test.mjs checks that the page shows what they say.
test('the list is the 21 screen effects of EmuShell, under the names it gives them, in its order', () => {
	assert.deepEqual(Effects.list.map((effect) => [effect.key, effect.title]), [
		['crt', 'CRT'], ['flatcrt', 'Flat CRT'], ['zfast', 'zfast CRT'], ['dotmask', 'Dot mask'], ['phosphor', 'Phosphor'], ['tv', 'TV'], ['tvzero', 'TV (interlaced)'],
		['lcd', 'LCD'], ['monolcd', 'Monochrome LCD'], ['bevel', 'Bevel'], ['retro', 'Retro'], ['bead', 'Bead'], ['rgbprinter', 'Dot matrix'],
		['grayscale', 'Grey'], ['gbgreen', 'Game Boy green'], ['sgbgreen', 'Super Game Boy'],
		['neon', 'Neon'], ['emboss', 'Emboss'], ['kuwahara', 'Kuwahara'], ['fxaafx', 'FXAA'], ['fsrfx', 'FSR 1']
	]);
});

test('the effects are in four groups that follow EmuShell: CRT, LCD and handhelds, Colour, Image', () => {
	assert.deepEqual(Effects.groups, ['CRT', 'LCD and handhelds', 'Colour', 'Image']);
	assert.deepEqual(Effects.list.map((effect) => effect.group), [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 3]);
});

test('only the key of an effect is a choice: Off, nothing saved and anything else mean no effect', () => {
	for (const effect of Effects.list) {
		assert.equal(Effects.setting(effect.key), effect.key, effect.key);
	}

	for (const value of ['off', undefined, null, '', 'CRT', 'crt ', 'fsr', 'toString', '__proto__', 'hasOwnProperty', 3, true, {}, [], ['crt']]) {
		assert.equal(Effects.setting(value), undefined, JSON.stringify(value));
	}
});

// what the page needs from the browser: the canvas that draws its HTML children (the content attribute of Chrome 155 and later), the two methods that draw and redraw
// them, and WebGL 2 for the shaders
const caps = (changes = {}) => ({ drawable: true, drawElementImage: true, requestPaint: true, webgl2: true, ...changes });

test('the browser can do the effects only when it has all four things', () => {
	assert.equal(Effects.supported(caps()), true);

	for (const missing of ['drawable', 'drawElementImage', 'requestPaint', 'webgl2']) {
		assert.equal(Effects.supported(caps({ [missing]: false })), false, 'no ' + missing);
	}

	for (const value of [undefined, null, {}, 'yes', 1, caps({ webgl2: 'true' })]) {
		assert.equal(Effects.supported(value), false, JSON.stringify(value));
	}
});

// a window as far as capabilities() looks at it
const windowLike = ({ canvas = { content: '', requestPaint() {} }, context = { drawElementImage() {} }, gl = {} } = {}) => ({
	HTMLCanvasElement: { prototype: canvas },
	CanvasRenderingContext2D: { prototype: context },
	document: { createElement: () => ({ getContext: (kind) => (kind === 'webgl2' ? gl : null) }) }
});

test('capabilities() reads them from a window, and a window without them (an older browser) has none', () => {
	assert.deepEqual(Effects.capabilities(windowLike()), caps());
	assert.deepEqual(Effects.capabilities(windowLike({ canvas: { requestPaint() {} } })), caps({ drawable: false }));
	assert.deepEqual(Effects.capabilities(windowLike({ canvas: { content: '' } })), caps({ requestPaint: false }));
	assert.deepEqual(Effects.capabilities(windowLike({ context: {} })), caps({ drawElementImage: false }));
	assert.deepEqual(Effects.capabilities(windowLike({ gl: null })), caps({ webgl2: false }));
	assert.deepEqual(Effects.capabilities({}), { drawable: false, drawElementImage: false, requestPaint: false, webgl2: false });
	assert.deepEqual(Effects.capabilities(undefined), { drawable: false, drawElementImage: false, requestPaint: false, webgl2: false });
	assert.equal(Effects.supported(Effects.capabilities(windowLike())), true);
	assert.equal(Effects.supported(Effects.capabilities(windowLike({ context: {} }))), false);
});
