import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

// Where a submenu has to move so that it fits the screen: pure arithmetic, so it is checked here without a page. menufit.ui.test.mjs only checks that the page
// uses it (a menu really ends up above the taskbar).
const MenuFit = createRequire(import.meta.url)('../../assets/js/menufit.js');

const box = (left, top, width, height) => ({ left, top, right: left + width, bottom: top + height });
const none = { x: 0, y: 0 };
const screen = { right: 1000, bottom: 660 };

test('limits: a taskbar along the bottom edge ends the room, any other one does not', () => {
	assert.deepEqual(MenuFit.limits(700, 1000, { top: 660, height: 40 }), { right: 1000, bottom: 660 });
	assert.deepEqual(MenuFit.limits(700, 1000, null), { right: 1000, bottom: 700 }, 'no taskbar');
	assert.deepEqual(MenuFit.limits(700, 1000, { top: 0, height: 40 }), { right: 1000, bottom: 700 }, 'a taskbar along the top covers nothing below');
	assert.deepEqual(MenuFit.limits(700, 1000, { top: 0, height: 700 }), { right: 1000, bottom: 700 }, 'a taskbar along a side covers nothing below');
	assert.deepEqual(MenuFit.limits(700, 1000, { top: 660, height: 0 }), { right: 1000, bottom: 700 }, 'a taskbar that is not shown');
	assert.deepEqual(MenuFit.limits(700, 1000, { top: 700, height: 40 }), { right: 1000, bottom: 700 }, 'a taskbar below the screen');
});

test('a menu that fits does not move', () => {
	assert.deepEqual(MenuFit.shift(box(300, 100, 200, 300), none, 280, screen), { dx: 0, dy: 0 });
	// touching the edges is fitting
	assert.deepEqual(MenuFit.shift(box(0, 0, 1000, 660), none, 0, screen), { dx: 0, dy: 0 });
});

test('a menu that ends under the taskbar moves up by what is missing', () => {
	assert.deepEqual(MenuFit.shift(box(300, 400, 200, 300), none, 280, screen), { dx: 0, dy: -40 });
	// a part of a pixel counts as a whole one
	assert.deepEqual(MenuFit.shift(box(300, 400, 200, 260.2), none, 280, screen), { dx: 0, dy: -1 });
});

test('a menu taller than the room is moved to the top edge, not further', () => {
	assert.deepEqual(MenuFit.shift(box(300, 20, 200, 800), none, 280, screen), { dx: 0, dy: -20 });
	assert.deepEqual(MenuFit.shift(box(300, 20.6, 200, 800), none, 280, screen), { dx: 0, dy: -20 }, 'never above the top edge');
	assert.deepEqual(MenuFit.shift(box(300, 0, 200, 800), none, 280, screen), { dx: 0, dy: 0 });
});

test('a menu that starts above the top edge moves down', () => {
	assert.deepEqual(MenuFit.shift(box(300, -12.4, 200, 100), none, 280, screen), { dx: 0, dy: 13 });
});

test('a menu that runs past the right edge opens on the left of its row when there is room there', () => {
	// the row is at 300, the menu is 200 wide and would start at 520: it starts at 300 - 200 + 2 = 102, 418 px to the left
	assert.deepEqual(MenuFit.shift(box(520, 100, 200, 300), none, 300, { right: 700, bottom: 660 }), { dx: -418, dy: 0 });
});

test('a menu that runs past the right edge and has no room on the left of its row is pushed in until it fits', () => {
	// the row is at 50: the other side would start at 50 - 400 + 2, left of the screen
	assert.deepEqual(MenuFit.shift(box(70, 100, 400, 300), none, 50, { right: 440, bottom: 660 }), { dx: -30, dy: 0 });
	// pushed in, but never past the left edge
	assert.deepEqual(MenuFit.shift(box(10, 100, 600, 300), none, 5, { right: 440, bottom: 660 }), { dx: -10, dy: 0 });
});

test('a menu that starts left of the screen moves right', () => {
	assert.deepEqual(MenuFit.shift(box(-4.5, 100, 200, 300), none, 0, screen), { dx: 5, dy: 0 });
});

test('both directions are worked out together', () => {
	assert.deepEqual(MenuFit.shift(box(520, 500, 200, 300), none, 300, { right: 700, bottom: 660 }), { dx: -418, dy: -140 });
});

test('the move is worked out from where the menu would be without it, so doing it again gives the same result', () => {
	const cases = [
		[box(300, 400, 200, 300), 280, screen],
		[box(520, 100, 200, 300), 300, { right: 700, bottom: 660 }],
		[box(70, 100, 400, 300), 50, { right: 440, bottom: 660 }],
		[box(300, -12.4, 200, 100), 280, screen],
		[box(520, 500, 200, 300), 300, { right: 700, bottom: 660 }]
	];

	for (const [natural, rowLeft, limit] of cases) {
		const first = MenuFit.shift(natural, none, rowLeft, limit);
		const moved = box(natural.left + first.dx, natural.top + first.dy, natural.right - natural.left, natural.bottom - natural.top);
		const again = MenuFit.shift(moved, { x: first.dx, y: first.dy }, rowLeft, limit);

		assert.deepEqual(again, first, 'the second time for ' + JSON.stringify(natural));
	}
});

test('a menu that moved and now has room is put back where it was', () => {
	// it was moved up by 40 because the screen was small; on a bigger screen it is back at its own place
	assert.deepEqual(MenuFit.shift(box(300, 360, 200, 300), { x: 0, y: -40 }, 280, { right: 1000, bottom: 800 }), { dx: 0, dy: 0 });
});
