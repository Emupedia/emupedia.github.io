// noinspection ThisExpressionReferencesGlobalObjectJS
(function (global) {
	"use strict";

	// The snow is drawn in one of two ways. In a desktop Chromium browser with a graphics card, a worker draws every flake
	// on one canvas, so the page's own thread does no work at all for the snow. Everywhere else each flake is an element
	// with its own animation. Both ways take a flake's look and its path from the same functions, so it falls the same
	// either way.
	// This file is also the worker's script: loaded in a worker it only runs the drawing loop, see runWorker.

	var DEFAULT_FLAKE_BASE = "assets/images/effects/snowflakes/flake_";
	var FULL_2D_ROTATION_MAX = 440;
	var MIN_2D_ROTATION = 90;
	var SLIGHT_2D_ROTATION_MAX = 240;
	var SHAKE_PERIOD = 3;
	var SHAKE_AMPLITUDE = 80;
	var SAMPLE_INTERVAL = 0.3;
	var KEYFRAME_CACHE_LIMIT = 512;
	// how often the scheduler starts the flakes that are due and recycles the ones that have landed, in milliseconds
	var TICK_INTERVAL = 500;
	// how long a flake that has landed waits below the page to be recycled, far longer than the scheduler can be late
	var HOLD_SECONDS = 120;
	// where a flake starts above the top of its container, in pixels, the same as "top" in the stylesheet
	var FLAKE_TOP = -200;
	// how long one turn of a spinning flake takes, in milliseconds, the same as "emuos-spin" in the stylesheet
	var SPIN_PERIOD = 2000;
	// the number of flake pictures: flake_1.svg, flake_2.svg and so on
	var FLAKE_IMAGES = 6;
	// the smallest and the largest size of a flake, in pixels
	var FLAKE_MIN_SIZE = 12;
	var FLAKE_MAX_SIZE = 38;
	// the free edge around every picture on the sheet the worker draws from, in pixels
	var SHEET_PADDING = 1;
	// the canvas of the worker is kept within the number of pixels of a 4K screen
	var MAX_CANVAS_PIXELS = 3840 * 2160;
	// how long the worker has to answer before the flakes are drawn as elements instead, in milliseconds
	var WORKER_TIMEOUT = 5000;
	// the address of this file, which the worker is started from
	var scriptUrl = global.document && global.document.currentScript ? global.document.currentScript.src : "";
	var fastGraphics = null;
	var keyframeCache = {};
	var keyframeCacheKeys = [];
	var flakePreloadPromise = null;

	function random(min, max) {
		return min + Math.random() * (max - min);
	}

	function getSpeedMultiplier(speed) {
		return 50 / speed;
	}

	function shouldSpin3d(spinRate) {
		return Math.random() * 100 < spinRate;
	}

	function randomSignedDegrees(minAbs, maxAbs) {
		var sign = Math.random() < 0.5 ? -1 : 1;

		return sign * Math.round(random(minAbs, maxAbs));
	}

	function randomFallRotate2d(spin3d) {
		if (spin3d) {
			return randomSignedDegrees(180, FULL_2D_ROTATION_MAX);
		}

		return randomSignedDegrees(MIN_2D_ROTATION, SLIGHT_2D_ROTATION_MAX);
	}

	function getFlakeSrc(flakeBase, flakeIndex) {
		return flakeBase + flakeIndex + ".svg";
	}

	function preloadFlakeImages(flakeBase) {
		if (flakePreloadPromise) {
			return flakePreloadPromise;
		}

		var indexes = [];
		var i;

		for (i = 1; i <= FLAKE_IMAGES; i++) {
			indexes.push(i);
		}

		flakePreloadPromise = Promise.all(indexes.map(function (flakeIndex) {
			return new Promise(function (resolve) {
				var image = new Image();

				image.decoding = "async";
				image.onload = function () {
					resolve(image);
				};
				image.onerror = function () {
					resolve(null);
				};
				image.src = getFlakeSrc(flakeBase, flakeIndex);
			});
		}));

		return flakePreloadPromise;
	}

	function applyFlakeSrc(image, flakeBase, flakeIndex) {
		var src = getFlakeSrc(flakeBase, flakeIndex);
		var indexKey = String(flakeIndex);

		if (image.dataset.flakeIndex !== indexKey) {
			image.dataset.flakeIndex = indexKey;
			image.src = src;
		}
	}

	function mergeOptions(options) {
		options = options || {};

		return {
			count: options.count != null ? options.count : 100,
			speed: options.speed != null ? options.speed : 25,
			spinRate: options.spinRate != null ? options.spinRate : 15,
			loop: options.loop !== false,
			fixed: options.fixed === true,
			flakeBase: options.flakeBase || DEFAULT_FLAKE_BASE
		};
	}

	function createFlakeElement() {
		var flake = document.createElement("div");
		var image = document.createElement("img");

		flake.className = "snowfall-flake";
		image.alt = "";
		image.decoding = "async";
		image.draggable = false;
		flake.appendChild(image);

		return flake;
	}

	function bucketMotion(duration, rotateEnd, shakeOffset, leftPercent) {
		return {
			duration: Math.round(duration * 4) / 4,
			rotateEnd: Math.round(rotateEnd / 15) * 15,
			shakeOffset: Math.round(shakeOffset * 4) / 4,
			leftPercent: Math.round(leftPercent / 5) * 5
		};
	}

	function setSpinState(flake, look, image) {
		if (look.spin3d) {
			flake.classList.add("has-spin");
			image.style.animationDelay = look.spinDelay + "s";
			image.style.animationPlayState = "running";
		} else {
			flake.classList.remove("has-spin");
			image.style.animationDelay = "";
			image.style.animation = "";
		}
	}

	function smoothstep(value) {
		return value * value * (3 - 2 * value);
	}

	function shakeX(elapsedSec) {
		var phase = elapsedSec % SHAKE_PERIOD;

		if (phase < 0) {
			phase += SHAKE_PERIOD;
		}

		var half = SHAKE_PERIOD * 0.5;

		if (phase <= half) {
			return SHAKE_AMPLITUDE * smoothstep(phase / half);
		}

		return SHAKE_AMPLITUDE * (1 - smoothstep((phase - half) / half));
	}

	function normalizeFlake(flake) {
		if (!flake || !isSnowfallFlake(flake)) {
			return createFlakeElement();
		}

		if (!flake.querySelector("img")) {
			return createFlakeElement();
		}

		return flake;
	}

	// Everything that is random about one flake. The sizes are kept as the text that goes into the styles, so that both
	// ways of drawing work with exactly the same numbers.
	function pickFlake(spinRate, speed) {
		var spin3d = shouldSpin3d(spinRate);
		var duration = random(4, 7) * getSpeedMultiplier(speed);
		var left = random(0, 100);
		var rotateEnd = randomFallRotate2d(spin3d);
		var shakeOffset = random(0, 3);
		var flakeIndex = 1 + Math.floor(Math.random() * FLAKE_IMAGES);
		var size = random(FLAKE_MIN_SIZE, FLAKE_MAX_SIZE);
		var opacity = random(0.5, 1.3);
		var motion = bucketMotion(duration, rotateEnd, shakeOffset, left);

		return {
			spin3d: spin3d,
			spinDelay: spin3d ? random(0, 2).toFixed(2) : "",
			flakeIndex: flakeIndex,
			size: size.toFixed(4),
			opacity: opacity.toFixed(5),
			duration: motion.duration,
			rotateEnd: motion.rotateEnd,
			shakeOffset: motion.shakeOffset,
			leftPercent: motion.leftPercent
		};
	}

	// The path of a fall, sampled every SAMPLE_INTERVAL seconds: the sway in pixels, the height in vh, the turn in degrees.
	// Between two samples a flake moves in a straight line.
	function sampleFall(duration, rotateEnd, shakeOffset) {
		var steps = Math.max(4, Math.ceil(duration / SAMPLE_INTERVAL));
		var samples = { steps: steps, x: [], y: [], rotate: [] };
		var i;

		for (i = 0; i <= steps; i++) {
			var t = i / steps;

			samples.x.push(shakeX(t * duration + shakeOffset).toFixed(2));
			samples.y.push((t * 130).toFixed(2));
			samples.rotate.push((rotateEnd * t).toFixed(2));
		}

		return samples;
	}

	function getFallKeyframes(duration, rotateEnd, shakeOffset, leftPercent) {
		var cacheKey = duration.toFixed(2) + "|" + rotateEnd + "|" +
			shakeOffset.toFixed(2) + "|" + leftPercent;

		if (keyframeCache[cacheKey]) {
			return keyframeCache[cacheKey];
		}

		var keyframes = [];
		var samples = sampleFall(duration, rotateEnd, shakeOffset);
		// the fall takes the first part of the animation, a flake that has landed waits for the rest
		var fallShare = duration / (duration + HOLD_SECONDS);
		var i;

		for (i = 0; i <= samples.steps; i++) {
			keyframes.push({
				offset: (i / samples.steps) * fallShare,
				transform: "translate3d(calc(" + leftPercent + "vw + " + samples.x[i] +
					"px), " + samples.y[i] + "vh, 0) rotate(" + samples.rotate[i] + "deg)"
			});
		}

		// above the page, because a flake below it would make the page scrollable further
		var away = "translate3d(calc(" + leftPercent + "vw + 0px), -100vh, 0) rotate(" + rotateEnd + "deg)";

		keyframes.push({ offset: fallShare, transform: away });
		keyframes.push({ offset: 1, transform: away });

		keyframeCache[cacheKey] = keyframes;
		keyframeCacheKeys.push(cacheKey);

		if (keyframeCacheKeys.length > KEYFRAME_CACHE_LIMIT) {
			delete keyframeCache[keyframeCacheKeys.shift()];
		}

		return keyframes;
	}

	function configureFlake(flake, look, delay, flakeBase) {
		var image = flake.querySelector("img");

		if (!image) {
			return null;
		}

		if (delay == null) {
			delay = 0;
		}

		flake.className = "snowfall-flake";
		flake.style.left = "0";
		flake.style.transform = "";

		setSpinState(flake, look, image);
		applyFlakeSrc(image, flakeBase, look.flakeIndex);
		image.style.opacity = look.opacity;
		image.style.width = look.size + "px";
		image.style.height = look.size + "px";

		return {
			duration: look.duration,
			delay: Math.max(0, delay),
			rotateEnd: look.rotateEnd,
			shakeOffset: look.shakeOffset,
			leftPercent: look.leftPercent
		};
	}

	// A flake falls in an animation that repeats forever and is recycled by the scheduler once its fall is over.
	// A finite animation, or one that waits out a delay, makes the browser update the style of every flake on the main
	// thread on every frame, while a repeating one is left to the compositor.
	// startAt is when the flake was due to start, a flake that is started late catches up with the time it missed.
	function startFlakeAnimation(flake, config, startAt) {
		var now = performance.now();
		var late = now - startAt;

		if (flake._snowfallAnimation) {
			flake._snowfallAnimation.cancel();
			flake._snowfallAnimation = null;
		}

		// after a long stall the schedule starts over
		if (late < 0 || late >= config.duration * 1000) {
			startAt = now;
			late = 0;
		}

		flake._snowfallAnimation = flake.animate(
			getFallKeyframes(
				config.duration,
				config.rotateEnd,
				config.shakeOffset,
				config.leftPercent
			),
			{
				duration: (config.duration + HOLD_SECONDS) * 1000,
				iterations: Infinity,
				easing: "linear"
			}
		);

		if (late > 1) {
			flake._snowfallAnimation.currentTime = late;
		}

		flake._snowfallEndAt = startAt + config.duration * 1000;
	}

	function pauseFlake(flake) {
		if (flake._snowfallAnimation && flake._snowfallAnimation.playState === "running") {
			flake._snowfallAnimation.pause();
		}

		var image = flake.querySelector("img");

		if (image && flake.classList.contains("has-spin")) {
			image.style.animationPlayState = "paused";
		}
	}

	function resumeFlake(flake) {
		if (flake._snowfallAnimation && flake._snowfallAnimation.playState === "paused") {
			flake._snowfallAnimation.play();
		}

		var image = flake.querySelector("img");

		if (image && flake.classList.contains("has-spin")) {
			image.style.animationPlayState = "running";
		}
	}

	function stopFlakeAnimation(flake) {
		flake._snowfallEntry = null;
		flake._snowfallStartAt = null;
		flake._snowfallEndAt = null;

		if (flake._snowfallAnimation) {
			flake._snowfallAnimation.cancel();
			flake._snowfallAnimation = null;
		}

		flake.classList.remove("has-spin");

		var image = flake.querySelector("img");

		if (image) {
			image.style.animationDelay = "";
			image.style.animation = "";
		}
	}

	function isSnowfallFlake(element) {
		return element.classList.contains("snowfall-flake");
	}

	// A canvas that is redrawn on every frame is only cheaper than the elements when the graphics card does the drawing.
	function hasFastGraphics() {
		if (fastGraphics === null) {
			try {
				var gl = document.createElement("canvas").getContext("webgl", { failIfMajorPerformanceCaveat: true });
				var lose = gl && gl.getExtension("WEBGL_lose_context");

				fastGraphics = !!gl;

				if (lose) {
					lose.loseContext();
				}
			} catch (error) {
				fastGraphics = false;
			}
		}

		return fastGraphics;
	}

	// The worker draws a flake the way Chromium draws a flake that is an element, and only desktop Chromium was measured.
	// Other browsers and phones keep the elements.
	function isDesktopChromium() {
		var data = global.navigator && global.navigator.userAgentData;

		return !!data && !data.mobile && Array.isArray(data.brands) && data.brands.some(function (entry) {
			return entry.brand === "Chromium";
		});
	}

	function canDrawInWorker() {
		return !!scriptUrl &&
			isDesktopChromium() &&
			typeof global.Worker === "function" &&
			typeof global.OffscreenCanvas === "function" &&
			typeof global.OffscreenCanvas.prototype.transferToImageBitmap === "function" &&
			typeof global.HTMLCanvasElement === "function" &&
			typeof global.HTMLCanvasElement.prototype.transferControlToOffscreen === "function" &&
			hasFastGraphics();
	}

	// A worker cannot draw an SVG, so the page draws every flake picture for it, at every size a flake can have on screen
	// in whole pixels, all on one sheet. The worker only copies from the sheet, which makes its flakes as sharp as flakes
	// that are elements. One sheet is also what the graphics card draws fastest from.
	// The sizes are stacked in columns: "rows" holds the left and the top of every size, and the pictures of a size stand
	// side by side from there.
	function drawFlakeSheet(images, scale) {
		var smallest = Math.max(1, Math.round(FLAKE_MIN_SIZE * scale));
		var largest = Math.max(smallest, Math.round(FLAKE_MAX_SIZE * scale));
		var columnWidth = images.length * (largest + 2 * SHEET_PADDING);
		var area = 0;
		var rows = [];
		var left = 0;
		var top = 0;
		var height = 0;
		var pixels;
		var i;

		for (pixels = smallest; pixels <= largest; pixels++) {
			area += columnWidth * (pixels + 2 * SHEET_PADDING);
		}

		// about as wide as it is tall
		for (pixels = smallest; pixels <= largest; pixels++) {
			if (top > 0 && top + pixels + 2 * SHEET_PADDING > Math.sqrt(area)) {
				left += columnWidth;
				top = 0;
			}

			rows.push(left, top);
			top += pixels + 2 * SHEET_PADDING;
			height = Math.max(height, top);
		}

		var sheet = new global.OffscreenCanvas(left + columnWidth, height);
		var brush = sheet.getContext("2d");

		for (pixels = smallest; pixels <= largest; pixels++) {
			for (i = 0; i < images.length; i++) {
				brush.drawImage(
					images[i],
					rows[(pixels - smallest) * 2] + i * (pixels + 2 * SHEET_PADDING) + SHEET_PADDING,
					rows[(pixels - smallest) * 2 + 1] + SHEET_PADDING,
					pixels,
					pixels
				);
			}
		}

		return { bitmap: sheet.transferToImageBitmap(), smallest: smallest, largest: largest, rows: rows };
	}

	// The drawing loop of the worker. It keeps the schedule the elements keep: the first flakes start one after the other,
	// a flake starts when the one before it landed, and the time the page is hidden does not count.
	function runWorker(scope) {
		var canvas = null;
		var context = null;
		var sheet = null;
		var options = mergeOptions();
		var view = { vw: 0, vh: 0, scale: 1 };
		var flakes = [];
		var running = false;
		var hidden = false;
		var hiddenAt = 0;
		var hiddenTotal = 0;
		var frame = null;

		// a clock that stands still while the page is hidden
		function clock() {
			return (hidden ? hiddenAt : performance.now()) - hiddenTotal;
		}

		function createFlake(startAt) {
			var look = pickFlake(options.spinRate, options.speed);
			var samples = sampleFall(look.duration, look.rotateEnd, look.shakeOffset);

			return {
				startAt: startAt,
				endAt: startAt + look.duration * 1000,
				duration: look.duration * 1000,
				left: look.leftPercent,
				steps: samples.steps,
				x: samples.x.map(Number),
				y: samples.y.map(Number),
				rotate: samples.rotate.map(Number),
				image: look.flakeIndex - 1,
				size: Number(look.size),
				opacity: Math.min(1, Number(look.opacity)),
				spin: look.spin3d,
				spinDelay: Number(look.spinDelay) * 1000
			};
		}

		function drawFlake(flake, now) {
			var position = (now - flake.startAt) / flake.duration * flake.steps;
			var step = Math.min(flake.steps - 1, Math.floor(position));
			var part = position - step;
			var half = flake.size / 2;
			var x = flake.left * view.vw + flake.x[step] + (flake.x[step + 1] - flake.x[step]) * part + half;
			var y = FLAKE_TOP + (flake.y[step] + (flake.y[step + 1] - flake.y[step]) * part) * view.vh + half;
			var angle = (flake.rotate[step] + (flake.rotate[step + 1] - flake.rotate[step]) * part) * Math.PI / 180;
			var a = Math.cos(angle);
			var b = Math.sin(angle);
			var c = -b;
			var d = a;
			var spun = now - flake.startAt - flake.spinDelay;

			// the turn around the (1, 1, 1) axis that "emuos-spin" makes, as it looks from the front
			if (flake.spin && spun > 0) {
				var turn = (spun % SPIN_PERIOD) / SPIN_PERIOD * 2 * Math.PI;
				var diagonal = (1 + 2 * Math.cos(turn)) / 3;
				var rest = (1 - Math.cos(turn)) / 3;
				var skew = Math.sin(turn) / Math.sqrt(3);
				var a2 = a * diagonal + c * (rest + skew);
				var b2 = b * diagonal + d * (rest + skew);
				var c2 = a * (rest - skew) + c * diagonal;
				var d2 = b * (rest - skew) + d * diagonal;

				a = a2;
				b = b2;
				c = c2;
				d = d2;
			}

			// the picture at the size the flake has on screen, which is what an element shows too
			var pixels = Math.min(sheet.largest, Math.max(sheet.smallest, Math.round(flake.size * view.scale)));
			var row = (pixels - sheet.smallest) * 2;

			context.globalAlpha = flake.opacity;
			context.setTransform(a * view.scale, b * view.scale, c * view.scale, d * view.scale, x * view.scale, y * view.scale);
			context.drawImage(
				sheet.bitmap,
				sheet.rows[row] + flake.image * (pixels + 2 * SHEET_PADDING) + SHEET_PADDING,
				sheet.rows[row + 1] + SHEET_PADDING,
				pixels,
				pixels,
				-half,
				-half,
				pixels / view.scale,
				pixels / view.scale
			);
		}

		function clear() {
			context.setTransform(1, 0, 0, 1, 0, 0);
			context.clearRect(0, 0, canvas.width, canvas.height);
		}

		function requestFrame() {
			if (frame === null && running && !hidden && flakes.length > 0) {
				frame = scope.requestAnimationFrame(render);
			}
		}

		function cancelFrame() {
			if (frame !== null) {
				scope.cancelAnimationFrame(frame);
				frame = null;
			}
		}

		function render() {
			var now = clock();
			var i;

			frame = null;

			if (!running || hidden) {
				return;
			}

			clear();

			for (i = 0; i < flakes.length; i++) {
				var flake = flakes[i];

				if (now >= flake.endAt) {
					if (!options.loop) {
						flakes.splice(i, 1);
						i--;
						continue;
					}

					// the next flake starts when this one landed, unless the worker was held up for longer than a whole fall
					flake = flakes[i] = createFlake(flake.endAt);

					if (now >= flake.endAt) {
						flake.startAt = now;
						flake.endAt = now + flake.duration;
					}
				}

				if (now >= flake.startAt) {
					drawFlake(flake, now);
				}
			}

			// more flakes were asked for while the snow was falling
			while (options.loop && flakes.length < options.count) {
				flakes.push(createFlake(now));
			}

			requestFrame();
		}

		function stop() {
			running = false;
			cancelFrame();
			flakes = [];
			clear();
		}

		function start() {
			var length = 5.5 * getSpeedMultiplier(options.speed) * 1000;
			var now;
			var i;

			stop();
			running = true;
			now = clock();

			for (i = 0; i < options.count; i++) {
				flakes.push(createFlake(now + (i / options.count) * length));
			}

			requestFrame();
		}

		function setHidden(value) {
			if (value === hidden) {
				return;
			}

			if (value) {
				hiddenAt = performance.now();
				hidden = true;
				cancelFrame();
			} else {
				hiddenTotal += performance.now() - hiddenAt;
				hidden = false;
				requestFrame();
			}
		}

		// a new size of the canvas, with a new sheet when the pictures have to be drawn at another scale
		function resize(size, newSheet) {
			canvas.width = size.width;
			canvas.height = size.height;
			view.vw = size.vw;
			view.vh = size.vh;
			view.scale = size.scale;

			if (newSheet) {
				if (sheet) {
					sheet.bitmap.close();
				}

				sheet = newSheet;
			}

			// a canvas is emptied when its size changes, so it is drawn again at once
			if (running && !hidden) {
				cancelFrame();
				render();
			}
		}

		scope.onmessage = function (event) {
			var message = event.data;

			if (message.type === "init") {
				canvas = message.canvas;

				if (typeof scope.requestAnimationFrame === "function" && typeof scope.OffscreenCanvas === "function") {
					context = canvas.getContext("2d");
				}

				if (!context) {
					scope.postMessage({ type: "unsupported" });
					return;
				}

				resize(message.size, message.sheet);
				setHidden(message.hidden);
				scope.postMessage({ type: "ready" });
			} else if (!context) {
				return;
			} else if (message.type === "start") {
				options = mergeOptions(message.options);
				setHidden(message.hidden);
				start();
			} else if (message.type === "stop") {
				stop();
			} else if (message.type === "options") {
				options = mergeOptions(message.options);
			} else if (message.type === "resize") {
				resize(message.size, message.sheet);
			} else if (message.type === "hidden") {
				setHidden(message.hidden);
			}
		};
	}

	function SnowfallEffect(root, options) {
		this.root = root;
		this.options = mergeOptions(options);
		this.container = null;
		this.activeFlakes = [];
		this.flakePool = [];
		this.running = false;
		this.tickTimer = null;
		this.hiddenAt = null;
		// "worker" or "elements", decided when the snow first starts
		this.renderer = null;
		this.worker = null;
		this.workerReady = false;
		this.workerTimer = null;
		this.canvas = null;
		this.images = null;
		this.sheetScale = 0;
		this.scaleQuery = null;
		this.onScaleChange = this.onScaleChange.bind(this);
		this.destroyed = false;
		this.onResize = this.onResize.bind(this);
		this.onFlakeFinish = this.onFlakeFinish.bind(this);
		this.onTick = this.onTick.bind(this);
		this.onVisibilityChange = this.onVisibilityChange.bind(this);
		document.addEventListener("visibilitychange", this.onVisibilityChange);
	}

	SnowfallEffect.prototype.ensureContainer = function () {
		if (this.container) {
			this.container.className = "snowfall-container" +
				(this.options.fixed ? " is-fixed" : "");
			return this.container;
		}

		var container = document.createElement("div");
		container.className = "snowfall-container";
		container.setAttribute("aria-hidden", "true");

		if (this.options.fixed) {
			container.classList.add("is-fixed");
		}

		this.root.appendChild(container);
		this.container = container;
		return container;
	};

	SnowfallEffect.prototype.ensureDomPool = function (targetSize) {
		while (this.flakePool.length < targetSize) {
			this.flakePool.push(createFlakeElement());
		}
	};

	SnowfallEffect.prototype.pauseAnimations = function () {
		this.activeFlakes.forEach(function (flake) {
			if (isSnowfallFlake(flake)) {
				pauseFlake(flake);
			}
		});
	};

	SnowfallEffect.prototype.resumeAnimations = function () {
		if (!this.running) {
			return;
		}

		this.activeFlakes.forEach(function (flake) {
			if (isSnowfallFlake(flake)) {
				resumeFlake(flake);
			}
		});
	};

	SnowfallEffect.prototype.onVisibilityChange = function () {
		if (this.renderer === "worker") {
			this.tellWorker({ type: "hidden", hidden: document.hidden });
			return;
		}

		if (!this.running) {
			return;
		}

		if (document.hidden) {
			this.hiddenAt = performance.now();
			clearTimeout(this.tickTimer);
			this.tickTimer = null;
			this.pauseAnimations();
		} else {
			this.shiftSchedule(this.hiddenAt === null ? 0 : performance.now() - this.hiddenAt);
			this.hiddenAt = null;
			this.resumeAnimations();
			this.scheduleTick();
		}
	};

	// the time spent hidden does not count towards when a flake starts or ends
	SnowfallEffect.prototype.shiftSchedule = function (milliseconds) {
		this.activeFlakes.forEach(function (flake) {
			if (flake._snowfallStartAt != null) {
				flake._snowfallStartAt += milliseconds;
			}

			if (flake._snowfallEndAt != null) {
				flake._snowfallEndAt += milliseconds;
			}
		});
	};

	SnowfallEffect.prototype.scheduleTick = function () {
		if (this.tickTimer === null && this.running && !document.hidden && this.activeFlakes.length > 0) {
			this.tickTimer = setTimeout(this.onTick, TICK_INTERVAL);
		}
	};

	// One timer starts the flakes that are due and recycles the ones that have landed. Doing it for all of them
	// together costs the main thread a handful of frames a second instead of a few for every single flake.
	SnowfallEffect.prototype.onTick = function () {
		var now = performance.now();
		var finished = [];

		this.tickTimer = null;

		if (!this.running) {
			return;
		}

		this.activeFlakes.slice().forEach(function (flake) {
			var entry = flake._snowfallEntry;

			if (entry) {
				if (flake._snowfallStartAt <= now) {
					var startAt = flake._snowfallStartAt;

					flake._snowfallEntry = null;
					flake._snowfallStartAt = null;
					this.mountFlake(entry, startAt);
				}
			} else if (flake._snowfallEndAt != null && flake._snowfallEndAt <= now) {
				finished.push(flake);
			}
		}, this);

		finished.forEach(this.onFlakeFinish);
		this.scheduleTick();
	};

	SnowfallEffect.prototype.clearFlakes = function (discardPool) {
		var poolFlakes = !discardPool;

		clearTimeout(this.tickTimer);
		this.tickTimer = null;

		this.activeFlakes.slice().forEach(function (flake) {
			stopFlakeAnimation(flake);

			if (flake.parentNode) {
				flake.parentNode.removeChild(flake);
			}

			if (poolFlakes) {
				this.flakePool.push(flake);
			}
		}, this);

		this.activeFlakes = [];

		if (discardPool) {
			this.flakePool = [];
		}
	};

	SnowfallEffect.prototype.recycleFlake = function (flake) {
		stopFlakeAnimation(flake);
		flake.style.transform = "";

		if (flake.parentNode) {
			flake.parentNode.removeChild(flake);
		}

		this.flakePool.push(flake);
	};

	SnowfallEffect.prototype.onFlakeFinish = function (flake) {
		if (!this.running) {
			return;
		}

		var landedAt = flake._snowfallEndAt;
		var index = this.activeFlakes.indexOf(flake);
		if (index !== -1) {
			this.activeFlakes.splice(index, 1);
		}

		this.recycleFlake(flake);

		if (this.options.loop) {
			this.mountFlake(this.spawnFlake(0), landedAt);
			this.fillPool();
		}
	};

	SnowfallEffect.prototype.spawnFlake = function (delay) {
		var flake = this.flakePool.pop();

		flake = normalizeFlake(flake);

		var look = pickFlake(this.options.spinRate, this.options.speed);
		var config = configureFlake(flake, look, delay, this.options.flakeBase);

		if (!config) {
			flake = createFlakeElement();
			config = configureFlake(flake, look, delay, this.options.flakeBase);
		}

		this.activeFlakes.push(flake);
		return { flake: flake, config: config };
	};

	SnowfallEffect.prototype.mountFlake = function (entry, startAt) {
		this.ensureContainer().appendChild(entry.flake);
		startFlakeAnimation(entry.flake, entry.config, startAt == null ? performance.now() : startAt);
		return entry.flake;
	};

	SnowfallEffect.prototype.fillPool = function () {
		while (this.running && this.options.loop && this.activeFlakes.length < this.options.count) {
			this.ensureDomPool(1);
			this.mountFlake(this.spawnFlake(0));
		}
	};

	SnowfallEffect.prototype.spawnBurst = function () {
		var avgDuration = 5.5 * getSpeedMultiplier(this.options.speed);
		var now = performance.now();
		var i;

		this.ensureDomPool(this.options.count);

		for (i = 0; i < this.options.count; i++) {
			var entry = this.spawnFlake((i / this.options.count) * avgDuration);

			// a flake that has to wait stays out of the page until the scheduler starts it
			if (entry.config.delay > 0) {
				entry.flake._snowfallEntry = entry;
				entry.flake._snowfallStartAt = now + entry.config.delay * 1000;
			} else {
				this.mountFlake(entry, now);
			}
		}

		this.scheduleTick();
	};

	// ------------------------------------------------------------------------------------------------ the worker's side

	SnowfallEffect.prototype.tellWorker = function (message, transfer) {
		if (this.worker && this.workerReady) {
			this.worker.postMessage(message, transfer || []);
		}
	};

	// The canvas starts where the container starts and reaches the far edges of the window, which is as far as a flake
	// that is an element can be seen. The numbers the worker needs to draw on it are returned.
	SnowfallEffect.prototype.measureCanvas = function () {
		var box = this.container.getBoundingClientRect();
		var width = Math.max(1, this.container.clientWidth, Math.ceil(window.innerWidth - box.left));
		var height = Math.max(1, this.container.clientHeight, Math.ceil(window.innerHeight - box.top));
		var scale = Math.min(window.devicePixelRatio || 1, Math.sqrt(MAX_CANVAS_PIXELS / (width * height)));

		this.canvas.style.width = width + "px";
		this.canvas.style.height = height + "px";

		return {
			width: Math.round(width * scale),
			height: Math.round(height * scale),
			scale: scale,
			vw: window.innerWidth / 100,
			vh: window.innerHeight / 100
		};
	};

	SnowfallEffect.prototype.onResize = function () {
		if (!this.canvas || !this.workerReady) {
			return;
		}

		var size = this.measureCanvas();
		var message = { type: "resize", size: size };
		var transfer = [];

		// another zoom or another screen: the pictures are drawn again at the new scale
		if (size.scale !== this.sheetScale) {
			message.sheet = drawFlakeSheet(this.images, size.scale);
			this.sheetScale = size.scale;
			transfer.push(message.sheet.bitmap);
		}

		this.tellWorker(message, transfer);
	};

	// A window that moves to a screen with another scale keeps its size, so no "resize" tells about it. A media query
	// for the scale of the moment does, once, and is then asked again for the new scale.
	SnowfallEffect.prototype.watchScale = function () {
		this.unwatchScale();

		if (typeof window.matchMedia === "function") {
			this.scaleQuery = window.matchMedia("(resolution: " + (window.devicePixelRatio || 1) + "dppx)");

			if (typeof this.scaleQuery.addEventListener === "function") {
				this.scaleQuery.addEventListener("change", this.onScaleChange);
			}
		}
	};

	SnowfallEffect.prototype.unwatchScale = function () {
		if (this.scaleQuery && typeof this.scaleQuery.removeEventListener === "function") {
			this.scaleQuery.removeEventListener("change", this.onScaleChange);
		}

		this.scaleQuery = null;
	};

	SnowfallEffect.prototype.onScaleChange = function () {
		this.watchScale();
		this.onResize();
	};

	SnowfallEffect.prototype.startWorker = function (images) {
		if (this.worker) {
			this.tellWorker({ type: "start", options: this.options, hidden: document.hidden });
			return;
		}

		this.images = images;
		this.createWorker();
	};

	SnowfallEffect.prototype.createWorker = function () {
		var self = this;
		var canvas = document.createElement("canvas");
		var worker;

		canvas.className = "snowfall-canvas";
		canvas.style.cssText = "position: absolute; top: 0; left: 0; pointer-events: none;";
		this.ensureContainer().appendChild(canvas);
		this.canvas = canvas;

		var size = this.measureCanvas();
		var sheet = drawFlakeSheet(this.images, size.scale);
		var surface = canvas.transferControlToOffscreen();

		this.sheetScale = size.scale;

		worker = new Worker(scriptUrl);
		this.worker = worker;

		worker.onmessage = function (event) {
			if (self.worker !== worker) {
				return;
			}

			if (event.data.type === "ready") {
				clearTimeout(self.workerTimer);
				self.workerReady = true;
				// the window may have changed while the worker was starting
				self.onResize();

				if (self.running) {
					self.tellWorker({ type: "start", options: self.options, hidden: document.hidden });
				}
			} else if (event.data.type === "unsupported") {
				self.drawWithElements();
			}
		};

		worker.onerror = function () {
			if (self.worker === worker) {
				self.drawWithElements();
			}
		};

		// a worker that never answers, for example an older copy of this file from the cache
		this.workerTimer = setTimeout(function () {
			if (self.worker === worker && !self.workerReady) {
				self.drawWithElements();
			}
		}, WORKER_TIMEOUT);

		window.addEventListener("resize", this.onResize);
		this.watchScale();
		worker.postMessage({ type: "init", canvas: surface, sheet: sheet, size: size, hidden: document.hidden }, [surface, sheet.bitmap]);
	};

	SnowfallEffect.prototype.removeWorker = function () {
		clearTimeout(this.workerTimer);
		window.removeEventListener("resize", this.onResize);
		this.unwatchScale();

		if (this.worker) {
			this.worker.terminate();
			this.worker = null;
		}

		if (this.canvas && this.canvas.parentNode) {
			this.canvas.parentNode.removeChild(this.canvas);
		}

		this.canvas = null;
		this.workerReady = false;
	};

	// the worker could not be used after all
	SnowfallEffect.prototype.drawWithElements = function () {
		this.removeWorker();
		this.renderer = "elements";

		if (this.running && !this.destroyed) {
			this.spawnBurst();
		}
	};

	// ------------------------------------------------------------------------------------------------------- the controls

	SnowfallEffect.prototype.begin = function (images) {
		if (!this.running) {
			return;
		}

		if (this.renderer === null) {
			this.renderer = canDrawInWorker() && images.every(Boolean) ? "worker" : "elements";
		}

		if (this.renderer === "worker") {
			try {
				this.startWorker(images);
			} catch (error) {
				this.drawWithElements();
			}
		} else {
			this.spawnBurst();
		}
	};

	SnowfallEffect.prototype.start = function () {
		if (this.running) {
			return this;
		}

		this.running = true;
		preloadFlakeImages(this.options.flakeBase).then(this.begin.bind(this));

		return this;
	};

	SnowfallEffect.prototype.stop = function () {
		this.running = false;
		this.clearFlakes();
		this.tellWorker({ type: "stop" });
		return this;
	};

	SnowfallEffect.prototype.restart = function () {
		this.running = false;
		this.clearFlakes();
		this.running = true;
		preloadFlakeImages(this.options.flakeBase).then(this.begin.bind(this));

		return this;
	};

	SnowfallEffect.prototype.setOptions = function (options) {
		this.options = mergeOptions(Object.assign({}, this.options, options || {}));
		this.tellWorker({ type: "options", options: this.options });
		return this;
	};

	SnowfallEffect.prototype.destroy = function () {
		document.removeEventListener("visibilitychange", this.onVisibilityChange);
		this.stop();
		this.destroyed = true;
		this.removeWorker();
		this.flakePool = [];

		if (this.container && this.container.parentNode) {
			this.container.parentNode.removeChild(this.container);
		}

		this.container = null;
		return this;
	};

	// in a worker this file draws, in a page it offers the snow
	if (typeof global.document === "undefined") {
		runWorker(global);
		return;
	}

	global.SnowfallEffect = {
		mount: function (root, options) {
			if (!root) {
				throw new Error("SnowfallEffect.mount requires a root element.");
			}

			return new SnowfallEffect(root, options);
		},
		preload: function (flakeBase) {
			return preloadFlakeImages(flakeBase || DEFAULT_FLAKE_BASE);
		}
	};
}(this));
