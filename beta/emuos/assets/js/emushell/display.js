// The screen effects and the scalers of a game that draws its own canvas (canvas-video.js has the settings, effect-shaders.js the 21 effects, fsr-shader.js FSR 1, and the pixel-art scalers of
// the 320x200 game are run by scaler-runner.js, which is loaded with their code the first time one of them is chosen).  The game keeps drawing into its canvas; this
// makes a WebGL2 canvas of the shell right after it in the frame, copies the game's canvas into a texture on every animation frame (after the game's own draw: this callback
// is asked for from a timer, so that it is after the game's in every frame, whichever loop began first; a canvas that keeps no picture may not have it once the browser has
// shown it) and draws the effect on the
// display, one pixel of the display at a time.  The game's canvas stays in the layout and takes the keyboard and the pointer lock as before, but is not painted (opacity 0)
// from the first picture the display has drawn (not before: the game's own shows while the effect compiles); the display takes no pointer events.  With no effect (hide(), or show() never called) there is no display canvas, no loop and no copy.
//
//   const display = createDisplay({ frame, source: gameCanvas, onProblem: (message) => ... });
//   display.show('crt');     // one of EFFECT_NAMES of effect-shaders.js, 'fsr', or a scaler of scaler-shaders.js or scaler-passes.js
//   display.cleanEdge({ slopes, width, color });    // cleanEdge's settings
//   display.hide();          // no effect
//   display.pause();         // the game has ended: the loop stops, the effect and the last picture stay; display.resume() goes on
//
// The cells of an effect are the pixels of the game's canvas (uLogical): the smaller the game draws (canvas-video.js, Scale), the bigger they are on the screen.

import { EFFECT_NAMES, glslEffect } from './effect-shaders.js';
import { FSR_FRAGMENT, FSR_SHARPNESS } from './fsr-shader.js';
import { watchPixelRatio } from './picture-size.js';

const VERTEX = '#version 300 es\nin vec2 aPos;\nvoid main() { gl_Position = vec4(aPos, 0.0, 1.0); }\n';
// what a scaler made, drawn onto the display: its rows are top first, the display's bottom first
const PRESENT = '#version 300 es\nprecision highp float;\nprecision highp sampler2D;\nuniform sampler2D uTop;\nuniform vec2 uOut;\nout vec4 fragColor;\nvoid main() { fragColor = vec4(texture(uTop, vec2(gl_FragCoord.x / uOut.x, 1.0 - gl_FragCoord.y / uOut.y)).rgb, 1.0); }\n';
const isScaler = (name) => name !== 'fsr' && !EFFECT_NAMES.includes(name);

/**
 * frame: the element the game's canvas is in (it gets the class `effect` while an effect shows).  source: the game's canvas.  onProblem(message): WebGL 2 is missing, or the
 * effect does not compile on this card, or it is not one of EFFECT_NAMES; the display then shows nothing.  keepBuffer: the display's context keeps its picture after it is
 * shown, so that a test can read it.
 * Returns { show(name), hide(), pause(), resume(), copies (the frames copied so far), destroy() }.
 */
