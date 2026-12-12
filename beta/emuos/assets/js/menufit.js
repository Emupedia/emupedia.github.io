// Where a submenu has to move to fit the screen: pure arithmetic, no DOM. Loaded by EmuOS as the "menufit" module and by the Node tests.
//
// A submenu that would end under the taskbar (or below the screen) moves up until it fits, never above the top edge. One that would run past the right edge
// opens on the left of its row instead, or when there is no room there either is pushed in until it fits, never past the left edge. One that starts above the
// top edge or left of the left edge moves back in. The numbers are whole pixels, and a part of a pixel counts as a whole one.

(function (root, factory) {
	if (typeof define === 'function' && define.amd) {
		define([], factory);
	} else if (typeof module === 'object' && module.exports) {
		module.exports = factory();
	} else {
		root.MenuFit = factory();
	}
} (this, function () {
	// The room a menu has: { right, bottom }. A taskbar along the bottom edge covers what is under it; a taskbar along the top or a side covers nothing below
	// a menu, and neither does one that is not shown or lies outside the screen.
	// taskbar: { top, height } as the page measures it, or null.
	function limits(innerHeight, clientWidth, taskbar) {
		var bottom = innerHeight;

		if (taskbar && taskbar.height > 0 && taskbar.top > innerHeight / 2 && taskbar.top < innerHeight) {
			bottom = taskbar.top;
		}

		return { right: clientWidth, bottom: bottom };
	}

	// How far the menu has to move: { dx, dy }.
	// box: where the menu is now { left, top, right, bottom }; applied: the move it already has { x, y }, which is taken off first so that the result does not
	// depend on how many times it is worked out; rowLeft: the left edge of the row of the parent menu that opened it; limit: from limits().
	function shift(box, applied, rowLeft, limit) {
		var left = box.left - applied.x;
		var top = box.top - applied.y;
		var right = box.right - applied.x;
		var bottom = box.bottom - applied.y;
		var width = box.right - box.left;
		var dx = 0;
		var dy = 0;
		var flipped;

		if (bottom > limit.bottom) {
			dy = Math.max(-Math.ceil(bottom - limit.bottom), -Math.floor(top));
		} else if (top < 0) {
			dy = Math.ceil(-top);
		}

		if (right > limit.right) {
			flipped = Math.round(rowLeft - width + 2);
			dx = flipped >= 0 ? Math.round(flipped - left) : Math.max(-Math.ceil(right - limit.right), -Math.floor(left));
		} else if (left < 0) {
			dx = Math.ceil(-left);
		}

		// "+ 0" turns a minus zero (a menu already at the top edge) into a plain zero
		return { dx: dx + 0, dy: dy + 0 };
	}

	return {
		limits: limits,
		shift: shift
	};
}));
