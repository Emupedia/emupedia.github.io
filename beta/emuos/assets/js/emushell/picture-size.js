// The size a game that draws its own canvas is asked to draw at (canvas-video.js, the Scale setting).  The game draws a whole number of times fewer pixels than the
// window has, in each direction, and the page stretches the picture to the window: a cell of a screen effect is then exactly that many screen pixels at any window size.

/** What the Scale setting can be: 1x, 0.5x, 0.33x and 0.25x of the window, which are the divisors 1, 2, 3 and 4 (the number a pixel of the game's picture is across, in screen pixels). */
export const PICTURE_DIVISORS = [1, 2, 3, 4];

/** The divisor a saved or given value means: a number, or a string of one, that is one of PICTURE_DIVISORS; anything else is Full (1). */
export function divisorOf(value) {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return PICTURE_DIVISORS.includes(number) ? number : 1;
}

/** The size, in pixels, to ask the game to draw at: the frame's box in CSS pixels (width, height) times the device pixel ratio (dpr, 1 unless a caller wants device pixels:
 * canvas-video.js passes none, because a game that draws at device resolution multiplies by the ratio itself), divided by the divisor, rounded, at least
 * one pixel each way. min: { width, height }, the smallest size the game can draw (the Xash3D engine cannot go below 320x200 and, asked for less, draws at some other size of its own):
 * a size that is smaller than it, in either way, is made larger, both ways, by as much as it takes (the shape of the box is kept). */
export function pictureSize({ width, height, dpr = 1, divisor = 1, min = null }) {
  let w = (width * dpr) / divisor, h = (height * dpr) / divisor;
  if (min && w > 0 && h > 0) {
    const k = Math.max(1, min.width / w, min.height / h);
    w *= k;
    h *= k;
  }
  const size = (pixels, least) => Math.max(1, least || 1, Math.round(pixels));
  return { width: size(w, min?.width), height: size(h, min?.height) };
}

/** The resolution the game really draws at, for the Scale labels: the size it is asked for (pictureSize of the box in CSS pixels over the divisor) times the game's density, the number
 * of pixels it draws for each one it is asked for (1 for a game that draws what it is asked; a game that draws at device resolution, as the Xash3D engine does, multiplies by the device pixel
 * ratio itself), cut to a whole pixel like the game's own canvas, at least one pixel each way. min: as for pictureSize. */
export function pictureResolution({ width, height, density = 1, divisor = 1, min = null }) {
  const asked = pictureSize({ width, height, divisor, min });
  const size = (pixels) => Math.max(1, Math.floor(pixels * density + 1e-9));            // (the engine cuts a half pixel off: 427 x 1.5 is a canvas of 640, 647 x 1.5 of 970)
  return { width: size(asked.width), height: size(asked.height) };
}

/** Calls callback() whenever the device pixel ratio changes (the window moved to another screen, the page zoomed): the CSS size of the window may stay the same then, and a
 * ResizeObserver says nothing. Returns a function that stops watching. matchMedia says it for one ratio at a time, so it is asked again for the new one after each change. */
export function watchPixelRatio(callback, win = globalThis) {
  if (typeof win.matchMedia !== 'function') return () => {};
  let query = null, stopped = false;
  const onChange = () => {
    if (stopped) return;
    arm();
    callback();
  };
  function arm() {
    query?.removeEventListener('change', onChange);
    query = win.matchMedia(`(resolution: ${win.devicePixelRatio}dppx)`);
    query.addEventListener('change', onChange);
  }
  arm();
  return () => {
    stopped = true;
    query?.removeEventListener('change', onChange);
  };
}
