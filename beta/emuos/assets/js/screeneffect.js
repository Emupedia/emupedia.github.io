// Draws the whole page through one of EmuShell's screen effects. Loaded by EmuOS as the "screeneffect" module; effects.js has the rules (the list, what is saved, whether the
// browser can do it).
//
// A page has no pixels a shader can read; HTML-in-Canvas gives them: a <canvas content="drawable"> keeps its HTML children laid out and takes part in the page (the mouse
// and the keyboard still work on them, where they are drawn), and drawElementImage() draws one of them into the canvas. So the page is wrapped:
//
//   <div class="emuos-effect-frame">              fixed to the screen
//     <canvas content="drawable">                 the source: the page is drawn into it, and not painted itself (opacity 0 once the display shows)
//       <div drawable class="emuos-effect-page">  everything that was in the body: the desktop, the taskbar, the windows, the menus
//     </canvas>
//     <canvas class="display">                    EmuShell's display (assets/js/emushell/display.js): copies the source on every frame and draws the effect from it
//   </div>
//
// The source canvas is drawn at the size of the window in CSS pixels, one pixel to a cell of the effect. What the page adds to the body later (a menu, a dialog) is moved into
// the page element as it comes. Taking the effect away puts everything back in the body. Moving an element in the document reloads the iframes in it, so the windows of apps
// restart when an effect comes on or goes off; switching from one effect to another changes the shader and nothing else.
//
// What HTML-in-Canvas does not draw, it does not draw here: an iframe from another origin is blank in the picture (the same origin is drawn).

(function (root, factory) {
	if (typeof define === 'function' && define.amd) {
		define([], factory);
	} else if (typeof module === 'object' && module.exports) {
		module.exports = factory();
	} else {
		root.ScreenEffect = factory();
	}
} (this, function () {
	var MODULE = 'assets/js/emushell/display.js';
	var running = null;
	var starting = null;
	var problems = [];

	// import() in a file that older browsers parse too: the browsers that can draw an effect are the only ones that run this
	function loadModule(url) {
		return new Function('url', 'return import(url);')(url);
	}

	function problem(message) {
		problems.push(message);

		if (typeof console !== 'undefined' && console.warn) {
			console.warn('Effects: ' + message);
		}
	}

	// the elements that go into the canvas: everything in the body but the scripts and the frame itself
	function isPage(node, frame) {
		return node.nodeType === 1 && node !== frame && node.nodeName !== 'SCRIPT' && node.nodeName !== 'NOSCRIPT' && node.nodeName !== 'STYLE' && node.nodeName !== 'LINK';
	}

	function build(mod, name) {
		var body = document.body;
		var frame = document.createElement('div');
		var canvas = document.createElement('canvas');
		var wrapper = document.createElement('div');
		var nodes = Array.prototype.slice.call(body.childNodes);
		var context;
		var size = { width: 0, height: 0 };
		var instance;

		frame.className = 'emuos-effect-frame';
		canvas.className = 'emuos-effect-source';
		canvas.setAttribute('content', 'drawable');
		wrapper.className = 'emuos-effect-page';
		wrapper.setAttribute('drawable', '');

		nodes.forEach(function (node) {
			if (isPage(node, frame)) {
				wrapper.appendChild(node);
			}
		});

		canvas.appendChild(wrapper);
		frame.appendChild(canvas);
		body.insertBefore(frame, body.firstChild);
		context = canvas.getContext('2d');

		// the canvas is as big as the window in CSS pixels, so a pixel of the page is a cell of the effect
		function fit() {
			var width = Math.max(1, window.innerWidth);
			var height = Math.max(1, window.innerHeight);

			if (width !== size.width || height !== size.height) {
				size.width = canvas.width = width;
				size.height = canvas.height = height;
			}

			canvas.requestPaint();
		}

		canvas.onpaint = function() {
			context.clearRect(0, 0, size.width, size.height);
			context.drawElementImage(wrapper, 0, 0);
		};

		fit();
		window.addEventListener('resize', fit);

		// what the page puts in the body from now on is part of the page
		// (only what is still a child of the body: a dialog puts its content in the body first and moves it into its window at once, and that is where it stays)
		var observer = new MutationObserver(function(records) {
			records.forEach(function(record) {
				Array.prototype.forEach.call(record.addedNodes, function(node) {
					if (node.parentNode === body && isPage(node, frame)) {
						wrapper.appendChild(node);
					}
				});
			});
		});

		observer.observe(body, { childList: true });

		var display = mod.createDisplay({ frame: frame, source: canvas, onProblem: problem });

		instance = {
			frame: frame,
			display: display,
			show: function(effect) {
				frame.setAttribute('data-effect', effect);
				display.show(effect);
			},
			destroy: function() {
				observer.disconnect();
				window.removeEventListener('resize', fit);
				canvas.onpaint = null;

				// EmuShell's display.destroy() loses the WebGL context of its canvas, and its own listener for that (webglcontextlost) then runs on a display that is gone and
				// throws; a listener of ours, first on the canvas, keeps the event from it
				var shown = frame.querySelector('canvas.display');

				if (shown) {
					shown.addEventListener('webglcontextlost', function(event) {
						event.stopImmediatePropagation();
					}, true);
				}

				display.destroy();

				// everything goes back in the body, in its order, where the frame was
				Array.prototype.slice.call(wrapper.childNodes).forEach(function(node) {
					body.insertBefore(node, frame);
				});

				body.removeChild(frame);
			}
		};

		instance.show(name);

		return instance;
	}

	// Shows the effect (a key of effects.js): wraps the page first when no effect is on. Returns a promise that is done when the display is made.
	function start(name) {
		if (running) {
			running.show(name);

			return Promise.resolve(true);
		}

		if (!starting) {
			starting = loadModule(new URL(MODULE, document.baseURI).href).then(function(mod) {
				starting = null;

				if (!running) {
					running = build(mod, name);
				}

				return true;
			}, function(error) {
				starting = null;
				problem('the effect could not be loaded: ' + (error && error.message ? error.message : error));

				return false;
			});
		}

		// what was asked for last is what shows once the display is there
		return starting.then(function(done) {
			if (done && running) {
				running.show(name);
			}

			return done;
		});
	}

	// Takes the effect away and puts the page back in the body.
	function stop() {
		var wasRunning = running;

		running = null;

		if (wasRunning) {
			wasRunning.destroy();
		}
	}

	return {
		start: start,
		stop: stop,
		active: function() {
			return running !== null;
		},
		state: function() {
			return {
				active: running !== null,
				effect: running ? running.frame.getAttribute('data-effect') : null,
				copies: running ? running.display.copies : 0,
				problems: problems.slice()
			};
		}
	};
}));