export function createDisplay({ frame, source, onProblem = () => {}, keepBuffer = false }) {
  let canvas = null, gl = null, observer = null, stopRatio = null;
  let effect = null, handle = 0, timer = 0, copies = 0, lost = false, shown = false, paused = false;
  let programs = new Map(), texture = null, texSize = [0, 0];
  // the pixel-art scalers: their code (loaded once), their runner for this context, the picture as they read it (rows top first) and the program that puts their result on the display
  let code = null, loading = null, runner = null, from = null, present = null, options = null;
  let want = [1, 1];                                                         // the size of the display: the game canvas's box in device pixels (the frame's, or the part of it that an Aspect ratio gives it)

  const measure = () => { want = [Math.max(1, Math.round((source.clientWidth || frame.clientWidth) * devicePixelRatio)), Math.max(1, Math.round((source.clientHeight || frame.clientHeight) * devicePixelRatio))]; };
  const problem = (message) => { hide(); onProblem(message); };

  function compile(type, text) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(log || 'the shader did not compile');
    }
    return shader;
  }
  // the program of an effect, made when it is first shown (null: it did not compile here)
  function programOf(name) {
    if (!programs.has(name)) {
      let entry = null;
      try {
        const p = gl.createProgram();
        gl.attachShader(p, compile(gl.VERTEX_SHADER, VERTEX));
        gl.attachShader(p, compile(gl.FRAGMENT_SHADER, name === 'fsr' ? FSR_FRAGMENT : glslEffect(name, true)));
        gl.bindAttribLocation(p, 0, 'aPos');
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
        entry = { p, u: Object.fromEntries(['uTex', 'uOut', 'uLogical', 'uAvg', 'uSharp'].map((u) => [u, gl.getUniformLocation(p, u)])) };
      } catch (error) {
        console.warn(`${name === 'fsr' ? 'FSR 1' : `the screen effect ${name}`} did not compile: ${error.message}`);
      }
      programs.set(name, entry);
    }
    return programs.get(name);
  }

  // what lives in the context (made again when a lost context comes back): one triangle over the whole display, and the texture the game's canvas is copied into
  function setup() {
    programs = new Map();
    runner = from = present = null;                                        // (made again by the next picture of a scaler)
    texSize = [0, 0];
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.bindVertexArray(gl.createVertexArray());
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const [parameter, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST]]) {
      gl.texParameteri(gl.TEXTURE_2D, parameter, value);
    }
  }

  const loadScalers = () => {
    loading ||= Promise.all([import('./scaler-runner.js'), import('./scaler-shaders.js'), import('./scaler-passes.js')])
      .then(([run, shaders, passes]) => { code = { run, shaders, passes }; })
      .catch((error) => { loading = null; if (effect && isScaler(effect)) problem(`The scalers could not be loaded: ${error.message}`); });
  };

  // the scaler `effect` on the game's picture, onto the display: made as many times as large as the display is, or the next size it can make above that, and smoothed down to it
  function drawScaled(w, h) {
    const { run, shaders, passes } = code;
    if (!(effect in shaders.SCALER_IDS) && !passes.passDefinition(effect)) return problem(`${effect} is not a scaler`);
    if (!runner) {
      runner = run.createScalerRunner(gl, true);
      present = runner.program(PRESENT);
    }
    if (!runner.supports(effect)) return problem(`${effect} needs float textures, which this graphics card does not give`);
    if (options) Object.assign(shaders.SCALER_OPTIONS.cleanedge, options);
    if (!from || from.w !== w || from.h !== h) {
      runner.reset();
      if (from) gl.deleteTexture(from.t);
      gl.activeTexture(gl.TEXTURE0);
      from = runner.makeTex(w, h);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, from.t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
    const want = Math.max(2, Math.round(Math.max(canvas.width / w, canvas.height / h)));
    const fits = passes.scalesOf(effect).filter((k) => Math.max(w, h) * k <= gl.getParameter(gl.MAX_TEXTURE_SIZE));
    const scale = fits.find((k) => k >= want) ?? fits[fits.length - 1];
    if (!scale) return problem(`${effect} makes a picture too large for this graphics card`);
    const made = runner.runScaler(effect, from, 'canvas', scale);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(present.p);
    gl.activeTexture(gl.TEXTURE0);
    runner.setLinear(made, made.w !== canvas.width || made.h !== canvas.height);
    gl.bindTexture(gl.TEXTURE_2D, made.t);
    gl.uniform1i(present.u.uTop, 0);
    gl.uniform2f(present.u.uOut, canvas.width, canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    drawn();
  }

  function drawn() {
    copies++;
    if (!shown) {                                                          // (the game's own canvas goes away only now that the display has a picture)
      shown = true;
      canvas.hidden = false;
      frame.classList.add('effect');
    }
  }

  function ensureCanvas() {
    if (canvas) return true;
    const made = document.createElement('canvas');
    made.className = 'display';
    made.setAttribute('aria-hidden', 'true');
    made.hidden = true;                                                    // (it is opaque black until it has drawn: it shows with its first picture)
    const context = made.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: keepBuffer });
    if (!context) {
      onProblem('WebGL 2 is not available in this browser, so the screen effects cannot be drawn');
      return false;
    }
    canvas = made;
    gl = context;
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      lost = true;
      shown = false;                                                       // (a lost context is black: the game's own canvas shows until the display has drawn again)
      frame.classList.remove('effect');
      canvas.hidden = true;
    });
    canvas.addEventListener('webglcontextrestored', () => { setup(); lost = false; });
    setup();
    source.after(canvas);
    if (typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(measure);
      observer.observe(frame);
      observer.observe(source);
    }
    stopRatio = watchPixelRatio(measure);                                  // (the same box on another screen is no resize)
    return true;
  }

  function draw() {
    if (lost) return;
    if (!frame.clientWidth || !frame.clientHeight) return;                 // (the stage is hidden, at the menu: nobody sees it)
    measure();                                                             // (the observer reports a box that came back only after this frame's callbacks)
    const w = source.width, h = source.height;
    if (!w || !h) return;                                                  // (the game's canvas has no size until the engine has made its window)
    if (canvas.width !== want[0] || canvas.height !== want[1]) { canvas.width = want[0]; canvas.height = want[1]; }
    if (isScaler(effect)) {
      if (code) drawScaled(w, h);                                          // (until the code is here, the game's own canvas shows)
      return;
    }
    const entry = programOf(effect);
    if (!entry) return problem(`${effect === 'fsr' ? 'FSR 1' : `The screen effect ${effect}`} does not work on this graphics card`);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);                          // (the effects read the frame bottom row first, as the renderer's own textures have it)
    if (texSize[0] === w && texSize[1] === h) {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      texSize = [w, h];
    }
    const filter = effect === 'fsr' ? gl.LINEAR : gl.NEAREST;             // (FSR reads between pixels as well; the effects read pixels)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(entry.p);
    gl.uniform1i(entry.u.uTex, 0);
    gl.uniform2f(entry.u.uOut, canvas.width, canvas.height);
    gl.uniform2f(entry.u.uLogical, w, h);
    gl.uniform1f(entry.u.uAvg, 0);
    gl.uniform1f(entry.u.uSharp, FSR_SHARPNESS);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    drawn();
  }

  // Callbacks of a frame run in the order they were asked for, and this one has to run after the game's draw. The game's loop may have started after this one (a saved effect
  // starts here when the page does, the engine when the player has clicked and the files are loaded), so the next frame is asked for from a timer: it runs after every callback
  // of this frame, and the game's callback for the next frame was asked for in this one. (Asked for from here, a display that began first would stay a frame behind the game.)
  function tick() {
    handle = 0;
    if (!effect) return;
    timer = setTimeout(() => { timer = 0; if (effect) handle = requestAnimationFrame(tick); }, 0);
    try {
      draw();
    } catch (error) {
      problem(`${effect === 'fsr' ? 'FSR 1' : 'The screen effect'} stopped: ${error.message}`);
    }
  }

  function hide() {
    effect = null;
    if (handle) cancelAnimationFrame(handle);
    if (timer) clearTimeout(timer);
    handle = timer = 0;
    shown = false;
    frame.classList.remove('effect');
    if (canvas) canvas.hidden = true;
  }

  return {
    /** Shows the effect (one of EFFECT_NAMES), the enlargement of FSR 1 ('fsr') or of a scaler, over the game's canvas, from the next frame on. */
    show(name) {
      if (!ensureCanvas()) return;
      if (isScaler(name)) loadScalers();
      effect = name;
      measure();
      if (!paused && !handle && !timer) handle = requestAnimationFrame(tick);
    },
    /** cleanEdge's settings: { slopes, width, color: '#rrggbb' }. */
    cleanEdge({ slopes, width, color }) { options = { slopes, width, color: [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255) }; },
    /** No effect: the game's canvas shows as it is, and nothing is copied. */
    hide,
    /** The game has ended: nothing is copied from now on, and the effect stays on the last picture. */
    pause() {
      paused = true;
      if (handle) cancelAnimationFrame(handle);
      if (timer) clearTimeout(timer);
      handle = timer = 0;
    },
    /** The game runs again: the chosen effect is drawn from the next frame on. */
    resume() {
      paused = false;
      if (effect && !handle && !timer) handle = requestAnimationFrame(tick);
    },
    /** The frames copied so far. */
    get copies() { return copies; },
    /** Takes the display canvas away. */
    destroy() {
      hide();
      observer?.disconnect();
      stopRatio?.();
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      canvas?.remove();
      canvas = gl = observer = stopRatio = null;
    },
  };
}
