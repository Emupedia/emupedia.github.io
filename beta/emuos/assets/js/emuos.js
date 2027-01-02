// noinspection DuplicatedCode,JSDeprecatedSymbols

(function (factory) {
	if (typeof define === 'function' && define.amd) {
		define(['jquery', 'router', 'toastr', 'optional!simplestorage', 'optional!moment-timezone', 'optional!octokat', 'optional!esheep', 'optional!clippy', 'optional!fireworks', 'lookandfeel', 'iconformats', 'menufit', 'seasons', 'about', 'effects', 'screeneffect', 'featured'], factory);
	} else { // noinspection DuplicatedCode
		if (typeof module === 'object' && module.exports) {
			module.exports = function(root, jQuery) {
				if (jQuery === undefined) {
					if (typeof window !== 'undefined') {
						// noinspection NpmUsedModulesInstalled
						jQuery = require('jquery');
					} else {
						// noinspection NpmUsedModulesInstalled
						jQuery = require('jquery')(root);
					}
				}
				factory(jQuery);
				return jQuery;
			};
		} else {
			factory(jQuery);
		}
	}
} (function ($, Router, toastr, simplestorage, moment, Octokat, eSheep, clippy, Fireworks, LookAndFeel, IconFormats, MenuFit, Seasons, About, Effects, ScreenEffect, Featured) {
	var root = location.hostname === 'localhost' ? 'https://emupedia.net' : '';
	var hash = location.hash.toString();
	var resizeTimeout = null;
	var versionCheckInterval = null;
	var messageBoxChordAudio = null;
	var $window = $(window);

	// The themes, in the order of the Themes menu. start: the Start menu of the theme: 'classic' (one column, Windows 98 and Me), '95' and '2000' (the same with the
	// items of that Windows), 'xp', 'vista' or '7' (two columns); Basic and Windows 3.1 keep the classic one. icons: a window shows the icon of its program in the title bar
	// (Windows 3.1 had none). 'basic' is the classic one without Windows Update: Basic is not a Windows. iconSet: the theme draws the icons of that set of the catalog's iconThemes.
	var THEMES = [
		{ id: 'basic', title: 'Basic', start: 'basic', icons: true, iconSet: 'flat' },
		{ id: 'windows-3', title: 'Windows 3.1', start: 'classic', icons: false },
		{ id: 'windows-95', title: 'Windows 95', start: '95', icons: true, iconSet: 'classic' },
		{ id: 'windows-98', title: 'Windows 98', start: 'classic', icons: true, iconSet: 'classic' },
		{ id: 'windows-me', title: 'Windows ME', start: 'classic', icons: true, iconSet: 'classic' },
		{ id: 'windows-2000', title: 'Windows 2000', start: '2000', icons: true },
		{ id: 'windows-xp', title: 'Windows XP', start: 'xp', icons: true, iconSet: 'xp' },
		{ id: 'windows-vista', title: 'Windows Vista', start: 'vista', icons: true, iconSet: 'aero' },
		{ id: 'windows-7', title: 'Windows 7', start: '7', icons: true, iconSet: 'aero' }
	];
	var THEME_CLASSES = $.map(THEMES, function(theme) { return 'theme-' + theme.id; }).join(' ');
	// the programs at the top of the Start menu of XP, Vista and 7: those of the catalog with these names, where it has them
	var PINNED_PROGRAMS = ['EmuChat', 'Notepad', 'Paint', 'Winamp'];

	function findTheme(id) {
		for (var i = 0; i < THEMES.length; i++) {
			if (THEMES[i].id === id) {
				return THEMES[i];
			}
		}

		return null;
	}

	if (typeof $.fn.hasScrollBar === 'undefined') {
		$.fn.hasScrollBar = function() {
			var el = this.get(0);

			if (el) {
				return el.scrollHeight > this.height();
			}

			return false;
		}
	}

	$window.off('resize').on('resize', function() {
		clearTimeout(resizeTimeout);
		resizeTimeout = setTimeout(function() {
			if ($('.desktop.emuos-desktop ').first().hasScrollBar()) {
				$('html').addClass('has-scrollbar');
			} else {
				$('html').removeClass('has-scrollbar');
			}
		}, 100);
	})

	$window.trigger('resize');

	toastr.target = '.emuos-taskbar-windows-containment';
	toastr.options.escapeHtml = true;
	toastr.options.closeButton = true;
	toastr.options.preventDuplicates = true;
	toastr.options.newestOnTop = true;
	toastr.options.timeOut = 0;
	toastr.options.extendedTimeOut = 0;
	toastr.options.showMethod = 'slideDown';

	// noinspection JSUnusedAssignment
	clearInterval(versionCheckInterval);
	// noinspection JSUnusedAssignment
	versionCheckInterval = setInterval(function() {
		$sys.api.fetch('https://api.github.com/repos/Emupedia/emupedia.github.io/commits/master', function(data) {
			try {
				// noinspection JSUnresolvedVariable
				data = JSON.parse(data.target.response);
			} catch(error) {
				console.log(error)
			}

			// noinspection JSUnresolvedVariable
			if (typeof data.sha !== 'undefined' && typeof $sys.version !== 'undefined') {
				// noinspection JSUnresolvedVariable
				if (data.sha !== null && $sys.version !== null) {
					// noinspection JSUnresolvedVariable
					if (data.sha !== '' && $sys.version !== '' && $sys.version !== '{{ site.github.build_revision }}') {
						// noinspection JSUnresolvedVariable
						if (data.sha !== $sys.version) {
							toastr.options.onclick = function() {
								location.reload();
							};
							toastr.info('New update available, click here to reload');
							toastr.options.onclick = function() {};
						}
					}
				}
			}
		});
	}, 5 * 60 * 1000);

	function copyToClipboard(text, el) {
		if ('clipboard' in navigator) {
			// noinspection JSIgnoredPromiseFromCall
			navigator.clipboard.writeText(text);
		} else {
			var element = document.createElement('input');

			element.type = 'text';
			element.disabled = true;

			element.style.setProperty('position', 'fixed');
			element.style.setProperty('z-index', '-100');
			element.style.setProperty('pointer-events', 'none');
			element.style.setProperty('opacity', '0');

			element.value = text;

			document.body.appendChild(element);

			element.click();
			element.select();
			document.execCommand('copy');

			document.body.removeChild(element);
		}

		if (el) {
			var $el = $(el);
			var $label = $el.find('.emuos-copy-link-label');

			// The button confirms in its own label: a message next to it wrapped onto a new line and made the About dialog scroll, and pressing again stacked more of them
			if ($label.length) {
				if (typeof $el.data('copyLabel') === 'undefined') {
					$el.data('copyLabel', $label.text());
					$el.css('min-width', $el.outerWidth() + 'px');
				}

				clearTimeout($el.data('copyTimer'));
				$label.text('Copied!');

				$el.data('copyTimer', setTimeout(function() {
					$label.text($el.data('copyLabel'));
					$el.css('min-width', '');
					$el.removeData('copyLabel').removeData('copyTimer');
				}, 1500));
			}
		}
	}

	window.copyToClipboard = copyToClipboard;

	// A page that is cross-origin isolated (index.html: on by default, ?coi=0 turns it off) can only show the frame of another site when the frame sends the isolation headers too, which most sites do not, or when it is
	// marked credentialless (Chromium): the frame then loads without the cookies and saved data of its own site. So the attribute is only set where it is needed: when the page is isolated and the
	// frame is of another origin. It is a string to put in the tag, with the space in front.
	function credentialless(src) {
		if (window.crossOriginIsolated !== true) {
			return '';
		}

		try {
			return new URL(String(src), location.href).origin === location.origin ? '' : ' credentialless';
		} catch (e) {
			return '';
		}
	}

	function youtubeEmbedUrl(src) {
		if (typeof src !== 'string') {
			return src;
		}

		var match = src.match(/(?:youtube\.com\/embed\/|youtube-nocookie\.com\/embed\/)([A-Za-z0-9_-]+)/);

		if (!match) {
			return src;
		}

		return 'https://www.youtube-nocookie.com/embed/' + match[1] + '?autoplay=1&rel=0&modestbranding=1';
	}

	function isYoutubeEmbed(src) {
		return typeof src === 'string' && /youtube(-nocookie)?\.com\/embed\//.test(src);
	}

	var EmuOS = function (options) {
		var self = this;

		// noinspection JSUnusedGlobalSymbols
		self.$document	= $(document);
		self.$window	= $(window);
		self.$html		= $('html');
		self.$body		= $('body');

		self.disclaimer = '<div class="emuos-legal-disclaimer"><div class="emuos-legal-disclaimer-heading"><br /><br />Legal disclaimer<hr /></div>This software does not represent in any way the original product; it only represents an attempt to recreate the original look &amp; feel of the product using modern web technologies for educational and digital archiving purposes.<br /><br />If you own the copyrights to a title and would like to request removal, please note that we process all correct and complete removal requests within 5 working days. You may send an email to dmca [at] emupedia.net for all DMCA Takedown notices / Removal Requests.<br /><br />The author(s) and/or any of its maintainers are in no way associated with or endorsed by the copyright holders.</div>';
		self.disclaimer_abandoned = '<div class="emuos-legal-disclaimer"><div class="emuos-legal-disclaimer-heading"><br /><br />Legal disclaimer<hr /></div>This software does not represent in any way the original product; it only represents an attempt to recreate the original look &amp; feel of the product using modern web technologies for educational and digital archiving purposes, because the original product no longer works on modern computer hardware without modifications.<br /><br />Through the Library of Congress, some key <a target="_blank" href="https://www.copyright.gov/1201/docs/librarian_statement_01.html">exemptions</a> to the DMCA have been granted to allow for video game preservation (currently in <a target="_blank" href="https://www.ecfr.gov/current/title-37/chapter-II/subchapter-A/part-201/section-201.40">37 C.F.R. &sect; 201.40</a>).<br /><br />The law also permits reverse engineering for interoperability with other systems, within limits: see <a target="_blank" href="https://www.copyright.gov/title17/92chap12.html#1201">17 U.S.C. &sect; 1201(f)</a> (US) and <a target="_blank" href="https://eur-lex.europa.eu/eli/dir/2009/24/oj">Article 6 of Directive 2009/24/EC</a> (EU).<br /><br />If you own the copyrights to a title and would like to request removal, please first make sure that your work does not fall under any of the exemptions described above, and do not waste anyone\'s time with an incorrect DMCA takedown notice.<br /><br />We process all correct and complete removal requests within 5 working days. You may send an email to dmca [at] emupedia.net for all DMCA Takedown notices / Removal Requests.<br /><br />The author(s) and/or any of its maintainers are in no way associated with or endorsed by the copyright holders.</div>';

		self.options = $.extend(true, {}, options);
		// the Recent updates folder holds a copy of every entry that says featured (featured.js); the entries stay in their own folders
		Featured.fill(self.options.icons);
		self._applyRequirements(self.options.icons);
		self._foldersByPath = {};
		self.useFolders = self._getUseFoldersSetting();
		self.desktopIconSize = self._getDesktopIconSizeSetting();
		self.desktopAutoArrange = self._getDesktopAutoArrangeSetting();
		self.desktopAlignGrid = self._getDesktopAlignGridSetting();
		self.desktopShowIcons = self._getDesktopShowIconsSetting();

		// noinspection FallThroughInSwitchStatementJS
		switch (self.options.theme) {
			case 'theme-basic':
				break;
			case 'theme-windows-3':
				self._enableWindows3xScrollbars();
				break;
			default:
				self._startMenuKind = self._getStartMenuKind();
				self.options.start = self._getStartMenuItems(self._startMenuKind);
				break;
		}

		self.$html.removeClass('post boot');
		self.$body.find('.emuos-boot').first().remove();

		if ($sys.browser.isIE) {
			self.$html.addClass('browser-trident');
		} else if ($sys.browser.isEdgeHTML) {
			self.$html.addClass('browser-edgehtml');
		} else if ($sys.browser.isChrome || $sys.browser.isOperaBlink || $sys.browser.isEdgeBlink || $sys.browser.isChromium) {
			self.$html.addClass('browser-blink');
		} else if ($sys.browser.isSafari || $sys.browser.isOperaPresto) {
			self.$html.addClass('browser-webkit');
		} else if ($sys.browser.isFirefox || $sys.browser.isPaleMoon || $sys.browser.isKMeleon || $sys.browser.isNetscape) {
			self.$html.addClass('browser-gecko');
		} else {
			self.$html.addClass('browser-other');
		}

		var start = '';
		var frontend = 'https://cojmar.github.io/n_chat/';
		var chat = null;

		if (typeof self.options.start !== 'undefined') {
			start = self._buildStartMenuHtml();
		}

		self.$body.append('<div class="desktop" tabindex="0"></div><div class="taskbar">' + start + '</div>');

		self.$desktop = $('.desktop').first();
		self.$taskbar = $('.taskbar').first();
		self._applyStoredCustomWallpaper();
		self.frontend = frontend;
		self._enableTouchSingleTapOpen();

		var desktopIcons = self._getDesktopIcons(self.options.icons, self.useFolders);
		var renderDesktopIcons = function(iconList) {
			self.$desktop.find('a.emuos-desktop-icon').remove();
			self._foldersByPath = {};

			for (var j in iconList) {
			// noinspection JSUnfilteredForInLoop,JSDuplicatedDeclaration
			var icon_options = iconList[j];

			// the About text is built once: a redraw must not add the share link and the disclaimers again
			if (typeof icon_options['credits'] !== 'undefined' && !icon_options['_creditsDecorated']) {
				icon_options['credits'] = self._getAboutCredits(icon_options);
				icon_options['_creditsDecorated'] = true;
			}

			self._registerFolderDefinition(icon_options, icon_options['name']);

			var href = typeof icon_options['target'] !== 'undefined' ? ' href="' + (icon_options['link'].indexOf('http') === 0 ? icon_options['link'] : root + icon_options['link']) + '" target="' + icon_options['target'] + '" ' : ' href="javascript:" ';
			var icon = self._displayIcon(icon_options, 'images/icons/desktop/joystick');

			// noinspection JSUnfilteredForInLoop
			var $icon = $('<a class="emuos-desktop-icon"'+ href + (icon_options['title'] ? 'data-title="' + icon_options['title'] + '"' : '') + '>' +
							'<i class="' + self._buildIconClasses(icon_options, self.desktopIconSize) + '" style="background-image: url(' + self._iconUrl(icon) + ');"></i>' +
							'<span>' + self._displayName(icon_options) + '</span>' +
						'</a>');

			// noinspection JSUnfilteredForInLoop
			$icon.data('name', icon_options['name']);

			// false for an icon that is only on the desktop because folders are turned off
			$icon.data('toplevel', $.inArray(icon_options, self.options.icons) !== -1);

			// noinspection JSUnfilteredForInLoop
			$icon.data('icon', icon_options['icon']);

			// the catalog entry, for drawing its disguise and for finding it again
			$icon.data('entry', icon_options);

			// noinspection JSUnfilteredForInLoop
			if (typeof icon_options['link'] !== 'undefined') {
				// noinspection JSUnfilteredForInLoop
				$icon.data('link', icon_options['link'].indexOf('http') === 0 ? icon_options['link'] : root + icon_options['link']);
			}

			// noinspection JSUnfilteredForInLoop
			if (typeof icon_options['target'] !== 'undefined') {
				// noinspection JSUnfilteredForInLoop
				$icon.data('target', icon_options['target']);
			}

			// noinspection JSUnfilteredForInLoop
			if (typeof icon_options['newtab'] !== 'undefined') {
				// noinspection JSUnfilteredForInLoop
				$icon.data('newtab', icon_options['newtab']);
			}

			// noinspection JSUnfilteredForInLoop
			if (typeof icon_options['credits'] !== 'undefined') {
				// noinspection JSUnfilteredForInLoop
				$icon.data('credits', icon_options['credits']);
			}

			// noinspection JSUnfilteredForInLoop
			if (typeof icon_options['width'] !== 'undefined') {
				// noinspection JSUnfilteredForInLoop
				$icon.data('width', icon_options['width']);
			}

			// noinspection JSUnfilteredForInLoop
			if (typeof icon_options['height'] !== 'undefined') {
				// noinspection JSUnfilteredForInLoop
				$icon.data('height', icon_options['height']);
			}

			// noinspection JSUnfilteredForInLoop
			if (typeof icon_options['top'] !== 'undefined') {
				// noinspection JSUnfilteredForInLoop
				$icon.data('top', icon_options['top']);
			}

			// noinspection JSUnfilteredForInLoop
			if (typeof icon_options['left'] !== 'undefined') {
				// noinspection JSUnfilteredForInLoop
				$icon.data('left', icon_options['left']);
			}

			// noinspection JSUnfilteredForInLoop
			if (typeof icon_options['right'] !== 'undefined') {
				// noinspection JSUnfilteredForInLoop
				$icon.data('right', icon_options['right']);
			}

			// noinspection JSUnfilteredForInLoop
			if (typeof icon_options['bottom'] !== 'undefined') {
				// noinspection JSUnfilteredForInLoop
				$icon.data('bottom', icon_options['bottom']);
			}

			// noinspection JSUnfilteredForInLoop
			if (typeof icon_options['widget'] !== 'undefined') {
				// noinspection JSUnfilteredForInLoop
				$icon.attr('data-widget', icon_options['widget'] ? 'true' : 'false').data('widget', icon_options['widget']);
			}

			// noinspection JSUnfilteredForInLoop
			if (typeof icon_options['autostart'] !== 'undefined') {
				// noinspection JSUnfilteredForInLoop
				$icon.attr('data-autostart', icon_options['autostart'] ? 'true' : 'false').data('autostart', icon_options['autostart']);
			}

			// noinspection JSUnfilteredForInLoop
			if (typeof icon_options['runonce'] !== 'undefined') {
				// noinspection JSUnfilteredForInLoop
				$icon.attr('data-runonce', icon_options['runonce'] ? 'true' : 'false').data('runonce', icon_options['runonce']);
			}

			// noinspection JSUnfilteredForInLoop
			if (typeof icon_options['singleinstance'] !== 'undefined') {
				// noinspection JSUnfilteredForInLoop
				$icon.attr('data-singleinstance', icon_options['singleinstance'] ? 'true' : 'false').data('singleinstance', icon_options['singleinstance']);
			}

			// noinspection JSUnfilteredForInLoop
			if (typeof icon_options['folder'] !== 'undefined') {
				// noinspection JSUnfilteredForInLoop
				$icon.attr('data-folder', icon_options['folder'] ? 'true' : 'false').data('folder', icon_options['folder']);
			}

			// noinspection JSUnfilteredForInLoop
			if (typeof icon_options['items'] !== 'undefined') {
				// noinspection JSUnfilteredForInLoop
				$icon.data('items', icon_options['items']);
			}

			// noinspection JSUnfilteredForInLoop
			if (typeof icon_options['description'] === 'string' && icon_options['description'] !== '') {
				// noinspection JSUnfilteredForInLoop
				$icon.data('description', icon_options['description']);
			}

			// noinspection JSUnfilteredForInLoop
			if (typeof icon_options['xmas'] !== 'undefined') {
				// noinspection JSUnfilteredForInLoop
				$icon.attr('data-xmas', icon_options['xmas'] ? 'true' : 'false').data('xmas', icon_options['xmas']);
			}

			// noinspection JSUnfilteredForInLoop
			if (self._isIconInSeason(icon_options)) {
				self.$desktop.append($icon);
			}

			$icon.off('click').on('click', function(e) {
				if (typeof $(this).data('target') === 'undefined') {
					e.preventDefault();
				}
			}).off('dblclick').on('dblclick', function() {
				if ($(this).data('folder') || typeof $(this).data('items') !== 'undefined') {
					self.folder({
						title: $(this).data('name'),
						icon: $(this).data('icon') || 'assets/images/icons/desktop/folder',
						items: $(this).data('items') || [],
						path: $(this).data('name'),
						width: $(this).data('width'),
						height: $(this).data('height'),
						singleinstance: $(this).data('singleinstance'),
						description: $(this).data('description') || ''
					});

					return;
				}

				// noinspection JSUnfilteredForInLoop,JSReferencingMutableVariableFromClosure
				if (typeof $(this).data('link') !== 'undefined') {
					if ($(this).data('name') === 'EmuChat') {
						if (typeof $(this).data('singleinstance') !== 'undefined') {
							// noinspection DuplicatedCode
							if ($(this).data('singleinstance') && self.$body.find('[id="' + $(this).data('name') + '"]').length === 0) {
								// noinspection JSUnfilteredForInLoop,JSReferencingMutableVariableFromClosure
								self.iframe({
									title: $(this).data('name'),
									credits: $(this).data('credits'),
									icon: $(this).data('icon'),
									src: self.frontend,
									newtab: $(this).data('newtab'),
									width: $(this).data('width'),
									height: $(this).data('height')
								});
							}
						} else {
							// noinspection JSUnfilteredForInLoop,JSReferencingMutableVariableFromClosure
							self.iframe({
								title: $(this).data('name'),
								icon: $(this).data('icon'),
								src: self.frontend,
								newtab: $(this).data('newtab'),
								width: $(this).data('width'),
								height: $(this).data('height'),
								credits: $(this).data('credits')
							});
						}
					}

					if (typeof $(this).data('singleinstance') !== 'undefined') {
						// noinspection DuplicatedCode
						if ($(this).data('singleinstance') && self.$body.find('[id^="' + $(this).data('name') + '"]').length === 0) {
							// noinspection JSUnfilteredForInLoop,JSReferencingMutableVariableFromClosure
							self.iframe({
								title: self._displayName($(this).data('entry')),
								key: $(this).data('name'),
								credits: $(this).data('credits'),
								icon: self._displayIcon($(this).data('entry')),
								src: $(this).data('link'),
								newtab: $(this).data('newtab'),
								width: $(this).data('width'),
								height: $(this).data('height')
							});
						}
					} else if ($(this).data('widget')) {
						// noinspection JSUnfilteredForInLoop,JSReferencingMutableVariableFromClosure,HtmlDeprecatedAttribute
						self.widget({
							title: $(this).data('name'),
							icon: $(this).data('icon'),
							content: '<iframe id="' + $(this).data('name') + '" width="100%" height="100%" src="' + $(this).data('link') + '" onload="this.focus();this.contentWindow.focus();" frameborder="0"' + credentialless($(this).data('link')) + ' referrerpolicy="same-origin" allowTransparency="true" allow="autoplay; fullscreen; accelerometer; gyroscope; geolocation; microphone; camera; midi; encrypted-media; clipboard-read; clipboard-write; cross-origin-isolated" sandbox="allow-forms allow-modals allow-pointer-lock allow-popups allow-popups-to-escape-sandbox allow-presentation allow-same-origin allow-scripts allow-top-navigation-by-user-activation"></iframe>',
							width: $(this).data('width'),
							height: $(this).data('height'),
							top: $(this).data('top'),
							left: $(this).data('left'),
							right: $(this).data('right'),
							bottom: $(this).data('bottom')
						});
					} else {
						// noinspection JSUnfilteredForInLoop,JSReferencingMutableVariableFromClosure
						self.iframe({
							title: self._displayName($(this).data('entry')),
							key: $(this).data('name'),
							icon: self._displayIcon($(this).data('entry')),
							src: $(this).data('link'),
							newtab: $(this).data('newtab'),
							width: $(this).data('width'),
							height: $(this).data('height'),
							credits: $(this).data('credits')
						});
					}
				} else {
					switch ($(this).data('name')) {
						case 'eSheep':
							if (typeof eSheep !== 'undefined') {
								if (typeof eSheep.prototype.Start === 'function') {
									var pets = ['esheep64', 'green_sheep', 'neko', 'pingus', 'ssj-goku'];
									var pet = pets[~~(Math.random() * pets.length)];
									var path = root + '/emupedia-app-esheep/pets/' + pet + '/animations.xml';

									if (path) {
										new eSheep({
											allowPets: 'all',
											allowPopup: 'no'
										}).Start(path);
									}
								}
							}
							break;
						case 'Clippy':
							//Peedy is bugged
							var agents = ['Bonzi', 'Clippy', 'F1', 'Genie', 'Genius', 'Links', 'Merlin', 'Rocky', 'Rover'];

							var phrases = [
								'How can i help you?',
								'Nice day!',
								'Glad to meet you.',
								'At your service',
								'Hello'
							];

							var agentName = agents[~~(Math.random() * agents.length)];

							if (!agentName) break;

							if (typeof clippy !== 'undefined') {
								if (typeof  clippy.load === 'function') {
									clippy.load(agentName, function(agent) {
										window[agentName] = agent;

										var randPos = function () {
											return .2 + Math.random() * .6;
										};

										var move = function() {
											agent.moveTo($(document).width() * randPos(), $(document).height() * randPos());
										};

										move();

										agent.show();

										// Speak on click and start
										var speak = function() {
											agent.speak('I am ' + agentName + ', ' + phrases[~~(Math.random() * phrases.length)]);
											agent.animate();
										};

										$(agent._el).click(function() {
											speak();
										});

										speak();

										// Animate randomly
										setInterval(function() {
											agent.animate();
										}, 3000 + (Math.random() * 4000));

										// Move randomly
										/*setInterval(function() {
											move();
										}, 3000 + (Math.random() * 4000));*/
									}, undefined, root + '/emupedia-app-clippy/agents/');
								}
							}
							break;
						case 'Webamp Classic':
							// noinspection JSUnresolvedFunction,JSUnresolvedVariable
							var webamp_content = self.options.apps.webamp.render();

							// noinspection JSUnfilteredForInLoop,JSReferencingMutableVariableFromClosure
							self.widget({
								title: $(this).data('name'),
								icon :$(this).data('icon'),
								content: webamp_content
							});

							// noinspection JSUnresolvedFunction,JSUnresolvedVariable
							self.options.apps.webamp.events('.emuos-taskbar-windows-containment');
							break;
						default:
					}
				}
			});
			}

			self._applyDesktopIconOrder();
			self._applyDesktopIconSize(self.desktopIconSize);
			self._applyDesktopIconVisibility();
		};

		self._renderDesktopIcons = renderDesktopIcons;
		self.desktopIcons = desktopIcons;
		self._applyDesktopIconSize(self.desktopIconSize);
		renderDesktopIcons(self.desktopIcons);

		if (self.desktopAutoArrange) {
			self._autoArrangeDesktopIcons();
		}

		self._applyDesktopAlignGrid();

		// noinspection JSUnresolvedFunction
		self.$taskbar.taskbar({
			//windowsContainment: 'viewport',
			windowsContainment: 'visible',
			horizontalStick: 'bottom left',
			horizontalWidth: '100%',
			draggable: true,
			resizable: true,
			resizableHandleOffset: 1,
			// draggableBetweenEdges: true,
			// buttonsTooltips: true,
			// propagateWindowBlur: true,
			// startButtons: true,
			menuAutoOpenOnBrowse: false,
			minimizeAll: true,
			languageSelect: false,
			toggleFullscreen: true,
			networkMonitor: true,
			clock: true,
			buttons: {
				chat: {
					label: 'Chat',
					text: false,
					icons: {
						primary: 'ui-icon-comment'
					}
				}
			},
			systemButtonsOrder: [
				'chat',
				'languageSelect',
				'networkMonitor',
				'toggleFullscreen',
				'clock',
				'minimizeAll'
			]
		});

		// choosing a program of the Start menu, by click or by Enter, starts it like a double click on its icon does; the menu is a detached
		// element at times, so the event is caught on the document
		$(document).off('menuselect.emuosStartProgram').on('menuselect.emuosStartProgram', 'ul[data-menu-type=start]', function(event, ui) {
			var key = ui && ui.item ? $(ui.item).attr('data-start-app') : undefined;
			var entry = typeof key === 'string' ? self._findEntryByName(key) : null;

			if (entry) {
				self._launchFolderItem(entry, '');
			}
		});

		// a click on a menu item that has a submenu shows the submenu at once; hovering waits for a pause first. This is for every menu: the Start menu,
		// the right-click menus and the menus of folders. An item whose submenu is open stays as it is.
		$(document).off('click.emuosMenuOpen').on('click.emuosMenuOpen', 'ul.ui-menu li.ui-menu-item', function(event) {
			var $item = $(this);
			var $submenu = $item.children('ul.ui-menu');
			var $root;
			var menu;

			// every item the click passed on its way up is also matched here: only the one that was clicked counts
			if ($(event.target).closest('li.ui-menu-item')[0] !== this || !$submenu.length || $submenu.is(':visible') || $item.hasClass('ui-state-disabled')) {
				return;
			}

			$root = $item.parents('ul.ui-menu').last();
			menu = $root.menu('instance');

			// The item stays the highlighted one and the submenu opens without the highlight going into it, as a click does in Windows (expand would
			// move the highlight to the first item of the submenu, and the next click on this item would then choose that item).
			if (menu) {
				$root.menu('focus', event, $item);
				menu._open($submenu);
			}
		});

		// the names and icons of the Start menu are those of the look that is current now
		self._refreshStartMenu();

		// submenus stay on the screen
		self._enableMenuFitting();

		// noinspection JSUnresolvedFunction
		self.$desktop.desktop({
			iconClass: '.icon',
			parent: '.emuos-taskbar-windows-containment'
		});

		self.$desktop.off('sortupdate.emuosIconOrder sortstop.emuosIconOrder').on('sortupdate.emuosIconOrder sortstop.emuosIconOrder', function() {
			if (self.desktopAutoArrange) {
				self._autoArrangeDesktopIcons();
			} else {
				self._saveDesktopIconOrder();
			}
		});

		// the seasonal effects of the day, or of the season the user chose
		self._applySeason();

		// the screen effect the user chose
		self._applyEffect();

		self.$desktop.find('[data-autostart="true"]').trigger('dblclick');

		self.$desktop.find('[data-runonce="true"]').each(function() {
			if (typeof simplestorage !== 'undefined') {
				if (typeof simplestorage.get === 'function') {
					if (typeof simplestorage.get($(this).data('name')) === 'undefined') {
						if (typeof simplestorage.set === 'function') {
							simplestorage.set($(this).data('name'), true);
							$(this).trigger('dblclick');
						}
					}
				}
			}
		});

		self._restoreFolderWindows();
		self._openRecentUpdates();

		if (typeof self.options.network !== 'undefined') {
			if (typeof self.options.network.start === 'function') {
				setTimeout(function() {
					window['NETWORK_CONNECTION'] = self.options.network.start({
						servers: ['wss://ws.emupedia.net/ws/', 'wss://ws.emupedia.org/ws/', 'wss://ws.emupedia.games/ws/', 'wss://ws.emuos.net/ws/', 'wss://ws.emuos.org/ws/', 'wss://ws.emuos.games/ws/'],
						server: ~window.location.hostname.indexOf('emupedia.net') ? 0 : (~window.location.hostname.indexOf('emupedia.org') ? 1 : (~window.location.hostname.indexOf('emupedia.games') ? 2 : (~window.location.hostname.indexOf('emuos.net') ? 3 : (~window.location.hostname.indexOf('emuos.org') ? 4 : (~window.location.hostname.indexOf('emuos.games') ? 5 : 0))))),
						mode: 0
					});
				});
			}
		}

		self.$window.one('keydown', function (e) {
			// noinspection JSRedundantSwitchStatement
			switch (e.keyCode) {
				case 192:
					if (!chat) {
						// noinspection HtmlDeprecatedAttribute,HtmlUnknownTarget
						chat = self.widget({
							title: 'Chat',
							hidden: true,
							width: 640,
							height: 350,
							right: '0px',
							bottom: '28px',
							content: '<iframe id="Chat" width="100%" height="100%" src="' + frontend + '" frameborder="0"' + credentialless(frontend) + ' allowTransparency="true" allow="autoplay; fullscreen; accelerometer; gyroscope; geolocation; microphone; camera; midi; encrypted-media; clipboard-read; clipboard-write; cross-origin-isolated" sandbox="allow-forms allow-downloads allow-modals allow-pointer-lock allow-popups allow-popups-to-escape-sandbox allow-presentation allow-same-origin allow-scripts allow-top-navigation-by-user-activation"></iframe>'
						});

						chat.find('iframe').one('load', function() {
							chat.slideDown(300);
						});

						e.preventDefault();
						return false;
					}
			}
		});

		self.$taskbar.taskbar('option', 'buttons.chat').$element.one('click', function() {
			if (!chat) {
				// noinspection HtmlDeprecatedAttribute,HtmlUnknownTarget
				chat = self.widget({
					title: 'Chat',
					hidden: true,
					width: 640,
					height: 350,
					right: '0px',
					bottom: '28px',
					content: '<iframe id="Chat" width="100%" height="100%" src="' + frontend + '" frameborder="0"' + credentialless(frontend) + ' allowTransparency="true" allow="autoplay; fullscreen; accelerometer; gyroscope; geolocation; microphone; camera; midi; encrypted-media; clipboard-read; clipboard-write; cross-origin-isolated" sandbox="allow-forms allow-downloads allow-modals allow-pointer-lock allow-popups allow-popups-to-escape-sandbox allow-presentation allow-same-origin allow-scripts allow-top-navigation-by-user-activation"></iframe>'
				});

				chat.find('iframe').one('load', function() {
					chat.slideDown(300);
				});
			}
		});

		var getDesktopMenu = function(target) {
			var $iconTarget = target ? $(target).closest('a.emuos-desktop-icon') : $();

			self._lookAndFeelMenuName = undefined;
			self._iconMenuTarget = null;

			// an icon has the menu of an entry in a folder window, not the menu of the desktop
			if ($iconTarget.length) {
				var entry = $iconTarget.data('entry');

				self._iconMenuTarget = $iconTarget;
				self._lookAndFeelMenuName = entry.name;

				return self._getFolderItemContextMenu(entry);
			}

			var hasCustomWallpaper = !!self._getCustomWallpaper();
			var desktopMenu = [{
				title: 'View',
				children: [{
					title: 'Huge icons',
					cmd: 'view-huge-icons'
				} , {
					title: 'Extra Large icons',
					cmd: 'view-extra-large-icons'
				} , {
					title: 'Large icons',
					cmd: 'view-large-icons'
				} , {
					title: 'Medium icons',
					cmd: 'view-medium-icons'
				} , {
					title: 'Small icons',
					cmd: 'view-small-icons'
				} , {
					title: '----'
				} , {
					title: 'Auto arrange icons',
					cmd: 'view-auto-arrange'
				} , {
					title: 'Align icons to grid',
					cmd: 'view-align-grid'
				} , {
					title: 'Reset icon positions',
					cmd: 'view-reset-icon-positions'
				} , {
					title: '----'
				} , {
					title: 'Show desktop icons',
					cmd: 'view-show-icons'
				}]
			} , {
				title: '----'
			} , {
				title: 'Refresh',
				cmd: 'refresh',
				uiIcon: 'ui-icon-refresh'
			} , {
				title: '----'
			} , {
				title: 'Set Custom Wallpaper',
				cmd: 'custom-wallpaper',
				uiIcon: 'ui-icon-image'
			}];

			if (hasCustomWallpaper) {
				desktopMenu.push({
					title: 'Remove Custom Wallpaper',
					cmd: 'remove-custom-wallpaper',
					uiIcon: 'ui-icon-trash'
				});
			}

			var themeMenu = $.map(THEMES, function(theme) {
				return { title: theme.title, cmd: theme.id };
			}).concat([{
				title: '----'
			}]);

			// what changes the look of the desktop sits in the Themes menu: the look and feel items, then the seasonal effects
			if (self._lookAndFeelAvailable()) {
				themeMenu = themeMenu.concat(self._buildLookAndFeelMenuItems(), [{
					title: '----'
				}]);
			}

			themeMenu.push(self._buildEffectMenuItem());
			themeMenu.push(self._buildSeasonMenuItem());

			desktopMenu = desktopMenu.concat([{
				title: '----'
			} , {
				title: 'Themes',
				children: themeMenu
			}]);

			desktopMenu = desktopMenu.concat([{
				title: '----'
			} , {
				title: 'Use Folders',
				cmd: 'toggle-folders',
				uiIcon: self.useFolders ? 'ui-icon-check' : ''
			}]);

			return desktopMenu;
		};

		self.$html.contextmenu({
			delegate: '.emuos-desktop, .emuos-taskbar',
			addClass: 'ui-contextmenu emuos-folder-menu emuos-desktop-context-menu',
			show: { effect: 'show', duration: 0 },
			hide: { effect: 'hide', duration: 0 },
			menu: getDesktopMenu(),
			beforeOpen: function(event, ui) {
				self.$html.contextmenu('replaceMenu', getDesktopMenu(ui.target[0]));

				// the icon that has the menu is selected, like a left click would
				if (self._iconMenuTarget) {
					self.$desktop.find('a.emuos-desktop-icon.ui-selected').not(self._iconMenuTarget).removeClass('ui-selected');
					self._iconMenuTarget.addClass('ui-selected');
				}
			},
			open: function(event, ui) {
				self._decorateDesktopContextMenu(ui.menu);
				ui.menu.width(ui.menu.outerWidth());

				// the menu was placed before this made it wider (by its padding and border): keep it on the screen
				var over = ui.menu[0].getBoundingClientRect().right - document.documentElement.clientWidth;

				if (over > 0) {
					ui.menu.css('left', parseFloat(ui.menu.css('left')) - Math.ceil(over) + 'px');
				}
			},
			select: function(e, ui) {
					if (typeof ui.cmd === 'string' && ui.cmd.indexOf('lookandfeel-') === 0) {
						self._handleLookAndFeelCommand(ui.cmd, self._lookAndFeelMenuName);
						return true;
					}

					if (typeof ui.cmd === 'string' && ui.cmd.indexOf('season-') === 0) {
						self._handleSeasonCommand(ui.cmd);
						return true;
					}

					if (typeof ui.cmd === 'string' && ui.cmd.indexOf('effect-') === 0) {
						self._handleEffectCommand(ui.cmd);
						return true;
					}

				// in the menu of an icon the commands are about the icon
				if (self._iconMenuTarget) {
					self._handleIconMenuCommand(self._iconMenuTarget, ui.cmd);
					return true;
				}

				switch (ui.cmd) {
					case 'view-huge-icons':
					case 'view-extra-large-icons':
					case 'view-large-icons':
					case 'view-medium-icons':
					case 'view-small-icons':
						self._setDesktopIconSizeFromCommand(ui.cmd);
						break;
					case 'view-auto-arrange':
						self.desktopAutoArrange = !self.desktopAutoArrange;
						self._saveDesktopViewSettings();

						if (self.desktopAutoArrange) {
							self._autoArrangeDesktopIcons();
						}

						break;
					case 'view-align-grid':
						self.desktopAlignGrid = !self.desktopAlignGrid;
						self._saveDesktopViewSettings();
						self._applyDesktopAlignGrid();
						break;
					case 'view-reset-icon-positions':
						self._resetDesktopIconPositions();
						break;
					case 'view-show-icons':
						self.desktopShowIcons = !self.desktopShowIcons;
						self._saveDesktopViewSettings();
						self._applyDesktopIconVisibility();
						break;
					case 'refresh':
						// noinspection JSUnresolvedFunction
						window.location.reload();
						break;
					case 'custom-wallpaper':
						self._promptCustomWallpaper();
						break;
					case 'remove-custom-wallpaper':
						self._clearCustomWallpaper();
						break;
					case 'toggle-folders':
						self.useFolders = !self.useFolders;

						if (typeof simplestorage !== 'undefined' && typeof simplestorage.set === 'function') {
							simplestorage.set('useFolders', self.useFolders);
						}

						self.desktopIcons = self._getDesktopIcons(self.options.icons, self.useFolders);
						renderDesktopIcons(self.desktopIcons);
						break;
				}

				if (findTheme(ui.cmd)) {
					self._applyTheme(ui.cmd);

					if (typeof simplestorage !== 'undefined' && typeof simplestorage.set === 'function') {
						simplestorage.set('theme', ui.cmd);
					}

					// the look and feel era is Follow Theme unless it is chosen, and choosing a theme is choosing its era: an era picked under another theme (a year, or Default) does not stay
					self._setLookAndFeelSetting('lookandfeelYear', undefined);
					self._refreshLookAndFeel();
				}

				return true;
			}
		});

		// the tabs of the About dialogs: a click chooses one, the left and right arrows go to the next
		$(document).off('click.emuosAboutTabs keydown.emuosAboutTabs')
			.on('click.emuosAboutTabs', '.emuos-about-tab', function() {
				self._chooseAboutTab(this);
			})
			.on('keydown.emuosAboutTabs', '.emuos-about-tab', function(e) {
				if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') {
					return;
				}

				var $tabs = $(this).parent().children('.emuos-about-tab');
				var next = $tabs.get(($tabs.index(this) + (e.key === 'ArrowRight' ? 1 : $tabs.length - 1)) % $tabs.length);

				e.preventDefault();
				self._chooseAboutTab(next);
				next.focus();
			});

		// The first right click is for EmuOS: its context menu opens. A right click while an EmuOS context menu is open (the desktop's, a folder's, a window's) is for the browser: the click is
		// let through, so that the browser shows its own menu, and the EmuOS menu closes. Whether a menu was open is taken at the mousedown, since the plugin of the menu closes it on a
		// mousedown outside it, before the contextmenu event comes; the contextmenu event is stopped on the way down, before any handler of EmuOS can cancel it.
		var nativeMenuNext = false;

		if (self._nativeMenuListeners) {
			document.removeEventListener('mousedown', self._nativeMenuListeners.mousedown, true);
			document.removeEventListener('contextmenu', self._nativeMenuListeners.contextmenu, true);
		}

		self._nativeMenuListeners = {
			mousedown: function(e) {
				nativeMenuNext = e.button === 2 && $('ul.ui-contextmenu:visible').length > 0;
			},
			contextmenu: function(e) {
				if (!nativeMenuNext) {
					return;
				}

				nativeMenuNext = false;

				// a mousedown on the menu itself does not close it, so every menu that is open is closed here
				$(':moogle-contextmenu').each(function() {
					try {
						$(this).contextmenu('close');
					} catch (error) {
						// a menu that is gone
					}
				});

				e.stopPropagation();
			}
		};

		document.addEventListener('mousedown', self._nativeMenuListeners.mousedown, true);
		document.addEventListener('contextmenu', self._nativeMenuListeners.contextmenu, true);

		self.$html.on('mousemove', function (e) {
			var parentOffset = $(e.target).offset();
			var relX = e.pageX - parentOffset.left;
			var relY = e.pageY - parentOffset.top;
			self.$html.get(0).style.setProperty('--mouse-x', relX + 'px');
			self.$html.get(0).style.setProperty('--mouse-y', relY + 'px');
			self.$html.get(0).style.setProperty('--mouse-client-x', e.clientX + 'px');
			self.$html.get(0).style.setProperty('--mouse-client-y', e.clientY + 'px');
		});

		Router.config({mode: 'hash', root: root});
		// noinspection JSIgnoredPromiseFromCall
		Router.navigate('/');

		Router.add(/(.*)/, function(route) {
			var params = '';
			var routeIcons = self._flattenDesktopIcons(self.options.icons, { expandNoFlatten: true });

			if (~route.indexOf('?')) {
				params = route.slice(route.lastIndexOf('?') + 1);
				route = route.slice(0, route.lastIndexOf('?'));
			}

			for (var j in routeIcons) {
				// noinspection JSUnfilteredForInLoop,JSDuplicatedDeclaration
				var icon_options = routeIcons[j];

				if (typeof icon_options['link'] !== 'undefined') {
					var icon_link = '';
					var $icon = self.$desktop.find('a.emuos-desktop-icon').filter(function() { return $(this).data('name') === icon_options['name']; }).first();
					var launchItem = $.extend(true, {}, icon_options);

					if (!~icon_options['link'].indexOf('http')) {
						icon_link = ~icon_options['link'].indexOf('?') ? icon_options['link'].slice(0, icon_options['link'].indexOf('?')) : icon_options['link'];
						icon_link = icon_link.substr(0, 1) === '/' ? icon_link.slice(1) : icon_link;
						icon_link = ~icon_link.lastIndexOf('/') ? icon_link.slice(0, icon_link.lastIndexOf('/')) : icon_link;

						// an entry whose "requires" gave it another link is still found by the address of its own
						var base_link = typeof icon_options['_baseLink'] === 'string' ? icon_options['_baseLink'].replace(/^\//, '').replace(/\/[^\/]*$/, '') : null;

						if (route === icon_link || route === base_link) {
							if (params !== '') {
								launchItem.link = icon_options['link'].indexOf('?') ? icon_options['link'].slice(0, icon_options['link'].indexOf('?')) + '?' + params : icon_options['link'] + '?' + params;
							}

							if ($icon.length) {
								if (params !== '') {
									$icon.data('link', $icon.data('link').indexOf('?') ? $icon.data('link').slice(0, $icon.data('link').indexOf('?')) + '?' + params : $icon.data('link') + '?' + params);
								}
								$icon.trigger('dblclick');
							} else {
								self._launchFolderItem(launchItem, '');
							}

							break;
						}
					} else {
						icon_link = icon_options['link'].substr(-1) === '/' ? icon_options['link'].slice(0, -1) : icon_options['link'];

						if (route === icon_link) {
							if (params !== '') {
								launchItem.link = icon_options['link'].indexOf('?') ? icon_options['link'].slice(0, icon_options['link'].indexOf('?')) + '?' + params : icon_options['link'] + '?' + params;
							}

							if ($icon.length) {
								$icon.trigger('dblclick');
							} else {
								self._launchFolderItem(launchItem, '');
							}

							break;
						}
					}
				}
			}
		}).listen();

		if (hash.indexOf('#') === 0) {
			hash = hash.slice(1);

			if (hash !== '') {
				// noinspection JSIgnoredPromiseFromCall
				Router.navigate(hash);
			}
		}
	};

	EmuOS.prototype._hasTouchInput = function() {
		var nav = window.navigator || {};

		return ('ontouchstart' in window) || (typeof nav.maxTouchPoints === 'number' && nav.maxTouchPoints > 0) || (typeof nav.msMaxTouchPoints === 'number' && nav.msMaxTouchPoints > 0);
	};

	EmuOS.prototype._shouldOpenMaximized = function(width, height) {
		var viewportWidth = this.$window && this.$window.length ? this.$window.width() : window.innerWidth;
		var viewportHeight = this.$window && this.$window.length ? this.$window.height() : window.innerHeight;
		var taskbarHeight = this.$taskbar && this.$taskbar.length ? (this.$taskbar.outerHeight() || 0) : 0;
		var availableHeight = Math.max(0, viewportHeight - taskbarHeight);
		var numericWidth = typeof width === 'number' ? width : parseInt(width, 10);
		var numericHeight = typeof height === 'number' ? height : parseInt(height, 10);

		if (isNaN(numericWidth) || isNaN(numericHeight)) {
			return false;
		}

		return numericWidth > viewportWidth || numericHeight > availableHeight;
	};

	EmuOS.prototype._enableTouchSingleTapOpen = function() {
		var self = this;
		var selector = '.emuos-desktop-icon, .emuos-folder-item';
		var dataKey = 'emuos-touch-start';
		var maxDistance = 12;

		if (!self._hasTouchInput()) {
			return;
		}

		self.$body
			.off('touchstart.emuosSingleTapOpen', selector)
			.off('touchend.emuosSingleTapOpen', selector)
			.off('touchcancel.emuosSingleTapOpen', selector)
			.on('touchstart.emuosSingleTapOpen', selector, function(e) {
				var originalEvent = e.originalEvent || e;
				var touch = originalEvent && originalEvent.changedTouches && originalEvent.changedTouches.length ? originalEvent.changedTouches[0] : null;

				if (!touch) {
					return;
				}

				$(this).data(dataKey, {
					x: touch.clientX,
					y: touch.clientY
				});
			})
			.on('touchcancel.emuosSingleTapOpen', selector, function() {
				$(this).removeData(dataKey);
			})
			.on('touchend.emuosSingleTapOpen', selector, function(e) {
			var originalEvent = e.originalEvent || e;
			var touch = originalEvent && originalEvent.changedTouches && originalEvent.changedTouches.length ? originalEvent.changedTouches[0] : null;
			var $target = $(this);
			var start = $target.data(dataKey);
			var dx = 0;
			var dy = 0;

			if (!touch) {
				return;
			}

			if (!start) {
				return;
			}

			dx = Math.abs(touch.clientX - start.x);
			dy = Math.abs(touch.clientY - start.y);
			$target.removeData(dataKey);

			if (dx > maxDistance || dy > maxDistance) {
				return;
			}

			if ($target.hasClass('ui-sortable-helper') || $target.hasClass('ui-draggable-dragging')) {
				return;
			}

			e.preventDefault();
			e.stopPropagation();
			$target.trigger('dblclick');
		});
	};

	// Seasonal effects. The rules (which effects a day has, what is saved) are in seasons.js, where Node tests them. The browser keeps one key,
	// "season": missing is Automatic (the calendar decides), "off" shows no effect, and the key of one of the seasons shows that season on any day.
	var SEASONS = Seasons.list;

	// What the user chose: undefined for Automatic, 'off', or the key of a season. Anything else stored under "season" is ignored.
	EmuOS.prototype._getSeasonSetting = function() {
		if (typeof simplestorage === 'undefined' || typeof simplestorage.get !== 'function') {
			return undefined;
		}

		return Seasons.setting(simplestorage.get('season'));
	};

	// Automatic (undefined) removes the key.
	EmuOS.prototype._setSeasonSetting = function(value) {
		if (typeof simplestorage === 'undefined') {
			return;
		}

		if (typeof value === 'undefined') {
			if (typeof simplestorage.deleteKey === 'function') {
				simplestorage.deleteKey('season');
			}

			return;
		}

		if (typeof simplestorage.set === 'function') {
			simplestorage.set('season', value);
		}
	};

	// What to put on the page: html classes, the April popup, snow, the two countdowns, fireworks, and whether Christmas icons show
	// (true or false, or null to let the calendar decide). The rules are in seasons.js.
	EmuOS.prototype._seasonEffects = function() {
		return Seasons.effects(this._getSeasonSetting(), this._seasonToday());
	};

	// Today as seasons.js wants it: { year, month (1 to 12), day }, or null when there is no clock.
	EmuOS.prototype._seasonToday = function() {
		return typeof moment === 'function' ? { year: moment().year(), month: moment().month() + 1, day: moment().date() } : null;
	};

	// The Christmas logo or the standard one (the rule is Seasons.logo in seasons.js): the class emuos-xmas-logo on the html element, which the style sheets use for the pictures
	// with the logo (themes/seasonal/xmas/logo.css), and the icons of the page head. The boot screen, drawn before this runs, got the class from the script at the end of index.html.
	EmuOS.prototype._applyLogo = function() {
		var xmas = Seasons.logo(this._getSeasonSetting(), this._seasonToday()) === 'xmas';

		this.$html.toggleClass('emuos-xmas-logo', xmas);

		if (typeof $sys !== 'undefined' && typeof $sys.setLogo === 'function') {
			$sys.setLogo(xmas);
		}
	};

	// Removes whatever the season before put on the page and stops what it started.
	EmuOS.prototype._clearSeason = function() {
		var self = this;

		self.$html.removeClass('emuos-valentines emuos-april1st emuos-easter emuos-halloween');
		self.$body.find('.iframe[data-lookandfeel-key="april1st"]').window('close');

		if (self.xmasSnowfall) {
			self.xmasSnowfall.destroy();
			self.xmasSnowfall = null;
		}

		if (self._seasonFireworks) {
			self._seasonFireworks.stop(true);
			self._seasonFireworks = null;
		}

		if (self._seasonTimer) {
			clearInterval(self._seasonTimer);
			self._seasonTimer = null;
		}

		self.$desktop.children('.xmas-countdown, .xmas-snow, .newyear-countdown, .fireworks-container').remove();
	};

	// Shows the effects of the day, or of the season the user chose, in place of any shown before.
	EmuOS.prototype._applySeason = function() {
		var self = this;
		var effects = self._seasonEffects();
		var xmas = '';
		var newyear = '';

		self._clearSeason();
		self._applyLogo();

		$.each(effects.classes, function(index, name) {
			self.$html.addClass(name);
		});

		if (effects.popup) {
			self.iframe({
				title: 'FBI FBI FBI THIS WEBSITE HAS BEEN SIZED FBI FBI FBI',
				icon: 'test',
				src: 'april1st.html',
				width: 1000,
				height: 700,
				key: 'april1st'
			});
		}

		if (effects.snow) {
			if (effects.xmasCountdown) {
				xmas 	=	'<div class="xmas-countdown">' +
								'<svg xmlns="http://www.w3.org/2000/svg" x="0px" y="0px" viewBox="0 0 100 100" xml:space="preserve" width="130px" height="130px">' +
									'<path class="bow-shadow" d="M58.8,26.6c0,0.6,0,1.3-0.2,1.9c-0.2,0.5,0,0.6,0.4,0.6c3.5-0.5,7,0.1,10.5-0.4\n' +
									'c0.3,0,0.6,0,0.9,0c2.7-0.1,5.5,0,8.2-0.2c3.8-0.3,7.7-0.5,11.4-1.4c1.2-0.3,2.2-1,3.2-1.6c0,0.3,0,0.6,0,0.9c0,2.6-0.4,3.3-2.9,3.9\n' +
									'c-3,0.8-6,1-9,1.2c-5.5,0.3-11,0.6-16.5,0.6c-0.2,0-0.3,0-0.4,0.2c-0.3-0.1-0.6-0.2-0.9-0.2c-1.2,0.4-2.5,0.1-3.7,0.1\n' +
									'c-0.6-0.2-1.2-0.2-1.8,0c-0.7,0-1.4,0-2.1,0c-4.2,0-8.4,0-12.6,0c-0.7,0-1.4,0-2.1,0c-0.6-0.2-1.2-0.2-1.8,0c-1.6,0-3.2,0-4.9,0\n' +
									'c-0.1-0.3-0.4-0.2-0.6-0.2c-5.6,0-11.1-0.3-16.6-0.6c-2.8-0.2-5.7-0.5-8.5-1.2c-0.4-0.1-0.9-0.3-1.3-0.4c-1.3-0.6-1.7-1.2-1.7-2.7\n' +
									'c0-0.6,0-1.1,0-1.7c2.4,2.1,5.4,2.1,8.3,2.4c3.2,0.4,6.4,0.5,9.6,0.7c4.5,0.2,9,0.4,13.5,0.4c0.9,0,1.7,0,2.6,0.2\n' +
									'c0.5,0.1,0.8-0.1,0.5-0.7c-0.3-0.6-0.2-1.2-0.2-1.8c0.2-1-0.2-1.4-1.1-1.7c-2.2-0.6-4.2-1.7-6.1-3c-3.1-2.2-5.7-4.9-8.4-7.5\n' +
									'c-1.4-1.4-2.5-1.2-3.6,0.5c-0.8,1.3-1.1,2.8-1.5,4.3c-0.3-1.1-0.2-2.3,0-3.4c0.4-1.7,0.8-3.5,2-4.9c0.9-1.1,1.8-1.1,2.7-0.1\n' +
									'c1.5,1.6,3.1,3.2,4.5,4.9c2.8,3.4,6.2,6,10.2,7.7c0.8,0.3,1.3,0.6,1.4,1.6c0.5,2.5,2.7,4.3,5.2,4.1c2.6-0.2,5.2-0.1,7.8,0\n' +
									'c2.8,0.2,4.9-1.7,5.4-4.4c0.1-0.6,0.4-0.9,0.9-1.1c3.9-1.6,7.3-4,10.2-7.2c1.6-1.8,3.1-3.7,4.8-5.4c1.1-1.1,2.1-1.2,2.9,0.1\n' +
									'c1.7,2.4,2.4,5.1,2,8.1c-0.4-1.5-0.7-3-1.5-4.3c-1-1.7-2.2-1.8-3.6-0.5c-1.3,1.3-2.7,2.7-4,4C67.4,21.2,64,23.8,60,25\n' +
									'C59,25.2,58.6,25.6,58.8,26.6z M41.1,32.3c-0.6-0.2-1.2-0.2-1.8,0c0.1,0,0.1,0,0.2,0.1C40,32.3,40.5,32.3,41.1,32.3z M57.8,32.3\n' +
									'c0.5,0,1,0,1.6,0.1c0.1,0,0.1,0,0.2-0.1C59,32,58.4,32,57.8,32.3z" />' +
									'<path class="bow" d="M5.7,26.5c0.2-3.9,0.8-7.8,2.3-11.4c2.9-6.9,7.7-11.6,14.7-13.7c0.9-0.3,1.8-0.4,2.8-0.3\n' +
									'c1.9,0.2,3.2,1.4,4,3.1c1.2,2.5,1.9,5.3,3.1,7.8c1.7,3.7,4.2,6.8,7.5,9.2c0.3-0.7,0.5-1.3,0.8-1.9c1-1.4,2.3-2.2,4-2.2\n' +
									'c2.9,0,5.9,0,8.8,0c2.3,0,3.9,1.2,4.7,3.4c0.1,0.2,0.2,0.4,0.3,0.7c3.3-2.4,5.8-5.5,7.5-9.2c0.9-2,1.6-4.1,2.4-6.2\n' +
									'c0.1-0.4,0.3-0.8,0.4-1.1c1.5-3.4,3.6-4.4,7.1-3.4c5.9,1.7,10.3,5.5,13.3,10.9c2.2,4,3.3,8.4,3.5,13c0,0.4,0.1,0.8,0.1,1.2\n' +
									'c-1,0.7-1.9,1.4-3.2,1.6c-3.8,0.9-7.6,1-11.4,1.4c-2.7,0.2-5.4,0.2-8.2,0.2c-0.3,0-0.6,0-0.9,0c-3.5,0.5-7-0.1-10.5,0.4\n' +
									'c-0.4,0.1-0.7-0.3-0.5-0.8c0.3-0.6,0.3-1,0.4-1.6c4.6-0.6,9.2-0.9,13.8-1.6c2-0.3,3.9-0.6,5.7-1.5c0.9-0.4,1.5-1.1,1.3-2.2\n' +
									'c-0.1-0.7-0.1-1.5-0.2-2.2c0.5-3-0.3-5.7-2-8.1c-0.9-1.3-1.8-1.2-2.9-0.1c-1.7,1.7-3.2,3.6-4.8,5.4c-2.8,3.2-6.2,5.7-10.2,7.2\n' +
									'c-0.5,0.2-0.8,0.5-0.9,1.1c-0.6,2.7-2.6,4.6-5.4,4.4c-2.6-0.1-5.2-0.1-7.8,0c-2.6,0.2-4.8-1.7-5.2-4.1c-0.2-0.9-0.7-1.3-1.4-1.6\n' +
									'c-4-1.7-7.4-4.2-10.2-7.7c-1.4-1.7-3-3.3-4.5-4.9c-1-1-1.8-0.9-2.7,0.1c-1.2,1.4-1.6,3.1-2,4.9c-0.2,1.1-0.4,2.2,0,3.4\n' +
									'c0,0.3-0.1,0.7-0.1,1c-0.3,2.5,0.1,3.1,2.4,3.8c1.1,0.4,2.3,0.6,3.5,0.8c5,0.9,10,1.1,15,1.8c0,0.6,0.2,1.2,0.4,1.7\n' +
									'c0.3,0.6-0.2,0.8-0.7,0.7c-0.9-0.1-1.7-0.2-2.6-0.2c-4.5,0-9-0.2-13.5-0.4c-3.2-0.1-6.4-0.3-9.6-0.7C11.2,28.5,8.2,28.5,5.7,26.5z" />' +
								'</svg>' +
								'<div class="message"></div>' +
								'<div class="countdown"></div>' +
							'</div>';
			}

			xmas +=		'<div class="xmas-snow" aria-hidden="true"></div>';

			self.$desktop.prepend(xmas);

			if (typeof SnowfallEffect !== 'undefined') {
				self.xmasSnowfall = SnowfallEffect.mount(self.$desktop.find('.xmas-snow').get(0), {
					count: 100,
					speed: 25,
					spinRate: 15,
					loop: true,
					fixed: false
				});
				SnowfallEffect.preload();
				self.xmasSnowfall.start();
			}

			if (effects.xmasCountdown) {
				var today = new Date();
				// the next 25 December: after it has passed, the one of next year
				var currentYear = today.getFullYear() + (today.getMonth() === 11 && today.getDate() > 25 ? 1 : 0);

				var getRemaining = function(dt, id, timer) {
					var end = new Date(dt);
					var now = new Date();

					var distance = end - now;
					var daysTil = Math.ceil(distance / timer().day);
					var message = $('.xmas-countdown .message').get(0);

					$('.xmas-countdown .' + id).get(0).innerHTML = daysTil + '';

					distance !== 0 ? message.innerHTML = 'Days \'til Xmas' : message.innerHTML = 'Merry Xmas!';
				};

				var timer = function() {
					return {
						second: 1000,
						get minute() { return this.second * 60 },
						get hour() { return this.minute * 60 },
						get day() { return this.hour * 24}
					}
				};

				getRemaining('12/25/' + currentYear, 'countdown', timer);
			}
		}

		if (effects.newyearCountdown) {
			newyear += '<div class="newyear-countdown">' +
							'<div class="newyear-box">' +
								'<div id="days" class="num">00</div>' +
								'<div id="days-text" class="text">Days</div>' +
							'</div>' +
							'<div class="newyear-box">' +
								'<div id="hours" class="num">00</div>' +
								'<div id="hours-text" class="text">Hours</div>' +
							'</div>' +
							'<div class="newyear-box">' +
								'<div id="mins" class="num">00</div>' +
								'<div id="mins-text" class="text">Minutes</div>' +
							'</div>' +
							'<div class="newyear-box">' +
								'<div id="secs" class="num">00</div>' +
								'<div id="secs-text" class="text">Seconds</div>' +
							'</div>' +
						'</div>';
		}

		if (effects.fireworks) {
			newyear += '<div class="fireworks-container" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none;"></div>';
		}

		self.$desktop.prepend(newyear);

		if (effects.fireworks && typeof Fireworks !== 'undefined') {
			self._seasonFireworks = new Fireworks.default(self.$desktop.children('.fireworks-container').get(0), {
				opacity: 0.3,
				acceleration: 1.02,
				friction: 0.98,
				particles: 80,
				intensity: 20,
				hue: {
					min: 0,
					max: 360
				},
				delay: {
					min: 40,
					max: 60
				},
				rocketsPoint: {
					min: 40,
					max: 60
				},
				brightness: {
					min: 40,
					max: 80
				},
				decay: {
					min: 0.01,
					max: 0.02
				}
			});

			self._seasonFireworks.start();
		}

		if (effects.newyearCountdown) {
			var timeLeft = function(endtime) {
				// noinspection JSCheckFunctionSignatures
				var t = Date.parse(endtime) - Date.parse(new Date());
				var seconds = Math.floor( (t / 1000) % 60 );
				var minutes = Math.floor( (t / 1000 / 60) % 60 );
				var hours = Math.floor( (t / (1000 * 60 * 60)) % 24 );
				var days = Math.floor( t / (1000 *60 * 60* 24) );

				return {
					total: t,
					days: days,
					hours: hours,
					minutes: minutes,
					seconds: seconds
				};
			};

			var setClock = function(newyear) {
				self._seasonTimer = setInterval(function() {
					var t = timeLeft(newyear);

					// noinspection JSJQueryEfficiency
					$('#days').text(t.days);
					// noinspection JSJQueryEfficiency
					$('#hours').text(t.hours);
					// noinspection JSJQueryEfficiency
					$('#mins').text(('0' + t.minutes).slice(-2));
					// noinspection JSJQueryEfficiency
					$('#secs').text(('0' + t.seconds).slice(-2));

					if (t.total <= 0) {
						clearInterval(self._seasonTimer);
						self._seasonTimer = null;

						var now = new Date();
						var yearStr = now.getFullYear().toString();

						$('#days').text(yearStr[0]);
						$('#days-text').text('Happy');
						$('#hours').text(yearStr[1]);
						$('#hours-text').text('New');
						$('#mins').text(yearStr[2]);
						$('#mins-text').text('Year');
						$('#secs').text(yearStr[3]);
						$('#secs-text').text('!!!');
					}
				},1000);
			};

			var nowDate = new Date();
			var deadline = 'January 1 ' + (nowDate.getFullYear() + 1) + ' 00:00:00';

			if (nowDate.getMonth() === 0 && nowDate.getDate() === 1) {
				deadline = 'January 1 ' + (nowDate.getFullYear()) + ' 00:00:00';
			}

			setClock(deadline);
		}
	};

	// The screen effects of the Effects submenu of the Themes menu: EmuShell's 21 effects, drawn by its own shaders over the whole page (screeneffect.js, which needs
	// HTML-in-Canvas). The rules (what is listed, what is saved, whether the browser can do it) are in effects.js, where Node tests them. The browser keeps one key,
	// "effect": missing is Off, and the key of one of the effects shows that effect. In a browser that cannot draw them the menu is there and disabled.
	EmuOS.prototype._effectsSupported = function() {
		if (typeof this._effectsSupport === 'undefined') {
			this._effectsSupport = Effects.supported(Effects.capabilities(window));
		}

		return this._effectsSupport;
	};

	EmuOS.prototype._getEffectSetting = function() {
		if (typeof simplestorage === 'undefined' || typeof simplestorage.get !== 'function') {
			return undefined;
		}

		return Effects.setting(simplestorage.get('effect'));
	};

	// Off (undefined) removes the key.
	EmuOS.prototype._setEffectSetting = function(value) {
		if (typeof simplestorage === 'undefined') {
			return;
		}

		if (typeof value === 'undefined') {
			if (typeof simplestorage.deleteKey === 'function') {
				simplestorage.deleteKey('effect');
			}

			return;
		}

		if (typeof simplestorage.set === 'function') {
			simplestorage.set('effect', value);
		}
	};

	// Shows the effect the user chose, or none. A browser that cannot draw effects shows none and leaves the choice saved, for one that can.
	EmuOS.prototype._applyEffect = function() {
		var key = this._getEffectSetting();

		if (typeof key === 'undefined' || !this._effectsSupported()) {
			ScreenEffect.stop();

			return;
		}

		ScreenEffect.start(key);
	};

	// The "Effects" submenu of the Themes menu: Off, then the four groups of EmuShell with their effects. Disabled in a browser that cannot draw them.
	EmuOS.prototype._buildEffectMenuItem = function() {
		var children = [{ title: 'Off', cmd: 'effect-off' }, { title: '----' }];

		$.each(Effects.groups, function(group, title) {
			var entries = [];

			$.each(Effects.list, function(index, effect) {
				if (effect.group === group) {
					entries.push({ title: effect.title, cmd: 'effect-' + effect.key });
				}
			});

			children.push({ title: title, children: entries });
		});

		return { title: 'Effects', disabled: !this._effectsSupported(), children: children };
	};

	// Every menu command that starts with "effect-". Turning an effect on or off moves the page in the document, which restarts the windows of apps (their iframes
	// load again), so that is asked first when some are open; going from one effect to another changes nothing but the shader.
	EmuOS.prototype._handleEffectCommand = function(cmd) {
		var value = cmd.replace(/^effect-/, '');
		var change;

		if (!this._effectsSupported()) {
			return;
		}

		if (value === 'off') {
			change = ScreenEffect.active();
		} else if (typeof Effects.setting(value) !== 'undefined') {
			change = !ScreenEffect.active();
		} else {
			return;
		}

		if (change && this.$body.find('.emuos-window iframe').length && typeof window.confirm === 'function' && !window.confirm('This restarts the windows of the open apps. Continue?')) {
			return;
		}

		this._setEffectSetting(value === 'off' ? undefined : value);
		this._applyEffect();
	};

	// The "Seasonal Effects" submenu of the Themes menu.
	EmuOS.prototype._buildSeasonMenuItem = function() {
		var children = [{ title: 'Automatic', cmd: 'season-auto' }, { title: 'Off', cmd: 'season-off' }];

		$.each(SEASONS, function(index, season) {
			children.push({ title: season.title, cmd: 'season-' + season.key });
		});

		return { title: 'Seasonal Effects', children: children };
	};

	// Every menu command that starts with "season-".
	EmuOS.prototype._handleSeasonCommand = function(cmd) {
		var self = this;
		var value = cmd.replace(/^season-/, '');
		var seasonal = false;

		if (value === 'auto') {
			self._setSeasonSetting(undefined);
		} else if (value === 'off') {
			self._setSeasonSetting('off');
		} else if ($.grep(SEASONS, function(season) { return season.key === value; }).length) {
			self._setSeasonSetting(value);
		} else {
			return;
		}

		self._applySeason();

		// the icons marked "xmas" come and go with the season
		LookAndFeel.walk(self.options.icons, function(entry) {
			if (typeof entry.xmas !== 'undefined') {
				seasonal = true;
			}
		});

		if (seasonal && typeof self._renderDesktopIcons === 'function') {
			self.desktopIcons = self._getDesktopIcons(self.options.icons, self.useFolders);
			self._renderDesktopIcons(self.desktopIcons);
		}
	};


	// Icons marked "xmas": true are only on the desktop in December, or only from the first to the last day of "xmasdays": [first, last]
	EmuOS.prototype._isIconInSeason = function(icon) {
		if (typeof icon.xmas === 'undefined') {
			return true;
		}

		var now = moment();
		var shown = this._seasonEffects().icons;

		if (!icon.xmas) {
			return false;
		}

		// Off, Christmas or New Year chosen from the menu: the icon follows the choice, not the calendar
		if (shown !== null) {
			return shown;
		}

		if (now.month() !== 11) {
			return false;
		}

		if (Array.isArray(icon.xmasdays)) {
			return now.date() >= icon.xmasdays[0] && now.date() <= icon.xmasdays[1];
		}

		return true;
	};

	EmuOS.prototype._getDesktopIconOrderKey = function() {
		return 'desktopIconOrder:' + (this.useFolders ? 'folders' : 'flat');
	};

	EmuOS.prototype._getStoredDesktopIconOrder = function() {
		if (typeof simplestorage === 'undefined' || typeof simplestorage.get !== 'function') {
			return [];
		}

		var order = simplestorage.get(this._getDesktopIconOrderKey());

		return Array.isArray(order) ? order : [];
	};

	EmuOS.prototype._saveDesktopIconOrder = function() {
		if (typeof simplestorage === 'undefined' || typeof simplestorage.set !== 'function') {
			return;
		}

		var order = [];

		this.$desktop.children('a.emuos-desktop-icon').each(function() {
			var name = $(this).data('name');

			if (typeof name === 'string' && name !== '') {
				order.push(name);
			}
		});

		simplestorage.set(this._getDesktopIconOrderKey(), order);
	};

	// Merges the order the user saved with the icons we ship now. Expects the icons to be freshly rendered, in default order.
	EmuOS.prototype._applyDesktopIconOrder = function() {
		var order = this._getStoredDesktopIconOrder();

		if (!order.length) {
			return;
		}

		var defaults = this.$desktop.children('a.emuos-desktop-icon').get();
		var byName = Object.create(null);
		var savedCount = Object.create(null);
		var result = [];
		var i, name;

		for (i = 0; i < order.length; i++) {
			savedCount[order[i]] = (savedCount[order[i]] || 0) + 1;
		}

		for (i = 0; i < defaults.length; i++) {
			name = $(defaults[i]).data('name');
			(byName[name] = byName[name] || []).push(defaults[i]);
		}

		// More copies than the user saved means one was added, such as a featured copy of a game that is in a folder.
		// The saved place belongs to the copy from the folder, so that one is matched first.
		var folderCopiesFirst = function(a, b) {
			return ($(a).data('toplevel') ? 1 : 0) - ($(b).data('toplevel') ? 1 : 0);
		};

		for (name in byName) {
			if ((savedCount[name] || 0) < byName[name].length) {
				byName[name].sort(folderCopiesFirst);
			}
		}

		for (i = 0; i < order.length; i++) {
			if (byName[order[i]] && byName[order[i]].length) {
				result.push(byName[order[i]].shift());
			}
		}

		// Icons missing from the saved order are new: each goes right after the icon that precedes it by default
		for (i = 0; i < defaults.length; i++) {
			if ($.inArray(defaults[i], result) === -1) {
				result.splice(i ? $.inArray(defaults[i - 1], result) + 1 : 0, 0, defaults[i]);
			}
		}

		this.$desktop.append(result);
	};

	EmuOS.prototype._clearStoredDesktopIconOrder = function() {
		if (typeof simplestorage === 'undefined') {
			return;
		}

		if (typeof simplestorage.deleteKey === 'function') {
			simplestorage.deleteKey('desktopIconOrder:folders');
			simplestorage.deleteKey('desktopIconOrder:flat');
		} else if (typeof simplestorage.set === 'function') {
			simplestorage.set('desktopIconOrder:folders', []);
			simplestorage.set('desktopIconOrder:flat', []);
		}
	};

	EmuOS.prototype._resetDesktopIconPositions = function() {
		var iconList = this._getDesktopIcons(this.options.icons, this.useFolders);
		var self = this;

		this._clearStoredDesktopIconOrder();

		for (var i = 0; i < iconList.length; i++) {
			var icon = iconList[i] || {};
			var name = icon.name;

			if (typeof name !== 'string' || name === '') {
				continue;
			}

			var $icon = self.$desktop.children('a.emuos-desktop-icon').filter(function() {
				return $(this).data('name') === name;
			}).first();

			if ($icon.length) {
				self.$desktop.append($icon);
			}
		}
	};

	EmuOS.prototype._getCustomWallpaper = function() {
		if (typeof simplestorage === 'undefined' || typeof simplestorage.get !== 'function') {
			return '';
		}

		var value = simplestorage.get('customWallpaper');

		return typeof value === 'string' ? value : '';
	};

	EmuOS.prototype._setCustomWallpaper = function(dataUrl) {
		if (typeof simplestorage === 'undefined' || typeof simplestorage.set !== 'function') {
			return;
		}

		simplestorage.set('customWallpaper', dataUrl);
	};

	EmuOS.prototype._clearCustomWallpaper = function() {
		if (typeof simplestorage !== 'undefined' && typeof simplestorage.deleteKey === 'function') {
			simplestorage.deleteKey('customWallpaper');
		} else if (typeof simplestorage !== 'undefined' && typeof simplestorage.set === 'function') {
			simplestorage.set('customWallpaper', '');
		}

		this.$desktop.css({
			'background-image': '',
			'background-size': '',
			'background-position': '',
			'background-repeat': ''
		});
	};

	EmuOS.prototype._applyCustomWallpaper = function(dataUrl) {
		if (!dataUrl || typeof dataUrl !== 'string') {
			return;
		}

		this.$desktop.css({
			'background-image': 'url(' + dataUrl + ')',
			'background-size': 'cover',
			'background-position': 'center center',
			'background-repeat': 'no-repeat'
		});
	};

	EmuOS.prototype._applyStoredCustomWallpaper = function() {
		var wallpaper = this._getCustomWallpaper();

		if (wallpaper) {
			this._applyCustomWallpaper(wallpaper);
		}
	};

	EmuOS.prototype._promptCustomWallpaper = function() {
		var self = this;
		var $picker = $('<input type="file" accept="image/*" style="display:none;" />');

		self.$body.append($picker);

		$picker.off('change').on('change', function() {
			var file = this.files && this.files[0] ? this.files[0] : null;

			if (!file) {
				$picker.remove();
				return;
			}

			if (typeof FileReader === 'undefined') {
				toastr.error('This browser does not support custom wallpaper upload.');
				$picker.remove();
				return;
			}

			var reader = new FileReader();

			reader.onload = function(evt) {
				var result = evt && evt.target ? evt.target.result : '';

				if (typeof result === 'string' && result.indexOf('data:image') === 0) {
					self._setCustomWallpaper(result);
					self._applyCustomWallpaper(result);
				} else {
					toastr.error('Invalid image file.');
				}

				$picker.remove();
			};

			reader.onerror = function() {
				toastr.error('Could not read image file.');
				$picker.remove();
			};

			reader.readAsDataURL(file);
		});

		$picker.trigger('click');
	};

	EmuOS.prototype._getUseFoldersSetting = function() {
		if (typeof simplestorage === 'undefined' || typeof simplestorage.get !== 'function') {
			return true;
		}

		var value = simplestorage.get('useFolders');

		return typeof value === 'boolean' ? value : true;
	};

	// Look and feel mode. What the browser keeps: "lookandfeel" (on or off; the mode is on by default, so only a stored false turns it off, which is what the menu item saves
	// when it is switched off: the page script in index.html reads it the same way), "lookandfeelYear" (the chosen era's first year, or "default"; missing follows the theme, which is what choosing a theme brings back)
	// and "lookandfeelLooks" (a year per app name, the user's own picks). Anything else stored under those keys is ignored.
	EmuOS.prototype._getLookAndFeelSettings = function() {
		var settings = { enabled: true, year: undefined, looks: {} };

		if (typeof simplestorage === 'undefined' || typeof simplestorage.get !== 'function') {
			return settings;
		}

		var year = simplestorage.get('lookandfeelYear');
		var looks = simplestorage.get('lookandfeelLooks');

		settings.enabled = simplestorage.get('lookandfeel') !== false;

		if (year === 'default' || LookAndFeel.isYear(year)) {
			settings.year = year;
		}

		if (looks && typeof looks === 'object' && !Array.isArray(looks)) {
			for (var key in looks) {
				if (Object.prototype.hasOwnProperty.call(looks, key) && LookAndFeel.isYear(looks[key])) {
					settings.looks[key] = looks[key];
				}
			}
		}

		return settings;
	};

	// A value of undefined, or an empty object, removes the key.
	EmuOS.prototype._setLookAndFeelSetting = function(key, value) {
		if (typeof simplestorage === 'undefined') {
			return;
		}

		if (typeof value === 'undefined' || (value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0)) {
			if (typeof simplestorage.deleteKey === 'function') {
				simplestorage.deleteKey(key);
			}

			return;
		}

		if (typeof simplestorage.set === 'function') {
			simplestorage.set(key, value);
		}
	};

	// The year of the current theme from the catalog's lookandfeelThemes table, undefined for a theme with no row.
	EmuOS.prototype._getThemeYear = function() {
		var themes = this.options.lookandfeelThemes;
		var match = (this.$html.attr('class') || '').match(/(?:^|\s)theme-([a-z0-9-]+)(?:\s|$)/);
		var id = match ? match[1] : null;

		if (!id && typeof simplestorage !== 'undefined' && typeof simplestorage.get === 'function') {
			id = simplestorage.get('theme') || null;
		}

		if (!id && typeof this.options.theme === 'string') {
			id = this.options.theme.replace(/^theme-/, '');
		}

		if (!themes || typeof themes !== 'object' || !id || !Object.prototype.hasOwnProperty.call(themes, id)) {
			return undefined;
		}

		return LookAndFeel.isYear(themes[id]) ? themes[id] : undefined;
	};

	EmuOS.prototype._lookAndFeelContext = function() {
		var settings = this._getLookAndFeelSettings();

		return { enabled: settings.enabled, looks: settings.looks, choice: settings.year, themeYear: this._getThemeYear() };
	};

	// True when at least one catalog entry has a lookandfeel timeline, so the Look and feel menu items have something to act on.
	EmuOS.prototype._lookAndFeelAvailable = function() {
		if (typeof this._lookAndFeelAvail === 'undefined') {
			this._lookAndFeelAvail = LookAndFeel.hasAny(this.options.icons);
		}

		return this._lookAndFeelAvail;
	};

	EmuOS.prototype._displayName = function(item) {
		var resolved = LookAndFeel.resolve(item, this._lookAndFeelContext());

		if (typeof resolved.name === 'string') {
			return resolved.name;
		}

		return typeof item.name !== 'undefined' ? item.name : 'Untitled';
	};

	EmuOS.prototype._displayIcon = function(item, fallback) {
		var resolved = LookAndFeel.resolve(item, this._lookAndFeelContext());

		if (typeof resolved.icon === 'string') {
			return resolved.icon;
		}

		return this._resolveIcon(item.icon, fallback);
	};

	EmuOS.prototype._findEntryByName = function(name) {
		var found = null;

		LookAndFeel.walk(this.options.icons, function(entry) {
			if (!found && entry.name === name && typeof entry.link === 'string') {
				found = entry;
			}
		});

		return found;
	};

	// The class of the html element that tells the style sheets which art to draw: the Windows logo (boot screens, Start button, Start menu banner, Windows Me and
	// Windows 3.1 wallpapers, Windows 3.1 boot card) with Look and feel mode on, EmuOS's own without it. The page script of index.html puts the class there at start-up;
	// this keeps it right when the mode is changed.
	EmuOS.prototype._syncLookAndFeelClass = function() {
		this.$html.toggleClass('lookandfeel-on', this._getLookAndFeelSettings().enabled === true);
	};

	// Redraws everything that shows a catalog name or icon: the desktop, open folder windows and open app windows.
	EmuOS.prototype._refreshLookAndFeel = function() {
		var self = this;

		self._syncLookAndFeelClass();

		// the live site must not be redrawn by a theme switch while no catalog entry has a lookandfeel block (and no icon has looks of its own: iconEras)
		if (!self._lookAndFeelAvailable() && !(self.options.iconEras && Object.keys(self.options.iconEras).length) && !(self.options.iconThemes && Object.keys(self.options.iconThemes).length)) {
			return;
		}
		var themed = self._themeShowsIcons();

		if (typeof self._renderDesktopIcons === 'function') {
			self.desktopIcons = self._getDesktopIcons(self.options.icons, self.useFolders);
			self._renderDesktopIcons(self.desktopIcons);
		}

		self.$body.find('.emuos-folder-window').each(function() {
			self._refreshFolderLabels($(this));
			self._renderFolderItems($(this));
			$(this).find('.emuos-folder-status-right-icon').attr('src', self._getMyComputerIconUrl());
		});

		self._refreshStartMenu();

		self.$body.find('.iframe[data-lookandfeel-key]').each(function() {
			var $app = $(this);
			var entry = self._findEntryByName($app.attr('data-lookandfeel-key'));
			var icon;

			if (!entry) {
				return;
			}

			icon = self._displayIcon(entry, '');

			// noinspection JSUnresolvedFunction
			$app.window('option', 'title', self._displayName(entry));
			// noinspection JSUnresolvedFunction
			$app.window('option', 'icons.main', themed ? (icon !== '' ? self._iconUrl(icon) : null) : '');
			// the taskbar button shows the icon under every theme, also where the title bar has none
			// noinspection JSUnresolvedFunction
			$app.window('option', 'icons.taskbar', icon !== '' ? self._iconUrl(icon) : null);
		});
	};

	// The "Look and feel" submenu of an icon's right-click menu: the eras of the entry, newest first. null when Look and feel is off or the entry has fewer than two eras.
	EmuOS.prototype._buildLookMenuItem = function(entry) {
		var settings = this._getLookAndFeelSettings();
		var check = 'ui-icon-check';
		var list = entry ? LookAndFeel.eras(entry) : [];
		var pick = entry && typeof entry.name === 'string' ? settings.looks[entry.name] : undefined;
		var picked = typeof pick === 'number' ? LookAndFeel.eraFor(entry, pick) : null;
		var items;
		var children;

		if (!settings.enabled || list.length < 2) {
			return null;
		}

		items = list.slice().reverse().map(function(era) {
			var name = typeof era.name === 'string' ? era.name : entry.name;

			return {
				from: era.from,
				title: $('<div/>').text(name).html() + ' (' + LookAndFeel.periodLabel({ from: era.from, to: era.to }) + ')',
				cmd: 'lookandfeel-look:' + era.from,
				uiIcon: picked && picked.from === era.from ? check : ''
			};
		});
		children = [{ title: 'Follow look and feel era', cmd: 'lookandfeel-look-follow', uiIcon: picked ? '' : check }];

		if (items.length > 12) {
			LookAndFeel.decadeGroups(items).forEach(function(group) {
				children.push({ title: group.label, children: group.entries });
			});
		} else {
			children = children.concat(items);
		}

		return { title: 'Look and feel', children: children };
	};

	// The menu items of Look and feel mode, shown in the Themes menu as "Look and feel mode", "Look and feel era" and "Reset all looks".
	EmuOS.prototype._buildLookAndFeelMenuItems = function() {
		var settings = this._getLookAndFeelSettings();
		var check = 'ui-icon-check';
		var periods = LookAndFeel.periods(this.options.icons).map(function(period) {
			return { from: period.from, title: LookAndFeel.periodLabel(period), cmd: 'lookandfeel-era-' + period.from, uiIcon: settings.year === period.from ? check : '' };
		});
		var children = [
			{ title: 'Follow Theme', cmd: 'lookandfeel-era-follow', uiIcon: typeof settings.year === 'undefined' ? check : '' },
			{ title: 'Default', cmd: 'lookandfeel-era-default', uiIcon: settings.year === 'default' ? check : '' }
		];

		if (periods.length > 12) {
			LookAndFeel.decadeGroups(periods).forEach(function(group) {
				children.push({ title: group.label, children: group.entries });
			});
		} else {
			children = children.concat(periods);
		}

		return [
			{ title: 'Look and feel mode', cmd: 'lookandfeel-toggle', uiIcon: settings.enabled ? check : '' },
			{ title: 'Look and feel era', disabled: !settings.enabled, children: children },
			{ title: 'Reset all looks', cmd: 'lookandfeel-reset-looks' }
		];
	};

	// Every menu command that starts with "lookandfeel-". name is the real name of the entry the menu was opened on, when there is one.
	EmuOS.prototype._handleLookAndFeelCommand = function(cmd, name) {
		var settings = this._getLookAndFeelSettings();
		var looks;
		var lookPrefix = 'lookandfeel-look:';
		var match = /^lookandfeel-era-(\d+)$/.exec(cmd);

		if (cmd === 'lookandfeel-toggle') {
			this._setLookAndFeelSetting('lookandfeel', !settings.enabled);
		} else if (cmd === 'lookandfeel-era-follow') {
			this._setLookAndFeelSetting('lookandfeelYear', undefined);
		} else if (cmd === 'lookandfeel-era-default') {
			this._setLookAndFeelSetting('lookandfeelYear', 'default');
		} else if (match) {
			this._setLookAndFeelSetting('lookandfeelYear', parseInt(match[1], 10));
		} else if (cmd === 'lookandfeel-look-follow' && typeof name === 'string') {
			looks = $.extend({}, settings.looks);
			delete looks[name];
			this._setLookAndFeelSetting('lookandfeelLooks', looks);
		} else if (cmd.indexOf(lookPrefix) === 0 && typeof name === 'string' && LookAndFeel.isYear(parseInt(cmd.slice(lookPrefix.length), 10))) {
			looks = $.extend({}, settings.looks);
			looks[name] = parseInt(cmd.slice(lookPrefix.length), 10);
			this._setLookAndFeelSetting('lookandfeelLooks', looks);
		} else if (cmd === 'lookandfeel-reset-looks') {
			this._setLookAndFeelSetting('lookandfeelLooks', undefined);
		} else {
			return;
		}

		this._refreshLookAndFeel();
	};

	EmuOS.prototype._getDesktopIconSizePresets = function() {
		return {
			'view-huge-icons': { size: 128, width: 154, height: 172 },
			'view-extra-large-icons': { size: 64, width: 90, height: 108 },
			'view-large-icons': { size: 48, width: 74, height: 92 },
			'view-medium-icons': { size: 32, width: 58, height: 76 },
			'view-small-icons': { size: 24, width: 50, height: 68 }
		};
	};

	EmuOS.prototype._getDefaultDesktopIconSizeCommand = function() {
		return 'view-large-icons';
	};

	EmuOS.prototype._getDefaultDesktopIconSize = function() {
		var presets = this._getDesktopIconSizePresets();
		var preset = presets[this._getDefaultDesktopIconSizeCommand()];

		return preset ? preset.size : 48;
	};

	EmuOS.prototype._getDesktopIconSizeSetting = function() {
		var defaultSize = this._getDefaultDesktopIconSize();

		if (typeof simplestorage === 'undefined' || typeof simplestorage.get !== 'function') {
			return defaultSize;
		}

		var value = simplestorage.get('desktopIconSize');

		if (value === undefined || value === null || value === '') {
			return defaultSize;
		}

		value = parseInt(value, 10);
		var validSizes = [128, 64, 48, 32, 24];

		return validSizes.indexOf(value) !== -1 ? value : defaultSize;
	};

	EmuOS.prototype._getDesktopAutoArrangeSetting = function() {
		if (typeof simplestorage === 'undefined' || typeof simplestorage.get !== 'function') {
			return false;
		}

		var value = simplestorage.get('desktopAutoArrange');

		return typeof value === 'boolean' ? value : false;
	};

	EmuOS.prototype._getDesktopAlignGridSetting = function() {
		if (typeof simplestorage === 'undefined' || typeof simplestorage.get !== 'function') {
			return false;
		}

		var value = simplestorage.get('desktopAlignGrid');

		return typeof value === 'boolean' ? value : false;
	};

	EmuOS.prototype._getDesktopShowIconsSetting = function() {
		if (typeof simplestorage === 'undefined' || typeof simplestorage.get !== 'function') {
			return true;
		}

		var value = simplestorage.get('desktopShowIcons');

		return typeof value === 'boolean' ? value : true;
	};

	EmuOS.prototype._getDesktopIconSizeCommand = function() {
		var presets = this._getDesktopIconSizePresets();
		var size = this.desktopIconSize;

		for (var cmd in presets) {
			if (presets[cmd].size === size) {
				return cmd;
			}
		}

		return this._getDefaultDesktopIconSizeCommand();
	};

	EmuOS.prototype._saveDesktopViewSettings = function() {
		if (typeof simplestorage === 'undefined' || typeof simplestorage.set !== 'function') {
			return;
		}

		simplestorage.set('desktopIconSize', this.desktopIconSize);
		simplestorage.set('desktopAutoArrange', this.desktopAutoArrange);
		simplestorage.set('desktopAlignGrid', this.desktopAlignGrid);
		simplestorage.set('desktopShowIcons', this.desktopShowIcons);
	};

	EmuOS.prototype._applyDesktopIconSize = function(size) {
		var presets = this._getDesktopIconSizePresets();
		var preset = null;

		for (var cmd in presets) {
			if (presets[cmd].size === size) {
				preset = presets[cmd];
				break;
			}
		}

		if (!preset) {
			preset = presets[this._getDefaultDesktopIconSizeCommand()];
			size = preset.size;
		}

		this.desktopIconSize = size;

		if (this.$desktop && this.$desktop.length) {
			this.$desktop.css({
				'--desktop-icon-size': preset.size + 'px',
				'--desktop-icon-cell-width': preset.width + 'px',
				'--desktop-icon-cell-height': preset.height + 'px'
			});
			this._syncDesktopIconSizeClasses(size);
		}
	};

	EmuOS.prototype._setDesktopIconSizeFromCommand = function(cmd) {
		var presets = this._getDesktopIconSizePresets();
		var preset = presets[cmd];

		if (!preset) {
			return;
		}

		this.desktopIconSize = preset.size;
		this._saveDesktopViewSettings();
		this._applyDesktopIconSize(this.desktopIconSize);
	};

	EmuOS.prototype._applyDesktopIconVisibility = function() {
		if (!this.$desktop || !this.$desktop.length) {
			return;
		}

		this.$desktop.children('a.emuos-desktop-icon').toggle(this.desktopShowIcons !== false);
	};

	EmuOS.prototype._applyDesktopAlignGrid = function() {
		if (!this.$desktop || !this.$desktop.length) {
			return;
		}

		this.$desktop.toggleClass('emuos-desktop-align-grid', !!this.desktopAlignGrid);
	};

	EmuOS.prototype._autoArrangeDesktopIcons = function() {
		if (!this.$desktop || !this.$desktop.length) {
			return;
		}

		var $icons = this.$desktop.children('a.emuos-desktop-icon');
		var sorted = $icons.get().sort(function(a, b) {
			var nameA = ($(a).data('name') || $(a).find('span').text() || '').toString().toLowerCase();
			var nameB = ($(b).data('name') || $(b).find('span').text() || '').toString().toLowerCase();

			return nameA.localeCompare(nameB);
		});

		for (var i = 0; i < sorted.length; i++) {
			this.$desktop.append(sorted[i]);
		}

		this._saveDesktopIconOrder();
	};

	EmuOS.prototype._flattenDesktopIcons = function(icons, options) {
		var flattened = [];
		var expandNoFlatten = options && options.expandNoFlatten === true;

		if (!Array.isArray(icons)) {
			return flattened;
		}

		for (var i = 0; i < icons.length; i++) {
			var icon = icons[i] || {};
			var isFolder = icon.folder === true || Array.isArray(icon.items);

			// every featured entry is on the desktop in its own place when the folders are off, so the folder that lists them has nothing to add
			if (Featured.collects(icon)) {
				continue;
			}

			if (isFolder) {
				if (icon.no_flatten === true && !expandNoFlatten) {
					flattened.push(icon);
					continue;
				}

				var childItems = Array.isArray(icon.items) ? icon.items : [];
				var children = this._flattenDesktopIcons(childItems, options);

				for (var j = 0; j < children.length; j++) {
					flattened.push(children[j]);
				}

				continue;
			}

			flattened.push(icon);
		}

		return flattened;
	};

	EmuOS.prototype._getDesktopIcons = function(icons, useFolders) {
		return useFolders ? icons : this._flattenDesktopIcons(icons);
	};

	EmuOS.prototype._registerFolderDefinition = function(folder, path) {
		if (!folder) {
			return;
		}

		var hasItems = Array.isArray(folder.items);
		var isFolder = folder.folder === true || hasItems;
		var folderName = typeof folder.name !== 'undefined' ? folder.name : 'Folder';
		var folderPath = path || folderName;

		if (!isFolder) {
			return;
		}

		this._foldersByPath[folderPath] = {
			path: folderPath,
			title: folderName,
			// the catalog entry, for the name Look and feel mode gives the folder (_folderDisplayTitle)
			entry: folder,
			icon: this._resolveIcon(folder.icon, 'assets/images/icons/desktop/folder'),
			items: hasItems ? folder.items : [],
			width: folder.width,
			height: folder.height,
			singleinstance: folder.singleinstance,
			description: typeof folder.description === 'string' ? folder.description : ''
		};

		if (!hasItems) {
			return;
		}

		for (var i = 0; i < folder.items.length; i++) {
			var item = folder.items[i] || {};
			var itemName = typeof item.name !== 'undefined' ? item.name : 'Folder';
			var itemIsFolder = item.folder === true || Array.isArray(item.items);

			if (itemIsFolder) {
				this._registerFolderDefinition(item, folderPath + '\\' + itemName);
			}
		}
	};

	// What is stored for an open folder window is only what the user decides: which folder, where the window is, how big, how it looks.
	// What the folder holds, its title and its icon always come from the catalog (desktop.json), so an update to the catalog shows up on the next load.
	// Windows saved by older versions also hold a copy of the items, the title and the icon; those are dropped here.
	EmuOS.prototype._getStoredFolderWindows = function() {
		if (typeof simplestorage === 'undefined' || typeof simplestorage.get !== 'function') {
			return [];
		}

		var states = simplestorage.get('emuos.folders.opened');

		if (!Array.isArray(states)) {
			return [];
		}

		return states.filter(function(state) {
			return state && typeof state.path === 'string' && state.path !== '';
		}).map(function(state) {
			var kept = $.extend({}, state);

			delete kept.items;
			delete kept.title;
			delete kept.icon;

			return kept;
		});
	};

	EmuOS.prototype._setStoredFolderWindows = function(states) {
		if (typeof simplestorage === 'undefined' || typeof simplestorage.set !== 'function') {
			return;
		}

		simplestorage.set('emuos.folders.opened', states);
	};

	EmuOS.prototype._saveFolderWindowState = function(state) {
		if (!state || !state.path) {
			return;
		}

		var states = this._getStoredFolderWindows();
		var index = -1;

		for (var i = 0; i < states.length; i++) {
			if (states[i] && states[i].path === state.path) {
				index = i;
				break;
			}
		}

		if (index > -1) {
			states[index] = $.extend(true, {}, states[index], state);
		} else {
			states.push(state);
		}

		this._setStoredFolderWindows(states);
	};

	EmuOS.prototype._removeFolderWindowState = function(path) {
		if (!path) {
			return;
		}

		var states = this._getStoredFolderWindows().filter(function(state) {
			return state && state.path !== path;
		});

		this._setStoredFolderWindows(states);
	};

	EmuOS.prototype._restoreFolderWindows = function() {
		if (!this.useFolders) {
			return;
		}

		var self = this;

		// A folder that is no longer in the catalog has nothing to show: its window is not restored and is forgotten.
		// The list is written back before any window opens, since opening one saves its state too.
		var states = this._getStoredFolderWindows().filter(function(state) {
			return self._foldersByPath[state.path];
		});

		this._setStoredFolderWindows(states);

		for (var i = 0; i < states.length; i++) {
			var state = states[i];
			var definition = this._foldersByPath[state.path];

			this.folder({
				title: definition.title,
				icon: definition.icon,
				items: definition.items,
				path: definition.path,
				width: typeof state.width !== 'undefined' ? state.width : definition.width,
				height: typeof state.height !== 'undefined' ? state.height : definition.height,
				description: typeof definition.description === 'string' ? definition.description : '',
				iconSize: state.iconSize,
				restoreState: state,
				singleinstance: false
			});
		}
	};

	// The Recent updates window is the folder of the catalog that says "collect": "featured" (featured.js fills it with a copy of every featured entry). The browser keeps one key for it,
	// "recentUpdatesClosed": the signature of the list that the visitor closed the window with. At the start the window opens when that is not the list the catalog has now, so that a visitor
	// sees it when something new is featured, and not again until then; the desktop icon opens it any time. A window that was open when the page was left is restored with the others.
	EmuOS.prototype._recentUpdatesFolder = function() {
		for (var path in this._foldersByPath) {
			if (Object.prototype.hasOwnProperty.call(this._foldersByPath, path) && Featured.collects(this._foldersByPath[path].entry)) {
				return this._foldersByPath[path];
			}
		}

		return null;
	};

	EmuOS.prototype._openRecentUpdates = function() {
		var definition = this.useFolders ? this._recentUpdatesFolder() : null;

		if (!definition || !definition.items.length || typeof simplestorage === 'undefined' || typeof simplestorage.get !== 'function') {
			return;
		}

		if (simplestorage.get('recentUpdatesClosed') === Featured.signature(definition.items)) {
			return;
		}

		// singleinstance: a window that was restored just now is the one that is open
		this.folder({
			title: definition.title,
			icon: definition.icon,
			items: definition.items,
			path: definition.path,
			width: definition.width,
			height: definition.height,
			description: definition.description,
			singleinstance: true
		});
	};

	// path is the folder that the window was opened as
	EmuOS.prototype._rememberRecentUpdatesClosed = function(path) {
		var definition = this._foldersByPath[path];

		if (!definition || !Featured.collects(definition.entry) || typeof simplestorage === 'undefined' || typeof simplestorage.set !== 'function') {
			return;
		}

		simplestorage.set('recentUpdatesClosed', Featured.signature(definition.items));
	};

	// The address of the file to show for an icon path: its svg when the catalog's iconFormats lists one, otherwise its ico (png in Internet Explorer).
	// With Look and feel mode on, an icon that the catalog's iconEras has a look of the era for is shown as that look (lookandfeel.js, iconFor): the plain folder is the Windows 95
	// folder under the Windows 95 theme. The table is asked first, so that the settings are read only for the few icons that are in it.
	EmuOS.prototype._iconUrl = function(icon) {
		var shown = icon;

		if (this.options.iconEras && Object.prototype.hasOwnProperty.call(this.options.iconEras, icon)) {
			shown = LookAndFeel.iconFor(this.options.iconEras, icon, this._lookAndFeelContext());
		}

		// an era's own look is kept (the folders of Windows 95 under its theme); anything else is the theme's
		return IconFormats.url(shown === icon ? this._themeIcon(icon) : shown, this.options.iconFormats, $sys.browser.isIE);
	};

	// A theme with icons of its own (Windows 95, 98 and ME the remastered ones, XP its own): its set of the catalog's iconThemes names, for an icon path, the one it draws instead.
	EmuOS.prototype._themeIcon = function(icon) {
		var theme = this._getTheme();
		var icons = theme && theme.iconSet && this.options.iconThemes && this.options.iconThemes[theme.iconSet];

		return icons && Object.prototype.hasOwnProperty.call(icons, icon) ? icons[icon] : icon;
	};

	// The computer in the status bar of a folder window: a picture of the themes, not an icon of the catalog, unless the theme has one of its own.
	EmuOS.prototype._getMyComputerIconUrl = function() {
		var icon = 'assets/images/themes/icons/windows-9x/my-computer';
		var shown = this._themeIcon(icon);

		return shown === icon ? icon + '.ico' : IconFormats.url(shown, this.options.iconFormats, $sys.browser.isIE);
	};

	EmuOS.prototype._resolveIcon = function(icon, fallback) {
		if (typeof icon === 'undefined' || icon === null || icon === '') {
			return fallback;
		}

		if (Array.isArray(icon)) {
			return icon[Math.floor(Math.random() * icon.length)];
		}

		return icon;
	};

	EmuOS.prototype._getIconSizeClassName = function(size) {
		size = parseInt(size, 10);

		return isNaN(size) ? '' : 'size-' + size;
	};

	EmuOS.prototype._buildIconClasses = function(item, size) {
		item = item || {};
		var classes = 'icon overlay ribbon';

		if (size) {
			var sizeClass = this._getIconSizeClassName(size);

			if (sizeClass) {
				classes += ' ' + sizeClass;
			}
		}

		if (item.shortcut) {
			classes += ' shortcut';
		}

		if (item.prototype) {
			classes += ' prototype';
		}

		if (item.beta) {
			classes += ' beta';
		}

		if (item.new) {
			classes += ' new';
		}

		if (item.updated) {
			classes += ' updated';
		}

		return classes;
	};

	EmuOS.prototype._syncIconSizeClass = function($icon, size) {
		if (!$icon || !$icon.length) {
			return;
		}

		var sizeClass = this._getIconSizeClassName(size);

		$icon.removeClass(function(index, className) {
			return className.split(/\s+/).filter(function(name) {
				return /^size-\d+$/.test(name);
			}).join(' ');
		});

		if (sizeClass) {
			$icon.addClass(sizeClass);
		}
	};

	EmuOS.prototype._syncDesktopIconSizeClasses = function(size) {
		var self = this;

		if (!this.$desktop || !this.$desktop.length) {
			return;
		}

		this.$desktop.find('.emuos-desktop-icon > i.icon').each(function() {
			self._syncIconSizeClass($(this), size);
		});
	};

	// Every entry of the catalog, in folders too: the settings that its "requires" has for what this browser can do replace its own (the WebAssembly or canvas build of a game). The link it had
	// stays as _baseLink: the Share Link, and the addresses already shared, are of that one.
	EmuOS.prototype._applyRequirements = function(entries) {
		var self = this;

		$.each(entries || [], function(index, entry) {
			if (typeof entry.requires === 'object') {
				var link = entry.link;

				$.each(entry.requires, function(feature, settings) {
					if ($sys.feature[feature.toUpperCase()] === true) {
						$.extend(true, entry, settings);
					}
				});

				if (entry.link !== link) {
					entry._baseLink = link;
				}
			}

			self._applyRequirements(entry.items);
		});
	};

	EmuOS.prototype._resolveLink = function(link) {
		if (typeof link === 'undefined' || link === null || link === '') {
			return '';
		}

		return link.indexOf('http') === 0 ? link : root + link;
	};

	// The "Share Link" line of the About dialog, only for entries marked "share": true
	EmuOS.prototype._getShareLinkHtml = function(item) {
		if (!item || item['share'] !== true || typeof item['link'] !== 'string') {
			return '';
		}

		var link = item['_baseLink'] || item['link'];
		var label = ~link.indexOf('http') ? link : link.slice(1, -1);
		var share_link = location.origin.toString() + location.pathname.toString() + '#/' + label;
		var copy_link = '<button type="button" onclick="copyToClipboard(\'' + share_link + '\', this)" class="ui-button ui-widget ui-corner-all emuos-copy-link" title="Copy to Clipboard"><span class="ui-button-icon ui-icon ui-icon-copy"></span><span class="emuos-copy-link-label">Copy Link</span></button>';

		return '<span class="emuos-share-link"><span>Share Link: <a href="' + share_link + '" target="_blank">' + label + '</a></span>' + copy_link + '</span><br /><br />';
	};

	// The About text of an entry: the Share Link, its credits and the disclaimer it asks for. The desktop icon loop keeps the result on the entry; an entry inside a folder never goes through that loop,
	// so it is built when the entry is opened
	EmuOS.prototype._getAboutCredits = function(item) {
		if (typeof item.credits !== 'string' || item['_creditsDecorated']) {
			return item.credits;
		}

		var about = this._getShareLinkHtml(item) + item.credits;

		if (item['disclaimer_abandoned'] === true) {
			about += this.disclaimer_abandoned;
		}

		if (item['disclaimer'] === true) {
			about += this.disclaimer;
		}

		return about;
	};

	EmuOS.prototype._launchFolderItem = function(item, folderPath) {
		var self = this;
		var name = typeof item.name !== 'undefined' ? item.name : 'Untitled';
		var hasItems = Array.isArray(item.items);
		var isFolder = item.folder === true || hasItems;
		var normalizedPath = folderPath ? folderPath + '\\' + name : name;
		var icon = self._displayIcon(item, isFolder ? 'assets/images/icons/desktop/folder' : 'assets/images/icons/desktop/joystick');
		var link = self._resolveLink(item.link);

		if (isFolder) {
			self.folder({
				title: name,
				icon: icon,
				items: hasItems ? item.items : [],
				path: normalizedPath,
				width: item.width,
				height: item.height,
				singleinstance: item.singleinstance,
				description: typeof item.description === 'string' ? item.description : ''
			});

			return;
		}

		if (!link) {
			return;
		}

		if (typeof item.target !== 'undefined') {
			window.open(link, item.target);
			return;
		}

		if (item.singleinstance && self.$body.find('[id^="' + name + '"]').length > 0) {
			return;
		}

		if (item.widget) {
			// noinspection HtmlDeprecatedAttribute
			self.widget({
				title: name,
				icon: icon,
				content: '<iframe id="' + name + '" width="100%" height="100%" src="' + link + '" onload="this.focus();this.contentWindow.focus();" frameborder="0"' + credentialless(link) + ' referrerpolicy="same-origin" allowTransparency="true" allow="autoplay; fullscreen; accelerometer; gyroscope; geolocation; microphone; camera; midi; encrypted-media; clipboard-read; clipboard-write; cross-origin-isolated" sandbox="allow-forms allow-modals allow-pointer-lock allow-popups allow-popups-to-escape-sandbox allow-presentation allow-same-origin allow-scripts allow-top-navigation-by-user-activation"></iframe>',
				width: item.width,
				height: item.height,
				top: item.top,
				left: item.left,
				right: item.right,
				bottom: item.bottom
			});

			return;
		}

		self.iframe({
			title: self._displayName(item),
			key: name,
			icon: icon,
			src: link,
			newtab: item.newtab,
			width: item.width,
			height: item.height,
			credits: self._getAboutCredits(item)
		});
	};

	EmuOS.prototype._ensureDisabledInsetFilter = function() {
		if (document.getElementById('disabled-inset-filter')) {
			return;
		}

		var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');

		svg.setAttribute('aria-hidden', 'true');
		svg.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none');

		svg.innerHTML = '<defs>' +
			'<filter id="disabled-inset-filter" x="0" y="0" width="1" height="1">' +
				'<feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  -2 -2 -2 4 0" result="dark-parts-isolated"></feColorMatrix>' +
				'<feFlood result="shadow-color" flood-color="#808080"></feFlood>' +
				'<feFlood result="hilight-color" flood-color="#ffffff"></feFlood>' +
				'<feOffset in="dark-parts-isolated" dx="1" dy="1" result="offset"></feOffset>' +
				'<feComposite in="hilight-color" in2="offset" operator="in" result="hilight-colored-offset"></feComposite>' +
				'<feComposite in="shadow-color" in2="dark-parts-isolated" operator="in" result="shadow-colored"></feComposite>' +
				'<feMerge>' +
					'<feMergeNode in="hilight-colored-offset"></feMergeNode>' +
					'<feMergeNode in="shadow-colored"></feMergeNode>' +
				'</feMerge>' +
			'</filter>' +
		'</defs>';

		document.body.appendChild(svg);

		$window.off('resize.emuosDisabledInsetFilter').on('resize.emuosDisabledInsetFilter', function() {
			var filter = document.getElementById('disabled-inset-filter');

			if (filter) {
				filter.setAttribute('x', '0');
			}
		});
	};

	// The name a catalog folder shows in its title bar, its heading and its address: the name Look and feel mode gives it (the real name without the mode). `path` is the
	// folder's key in _foldersByPath, made of the real names; a folder that is not in the catalog shows the fallback.
	EmuOS.prototype._folderDisplayTitle = function(path, fallback) {
		var definition = this._foldersByPath[path];

		return definition && definition.entry ? this._displayName(definition.entry) : fallback;
	};

	EmuOS.prototype._formatFolderAddress = function(path) {
		var self = this;
		var walked = '';

		if (typeof path !== 'string' || path === '') {
			return 'C:\\Desktop\\';
		}

		// every part of the path shows the name of its own folder
		return 'C:\\Desktop\\' + $.map(path.replace(/\//g, '\\').split('\\'), function(part) {
			walked = walked === '' ? part : walked + '\\' + part;

			return self._folderDisplayTitle(walked, part);
		}).join('\\') + '\\';
	};

	// Puts the name that Look and feel mode gives the folder into the title bar, the heading and the address of an open folder window.
	EmuOS.prototype._refreshFolderLabels = function($folder) {
		var location = this._getFolderLocation($folder);
		var title = this._folderDisplayTitle(location.path, location.title);
		var $windowWidget = this._getFolderWindowWidget($folder);
		var iconUrl = this._iconUrl(location.icon);
		var themed = this._themeShowsIcons();

		location.title = title;
		$folder.find('.emuos-folder-address-input').first().val(this._formatFolderAddress(location.path));
		$folder.find('.emuos-folder-sidebar-title').first().text(title);

		// the icon of the folder is the look of the era too (iconEras): the address bar, the side panel, the title bar and the taskbar button
		$folder.find('.emuos-folder-address-icon').css('background-image', 'url(' + iconUrl + ')');
		$folder.find('.emuos-folder-sidebar-head .icon').css('background-image', 'url(' + iconUrl + ')');

		if ($windowWidget.length) {
			$windowWidget.window('option', 'title', title);

			// not through the option: a change of "icons" makes the window redraw its buttons, and a folder window has no help button to redraw
			var instance = $windowWidget.window('instance');

			if (instance && instance.options.icons) {
				instance.options.icons.main = themed ? iconUrl : '';
				instance.options.icons.taskbar = iconUrl;
				instance._setWindowIcon();
			}
		}
	};

	EmuOS.prototype._getFolderLocation = function($folder) {
		var location = $folder.data('folderLocation');

		if (!location) {
			return {
				path: $folder.data('folderPath') || '',
				title: $folder.find('.emuos-folder-sidebar-title').first().text() || '',
				icon: 'assets/images/icons/desktop/folder-open',
				items: $folder.data('folderItems') || [],
				description: ''
			};
		}

		return location;
	};

	EmuOS.prototype._findFolderLocationInTree = function(items, targetPath, basePath) {
		var self = this;

		if (!Array.isArray(items)) {
			return null;
		}

		for (var i = 0; i < items.length; i++) {
			var item = items[i] || {};
			var name = typeof item.name !== 'undefined' ? item.name : '';
			var itemPath = basePath ? basePath + '\\' + name : name;
			var isFolder = item.folder === true || Array.isArray(item.items);

			if (itemPath === targetPath && isFolder) {
				return {
					path: itemPath,
					title: name,
					icon: self._resolveIcon(item.icon, 'assets/images/icons/desktop/folder'),
					items: Array.isArray(item.items) ? item.items : [],
					description: typeof item.description === 'string' ? item.description : ''
				};
			}

			if (Array.isArray(item.items)) {
				var found = self._findFolderLocationInTree(item.items, targetPath, itemPath);

				if (found) {
					return found;
				}
			}
		}

		return null;
	};

	EmuOS.prototype._resolveParentFolderLocation = function($folder) {
		var self = this;
		var current = self._getFolderLocation($folder);
		var home = $folder.data('folderHome') || current;
		var currentPath = current.path || '';

		if (!currentPath || currentPath === home.path) {
			return null;
		}

		var parts = currentPath.split('\\');

		parts.pop();

		var parentPath = parts.join('\\');

		if (parentPath === home.path || parentPath === '') {
			return {
				path: home.path,
				title: home.title,
				icon: home.icon,
				items: home.items,
				description: typeof home.description === 'string' ? home.description : ''
			};
		}

		return self._findFolderLocationInTree(home.items, parentPath, home.path);
	};

	EmuOS.prototype._getFolderWindowWidget = function($folder) {
		return $folder.closest('.emuos-window-content').first();
	};

	EmuOS.prototype._positionFolderDropdownMenu = function($folder, $anchor, $menu) {
		var folderOffset = $folder.offset();
		var anchorOffset = $anchor.offset();

		if (!folderOffset || !anchorOffset) {
			return;
		}

		$menu.css({
			top: (anchorOffset.top - folderOffset.top + $anchor.outerHeight()) + 'px',
			left: (anchorOffset.left - folderOffset.left) + 'px'
		});
	};

	EmuOS.prototype._applyFolderLocation = function($folder, location) {
		var self = this;
		var icon = self._resolveIcon(location.icon, 'assets/images/icons/desktop/folder');

		if (icon === 'assets/images/icons/desktop/folder') {
			icon = 'assets/images/icons/desktop/folder-open';
		}

		var iconUrl = self._iconUrl(icon);
		var address = self._formatFolderAddress(location.path);

		location = {
			path: location.path || '',
			title: self._folderDisplayTitle(location.path, location.title || 'Folder'),
			icon: icon,
			items: Array.isArray(location.items) ? location.items : [],
			description: typeof location.description === 'string' ? location.description : ''
		};

		$folder.data('folderLocation', location);
		$folder.data('folderPath', location.path);
		$folder.data('folderItems', location.items);

		$folder.find('.emuos-folder-address-input').first().val(address);
		$folder.find('.emuos-folder-address-icon').css('background-image', 'url(' + iconUrl + ')');
		$folder.find('.emuos-folder-sidebar-title').first().text(location.title);
		$folder.find('.emuos-folder-sidebar-head .icon').css('background-image', 'url(' + iconUrl + ')');
		$folder.find('.emuos-folder-sidebar-info').empty();
		$folder.find('.emuos-folder-sidebar-prompt').show().text('Select an item to view its description.');
		self._setFolderSidebarDescription($folder, location.description);
		$folder.find('.emuos-folder-status-middle').first().text('');

		var $windowWidget = self._getFolderWindowWidget($folder);

		if ($windowWidget.length) {
			$windowWidget.window('option', 'title', location.title);
		}

		self._renderFolderItems($folder);
		self._updateFolderNavButtons($folder);
	};

	EmuOS.prototype._updateFolderNavButtons = function($folder) {
		var history = $folder.data('folderHistory') || { back: [], forward: [] };
		var canBack = history.back.length > 0;
		var canForward = history.forward.length > 0;
		var canUp = this._resolveParentFolderLocation($folder) !== null;

		$folder.find('.emuos-folder-btn-back, .emuos-folder-btn-back-dropdown').toggleClass('is-disabled', !canBack).attr('aria-disabled', canBack ? 'false' : 'true');
		$folder.find('.emuos-folder-btn-forward, .emuos-folder-btn-forward-dropdown').toggleClass('is-disabled', !canForward).attr('aria-disabled', canForward ? 'false' : 'true');
		$folder.find('.emuos-folder-btn-up').toggleClass('is-disabled', !canUp).attr('aria-disabled', canUp ? 'false' : 'true');
	};

	EmuOS.prototype._updateFolderSelectionButtons = function($folder) {
		var hasSelection = $folder.find('.emuos-folder-item.ui-selected').length > 0;

		$folder.find('.emuos-folder-btn-cut, .emuos-folder-btn-copy, .emuos-folder-btn-paste, .emuos-folder-btn-undo, .emuos-folder-btn-delete')
			.toggleClass('is-disabled', !hasSelection)
			.attr('aria-disabled', hasSelection ? 'false' : 'true');
	};

	EmuOS.prototype._navigateFolder = function($folder, location, action) {
		var history = $folder.data('folderHistory');

		if (!history) {
			history = { back: [], forward: [] };
			$folder.data('folderHistory', history);
		}

		var current = this._getFolderLocation($folder);

		if (action === 'go') {
			history.back.push(current);
			history.forward.length = 0;
		} else if (action === 'back') {
			if (!history.back.length) {
				return;
			}

			history.forward.unshift(current);
			location = history.back.pop();
		} else if (action === 'forward') {
			if (!history.forward.length) {
				return;
			}

			history.back.push(current);
			location = history.forward.shift();
		}

		this._applyFolderLocation($folder, location);
	};

	EmuOS.prototype._jumpFolderHistory = function($folder, direction, index) {
		var history = $folder.data('folderHistory') || { back: [], forward: [] };
		var current = this._getFolderLocation($folder);
		var stack = direction === 'back' ? history.back : history.forward;
		var target = stack[index];

		if (!target) {
			return;
		}

		if (direction === 'back') {
			history.forward = history.back.slice(index + 1).concat([current]).concat(history.forward);
			history.back = history.back.slice(0, index);
		} else {
			history.back = history.back.concat([current]).concat(history.forward.slice(0, index));
			history.forward = history.forward.slice(index + 1);
		}

		this._applyFolderLocation($folder, target);
	};

	EmuOS.prototype._initFolderNavigation = function($folder, location) {
		$folder.data('folderHistory', { back: [], forward: [] });
		$folder.data('folderHome', location);
		$folder.data('folderLocation', location);
		this._applyFolderLocation($folder, location);
	};

	EmuOS.prototype._bindFolderNavigation = function($folder, folderId, windowIcon) {
		var self = this;
		var namespace = '.emuosFolderNav' + folderId;
		var $historyMenu = null;

		var closeHistoryMenu = function() {
			if ($historyMenu) {
				$historyMenu.remove();
				$historyMenu = null;
			}
		};

		var openHistoryMenu = function($anchor, direction) {
			var history = $folder.data('folderHistory') || { back: [], forward: [] };
			var stack = direction === 'back' ? history.back.slice() : history.forward.slice();

			closeHistoryMenu();

			if (!stack.length) {
				return;
			}

			// the nearest place first: the last one visited for Back (it is the end of its list), the next one for Forward (it is the start of its list)
			if (direction === 'back') {
				stack.reverse();
			}

			$historyMenu = $('<div class="emuos-folder-views-menu emuos-folder-history-menu"></div>');

			for (var i = 0; i < stack.length; i++) {
				var entry = stack[i];
				var label = self._formatFolderAddress(entry.path);
				var stackIndex = direction === 'back' ? stack.length - 1 - i : i;

				$historyMenu.append(
					'<button type="button" class="emuos-folder-history-item" data-direction="' + direction + '" data-index="' + stackIndex + '">' +
						$('<div/>').text(label).html() +
					'</button>'
				);
			}

			$folder.append($historyMenu);
			self._positionFolderDropdownMenu($folder, $anchor, $historyMenu);

			$historyMenu.on('click', '.emuos-folder-history-item', function() {
				self._jumpFolderHistory($folder, $(this).data('direction'), parseInt($(this).data('index'), 10));
				closeHistoryMenu();
				$folder.trigger('emuosFolderLocationChange');
			});
		};

		$folder.off('click' + namespace, '.emuos-folder-btn-back:not(.is-disabled)');
		$folder.on('click' + namespace, '.emuos-folder-btn-back:not(.is-disabled)', function(e) {
			e.preventDefault();
			e.stopPropagation();
			closeHistoryMenu();
			self._navigateFolder($folder, null, 'back');
			$folder.trigger('emuosFolderLocationChange');
		});

		$folder.off('click' + namespace, '.emuos-folder-btn-forward:not(.is-disabled)');
		$folder.on('click' + namespace, '.emuos-folder-btn-forward:not(.is-disabled)', function(e) {
			e.preventDefault();
			e.stopPropagation();
			closeHistoryMenu();
			self._navigateFolder($folder, null, 'forward');
			$folder.trigger('emuosFolderLocationChange');
		});

		$folder.off('click' + namespace, '.emuos-folder-btn-back-dropdown:not(.is-disabled)');
		$folder.on('click' + namespace, '.emuos-folder-btn-back-dropdown:not(.is-disabled)', function(e) {
			e.preventDefault();
			e.stopPropagation();
			closeHistoryMenu();
			openHistoryMenu($(this).closest('.emuos-folder-toolbar-compound'), 'back');
		});

		$folder.off('click' + namespace, '.emuos-folder-btn-forward-dropdown:not(.is-disabled)');
		$folder.on('click' + namespace, '.emuos-folder-btn-forward-dropdown:not(.is-disabled)', function(e) {
			e.preventDefault();
			e.stopPropagation();
			closeHistoryMenu();
			openHistoryMenu($(this).closest('.emuos-folder-toolbar-compound'), 'forward');
		});

		$folder.off('click' + namespace, '.emuos-folder-btn-up:not(.is-disabled)');
		$folder.on('click' + namespace, '.emuos-folder-btn-up:not(.is-disabled)', function(e) {
			var parent = self._resolveParentFolderLocation($folder);

			e.preventDefault();
			e.stopPropagation();
			closeHistoryMenu();

			if (parent) {
				self._navigateFolder($folder, parent, 'go');
				$folder.trigger('emuosFolderLocationChange');
			}
		});

		$(document).off('click.emuosFolderHistory' + folderId).on('click.emuosFolderHistory' + folderId, function(e) {
			if ($historyMenu && !$(e.target).closest('.emuos-folder-history-menu, .emuos-folder-toolbar-compound').length) {
				closeHistoryMenu();
			}
		});

		$folder.off('remove' + namespace).on('remove' + namespace, function() {
			closeHistoryMenu();
			$(document).off('click.emuosFolderHistory' + folderId);
			$folder.off(namespace);
		});
	};

	EmuOS.prototype._stripHtml = function(html) {
		if (typeof html !== 'string') {
			return '';
		}

		return html.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/\s+\n/g, '\n').trim();
	};

	// The sidebar shows every link as its full URL, the About dialog keeps the short link text of the catalog
	EmuOS.prototype._formatSidebarCredits = function(credits, keepLinkText) {
		if (typeof credits !== 'string' || credits === '') {
			return '';
		}

		credits = credits.replace(/^Collection:\s*(?:<a\b[^>]*>[\s\S]*?<\/a>|[^<]*)(?:\s*<br\s*\/?>\s*)+/i, '');

		var $wrap = $('<div/>').html(credits);

		if (!keepLinkText) {
			$wrap.find('a[href]').each(function() {
				var href = this.getAttribute('href');

				if (href) {
					$(this).text(href);
				}
			});
		}

		return $wrap.html();
	};

	// The About text of a window, laid out: the Share Link at the foot of the credits; when the entry has a legal disclaimer, the credits and the disclaimer are in a tab each, so that the dialog is not
	// as tall as both together
	EmuOS.prototype._formatAboutDialog = function(about) {
		var $wrap = $('<div/>').html(about);
		var $share = $wrap.children('.emuos-share-link');
		var share = '';

		if ($share.length) {
			// with the two line breaks that set it apart from the credits it stood above
			while ($share[0].nextSibling && $share[0].nextSibling.nodeName === 'BR') {
				$($share[0].nextSibling).remove();
			}

			share = $share[0].outerHTML;
			$share.remove();
		}

		var $legal = $wrap.children('.emuos-legal-disclaimer').detach();

		if (!$legal.length) {
			return share ? $wrap.html() + '<br /><br />' + share : $wrap.html();
		}

		// the tab is the heading of the disclaimer
		$legal.children('.emuos-legal-disclaimer-heading').remove();

		var tab = function(label, chosen) {
			return '<button type="button" class="emuos-about-tab" role="tab" aria-selected="' + chosen + '" tabindex="' + (chosen ? '0' : '-1') + '">' + label + '</button>';
		};
		var panel = function(html, chosen, foot) {
			return '<div class="emuos-about-panel' + (chosen ? ' emuos-about-panel-chosen' : '') + '" role="tabpanel"><div>' + html + '</div>' + (foot || '') + '</div>';
		};

		return '<div class="emuos-about-tabs"><div class="emuos-about-tablist" role="tablist">' + tab('General information', true) + tab('Legal disclaimer', false) + '</div>' +
			'<div class="emuos-about-panels">' + panel($wrap.html(), true, share) + panel($legal.html(), false) + '</div></div>';
	};

	// Shows the page of a tab of an About dialog
	EmuOS.prototype._chooseAboutTab = function(tab) {
		var $tabs = $(tab).parent().children('.emuos-about-tab');
		var index = $tabs.index(tab);

		$tabs.attr({ 'aria-selected': 'false', tabindex: '-1' }).eq(index).attr({ 'aria-selected': 'true', tabindex: '0' });
		$(tab).closest('.emuos-about-tabs').find('.emuos-about-panel').removeClass('emuos-about-panel-chosen').eq(index).addClass('emuos-about-panel-chosen');
	};

	EmuOS.prototype._setFolderSidebarDescription = function($folder, description) {
		var $description = $folder.find('.emuos-folder-sidebar-description').first();

		if (typeof description !== 'string' || description === '') {
			$description.hide().empty();
			return;
		}

		$description.html(description).show();
	};

	EmuOS.prototype._folderToolbarSpritePositions = [0, 1, 44, 21, 22, 23, 24, 26, 31, 38];

	EmuOS.prototype._folderToolbarSpriteStyle = function(spriteIndex) {
		return ' style="background-position:' + (-spriteIndex * 20) + 'px 0"';
	};

	EmuOS.prototype._setFolderToolbarIcons = function($folder) {
		var sprites = this._folderToolbarSpritePositions;

		$folder.find('.emuos-folder-toolbar-buttons .emuos-folder-toolbar-button').each(function(i) {
			if (typeof sprites[i] === 'undefined') {
				return;
			}

			$(this).find('> .emuos-folder-toolbar-icon').first().css('background-position', (-sprites[i] * 20) + 'px 0');
		});
	};

	EmuOS.prototype._formatFolderItemSize = function(item) {
		if (typeof item.sizeText === 'string') {
			return item.sizeText;
		}

		if (typeof item.size === 'number') {
			if (item.size >= 1048576) {
				return (item.size / 1048576).toFixed(2) + ' MB';
			}

			if (item.size >= 1024) {
				return Math.round(item.size / 1024) + ' KB';
			}

			return item.size + ' bytes';
		}

		return '';
	};

	EmuOS.prototype._getFolderItemType = function(item) {
		if (item.folder === true || Array.isArray(item.items)) {
			return 'File Folder';
		}

		if (typeof item.title === 'string' && item.title !== '') {
			return item.title;
		}

		if (typeof item.link === 'string') {
			if (~item.link.indexOf('youtube-nocookie.com') || ~item.link.indexOf('youtube.com')) {
				return 'YouTube Video';
			}

			if (item.link.indexOf('http') === 0) {
				return 'Internet Shortcut';
			}
		}

		return 'Application';
	};

	EmuOS.prototype._getFolderItemModified = function(item) {
		if (typeof item.modified === 'string' && item.modified !== '') {
			return item.modified;
		}

		if (typeof item.credits === 'string') {
			var match = item.credits.match(/Released:\s*([^<]+)/i);

			if (match) {
				return match[1].trim();
			}
		}

		return '';
	};

	EmuOS.prototype._getFolderIconViewMetrics = function(viewMode) {
		var metrics = {
			small: { size: 16, cell: 150, row: 17 },
			list: { size: 16, cell: 150, row: 17 },
			medium: { size: 32, cell: 72, row: 80 },
			large: { size: 64, cell: 96, row: 122 },
			extralarge: { size: 96, cell: 112, row: 140 },
			huge: { size: 128, cell: 148, row: 158 }
		};

		return metrics[viewMode] || metrics.large;
	};

	EmuOS.prototype._resolveFolderViewModeFromIconSize = function(iconSize) {
		var size = parseInt(iconSize, 10);

		if (isNaN(size) || size <= 16) {
			return 'small';
		}

		if (size <= 32) {
			return 'medium';
		}

		if (size <= 64) {
			return 'large';
		}

		if (size <= 96) {
			return 'extralarge';
		}

		return 'huge';
	};

	EmuOS.prototype._renderFolderItems = function($folder) {
		var self = this;
		var items = $folder.data('folderItems') || [];
		var viewMode = $folder.attr('data-view-mode') || 'large';
		var $items = $folder.find('.emuos-folder-items').first();
		var itemCount = 0;
		var iconMetrics = self._getFolderIconViewMetrics(viewMode);
		var size = iconMetrics.size;
		var cell = iconMetrics.cell;
		var row = iconMetrics.row;

		$items.empty().attr('data-view-mode', viewMode);

		if (viewMode === 'details') {
			var $details = $('<div class="emuos-folder-details"></div>');
			var $header = $('<div class="emuos-folder-details-header">' +
				'<span class="col-name">Name</span>' +
				'<span class="col-size">Size</span>' +
				'<span class="col-type">Type</span>' +
				'<span class="col-modified">Modified</span>' +
			'</div>');
			var $body = $('<div class="emuos-folder-details-body"></div>');

			$details.append($header).append($body);
			$items.append($details);

			for (var d = 0; d < items.length; d++) {
				var detailItem = items[d] || {};
				var detailIsFolder = detailItem.folder === true || Array.isArray(detailItem.items);
				var detailIcon = self._displayIcon(detailItem, detailIsFolder ? 'assets/images/icons/desktop/folder' : 'assets/images/icons/desktop/joystick');
				var detailName = self._displayName(detailItem);
				var detailIconClasses = self._buildIconClasses(detailItem, 16);
				var detailTitleAttr = detailItem.title ? ' data-title="' + detailItem.title + '"' : '';
				var detailSize = self._formatFolderItemSize(detailItem);
				var detailType = self._getFolderItemType(detailItem);
				var detailModified = self._getFolderItemModified(detailItem);
				var $row = $('<a class="emuos-folder-item emuos-folder-details-row" href="javascript:"' + detailTitleAttr + '>' +
					'<span class="col-name"><i class="' + detailIconClasses + '"></i><span class="label"></span></span>' +
					'<span class="col-size"></span>' +
					'<span class="col-type"></span>' +
					'<span class="col-modified"></span>' +
				'</a>');

				$row.find('i.icon').css('background-image', 'url(' + self._iconUrl(detailIcon) + ')');
				$row.find('.label').text(detailName);
				$row.find('.col-size').text(detailSize !== '' ? detailSize : detailIsFolder ? '' : '—');
				$row.find('.col-type').text(detailType);
				$row.find('.col-modified').text(detailModified !== '' ? detailModified : '—');
				$row.data('item', detailItem);
				$body.append($row);
				itemCount++;
			}
		} else {
			$folder.get(0).style.setProperty('--folder-icon-size', size + 'px');
			$folder.get(0).style.setProperty('--folder-cell-width', cell + 'px');
			$folder.get(0).style.setProperty('--folder-row-height', row + 'px');

			for (var i = 0; i < items.length; i++) {
				var item = items[i] || {};
				var isFolder = item.folder === true || Array.isArray(item.items);
				var itemIcon = self._displayIcon(item, isFolder ? 'assets/images/icons/desktop/folder' : 'assets/images/icons/desktop/joystick');
				var itemName = self._displayName(item);
				var iconClasses = self._buildIconClasses(item, size);
				var titleAttr = item.title ? ' data-title="' + item.title + '"' : '';
				var $item = $('<a class="emuos-folder-item" href="javascript:"' + titleAttr + '><i class="' + iconClasses + '"></i><span></span></a>');

				$item.find('i.icon').css('background-image', 'url(' + self._iconUrl(itemIcon) + ')');
				$item.find('span').text(itemName);
				$item.data('item', item);
				$items.append($item);
				itemCount++;
			}
		}

		$folder.find('.emuos-folder-status-left').first().text(itemCount + ' object(s)');
		this._updateFolderSelectionButtons($folder);
	};

	EmuOS.prototype._setFolderViewMode = function($folder, mode) {
		$folder.attr('data-view-mode', mode);
		this._renderFolderItems($folder);
	};

	EmuOS.prototype._buildFolderToolbarButton = function(className, label, spriteIndex) {
		return '<button type="button" class="emuos-folder-toolbar-button lightweight ' + className + '" title="' + label + '">' +
			'<span class="emuos-folder-toolbar-icon"' + this._folderToolbarSpriteStyle(spriteIndex) + '></span>' +
			'<span class="emuos-folder-toolbar-label">' + label + '</span>' +
		'</button>';
	};

	EmuOS.prototype._buildFolderToolbarSplitButton = function(mainClassName, label, dropdownClassName, spriteIndex) {
		return '<div class="emuos-folder-toolbar-compound">' +
			'<button type="button" class="emuos-folder-toolbar-button lightweight ' + mainClassName + '" title="' + label + '">' +
				'<span class="emuos-folder-toolbar-icon"' + this._folderToolbarSpriteStyle(spriteIndex) + '></span>' +
				'<span class="emuos-folder-toolbar-label">' + label + '</span>' +
			'</button>' +
			'<button type="button" class="emuos-folder-toolbar-dropdown lightweight ' + dropdownClassName + '" title="' + label + '" aria-haspopup="true">' +
				'<svg class="emuos-folder-toolbar-dropdown-icon" width="16" height="16" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
					'<path transform="rotate(90 8 8)" d="m6 4 4 4-4 4z"></path>' +
				'</svg>' +
			'</button>' +
		'</div>';
	};

	EmuOS.prototype._cycleFolderViewMode = function($folder) {
		var modes = ['huge', 'extralarge', 'large', 'medium', 'small', 'list', 'details'];
		var current = $folder.attr('data-view-mode') || 'large';
		var index = modes.indexOf(current);
		var nextIndex = index === -1 ? 0 : (index + 1) % modes.length;

		this._setFolderViewMode($folder, modes[nextIndex]);
	};

	EmuOS.prototype._fitMessageBoxWindow = function($content) {
		var $frame = $content.parent();
		var $box = $content.find('.emuos-message-box').first();

		if (!$box.length || !$frame.length) {
			return;
		}

		$box.css('width', 'max-content');

		var contentWidth = Math.ceil($box.outerWidth(true));
		var contentHeight = Math.ceil($box.outerHeight(true));
		var frameChromeWidth = Math.max(0, $frame.outerWidth() - $content.innerWidth());
		var outerWidth = Math.min(400, contentWidth + frameChromeWidth);

		// options.height is the content-pane height; window.js adds the titlebar when sizing the frame
		$content.window('option', {
			width: outerWidth,
			height: contentHeight,
			minHeight: null
		});
		$box.css('width', '100%');
	};

	EmuOS.prototype._playMessageBoxSound = function() {
		if (!messageBoxChordAudio) {
			messageBoxChordAudio = new Audio('assets/sounds/chord.wav');
		}

		try {
			messageBoxChordAudio.currentTime = 0;
			var playPromise = messageBoxChordAudio.play();

			if (playPromise && typeof playPromise.catch === 'function') {
				playPromise.catch(function(error) {
					console.log('Failed to play ' + messageBoxChordAudio.src + ': ', error);
				});
			}
		} catch (error) {
			console.log('Failed to play ' + messageBoxChordAudio.src + ': ', error);
		}
	};

	EmuOS.prototype.messageBox = function(options) {
		var self = this;
		var title = typeof options.title !== 'undefined' ? options.title : 'EmuOS';
		var message = typeof options.message !== 'undefined' ? options.message : '';
		var icon = typeof options.icon !== 'undefined' ? options.icon : 'error';
		var iconUrl = 'assets/images/icons/' + icon + '-32x32.svg';
		var escapedMessage = $('<div/>').text(message).html();
		var markup = '' +
			'<div class="emuos-message-box">' +
				'<div class="emuos-message-box-body">' +
					'<img class="emuos-message-box-icon" width="32" height="32" src="' + iconUrl + '" alt="">' +
					'<p class="emuos-message-box-text">' + escapedMessage + '</p>' +
				'</div>' +
				'<div class="emuos-message-box-buttons">' +
					'<button type="button" class="emuos-message-box-ok">OK</button>' +
				'</div>' +
			'</div>';
		var windowIcon = typeof options.windowIcon !== 'undefined' ? options.windowIcon : 'assets/images/icons/desktop/folder-open';
		var $ownerWin = options.parent ? $(options.parent).first() : $();
		var ownerInstance = null;
		var resolvedIcon = self._themeShowsIcons() ? (windowIcon !== '' ? self._iconUrl(windowIcon) : null) : '';
		var windowOptions = {
			title: title,
			width: 'auto',
			height: 'auto',
			widgetClass: 'emuos-message-box-window-preparing',
			modal: true,
			closeOnEscape: true,
			minimizable: false,
			maximizable: false,
			resizable: false,
			help: false,
			minHeight: null,
			minWidth: null,
			icons: {
				main: resolvedIcon
			},
			beforeClose: function() {
				if (ownerInstance) {
					ownerInstance._unblock();
				}
			}
		};

		if (!$ownerWin.length) {
			windowOptions.position = {
				my: 'center',
				at: 'center',
				of: self.$window.get(0),
				collision: 'fit'
			};
		}

		if ($ownerWin.length) {
			ownerInstance = $ownerWin.children('.emuos-window-content').first().data('emuos-window');

			if (ownerInstance) {
				// raise parent before overlay/modal; bodyOverlayed and active modals block moveToTop later
				ownerInstance.moveToTop(null, true);
				ownerInstance._placeOverlay({
					window: true
				});
			}
		}

		self._playMessageBoxSound();

		var $content = $('<div class="window" data-title="' + title + '">' + markup + '</div>');

		self.$body.append($content);

		$content.window(windowOptions);
		$content.addClass('emuos-message-box-window');

		var modalInstance = $content.data('emuos-window');
		var $ok = $content.find('.emuos-message-box-ok').first();

		$ok.on('click', function() {
			$content.window('close');
		});

		if (modalInstance) {
			modalInstance._finalizeModalOpen($ownerWin.length ? $ownerWin : null, {
				attrFor: 'data-message-box-for'
			});
		}

		self._fitMessageBoxWindow($content);
		$content.window('option', 'widgetClass', '');
		$ok.trigger('focus');

		return modalInstance;
	};

	// What the About dialog says about this page and this browser: the build, the free memory, the engine and the windows that are open.
	EmuOS.prototype._aboutInfo = function(windowCount) {
		var memory = typeof performance !== 'undefined' && performance.memory ? performance.memory : {};
		var agent = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
		var hasSys = typeof $sys !== 'undefined' && $sys.api;
		var seconds = hasSys ? parseInt($sys.date, 10) : NaN;
		var built = !isNaN(seconds) && seconds > 0;

		return {
			build: hasSys ? $sys.api.get_version() : 0,
			date: built ? $sys.api.get_date() : '',
			buildYear: built ? new Date(seconds * 1000).getFullYear() : undefined,
			memoryKb: About.memoryKb({ jsHeapLimit: memory.jsHeapSizeLimit, jsHeapUsed: memory.usedJSHeapSize, deviceMemory: typeof navigator !== 'undefined' ? navigator.deviceMemory : undefined }),
			resources: About.resources(windowCount),
			engine: /Firefox\//.test(agent) ? 'Gecko' : /Chrome\/|Chromium\/|Edg\/|OPR\//.test(agent) ? 'Blink' : /AppleWebKit\//.test(agent) ? 'WebKit' : 'Browser'
		};
	};

	// Sizes the About window to its content, but never beyond the screen: what does not fit scrolls above the OK button.
	EmuOS.prototype._fitAboutWindow = function($content) {
		var $frame = $content.parent();
		var $box = $content.find('.emuos-about').first();

		if (!$box.length || !$frame.length) {
			return;
		}

		var taskbar = this.$taskbar && this.$taskbar.length ? this.$taskbar[0].getBoundingClientRect() : null;
		var screenWidth = this.$window.width() - 8;
		// the room above the taskbar, not the whole screen
		var screenHeight = MenuFit.limits(this.$window.height(), this.$window.width(), taskbar).bottom - 8;
		var contentWidth = Math.ceil($box.outerWidth(true));
		var contentHeight = Math.ceil($box.outerHeight(true));

		// nothing to measure (the page is still starting and the window is not laid out yet): leave the size to the content
		if (!contentWidth || !contentHeight) {
			return;
		}

		var chromeWidth = Math.max(0, $frame.outerWidth() - $content.innerWidth());
		var chromeHeight = Math.max(0, $frame.outerHeight() - $content.innerHeight()) + 4;
		var width = Math.min(contentWidth + chromeWidth, screenWidth);
		var height = Math.min(contentHeight, Math.max(80, screenHeight - chromeHeight));

		$box.css('max-height', height + 'px');
		$content.window('option', {
			width: width,
			height: height,
			minHeight: null
		});
		// the box fills the window, whatever the frame adds around the content
		$box.css('width', '100%');
	};

	// Centres the About window on another element, kept inside the screen and above the taskbar.
	EmuOS.prototype._placeAboutWindow = function($frame, $of) {
		var screenWidth = this.$window.width();
		var screenHeight = this.$window.height();
		var taskbar = this.$taskbar && this.$taskbar.length ? this.$taskbar[0].getBoundingClientRect() : null;
		var floor = taskbar && taskbar.height > 0 && taskbar.top > screenHeight / 2 ? taskbar.top : screenHeight;
		var owner = $of && $of.length ? $of[0].getBoundingClientRect() : null;
		var size = $frame[0].getBoundingClientRect();
		// the middle of the owner; the middle of the screen when the owner has no size (it is hidden or still opening)
		var centreX = owner && owner.width > 0 ? owner.left + owner.width / 2 : screenWidth / 2;
		var centreY = owner && owner.height > 0 ? owner.top + owner.height / 2 : floor / 2;

		$frame.css({
			left: Math.max(0, Math.min(Math.round(centreX - size.width / 2), screenWidth - size.width)) + 'px',
			top: Math.max(0, Math.min(Math.round(centreY - size.height / 2), floor - size.height)) + 'px'
		});
	};

	// The year the About dialog is drawn for: the era the visitor chose (Look and feel mode on), else the year of the theme, else today.
	EmuOS.prototype._aboutYear = function(settings) {
		settings = settings || this._getLookAndFeelSettings();

		return About.year({ enabled: settings.enabled, choice: settings.year, themeYear: this._getThemeYear(), today: new Date().getFullYear() });
	};

	// The name of the Help menu item that opens the dialog, as it is now: the Windows of the year names it with Look and feel mode on, EmuOS names it otherwise. It
	// is read each time the menu opens, as the mode, the era and the theme can change while a window is open.
	EmuOS.prototype._aboutMenuLabel = function() {
		var settings = this._getLookAndFeelSettings();

		return About.menuLabel(settings.enabled === true, this._aboutYear(settings));
	};

	// The About EmuOS dialog: the About dialog of Windows in the year the desktop shows (the era the visitor chose, else the year of the theme). The rules, which year,
	// which of the five layouts and what it reads, are in about.js; this draws them as a modal window, in the frame of the current theme. options: parent (the
	// window it was opened from), windowIcon, year (to show a given year).
	EmuOS.prototype.aboutDialog = function(options) {
		options = options || {};

		var self = this;
		var $existing = $('.emuos-about').first();

		// one dialog at a time: choosing About again brings the open one forward
		if ($existing.length) {
			$existing.find('.emuos-about-ok').trigger('focus');

			return $existing.closest('.emuos-window-content').data('emuos-window') || null;
		}

		var settings = self._getLookAndFeelSettings();
		var year = typeof options.year === 'number' ? options.year : self._aboutYear(settings);
		var layout = About.era(year);
		// With Look and feel mode on the dialog is the About dialog of the Windows of that year, with its text and its logo; with the mode off it is EmuOS's own.
		var asWindows = settings.enabled === true;
		// the dialog is a window too
		var lines = About.lines(layout, $.extend(self._aboutInfo($('.emuos-window').length + 1), { windows: asWindows, year: year, theme: self._getTheme() ? self._getTheme().id : '' }));
		var $box = $('<div class="emuos-about emuos-about-' + layout + ' emuos-about-brand-' + (asWindows ? 'windows' : 'emuos') + '"></div>').attr('data-product', lines.product);
		var $main = $('<div class="emuos-about-main"></div>');
		var $text = $('<div class="emuos-about-text"></div>');

		// the logos of the Windows of the year reach the style sheet as custom properties holding the whole address (an address in a custom property is read against
		// the page that uses it, so it must not be a relative one); without them the layouts draw the Emupedia logo
		$.each({ logo: lines.art.logo, bannerLogo: lines.art.bannerLogo, bannerImage: lines.art.bannerImage, hero: lines.art.hero }, function(name, key) {
			var path = About.artPath(key, self.$html.hasClass('emuos-xmas-logo'));
			var link;

			if (path) {
				link = document.createElement('a');
				link.href = path;
				$box[0].style.setProperty('--about-' + name.replace(/[A-Z]/g, function(letter) { return '-' + letter.toLowerCase(); }), 'url("' + link.href + '")');
			}
		});

		if (lines.art.bannerImage) {
			// the picture already holds the name
			$box.addClass('emuos-about-banner-image');
		}

		if (lines.banner) {
			var $banner = $('<div class="emuos-about-banner"></div>').append($('<span class="emuos-about-wordmark"></span>').text(lines.banner));

			if (lines.bannerNote) {
				$banner.append($('<span class="emuos-about-banner-note"></span>').text(lines.bannerNote));
			}

			if (lines.bannerBrand) {
				$banner.append($('<span class="emuos-about-banner-brand"></span>').text(lines.bannerBrand));
			}

			$box.append($banner);
		}

		// ME and XP have their logo in the banner, none beside the text
		if (layout !== 'winme' && layout !== 'winxp') {
			$main.append('<div class="emuos-about-logo"></div>');
		}

		$main.append($text);

		$.each(lines.order, function(index, key) {
			var value = lines[key];
			// the lines are text, never markup
			var $line = $('<div></div>').addClass('emuos-about-' + key.replace(/[A-Z]/g, function(letter) { return '-' + letter.toLowerCase(); }));

			if (value !== null && typeof value === 'object') {
				// a label and a value, which Windows shows in two columns
				$line.addClass('emuos-about-pair').append($('<span class="emuos-about-label"></span>').text(value.label)).append(document.createTextNode(' ')).append($('<span class="emuos-about-value"></span>').text(value.value));
			} else {
				$line.text(value);
			}

			$text.append($line);
		});

		$box.append($main).append($('<div class="emuos-about-buttons"></div>').append($('<button type="button" class="emuos-about-ok"></button>').text('OK')));

		var windowIcon = typeof options.windowIcon !== 'undefined' ? options.windowIcon : 'assets/images/icons/desktop/emupedia' + (self.$html.hasClass('emuos-xmas-logo') ? '-xmas' : '');
		var $ownerWin = options.parent ? $(options.parent).first() : $();
		var ownerInstance = null;
		var themed = self._themeShowsIcons();
		var windowOptions = {
			title: lines.title,
			width: 'auto',
			height: 'auto',
			widgetClass: 'emuos-message-box-window-preparing',
			modal: true,
			closeOnEscape: true,
			minimizable: false,
			maximizable: false,
			resizable: false,
			help: false,
			minHeight: null,
			minWidth: null,
			icons: {
				// the About dialogs of Windows have no icon in their title bar
				main: themed ? (windowIcon !== '' && !asWindows ? self._iconUrl(windowIcon) : null) : ''
			},
			beforeClose: function() {
				if (ownerInstance) {
					ownerInstance._unblock();
				}
			}
		};

		// centred on the window it was opened from (or the desktop), and kept on the screen whatever the size of the screen
		windowOptions.position = {
			my: 'center',
			at: 'center',
			of: $ownerWin.length ? $ownerWin.get(0) : self.$window.get(0),
			collision: 'fit'
		};

		if ($ownerWin.length) {
			ownerInstance = $ownerWin.children('.emuos-window-content').first().data('emuos-window');

			if (ownerInstance) {
				ownerInstance.moveToTop(null, true);
				ownerInstance._placeOverlay({
					window: true
				});
			}
		}

		var $content = $('<div class="window"></div>').attr('data-title', lines.title).append($box);

		// A window does not shrink once it has its size, so a dialog that is taller than the room above the taskbar is cut down before the window is made: what does not fit
		// scrolls above the OK button. The title bar and the borders are about forty pixels.
		$box.css('max-height', Math.max(80, MenuFit.limits(self.$window.height(), self.$window.width(), self.$taskbar && self.$taskbar.length ? self.$taskbar[0].getBoundingClientRect() : null).bottom - 8 - 44) + 'px');

		self.$body.append($content);
		$content.window(windowOptions);
		$content.addClass('emuos-about-window');

		var modalInstance = $content.data('emuos-window');
		var $ok = $content.find('.emuos-about-ok').first();

		$ok.on('click', function() {
			$content.window('close');
		});

		// Enter chooses the OK button, like the default button of any Windows dialog; Escape is handled by the window
		$content.on('keydown', function(event) {
			if (event.which === 13) {
				event.preventDefault();
				$content.window('close');
			}
		});

		if (modalInstance) {
			modalInstance._finalizeModalOpen($ownerWin.length ? $ownerWin : null, {
				attrFor: 'data-about-for'
			});
		}

		self._fitAboutWindow($content);
		// the window grew to its size after it was placed: centre it on its owner again, inside the screen and above the taskbar
		self._placeAboutWindow($content.parent(), $ownerWin.length ? $ownerWin : self.$window);
		// the frame takes its last few pixels (title bar and borders) one frame later: place it again then
		window.requestAnimationFrame(function() {
			if ($content.closest('.emuos-window').length) {
				self._placeAboutWindow($content.parent(), $ownerWin.length ? $ownerWin : self.$window);
			}
		});
		$content.window('option', 'widgetClass', '');
		$ok.trigger('focus');

		return modalInstance;
	};

	EmuOS.prototype._folderMenuNotSupported = function(title, windowIcon, $ownerWin) {
		this.messageBox({
			title: title,
			message: 'Not supported.',
			icon: 'error',
			windowIcon: windowIcon,
			parent: $ownerWin
		});
	};

	// The right-click menu of an entry, in a folder window or as an icon on the desktop. A folder has the items of a folder; anything else is a file, with nothing to explore, to search in or to share
	EmuOS.prototype._getFolderItemContextMenu = function(item) {
		var self = this;
		var isFolder = item && (item.folder === true || Array.isArray(item.items));
		var entry = function(label, cmd, more) {
			return $.extend({ title: self._formatFolderMenuLabel(label), cmd: cmd }, more);
		};
		var separator = function() {
			return { title: '----' };
		};
		var isDefault = { addClass: 'emuos-folder-context-menu-default' };
		var menu = isFolder ? [entry('E&xplore', 'explore', isDefault), entry('&Open', 'open')] : [entry('&Open', 'open', isDefault)];

		menu.push(separator());

		if (isFolder) {
			menu.push(entry('&Find...', 'find'));
		}

		menu.push(entry('Scan for &Viruses', 'scan-viruses'), entry('Add to &Zip', 'add-to-zip'), separator());

		if (isFolder) {
			menu.push(entry('S&haring...', 'sharing'), separator());
		}

		menu.push(
			entry('Send &To', 'send-to', {
				children: [
					entry('&Desktop', 'send-to-desktop'),
					entry('3½ Floppy (A:)', 'send-to-floppy'),
					entry('&Mail Recipient', 'send-to-mail')
				]
			}),
			separator(),
			entry('Cu&t', 'cut'),
			entry('&Copy', 'copy'),
			separator(),
			entry('Create &Shortcut', 'create-shortcut'),
			entry('&Delete', 'delete'),
			entry('Rena&me', 'rename'),
			separator(),
			entry('P&roperties', 'properties')
		);

		var look = self._buildLookMenuItem(item);

		if (look) {
			menu.splice(menu.length - 2, 0, look);
		}

		return menu;
	};

	// A command of the menu of a desktop icon. Open and Explore do what a click on the icon does; the others are not done yet, as in a folder window
	EmuOS.prototype._handleIconMenuCommand = function($icon, cmd) {
		if (cmd !== 'open' && cmd !== 'explore') {
			this._folderMenuNotSupported('Desktop', this._displayIcon($icon.data('entry')));
		} else if (typeof $icon.data('target') !== 'undefined') {
			// a link to another tab
			window.open($icon.data('link'), $icon.data('target'));
		} else {
			$icon.trigger('dblclick');
		}
	};

	EmuOS.prototype._activateFolderItem = function($folder, item, action) {
		var self = this;
		var name = typeof item.name !== 'undefined' ? item.name : 'Untitled';
		var hasItems = Array.isArray(item.items);
		var isFolder = item.folder === true || hasItems;
		var currentPath = self._getFolderLocation($folder).path || '';
		var normalizedPath = currentPath ? currentPath + '\\' + name : name;
		var itemIcon = self._resolveIcon(item.icon, isFolder ? 'assets/images/icons/desktop/folder' : 'assets/images/icons/desktop/joystick');

		if (action === 'explore') {
			if (isFolder) {
				self._launchFolderItem(item, currentPath);
			}

			return;
		}

		if (isFolder) {
			self._navigateFolder($folder, {
				path: normalizedPath,
				title: name,
				icon: itemIcon,
				items: hasItems ? item.items : [],
				description: typeof item.description === 'string' ? item.description : ''
			}, 'go');
			$folder.trigger('emuosFolderLocationChange');
			return;
		}

		self._launchFolderItem(item, currentPath);
	};

	// Keeps the submenus of every menu on the screen. A submenu that would end under the taskbar (or below the screen) moves up until it fits, one that
	// would run past the right edge opens on the left of its row instead, and one that starts above the top or the left edge moves back in. The move is a
	// CSS transform: the Start menu clears the top and left of its submenus every time it shows one, so a top or left would not last. The move is worked
	// out from where the menu would be without it, so doing it twice gives the same result.
	EmuOS.prototype._fitMenu = function(menu) {
		var $menu = $(menu);
		var $row = $menu.parent().closest('li.ui-menu-item');
		var applied = String($menu.attr('data-menu-fit') || '0,0').split(',');
		var appliedX = parseFloat(applied[0]) || 0;
		var appliedY = parseFloat(applied[1]) || 0;
		var taskbar = this.$taskbar && this.$taskbar.length ? this.$taskbar[0].getBoundingClientRect() : null;
		var move;

		if ($menu.css('display') === 'none') {
			return;
		}

		if (!$row.length) {
			if ($menu.hasClass('emuos-start-menu')) {
				this._fitStartMenu(menu, taskbar);
			}

			return;
		}

		// the arithmetic is in menufit.js, where Node tests it
		move = MenuFit.shift(menu.getBoundingClientRect(), { x: appliedX, y: appliedY }, $row[0].getBoundingClientRect().left, MenuFit.limits(window.innerHeight, document.documentElement.clientWidth, taskbar));

		if (move.dx !== appliedX || move.dy !== appliedY) {
			menu.style.transform = move.dx || move.dy ? 'translate(' + move.dx + 'px, ' + move.dy + 'px)' : '';
			$menu.attr('data-menu-fit', move.dx + ',' + move.dy);
		}
	};

	// The Start menus of XP, Vista and 7 are up to 411 wide and 569 high: on a screen too small for one it is made smaller, as a whole, and stands on the taskbar as
	// before (the scale keeps its bottom left corner, so the top is where the foot is less its own height). On a screen that holds it, it is left as it is.
	EmuOS.prototype._fitStartMenu = function(menu, taskbar) {
		var floor = taskbar && taskbar.top > 0 ? taskbar.top : window.innerHeight;
		// the picture of the user of Windows 7 stands over the top of the menu
		var over = this.$html.hasClass('theme-windows-7') ? 29 : 0;
		var scale = Math.min(1, document.documentElement.clientWidth / menu.offsetWidth, floor / (menu.offsetHeight + over));
		var value = scale < 1 ? 'scale(' + scale.toFixed(3) + ')' : '';
		var top = Math.round(floor - menu.offsetHeight) + 'px';

		// a style is written only when it changes, as writing it is what calls this again
		if ((menu.getAttribute('data-menu-scale') || '') !== value) {
			menu.setAttribute('data-menu-scale', value);
			menu.style.transformOrigin = value ? 'left bottom' : '';
			menu.style.transform = value;
		}

		if (value && menu.style.top !== top) {
			menu.style.top = top;
		}
	};

	// Fits a submenu every time it is shown or moved, whichever menu it belongs to.
	EmuOS.prototype._enableMenuFitting = function() {
		var self = this;

		if (typeof MutationObserver === 'undefined' || self._menuFitObserver) {
			return;
		}

		self._menuFitObserver = new MutationObserver(function(records) {
			var menus = [];

			$.each(records, function(index, record) {
				var element = record.target;

				if (element.tagName === 'UL' && element.className.indexOf('ui-menu') !== -1 && $.inArray(element, menus) === -1) {
					menus.push(element);
				}
			});

			$.each(menus, function(index, element) {
				self._fitMenu(element);
			});
		});

		self._menuFitObserver.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['style'] });
	};

	// Sorts Start menu items by label, ignoring case, the way Windows lists the programs of a folder. The order of equal labels is kept.
	EmuOS.prototype._sortStartMenuItems = function(items) {
		return $.map(items, function(item, index) {
			return { item: item, index: index, key: String(item.name).toLowerCase() };
		}).sort(function(a, b) {
			return a.key < b.key ? -1 : (a.key > b.key ? 1 : a.index - b.index);
		}).map(function(wrapped) {
			return wrapped.item;
		});
	};

	// The catalog folders that ask for a place under Programs in the Start menu (startMenu: the name a Windows computer would show for it), each with
	// its programs: the entries that have a link, under the name and the icon of their look. With Look and feel mode off the folder shows its own
	// catalog name, like on the desktop. Folders are sorted by label, and so are the programs.
	EmuOS.prototype._getStartMenuFolders = function() {
		var self = this;
		var enabled = self._getLookAndFeelSettings().enabled;
		var folders = [];

		$.each(self.options.icons || [], function(index, entry) {
			var programs = [];

			if (!entry || typeof entry.startMenu !== 'string' || entry.startMenu === '' || typeof entry.name !== 'string' || !$.isArray(entry.items)) {
				return;
			}

			$.each(entry.items, function(position, item) {
				if (item && typeof item.name === 'string' && typeof item.link === 'string') {
					programs.push({
						name: self._displayName(item),
						app: item.name,
						iconUrl: self._iconUrl(self._displayIcon(item, 'assets/images/icons/desktop/joystick'))
					});
				}
			});

			folders.push({
				name: enabled ? entry.startMenu : entry.name,
				folder: entry.name,
				icon: 'programs-small',
				hasSubmenu: true,
				submenu: self._sortStartMenuItems(programs)
			});
		});

		return self._sortStartMenuItems(folders);
	};

	// Puts the current names, icons and order into the folders and programs of the Start menu that is already on the page.
	EmuOS.prototype._refreshStartMenu = function() {
		var self = this;
		var folders = self._getStartMenuFolders();
		var setLabel = function($li, text) {
			var $label = $li.children('.ui-menu-item-wrapper').find('.emuos-start-menu-label').first();

			if (!$label.length) {
				$label = $li.children('.emuos-start-menu-item-text').first();
			}

			$label.text(text);
		};
		var labelOf = function($li) {
			return ($li.children('.ui-menu-item-wrapper').find('.emuos-start-menu-label').first().text() || $li.children('.emuos-start-menu-item-text').first().text()).toLowerCase();
		};

		$('ul[data-menu-type=start]').each(function() {
			// the update item has the name of the mode (its mnemonic stays underlined)
			$(this).children('li').filter(function() {
				return $(this).attr('data-start-icon') === 'update';
			}).first().find('.emuos-start-menu-item-text').first().html(self._formatStartMenuLabel(self._startMenuUpdateName(), 'U'));

			$(this).children('li[data-start-app]').each(function() {
				var $pinned = $(this);
				var entry = self._findEntryByName($pinned.attr('data-start-app'));
				var iconUrl;

				if (!entry) {
					return;
				}

				iconUrl = self._iconUrl(self._displayIcon(entry, 'assets/images/icons/desktop/joystick'));
				setLabel($pinned, self._displayName(entry));
				$pinned.attr('data-start-icon-url', iconUrl).find('.emuos-start-menu-icon').first().css('background-image', 'url("' + iconUrl + '")');
			});

			var $programs = $(this).children('li').filter(function() {
				return $(this).attr('data-start-icon') === 'programs';
			}).first().children('ul').first();

			if (!$programs.length) {
				return;
			}

			$.each(folders, function(index, folder) {
				var $folder = $programs.children('li').filter(function() {
					return $(this).attr('data-start-folder') === folder.folder;
				}).first();
				var $list = $folder.children('ul').first();

				if (!$folder.length) {
					return;
				}

				setLabel($folder, folder.name);

				$.each(folder.submenu, function(position, program) {
					var $program = $list.children('li').filter(function() {
						return $(this).attr('data-start-app') === program.app;
					}).first();

					if (!$program.length) {
						return;
					}

					setLabel($program, program.name);
					$program.attr('data-start-icon-url', program.iconUrl).find('.emuos-start-menu-icon').first().css('background-image', 'url("' + program.iconUrl + '")');
					// appending in sorted order puts the programs in that order
					$list.append($program);
				});
			});

			// the folders and StartUp, by label
			$.each($programs.children('li').get().map(function(li, position) {
				return { li: li, position: position, key: labelOf($(li)) };
			}).sort(function(a, b) {
				return a.key < b.key ? -1 : (a.key > b.key ? 1 : a.position - b.position);
			}), function(index, wrapped) {
				$programs.append(wrapped.li);
			});
		});
	};

	// The name of the first Start menu item: the Windows of "Windows Update" with Look and feel mode on, EmuOS's own without it. The item does nothing either way.
	EmuOS.prototype._startMenuUpdateName = function() {
		return this._getLookAndFeelSettings().enabled === true ? 'Windows Update' : 'EmuOS Update';
	};

	// The theme of the page (the class of the html element), null when it has none of the table's.
	EmuOS.prototype._getTheme = function() {
		var match = (this.$html.attr('class') || '').match(/(?:^|\s)theme-([a-z0-9-]+)(?:\s|$)/);

		return match ? findTheme(match[1]) : null;
	};

	EmuOS.prototype._themeShowsIcons = function() {
		var theme = this._getTheme();

		return theme !== null && theme.icons;
	};

	// The scroll bars of Windows 3.1 are drawn by a plugin, not by the browser.
	EmuOS.prototype._enableWindows3xScrollbars = function() {
		var $content = $('.emuos-window .window.emuos-window-content');

		if (typeof $content.mCustomScrollbar !== 'function') {
			return;
		}

		$content.mCustomScrollbar({
			axis: 'y',
			scrollbarPosition: 'inside',
			scrollInertia: 0,
			alwaysShowScrollbar: 0,
			keyboard: {
				enable: true
			},
			scrollButtons: {
				enable: true
			},
			mouseWheel: {
				enable: true
			},
			advanced: {
				updateOnContentResize: true,
				updateOnImageLoad: true,
				updateOnSelectorChange: true
			},
			live: true
		});
	};

	// Puts the page under a theme: the class, the scroll bars of 3.1, the Start menu of the theme, the taskbar and the open folder windows.
	EmuOS.prototype._applyTheme = function(id) {
		var $content = $('.emuos-window .window.emuos-window-content');

		this.$html.removeClass(THEME_CLASSES).addClass('theme-' + id);

		if (typeof $content.mCustomScrollbar === 'function') {
			$content.mCustomScrollbar('destroy');
		}

		if (id === 'windows-3') {
			this._enableWindows3xScrollbars();
		}

		this._syncStartMenu();
		// Windows 95 and later let the taskbar be resized
		this.$taskbar.taskbar('option', 'resizableHandleOffset', id === 'basic' || id === 'windows-3' ? 0 : 1).taskbar('instance')._refresh();
		this._syncFolderWebViewForTheme();
	};

	EmuOS.prototype._getStartMenuKind = function() {
		var theme = this._getTheme();

		return theme === null ? 'classic' : theme.start;
	};

	EmuOS.prototype._getStartMenuItems = function(kind) {
		switch (kind) {
			case 'xp':
				return this._getXpStartMenuItems();
			case 'vista':
			case '7':
				return this._getAeroStartMenuItems(kind);
		}

		return this._getWin9xStartMenuItems(kind);
	};

	// A theme with another Start menu than the one on the page gets its own in place of it; the taskbar draws its button and menu when it is refreshed.
	EmuOS.prototype._syncStartMenu = function() {
		var kind = this._getStartMenuKind();

		if (!this.options.start || kind === this._startMenuKind) {
			return;
		}

		$('ul[data-menu-type=start]').each(function() {
			var $menu = $(this);

			if ($menu.hasClass('ui-menu')) {
				$menu.menu('destroy');
			}

			$menu.remove();
		});

		this._startMenuKind = kind;
		this.options.start = this._getStartMenuItems(kind);
		this.$taskbar.append(this._buildStartMenuHtml());
	};

	// All Programs of XP, Vista and 7: what Programs of the classic menu has.
	EmuOS.prototype._getAllProgramsItem = function() {
		return {
			name: 'All Programs',
			icon: 'programs',
			column: 'all',
			hasSubmenu: true,
			submenu: this._sortStartMenuItems([{
				name: 'StartUp',
				icon: 'programs-small'
			}].concat(this._getStartMenuFolders()))
		};
	};

	EmuOS.prototype._getPinnedStartMenuItems = function() {
		var self = this;

		return $.map(PINNED_PROGRAMS, function(name) {
			var entry = self._findEntryByName(name);

			if (!entry) {
				return null;
			}

			return {
				name: self._displayName(entry),
				app: name,
				iconUrl: self._iconUrl(self._displayIcon(entry, 'assets/images/icons/desktop/joystick')),
				column: 'left'
			};
		});
	};

	// The two columns of XP: programs on the left with All Programs under them, the places of the computer on the right, Log Off and Turn Off at the foot.
	EmuOS.prototype._getXpStartMenuItems = function() {
		return this._getPinnedStartMenuItems().concat([
			this._getAllProgramsItem(),
			{ name: 'My Documents', icon: 'documents', column: 'right' },
			{ name: 'My Recent Documents', icon: 'recent', column: 'right', hasSubmenu: true, submenu: [] },
			{ name: 'My Pictures', icon: 'pictures', column: 'right' },
			{ name: 'My Music', icon: 'music', column: 'right' },
			{ name: 'My Computer', icon: 'computer', column: 'right' },
			{ separator: true, column: 'right' },
			{ name: 'Control Panel', icon: 'controlpanel', column: 'right' },
			{ name: 'Printers and Faxes', icon: 'printers', column: 'right' },
			{ separator: true, column: 'right' },
			{ name: 'Help and Support', icon: 'help', column: 'right' },
			{ name: 'Search', icon: 'find', column: 'right' },
			{ name: 'Run...', icon: 'run', column: 'right' },
			{ name: 'Log Off', icon: 'logoff', column: 'footer' },
			{ name: 'Turn Off Computer', icon: 'shutdown', column: 'footer' }
		]);
	};

	// The two columns of Vista and 7: programs on the left with All Programs and the search box under them, the places on the right (the user's name is drawn over
	// them), Shut down at the foot.
	EmuOS.prototype._getAeroStartMenuItems = function(kind) {
		var right = $.map(kind === '7' ?
			['Documents', 'Pictures', 'Music', 'Games', '', 'Computer', '', 'Control Panel', 'Devices and Printers', 'Default Programs', 'Help and Support'] :
			['Documents', 'Pictures', 'Music', 'Games', '', 'Search', 'Recent Items', 'Computer', 'Network', 'Connect To', '', 'Control Panel', 'Default Programs', 'Help and Support'],
		function(name) {
			if (name === '') {
				return { separator: true, column: 'right' };
			}

			// Recent Items opens a menu of its own
			return name === 'Recent Items' ? { name: name, column: 'right', hasSubmenu: true, submenu: [] } : { name: name, column: 'right' };
		});

		return this._getPinnedStartMenuItems().concat([this._getAllProgramsItem()], right, [{ name: 'Shut down', icon: 'shutdown', column: 'footer' }]);
	};

	EmuOS.prototype._getWin9xStartMenuItems = function(kind) {
		// Windows 2000 had no Favorites and no Log Off on its Start menu unless they were asked for, and called Find "Search"; Windows 95 had neither of the two,
		// and no Windows Update (they came with Internet Explorer 4 and Windows 98). Basic, EmuOS's own look, has no Windows to update
		var win2000 = kind === '2000';
		var without = { '95': ['update', 'favorites', 'logoff'], '2000': ['favorites', 'logoff'], 'basic': ['update'] }[kind] || [];
		var items = [{
			name: this._startMenuUpdateName(),
			icon: 'update',
			mnemonic: 'U'
		}, {
			separator: true
		}, {
			name: 'Programs',
			icon: 'programs',
			mnemonic: 'P',
			hasSubmenu: true,
			submenu: this._sortStartMenuItems([{
				name: 'StartUp',
				icon: 'programs-small',
				mnemonic: 'S'
			}].concat(this._getStartMenuFolders()))
		}, {
			name: 'Favorites',
			icon: 'favorites',
			mnemonic: 'F',
			hasSubmenu: true,
			submenu: []
		}, {
			name: 'Documents',
			icon: 'documents',
			mnemonic: 'D',
			hasSubmenu: true,
			submenu: [{
				name: 'My Documents',
				icon: 'folder',
				mnemonic: 'M'
			}]
		}, {
			name: 'Settings',
			icon: 'settings',
			mnemonic: 'S',
			hasSubmenu: true,
			submenu: [{
				name: 'Control Panel',
				icon: 'controlpanel',
				mnemonic: 'C'
			}]
		}, {
			name: win2000 ? 'Search' : 'Find',
			icon: 'find',
			mnemonic: win2000 ? 'C' : 'F',
			hasSubmenu: true,
			submenu: []
		}, {
			name: 'Help',
			icon: 'help',
			mnemonic: 'H'
		}, {
			name: 'Run...',
			icon: 'run',
			mnemonic: 'R'
		}, {
			separator: true
		}, {
			name: 'Log Off Guest...',
			icon: 'logoff',
			mnemonic: 'L'
		}, {
			name: 'Shut Down...',
			icon: 'shutdown',
			mnemonic: 'u'
		}];

		items = $.grep(items, function(item) {
			return $.inArray(item.icon, without) === -1;
		});

		// the line under the update item goes with it
		return items[0].separator ? items.slice(1) : items;
	};

	EmuOS.prototype._formatStartMenuLabel = function(name, mnemonic) {
		if (!mnemonic || !name) {
			return name || '';
		}

		var nameLower = name.toLowerCase();
		var mnemonicLower = mnemonic.toLowerCase();
		var index = -1;

		// the letter that starts a word, else the first one that is there ("EmuOS Update" underlines the U of Update, "Shut Down" the u of Shut)
		for (var at = nameLower.indexOf(mnemonicLower); at !== -1; at = nameLower.indexOf(mnemonicLower, at + 1)) {
			if (index === -1) {
				index = at;
			}

			if (at === 0 || name.charAt(at - 1) === ' ') {
				index = at;
				break;
			}
		}

		if (index === -1) {
			return name;
		}

		return name.slice(0, index) +
			'<span class="emuos-start-menu-mnemonic">' + name.charAt(index) + '</span>' +
			name.slice(index + 1);
	};

	EmuOS.prototype._appendStartMenuItemHtml = function(items) {
		var html = '';
		var self = this;
		var escapeAttribute = function(value) {
			return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
		};
		// how many items and separators of the right column, and of the foot, have gone before
		var count = { right: 0, separators: 0, footer: 0 };
		var place = function(item) {
			if (!item.column) {
				return '';
			}

			var style = '';

			if (item.column === 'right') {
				style = ' style="--row:' + count.right + ';--separators:' + count.separators + '"';

				if (item.separator) {
					count.separators++;
				} else {
					count.right++;
				}
			} else if (item.column === 'footer') {
				style = ' style="--row:' + count.footer++ + '"';
			}

			return ' data-start-column="' + item.column + '"' + style;
		};

		for (var i = 0; i < items.length; i++) {
			var item = items[i];

			if (item.separator) {
				html += '<li class="ui-menu-divider"' + place(item) + '></li>';
				continue;
			}

			html += '<li' + place(item);

			if (item.icon) {
				html += ' data-start-icon="' + item.icon + '"';
			}

			// programs and folders that come from the catalog: the real name is the key, the icon is the address of a file
			if (typeof item.iconUrl === 'string') {
				html += ' data-start-icon-url="' + escapeAttribute(item.iconUrl) + '"';
			}

			if (typeof item.app === 'string') {
				html += ' data-start-app="' + escapeAttribute(item.app) + '"';
			}

			if (typeof item.folder === 'string') {
				html += ' data-start-folder="' + escapeAttribute(item.folder) + '"';
			}

			if (item.disabled) {
				html += ' class="ui-state-disabled" aria-disabled="true"';
			}

			// a label that has a mnemonic is one of the fixed ones, which are written as HTML here; any other label is text
			html += '><span class="emuos-start-menu-item-text">' + (item.mnemonic ? self._formatStartMenuLabel(item.name, item.mnemonic) : $('<div/>').text(item.name).html()) + '</span>';

			if ((item.submenu && item.submenu.length) || item.hasSubmenu) {
				html += '<ul>';

				if (item.submenu && item.submenu.length) {
					html += self._appendStartMenuItemHtml(item.submenu);
				} else {
					html += '<li class="ui-state-disabled emuos-start-menu-empty-item" aria-disabled="true">' +
						'<span class="emuos-start-menu-item-text">(Empty)</span></li>';
				}

				html += '</ul>';
			}

			html += '</li>';
		}

		return html;
	};

	EmuOS.prototype._buildStartMenuHtml = function() {
		var items = this.options.start;

		if (!items || !items.length) {
			return '';
		}

		return '<ul data-menu-lang="*" data-menu-type="start" class="emuos-start-menu">' +
			this._appendStartMenuItemHtml(items) +
			'</ul>';
	};

	EmuOS.prototype._decorateFolderContextMenu = function($menu) {
		$menu.addClass('emuos-folder-menu emuos-folder-context-menu');
		$menu.find('ul.ui-menu').addClass('emuos-folder-menu');

		$menu.find('.ui-menu-item').each(function() {
			var $li = $(this);
			var $wrapper;

			if ($li.hasClass('ui-menu-divider')) {
				return;
			}

			$wrapper = $li.children('.ui-menu-item-wrapper').first();

			if (!$wrapper.length) {
				$wrapper = $li.children('div, a').first();
			}

			if (!$wrapper.length || $wrapper.find('.emuos-folder-menu-label').length) {
				return;
			}

			var labelHtml = $wrapper.html();
			// an item given "uiIcon: ui-icon-check" is ticked
			var ticked = $wrapper.children('.ui-icon-check').length > 0;
			var $label = $('<span class="emuos-folder-menu-label"></span>').html(labelHtml);

			$wrapper.children('.ui-icon').remove();
			$wrapper.empty().append(
				'<span class="emuos-folder-menu-checkbox-area" aria-hidden="true"></span>',
				$label
			);

			// one look for every tick: the mark the menus draw for Use Folders and the themes, not jQuery UI's own icon
			if (ticked) {
				$label.children('.ui-icon-check').remove();
				$li.addClass('emuos-folder-menu-checkable').attr('aria-checked', 'true');
			}

			if ($li.children('ul').length) {
				$li.addClass('emuos-folder-menu-has-submenu');
			}
		});

		this._syncFolderMenuSubmenuArrows($menu);
	};

	EmuOS.prototype._decorateDesktopContextMenu = function($menu) {
		this._decorateFolderContextMenu($menu);
		$menu.addClass('emuos-desktop-context-menu');
		this._syncDesktopContextMenuStates($menu);
	};

	EmuOS.prototype._syncDesktopContextMenuStates = function($menu) {
		var self = this;
		var themeCommands = {};

		$.each(THEMES, function(index, theme) {
			themeCommands[theme.id] = 'theme-' + theme.id;
		});
		var iconSizeCommands = [
			'view-huge-icons',
			'view-extra-large-icons',
			'view-large-icons',
			'view-medium-icons',
			'view-small-icons'
		];
		var currentIconSizeCmd = self._getDesktopIconSizeCommand();

		$menu.find('li[data-command]').each(function() {
			var $item = $(this);
			var cmd = $item.attr('data-command');
			var $checkbox = $item.find('.emuos-folder-menu-checkbox-area').first();

			if (iconSizeCommands.indexOf(cmd) !== -1) {
				$item
					.addClass('emuos-folder-menu-radio')
					.removeClass('emuos-folder-menu-checkable')
					.attr('aria-checked', cmd === currentIconSizeCmd ? 'true' : 'false');
				$checkbox.addClass('radio');
				return;
			}

			if (cmd === 'view-auto-arrange' || cmd === 'view-align-grid' || cmd === 'view-show-icons') {
				var checked = false;

				if (cmd === 'view-auto-arrange') {
					checked = self.desktopAutoArrange;
				} else if (cmd === 'view-align-grid') {
					checked = self.desktopAlignGrid;
				} else if (cmd === 'view-show-icons') {
					checked = self.desktopShowIcons !== false;
				}

				$item
					.addClass('emuos-folder-menu-checkable')
					.removeClass('emuos-folder-menu-radio')
					.attr('aria-checked', checked ? 'true' : 'false');
				$checkbox.removeClass('radio');
				return;
			}

			if (cmd === 'toggle-folders') {
				$item
					.addClass('emuos-folder-menu-checkable')
					.removeClass('emuos-folder-menu-radio')
					.attr('aria-checked', self.useFolders ? 'true' : 'false');
				$checkbox.removeClass('radio');
				return;
			}

			if (cmd.indexOf('season-') === 0) {
				$item
					.addClass('emuos-folder-menu-radio')
					.removeClass('emuos-folder-menu-checkable')
					.attr('aria-checked', cmd === 'season-' + (self._getSeasonSetting() || 'auto') ? 'true' : 'false');
				$checkbox.addClass('radio');
				return;
			}

			if (cmd.indexOf('effect-') === 0) {
				$item
					.addClass('emuos-folder-menu-radio')
					.removeClass('emuos-folder-menu-checkable')
					.attr('aria-checked', cmd === 'effect-' + (self._getEffectSetting() || 'off') ? 'true' : 'false');
				$checkbox.addClass('radio');
				return;
			}

			if (themeCommands[cmd]) {
				$item
					.addClass('emuos-folder-menu-radio')
					.removeClass('emuos-folder-menu-checkable')
					.attr('aria-checked', self.$html.hasClass(themeCommands[cmd]) ? 'true' : 'false');
				$checkbox.addClass('radio');
			}
		});
	};

	EmuOS.prototype._bindFolderItemContextMenu = function($folder, options) {
		var self = this;
		var folderId = options.folderId;
		var windowTitle = options.title;
		var windowIcon = options.icon;
		var onSelectItem = options.onSelectItem;

		if ($folder.data('folderItemContextMenuBound')) {
			return;
		}

		$folder.contextmenu({
			delegate: '.emuos-folder-item',
			addClass: 'ui-contextmenu emuos-folder-menu emuos-folder-context-menu',
			show: { effect: 'show', duration: 0 },
			hide: { effect: 'hide', duration: 0 },
			menu: [],
			beforeOpen: function(event, ui) {
				var $target = $(ui.target).closest('.emuos-folder-item');

				if (!$target.length) {
					return false;
				}

				if (typeof onSelectItem === 'function') {
					onSelectItem($target);
				}

				$(this).contextmenu('replaceMenu', self._getFolderItemContextMenu($target.data('item') || {}));
			},
			open: function(event, ui) {
				var $menu = ui.menu;

				self._decorateFolderContextMenu($menu);
				$menu.width($menu.outerWidth());
			},
			select: function(e, ui) {
				// the right click may have been on the picture or the name of the row, which hold no data: the item is the row's
				var item = $(ui.target).closest('.emuos-folder-item').data('item') || {};

				switch (ui.cmd) {
					case 'explore':
						self._activateFolderItem($folder, item, 'explore');
						break;
					case 'open':
						self._activateFolderItem($folder, item, 'open');
						break;
					default:
						if (typeof ui.cmd === 'string' && ui.cmd.indexOf('lookandfeel-') === 0) {
							self._handleLookAndFeelCommand(ui.cmd, item.name);
						} else {
							self._folderMenuNotSupported(windowTitle, windowIcon, $folder.closest('.emuos-window'));
						}
						break;
				}

				return true;
			}
		});

		$folder.data('folderItemContextMenuBound', true);
	};

	EmuOS.prototype._formatFolderMenuLabel = function(label) {
		if (!label) {
			return '';
		}

		return String(label)
			.replace(/&([^&\s])/g, '<span class="emuos-folder-menu-mnemonic">$1</span>')
			.replace(/&&/g, '&');
	};

	EmuOS.prototype._formatFolderMenuButtonLabel = function(label) {
		if (!label) {
			return '';
		}

		return String(label).replace(/&([^&\s])/g, '$1').replace(/&&/g, '&');
	};

	EmuOS.prototype._isWindows3xTheme = function() {
		return this.$html.hasClass('theme-windows-3');
	};

	EmuOS.prototype._getFolderWebViewStored = function($folder) {
		var stored = $folder.attr('data-web-view-stored');

		if (typeof stored !== 'undefined') {
			return stored === 'true';
		}

		return $folder.attr('data-web-view') === 'true';
	};

	EmuOS.prototype._setFolderWebViewStored = function($folder, enabled) {
		$folder.attr('data-web-view-stored', enabled ? 'true' : 'false');
	};

	EmuOS.prototype._applyFolderWebViewDisplay = function($folder) {
		var stored = this._getFolderWebViewStored($folder);

		$folder.attr('data-web-view', this._isWindows3xTheme() ? 'false' : (stored ? 'true' : 'false'));
	};

	EmuOS.prototype._setFolderWebViewPreference = function($folder, enabled) {
		this._setFolderWebViewStored($folder, enabled);
		this._applyFolderWebViewDisplay($folder);
		$folder.trigger('emuosFolderLocationChange');
	};

	EmuOS.prototype._refreshFolderMenusForTheme = function($folder) {
		var self = this;

		$folder.find('.emuos-folder-menu').each(function() {
			var $menu = $(this);

			self._refreshFolderMenuStates($menu);

			if ($menu.data('ui-menu')) {
				$menu.menu('refresh');
			}
		});
	};

	EmuOS.prototype._syncFolderWebViewForTheme = function() {
		var self = this;

		self.$body.find('.emuos-folder-window').each(function() {
			var $folder = $(this);

			if (typeof $folder.attr('data-web-view-stored') === 'undefined') {
				self._setFolderWebViewStored($folder, $folder.attr('data-web-view') === 'true');
			}

			self._applyFolderWebViewDisplay($folder);
			self._refreshFolderMenusForTheme($folder);
		});
	};

	EmuOS.prototype._isFolderMenuItemEnabled = function(item) {
		if (!item || item.divider) {
			return true;
		}

		if (typeof item.enabled === 'function') {
			return item.enabled();
		}

		if (typeof item.enabled === 'boolean') {
			return item.enabled;
		}

		return true;
	};

	EmuOS.prototype._appendFolderMenuItem = function($ul, item) {
		var self = this;
		var $li;
		var $div;
		var labelHtml;

		if (!item) {
			return;
		}

		if (item.divider) {
			$ul.append('<li class="ui-menu-divider"></li>');
			return;
		}

		if (item.radioItems) {
			$.each(item.radioItems, function(_, radioItem) {
				self._appendFolderMenuItem($ul, $.extend({}, radioItem, {
					radioGroup: item
				}));
			});
			return;
		}

		labelHtml = self._formatFolderMenuLabel((item.labelFn ? item.labelFn() : item.label) || '');
		$li = $('<li></li>');
		$div = $('<div></div>');
		$div.append(
			'<span class="emuos-folder-menu-checkbox-area' + (item.radioGroup ? ' radio' : '') + '" aria-hidden="true"></span>'
		);
		$div.append(
			$('<span class="emuos-folder-menu-label"></span>').html(labelHtml).data('emuosLabel', labelHtml)
		);

		if (item.description) {
			$li.attr('data-description', item.description);
		}

		if (item.shortcutLabel) {
			$div.append($('<span class="emuos-folder-menu-shortcut"></span>').text(item.shortcutLabel));
		}

		if (item.checkbox) {
			$li.addClass('emuos-folder-menu-checkable');
		} else if (item.radioGroup) {
			$li.addClass('emuos-folder-menu-radio');
		}

		if (!self._isFolderMenuItemEnabled(item)) {
			$li.addClass('ui-state-disabled');
		}

		$li.data('folderMenuItem', item);
		$li.append($div);

		if (item.submenu && item.submenu.length) {
			$li.addClass('emuos-folder-menu-has-submenu');
			$li.append(self._buildFolderMenuList(item.submenu));
		}

		$ul.append($li);
	};

	EmuOS.prototype._buildFolderMenuList = function(items) {
		var self = this;
		var $ul = $('<ul></ul>');

		$.each(items, function(_, item) {
			self._appendFolderMenuItem($ul, item);
		});

		return $ul;
	};

	EmuOS.prototype._syncFolderMenuSubmenuArrows = function($menu) {
		$menu.find('li').each(function() {
			var $item = $(this);

			if ($item.hasClass('ui-menu-divider')) {
				return;
			}

			$item.toggleClass('emuos-folder-menu-has-submenu', $item.children('ul').length > 0);
			$item.children('.ui-menu-icon').remove();
			$item.children('.ui-menu-item-wrapper, div, a').first().find('.ui-menu-icon').remove();
		});
	};

	// Brings the items of an open-to-be menu up to date: enabled, checked, and the name of those that have a labelFn (it follows Look and feel mode). Returns whether a
	// name changed, as the menu has to measure its width again then.
	EmuOS.prototype._refreshFolderMenuStates = function($menu) {
		var self = this;
		var relabelled = false;

		$menu.find('.ui-menu-item').each(function() {
			var $item = $(this);
			var item = $item.data('folderMenuItem');
			var checked;
			var label;
			var $label;

			if (!item) {
				return;
			}

			if (item.labelFn) {
				label = self._formatFolderMenuLabel(item.labelFn());
				$label = $item.find('.emuos-folder-menu-label').first();

				if ($label.data('emuosLabel') !== label) {
					$label.html(label).data('emuosLabel', label);
					relabelled = true;
				}
			}

			$item.toggleClass('ui-state-disabled', !self._isFolderMenuItemEnabled(item));

			if (item.checkbox || item.radioGroup) {
				checked = item.checkbox ? !!item.checkbox.check() : item.radioGroup.getValue() === item.value;

				if (!self._isFolderMenuItemEnabled(item)) {
					checked = false;
				}

				$item.attr('aria-checked', checked ? 'true' : 'false');
			} else {
				$item.removeAttr('aria-checked');
			}
		});

		self._syncFolderMenuSubmenuArrows($menu);

		return relabelled;
	};

	EmuOS.prototype._getFolderViewsMenuItems = function($folder) {
		var self = this;

		return [
			{
				label: 'as &Web Page',
				enabled: function() {
					return !self._isWindows3xTheme();
				},
				checkbox: {
					check: function() {
						return $folder.attr('data-web-view') === 'true';
					},
					toggle: function() {
						self._setFolderWebViewPreference($folder, !self._getFolderWebViewStored($folder));
					}
				},
				description: 'Displays items in Web View.'
			},
			{ divider: true },
			{
				radioItems: [
					{
						label: 'Hu&ge Icons',
						value: 'huge',
						description: 'Displays items using huge icons (128 x 128).'
					},
					{
						label: 'E&xtra Large Icons',
						value: 'extralarge',
						description: 'Displays items using extra large icons (96 x 96).'
					},
					{
						label: 'Lar&ge Icons',
						value: 'large',
						description: 'Displays items by using large icons (64 x 64).'
					},
					{
						label: '&Medium Icons',
						value: 'medium',
						description: 'Displays items by using medium icons (32 x 32).'
					},
					{
						label: 'S&mall Icons',
						value: 'small',
						description: 'Displays items by using small icons (16 x 16).'
					},
					{
						label: '&List',
						value: 'list',
						description: 'Displays items in a list.'
					},
					{
						label: '&Details',
						value: 'details',
						description: 'Displays information about each item in the window.'
					}
				],
				getValue: function() {
					return $folder.attr('data-view-mode') || 'large';
				},
				setValue: function(viewMode) {
					self._setFolderViewMode($folder, viewMode);
				}
			}
		];
	};

	EmuOS.prototype._buildFolderMenuDefinitions = function($folder, title, windowIcon) {
		var self = this;
		var viewsMenuItems = self._getFolderViewsMenuItems($folder);

		return {
			'&File': [
				{
					label: '&New',
					submenu: [
						{ label: '&Folder', enabled: false },
						{ label: '&Shortcut', enabled: false },
						{ divider: true },
						{ label: 'Text Document', enabled: false },
						{ label: 'WordPad Document', enabled: false },
						{ label: 'Bitmap Image', enabled: false },
						{ label: 'Wave Sound', enabled: false },
						{ label: 'Microsoft Data Link', enabled: false }
					]
				},
				{ divider: true },
				{
					label: 'Create &Shortcut',
					enabled: false,
					description: 'Creates shortcuts to the selected items.'
				},
				{
					label: '&Delete',
					enabled: false,
					description: 'Deletes the selected items.'
				},
				{
					label: 'Rena&me',
					enabled: false,
					description: 'Renames the selected item.'
				},
				{
					label: 'P&roperties',
					action: function() {
						self._folderMenuNotSupported(title, windowIcon, $folder.closest('.emuos-window'));
					},
					description: 'Displays the properties of the selected items.'
				},
				{ divider: true },
				{
					label: '&Work Offline',
					checkbox: {
						check: function() {
							return $folder.attr('data-work-offline') === 'true';
						},
						toggle: function() {
							var enabled = $folder.attr('data-work-offline') !== 'true';
							$folder.attr('data-work-offline', enabled ? 'true' : 'false');
						}
					},
					description: 'Shows Web pages without downloading them.'
				},
				{
					label: '&Close',
					action: function() {
						self._getFolderWindowWidget($folder).window('close');
					},
					description: 'Closes the window.'
				}
			],
			'&Edit': [
				{
					label: '&Undo',
					enabled: false
				},
				{ divider: true },
				{
					label: 'Cu&t',
					shortcutLabel: 'Ctrl+X',
					enabled: false,
					description: 'Removes the selected items and copies them onto the Clipboard.'
				},
				{
					label: '&Copy',
					shortcutLabel: 'Ctrl+C',
					enabled: false,
					description: 'Copies the selected items to the Clipboard. To put them in the new location, use the Paste command.'
				},
				{
					label: '&Paste',
					shortcutLabel: 'Ctrl+V',
					enabled: false,
					description: 'Inserts the items you have copied or cut into the selected location.'
				},
				{
					label: 'Paste &Shortcut',
					enabled: false,
					description: 'Creates shortcuts to the items you have copied or cut into the selected location.'
				},
				{ divider: true },
				{
					label: 'Select &All',
					shortcutLabel: 'Ctrl+A',
					action: function() {
						$folder.find('.emuos-folder-item').addClass('ui-selected');
						$folder.find('.emuos-folder-items').first().trigger('focus');
						self._updateFolderSelectionButtons($folder);
					},
					description: 'Selects all items in window.'
				},
				{
					label: '&Invert Selection',
					action: function() {
						$folder.find('.emuos-folder-item').toggleClass('ui-selected');
						$folder.find('.emuos-folder-items').first().trigger('focus');
						self._updateFolderSelectionButtons($folder);
					},
					description: 'Reverses which items are selected and which are not.'
				}
			],
			'&View': [
				{
					label: '&Toolbars',
					submenu: [
						{
							label: '&Standard Buttons',
							enabled: function() {
								return !self._isWindows3xTheme();
							},
							checkbox: {
								check: function() {
									return $folder.find('.emuos-folder-toolbar-row.emuos-folder-toolbar').is(':visible');
								},
								toggle: function() {
									$folder.find('.emuos-folder-toolbar-row.emuos-folder-toolbar').toggle();
								}
							},
							description: 'Displays the Standard Buttons toolbar.'
						},
						{
							label: '&Address Bar',
							enabled: function() {
								return !self._isWindows3xTheme();
							},
							checkbox: {
								check: function() {
									return $folder.find('.emuos-folder-toolbar-row.emuos-folder-addressbar').is(':visible');
								},
								toggle: function() {
									$folder.find('.emuos-folder-toolbar-row.emuos-folder-addressbar').toggle();
								}
							},
							description: 'Displays the Address bar.'
						},
						{
							label: '&Links',
							enabled: false,
							description: 'Displays the Quick Links bar.'
						},
						{
							label: '&Radio',
							enabled: false
						},
						{ divider: true },
						{
							label: '&Text Labels',
							checkbox: {
								check: function() {
									return !$folder.hasClass('emuos-folder-hide-toolbar-labels');
								},
								toggle: function() {
									$folder.toggleClass('emuos-folder-hide-toolbar-labels');
								}
							},
							description: 'Adds a text label under each toolbar button.'
						}
					],
					description: 'Shows or hides toolbars.'
				},
				{
					label: 'Status &Bar',
					checkbox: {
						check: function() {
							return $folder.find('.emuos-folder-status').is(':visible');
						},
						toggle: function() {
							$folder.find('.emuos-folder-status').toggle();
						}
					},
					description: 'Shows or hides the status bar.'
				},
				{ divider: true },
				viewsMenuItems[0],
				viewsMenuItems[1],
				viewsMenuItems[2],
				{ divider: true },
				{
					label: '&Refresh',
					shortcutLabel: 'F5',
					action: function() {
						self._renderFolderItems($folder);
					},
					description: 'Refreshes the contents of the current pane.'
				},
				{
					label: 'Folder &Options...',
					enabled: false,
					description: 'Enables you to change settings.'
				}
			],
			'&Go': [
				{
					label: '&Back',
					shortcutLabel: 'Alt+Left Arrow',
					action: function() {
						self._navigateFolder($folder, null, 'back');
						$folder.trigger('emuosFolderLocationChange');
					},
					enabled: function() {
						var history = $folder.data('folderHistory') || { back: [] };
						return history.back.length > 0;
					},
					description: 'Goes to the previous page.'
				},
				{
					label: '&Forward',
					shortcutLabel: 'Alt+Right Arrow',
					action: function() {
						self._navigateFolder($folder, null, 'forward');
						$folder.trigger('emuosFolderLocationChange');
					},
					enabled: function() {
						var history = $folder.data('folderHistory') || { forward: [] };
						return history.forward.length > 0;
					},
					description: 'Goes to the next page.'
				},
				{
					label: '&Up One Level',
					action: function() {
						var parentLocation = self._resolveParentFolderLocation($folder);

						if (parentLocation) {
							self._navigateFolder($folder, parentLocation, 'go');
							$folder.trigger('emuosFolderLocationChange');
						}
					},
					enabled: function() {
						return self._resolveParentFolderLocation($folder) !== null;
					},
					description: 'Goes up one level.'
				}
			],
			'F&avorites': [
				{
					label: '&Add to Favorites...',
					enabled: false,
					description: 'Adds the current page to your Favorites list.'
				},
				{
					label: '&Organize Favorites...',
					enabled: false,
					description: 'Opens the Favorites folder.'
				},
				{ divider: true },
				{
					label: '(Empty)',
					enabled: false
				}
			],
			'&Tools': [
				{
					label: '&Find',
					submenu: [
						{ label: '&Files or Folders...', enabled: false },
						{ label: '&Computer...', enabled: false },
						{ label: 'On the &Internet...', enabled: false }
					]
				},
				{ divider: true },
				{
					label: 'Map &Network Drive...',
					enabled: false,
					description: 'Connects to a network drive.'
				},
				{
					label: '&Disconnect Network Drive...',
					enabled: false,
					description: 'Disconnects from a network drive.'
				},
				{
					label: '&Synchronize...',
					enabled: false,
					description: 'Updates all offline content.'
				}
			],
			'&Help': [
				{
					label: '&Help Topics',
					enabled: false,
					description: 'Opens Help.'
				},
				{ divider: true },
				{
					// named as the Windows of the year named it with Look and feel mode on (see About.menuLabel), refreshed each time the menu opens
					label: '&About EmuOS',
					labelFn: function() {
						return self._aboutMenuLabel();
					},
					action: function() {
						self.aboutDialog({ parent: $folder.closest('.emuos-window') });
					},
					description: 'Displays program information, version number, and copyright.'
				}
			]
		};
	};

	EmuOS.prototype._initFolderMenuBar = function($folder, folderId, title, windowIcon, $statusMiddle) {
		if (!$.fn.menu) {
			return;
		}

		var self = this;
		var namespace = '.emuosFolderMenu' + folderId;
		var menuDefinitions = self._buildFolderMenuDefinitions($folder, title, windowIcon);
		var $menubar = $folder.find('.emuos-folder-menubar-items').first();
		var $windowFrame = $folder.closest('.emuos-window').first();
		var $menus = $();
		var $activeButton = $();
		var $activeMenu = $();

		var decorateFolderMenuTree = function($menu) {
			$menu.addClass('emuos-folder-menu');
			$menu.find('ul.ui-menu').addClass('emuos-folder-menu');
		};

		var closeMenus = function() {
			$menus.filter(':visible').each(function() {
				var $menu = $(this);

				try {
					$menu.menu('collapseAll', true);
				} catch (e) {}

				$menu.hide();
			});

			$menubar.find('.emuos-folder-menubar-item').removeClass('ui-state-active');
			$activeButton = $();
			$activeMenu = $();
			$statusMiddle.text('');
		};

		var openMenu = function($button, $menu) {
			var wasVisible = $menu.is(':visible') && $activeMenu[0] === $menu[0];

			closeMenus();

			if (wasVisible) {
				return;
			}

			// a menu that has its width fixed from an earlier opening is measured again when a name in it changed
			if (self._refreshFolderMenuStates($menu)) {
				$menu.css('width', '');
			}

			$menu.menu('refresh');
			decorateFolderMenuTree($menu);
			self._syncFolderMenuSubmenuArrows($menu);

			$button.addClass('ui-state-active');
			$activeButton = $button;
			$activeMenu = $menu;

			$menu.show().css('zIndex', (parseInt($windowFrame.css('zIndex'), 10) || 100) + 20);

			$menu.width($menu.outerWidth());

			$menu.position({
				my: 'left top',
				at: 'left bottom',
				of: $button,
				collision: 'fit flip'
			});
		};

		$menubar.empty();

		$.each(menuDefinitions, function(menuKey, items) {
			var menuId = folderId + '-menu-' + menuKey.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
			var $button = $('<button type="button" class="emuos-folder-menubar-item lightweight"></button>')
				.text(self._formatFolderMenuButtonLabel(menuKey))
				.attr('data-folder-menu-id', menuId)
				.appendTo($menubar);
			var $menu = self._buildFolderMenuList(items)
				.addClass('emuos-folder-menu')
				.attr('id', menuId)
				.hide()
				.appendTo($folder);

			$menus = $menus.add($menu);

			$menu.menu({
				role: 'menu',
				focus: function(event, ui) {
					var description = ui.item.attr('data-description') || '';

					$statusMiddle.text(description);
				},
				blur: function() {
					if (!$menus.filter(':visible').length) {
						$statusMiddle.text('');
					}
				},
				select: function(event, ui) {
					var $item = ui.item;
					var item = $item.data('folderMenuItem');

					if (!item || $item.hasClass('ui-state-disabled')) {
						event.preventDefault();
						return false;
					}

					if (item.submenu && item.submenu.length) {
						return;
					}

					if (item.checkbox) {
						item.checkbox.toggle();
						self._refreshFolderMenuStates($menu);
						$menu.menu('refresh');
						event.preventDefault();
						return false;
					}

					if (item.radioGroup) {
						item.radioGroup.setValue(item.value);
						self._refreshFolderMenuStates($menu);
						$menu.menu('refresh');
						event.preventDefault();
						return false;
					}

					if (typeof item.action === 'function') {
						item.action();
					}

					closeMenus();
				}
			});

			decorateFolderMenuTree($menu);

			$button.on('mousedown' + namespace, function(e) {
				if (e.button !== 0) {
					return;
				}

				e.preventDefault();
				openMenu($button, $menu);
			});

			$button.on('mouseenter' + namespace, function() {
				if ($menus.filter(':visible').length) {
					openMenu($button, $menu);
				}
			});
		});

		$(document).on('mousedown' + namespace, function(e) {
			if ($(e.target).closest($folder.find('.emuos-folder-menubar-items, .emuos-folder-menu')).length) {
				return;
			}

			closeMenus();
		});

		if ($windowFrame.length) {
			$windowFrame.on('mousedown' + namespace, function(e) {
				if (!$(e.target).closest('.emuos-folder-menubar-item, .emuos-folder-menu').length) {
					closeMenus();
				}
			});
		}

		$folder.data('folderMenuApi', {
			close: closeMenus,
			destroy: function() {
				closeMenus();
				$(document).off(namespace);
				if ($windowFrame.length) {
					$windowFrame.off(namespace);
				}
				$menus.each(function() {
					var $menu = $(this);

					if ($menu.data('ui-menu')) {
						$menu.menu('destroy');
					}

					$menu.remove();
				});
				$menubar.find('.emuos-folder-menubar-item').off(namespace);
			}
		});
	};

	EmuOS.prototype._bindFolderToolbarButtons = function($folder, folderId, title, windowIcon) {
		var self = this;
		var namespace = '.emuosFolderToolbar' + folderId;
		// the buttons that do something of their own (Views opens its menu; Back, Forward and Up navigate, see _bindFolderNavigation) are not "Not supported"
		var notDone = '.emuos-folder-toolbar-button:not(.emuos-folder-btn-views):not(.emuos-folder-btn-back):not(.emuos-folder-btn-forward):not(.emuos-folder-btn-up):not(.is-disabled)';

		$folder.off('click' + namespace, notDone);
		$folder.on('click' + namespace, notDone, function(e) {
			e.preventDefault();

			self.messageBox({
				title: title,
				message: 'Not supported.',
				icon: 'error',
				windowIcon: windowIcon,
				parent: $folder.closest('.emuos-window')
			});
		});
	};

	EmuOS.prototype._bindFolderToolbarDrag = function($folder, folderId) {
		var namespace = '.emuosFolderToolbarDrag' + folderId;
		var $win = $(window);

		$folder.off('pointerdown' + namespace, '.emuos-folder-drag-handle');
		$folder.on('pointerdown' + namespace, '.emuos-folder-drag-handle', function(event) {
			var originalEvent = event.originalEvent || event;
			var pointerId = typeof event.pointerId !== 'undefined' ? event.pointerId : originalEvent.pointerId;
			var toolbarEl = event.currentTarget.closest('.emuos-folder-toolbar-row');

			if (!toolbarEl || typeof pointerId === 'undefined') {
				return;
			}

			function releaseDrag(e) {
				var releaseEvent = e.originalEvent || e;
				var releasePointerId = typeof e.pointerId !== 'undefined' ? e.pointerId : releaseEvent.pointerId;

				if (releasePointerId === pointerId) {
					$win.off('pointerup' + namespace, releaseDrag);
					$win.off('pointercancel' + namespace, releaseDrag);
					$win.off('pointermove' + namespace, drag);
					toolbarEl.style.cursor = '';
				}
			}

			function drag(e) {
				var elUnderPointer = document.elementFromPoint(e.clientX, e.clientY);

				if (!elUnderPointer) {
					return;
				}

				var toolbarElUnderPointer = elUnderPointer.closest('.emuos-folder-toolbar-row');

				if (!toolbarElUnderPointer || toolbarElUnderPointer === toolbarEl || toolbarElUnderPointer.parentNode !== toolbarEl.parentNode) {
					return;
				}

				var toolbars = toolbarEl.parentNode;
				var toolbarElNextSibling = toolbarEl.nextElementSibling;
				var toolbarElUnderPointerNextSibling = toolbarElUnderPointer.nextElementSibling;

				toolbars.insertBefore(toolbarElUnderPointer, toolbarElNextSibling);
				toolbars.insertBefore(toolbarEl, toolbarElUnderPointerNextSibling);
			}

			$win.on('pointerup' + namespace, releaseDrag);
			$win.on('pointercancel' + namespace, releaseDrag);
			$win.on('pointermove' + namespace, drag);
			toolbarEl.style.cursor = 'move';

			if (event.currentTarget.setPointerCapture) {
				event.currentTarget.setPointerCapture(pointerId);
			}

			event.preventDefault();
		});

		$folder.off('selectstart' + namespace, '.emuos-folder-toolbar-row');
		$folder.on('selectstart' + namespace, '.emuos-folder-toolbar-row', function(e) {
			e.preventDefault();
		});
	};

	EmuOS.prototype._setFolderIconSize = function($folder, size) {
		var normalized = parseInt(size, 10);

		if (isNaN(normalized)) {
			normalized = 96;
		}

		normalized = Math.max(16, Math.min(128, normalized));

		var cell = Math.max(72, normalized + 30);
		var row = normalized + 58;

		$folder.get(0).style.setProperty('--folder-icon-size', normalized + 'px');
		$folder.get(0).style.setProperty('--folder-cell-width', cell + 'px');
		$folder.get(0).style.setProperty('--folder-row-height', row + 'px');
		$folder.attr('data-icon-size', normalized);
		$folder.find('.emuos-folder-icon-size-value').text(normalized + 'x' + normalized);
	};

	EmuOS.prototype.folder = function(options) {
		var self = this;

		self._ensureDisabledInsetFilter();

		var title = typeof options.title !== 'undefined' ? options.title : 'Folder';
		var icon = self._resolveIcon(options.icon, 'assets/images/icons/desktop/folder');

		if (icon === 'assets/images/icons/desktop/folder') {
			icon = 'assets/images/icons/desktop/folder-open';
		}

		var width = typeof options.width !== 'undefined' ? options.width : 780;
		var height = typeof options.height !== 'undefined' ? options.height : 560;
		var path = typeof options.path !== 'undefined' ? options.path : title;

		// the folder of the catalog shows the name that Look and feel mode gives it
		title = self._folderDisplayTitle(path, title);

		var items = Array.isArray(options.items) ? options.items : [];
		var description = typeof options.description === 'string' ? options.description : '';
		var singleinstance = typeof options.singleinstance !== 'undefined' ? options.singleinstance : false;
		var restoreState = typeof options.restoreState !== 'undefined' ? options.restoreState : null;
		var folderId = 'folder-' + Date.now() + '-' + Math.floor(Math.random() * 100000);
		var iconUrl = self._iconUrl(icon);
		var myComputerIconUrl = self._getMyComputerIconUrl();
		var address = self._formatFolderAddress(path);
		var defaultWebView = self._isWindows3xTheme() ? 'false' : 'true';
		var content = '' +
			'<div class="emuos-folder-window" data-folder-id="' + folderId + '" data-web-view="' + defaultWebView + '" data-web-view-stored="' + defaultWebView + '" data-view-mode="large" tabindex="0">' +
				'<div class="emuos-folder-toolbars">' +
					'<div class="emuos-folder-toolbar-row emuos-folder-menubar">' +
						'<div class="emuos-folder-drag-handle" aria-hidden="true"></div>' +
						'<div class="emuos-folder-menubar-items"></div>' +
					'</div>' +
					'<div class="emuos-folder-toolbar-row emuos-folder-toolbar">' +
						'<div class="emuos-folder-drag-handle" aria-hidden="true"></div>' +
						'<div class="emuos-folder-toolbar-buttons">' +
							self._buildFolderToolbarSplitButton('emuos-folder-btn-back', 'Back', 'emuos-folder-btn-back-dropdown', 0) +
							self._buildFolderToolbarSplitButton('emuos-folder-btn-forward', 'Forward', 'emuos-folder-btn-forward-dropdown', 1) +
							self._buildFolderToolbarButton('emuos-folder-btn-up', 'Up', 44) +
							'<hr class="emuos-folder-toolbar-sep" aria-orientation="vertical">' +
							self._buildFolderToolbarButton('emuos-folder-btn-cut', 'Cut', 21) +
							self._buildFolderToolbarButton('emuos-folder-btn-copy', 'Copy', 22) +
							self._buildFolderToolbarButton('emuos-folder-btn-paste', 'Paste', 23) +
							'<hr class="emuos-folder-toolbar-sep" aria-orientation="vertical">' +
							self._buildFolderToolbarButton('emuos-folder-btn-undo', 'Undo', 24) +
							'<hr class="emuos-folder-toolbar-sep" aria-orientation="vertical">' +
							self._buildFolderToolbarButton('emuos-folder-btn-delete', 'Delete', 26) +
							self._buildFolderToolbarButton('emuos-folder-btn-properties', 'Properties', 31) +
							'<hr class="emuos-folder-toolbar-sep" aria-orientation="vertical">' +
							self._buildFolderToolbarSplitButton('emuos-folder-btn-views', 'Views', 'emuos-folder-btn-views-dropdown', 38) +
						'</div>' +
					'</div>' +
					'<div class="emuos-folder-toolbar-row emuos-folder-addressbar">' +
						'<div class="emuos-folder-drag-handle" aria-hidden="true"></div>' +
						'<div class="emuos-folder-address-wrap">' +
							'<label for="' + folderId + '-address">Address</label>' +
							'<div class="emuos-folder-address-compound">' +
								'<i class="emuos-folder-address-icon" style="background-image: url(' + iconUrl + ');"></i>' +
								'<input type="text" class="emuos-folder-address-input" id="' + folderId + '-address" value="' + address + '" readonly autocomplete="off">' +
								'<button type="button" class="emuos-folder-address-dropdown" disabled aria-label="Address history">' +
									'<svg width="16" height="16" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" style="fill:currentColor;display:inline-block;vertical-align:middle" aria-hidden="true"><path style="transform:rotate(90deg);transform-origin:center" d="m5 6 4 4-4 4z"></path></svg>' +
								'</button>' +
							'</div>' +
						'</div>' +
					'</div>' +
				'</div>' +
				'<div class="emuos-folder-main emuos-inset-deep">' +
					'<div class="emuos-folder-sidebar">' +
						'<div class="emuos-folder-sidebar-inner">' +
							'<div class="emuos-folder-sidebar-head">' +
								'<i class="icon" style="background-image: url(' + iconUrl + ');"></i>' +
								'<p class="emuos-folder-sidebar-title">' + title + '</p>' +
							'</div>' +
							'<div class="emuos-folder-sidebar-divider"></div>' +
							'<p class="emuos-folder-sidebar-prompt">Select an item to view its description.</p>' +
							'<div class="emuos-folder-sidebar-description"></div>' +
							'<div class="emuos-folder-sidebar-info"></div>' +
						'</div>' +
					'</div>' +
					'<div class="emuos-folder-splitter"></div>' +
					'<div class="emuos-folder-items" data-view-mode="large" tabindex="0"></div>' +
				'</div>' +
				'<div class="emuos-folder-status">' +
					'<div class="emuos-folder-status-left"></div>' +
					'<div class="emuos-folder-status-middle"></div>' +
					'<div class="emuos-folder-status-right">' +
						'<img class="emuos-folder-status-right-icon" src="' + myComputerIconUrl + '" width="16" height="16" alt="">' +
						'<span class="emuos-folder-status-right-text">My Computer</span>' +
					'</div>' +
				'</div>' +
			'</div>';
		var $viewsMenu = null;
		var initialLocation = {
			path: path,
			title: title,
			icon: icon,
			items: items,
			description: description
		};
		var updateSidebarSelection = function(item) {
			var $info = $folder.find('.emuos-folder-sidebar-info').first();
			var $prompt = $folder.find('.emuos-folder-sidebar-prompt').first();
			var sizeText = self._formatFolderItemSize(item);

			if (!item || typeof item.name === 'undefined') {
				$prompt.show().text('Select an item to view its description.');
				$info.empty();
				self._setFolderSidebarDescription($folder, self._getFolderLocation($folder).description);
				return;
			}

			$prompt.hide();
			self._setFolderSidebarDescription($folder, '');

			var escapedName = $('<div/>').text(item.name).html();
			var creditsHtml = '';

			if (typeof item.credits === 'string' && item.credits !== '') {
				creditsHtml = self._formatSidebarCredits(item.credits);
			} else if (item.title) {
				creditsHtml = $('<div/>').text(item.title).html();
			}

			$info.html(
				'<strong>' + escapedName + '</strong>' +
				(sizeText !== '' ? '<br />Size: ' + $('<div/>').text(sizeText).html() : '') +
				(creditsHtml !== '' ? '<br /><br />' + creditsHtml : '')
			);
		};
		var selectFolderItem = function($itemEl) {
			var item = $itemEl.data('item') || {};
			var sizeText = self._formatFolderItemSize(item);

			$folder.find('.emuos-folder-item').removeClass('ui-selected');
			$itemEl.addClass('ui-selected');
			updateSidebarSelection(item);
			self._updateFolderSelectionButtons($folder);

			if (sizeText !== '') {
				$statusMiddle.text(sizeText);
			} else if (item.folder === true || Array.isArray(item.items)) {
				$statusMiddle.text('File Folder');
			} else {
				$statusMiddle.text(self._getFolderItemType(item));
			}
		};
		var closeViewsMenu = function() {
			if ($viewsMenu) {
				$viewsMenu.remove();
				$viewsMenu = null;
			}
		};
		var openViewsMenu = function($anchor) {
			var viewMode = $folder.attr('data-view-mode') || 'large';
			var webView = $folder.attr('data-web-view') === 'true';

			closeViewsMenu();

			$viewsMenu = $('<div class="emuos-folder-views-menu"></div>');

			if (!self._isWindows3xTheme()) {
				$viewsMenu.append('<button type="button" class="emuos-folder-view-web' + (webView ? ' is-checked' : '') + '" data-action="web-view">as Web Page</button>');
				$viewsMenu.append('<hr>');
			}
			$viewsMenu.append('<button type="button" class="emuos-folder-view-huge' + (viewMode === 'huge' ? ' is-active' : '') + '" data-action="huge" title="128 x 128">Huge Icons</button>');
			$viewsMenu.append('<button type="button" class="emuos-folder-view-extralarge' + (viewMode === 'extralarge' ? ' is-active' : '') + '" data-action="extralarge" title="96 x 96">Extra Large Icons</button>');
			$viewsMenu.append('<button type="button" class="emuos-folder-view-large' + (viewMode === 'large' ? ' is-active' : '') + '" data-action="large" title="64 x 64">Large Icons</button>');
			$viewsMenu.append('<button type="button" class="emuos-folder-view-medium' + (viewMode === 'medium' ? ' is-active' : '') + '" data-action="medium" title="32 x 32">Medium Icons</button>');
			$viewsMenu.append('<button type="button" class="emuos-folder-view-small' + (viewMode === 'small' ? ' is-active' : '') + '" data-action="small" title="16 x 16">Small Icons</button>');
			$viewsMenu.append('<button type="button" class="emuos-folder-view-list' + (viewMode === 'list' ? ' is-active' : '') + '" data-action="list">List</button>');
			$viewsMenu.append('<button type="button" class="emuos-folder-view-details' + (viewMode === 'details' ? ' is-active' : '') + '" data-action="details">Details</button>');

			$folder.append($viewsMenu);
			self._positionFolderDropdownMenu($folder, $anchor, $viewsMenu);

			$viewsMenu.on('click', 'button[data-action]', function() {
				var action = $(this).data('action');

				if (action === 'web-view') {
					self._setFolderWebViewPreference($folder, !self._getFolderWebViewStored($folder));
				} else {
					self._setFolderViewMode($folder, action);
				}

				closeViewsMenu();
				syncState();
			});
		};
		var syncState = function() {};

		if (singleinstance && self.$body.find('.emuos-folder-address-input').filter(function() {
			return $(this).val() === address;
		}).length > 0) {
			return;
		}

		self.window({
			title: title,
			icon: icon,
			content: content,
			width: width,
			height: height,
			dragStop: function() {
				syncState();
			},
			resizeStop: function() {
				syncState();
			},
			close: function() {
				closeViewsMenu();
				var menuApi = $folder.data('folderMenuApi');

				if (menuApi) {
					if (typeof menuApi.destroy === 'function') {
						menuApi.destroy();
					} else if (typeof menuApi.close === 'function') {
						menuApi.close();
					}
				}

				var currentLocation = $folder.data('folderLocation');

				self._removeFolderWindowState(currentLocation ? currentLocation.path : path);
				self._rememberRecentUpdatesClosed(path);
			}
		});

		var $folder = self.$body.find('.emuos-folder-window[data-folder-id="' + folderId + '"]').first();
		var $windowFrame = $folder.closest('.emuos-window').first();
		var $statusMiddle = $folder.find('.emuos-folder-status-middle').first();

		syncState = function() {
			var currentLocation = self._getFolderLocation($folder);

			self._saveFolderWindowState({
				path: currentLocation.path,
				left: parseInt($windowFrame.css('left'), 10) || 0,
				top: parseInt($windowFrame.css('top'), 10) || 0,
				width: Math.round($windowFrame.outerWidth()),
				height: Math.round($windowFrame.outerHeight()),
				viewMode: $folder.attr('data-view-mode') || 'large',
				webView: self._getFolderWebViewStored($folder)
			});
		};

		self._initFolderNavigation($folder, initialLocation);
		self._setFolderToolbarIcons($folder);
		self._updateFolderSelectionButtons($folder);
		setTimeout(function() {
			self._setFolderToolbarIcons($folder);
		}, 0);
		self._bindFolderToolbarDrag($folder, folderId);
		self._bindFolderToolbarButtons($folder, folderId, title, icon);
		self._bindFolderNavigation($folder, folderId, icon);
		self._initFolderMenuBar($folder, folderId, title, icon, $statusMiddle);

		$folder.off('emuosFolderLocationChange').on('emuosFolderLocationChange', syncState);

		if (restoreState) {
			if (typeof restoreState.left === 'number' && typeof restoreState.top === 'number') {
				$windowFrame.css({
					left: restoreState.left + 'px',
					top: restoreState.top + 'px'
				});
			}

			if (typeof restoreState.webView === 'boolean') {
				self._setFolderWebViewStored($folder, restoreState.webView);
			} else if (self._isWindows3xTheme()) {
				self._setFolderWebViewStored($folder, false);
			}

			self._applyFolderWebViewDisplay($folder);

			if (typeof restoreState.viewMode === 'string') {
				self._setFolderViewMode($folder, restoreState.viewMode);
			} else if (typeof restoreState.iconSize === 'number') {
				self._setFolderViewMode($folder, self._resolveFolderViewModeFromIconSize(restoreState.iconSize));
			} else {
				self._setFolderViewMode($folder, 'large');
			}
		} else {
			self._setFolderViewMode($folder, 'large');
		}

		$folder.off('dblclick', '.emuos-folder-item').on('dblclick', '.emuos-folder-item', function(e) {
			var item = $(this).data('item') || {};
			var name = typeof item.name !== 'undefined' ? item.name : 'Untitled';
			var hasItems = Array.isArray(item.items);
			var isFolder = item.folder === true || hasItems;
			var currentPath = self._getFolderLocation($folder).path || '';
			var normalizedPath = currentPath ? currentPath + '\\' + name : name;
			var itemIcon = self._resolveIcon(item.icon, isFolder ? 'assets/images/icons/desktop/folder' : 'assets/images/icons/desktop/joystick');

			e.preventDefault();

			if (isFolder) {
				self._navigateFolder($folder, {
					path: normalizedPath,
					title: name,
					icon: itemIcon,
					items: hasItems ? item.items : [],
					description: typeof item.description === 'string' ? item.description : ''
				}, 'go');
				$folder.trigger('emuosFolderLocationChange');
				return;
			}

			self._launchFolderItem(item, currentPath);
		});

		$folder.off('click', '.emuos-folder-item').on('click', '.emuos-folder-item', function(e) {
			e.preventDefault();
			selectFolderItem($(this));
		});

		self._bindFolderItemContextMenu($folder, {
			folderId: folderId,
			title: title,
			icon: icon,
			onSelectItem: selectFolderItem
		});

		$folder.off('click', '.emuos-folder-btn-views').on('click', '.emuos-folder-btn-views', function(e) {
			e.preventDefault();
			e.stopPropagation();
			self._cycleFolderViewMode($folder);
			syncState();
		});

		$folder.off('click', '.emuos-folder-btn-views-dropdown').on('click', '.emuos-folder-btn-views-dropdown', function(e) {
			e.preventDefault();
			e.stopPropagation();
			openViewsMenu($(this).closest('.emuos-folder-toolbar-compound'));
		});

		$(document).off('click.emuosFolderViews' + folderId).on('click.emuosFolderViews' + folderId, function(e) {
			if ($viewsMenu && !$(e.target).closest('.emuos-folder-views-menu, .emuos-folder-toolbar-compound').length) {
				closeViewsMenu();
			}
		});

		$folder.off('remove').on('remove', function() {
			closeViewsMenu();
			$(document).off('click.emuosFolderViews' + folderId);
			$(window).off('.emuosFolderToolbarDrag' + folderId);
			$folder.off('.emuosFolderToolbarDrag' + folderId);
			$folder.off('.emuosFolderToolbar' + folderId);

			if ($folder.data('folderItemContextMenuBound')) {
				try {
					$folder.contextmenu('destroy');
				} catch (error) {}

				$folder.removeData('folderItemContextMenuBound');
			}
		});

		syncState();
	};

	// noinspection DuplicatedCode
	EmuOS.prototype.widget = function (options) {
		var self = this;

		var title		= typeof options.title		!== 'undefined'	? options.title		: '';
		var content		= typeof options.content	!== 'undefined'	? options.content	: '';
		var hidden		= typeof options.hidden		!== 'undefined' ? options.hidden	: false;
		var width		= typeof options.width		!== 'undefined' ? options.width		: 640;
		var height		= typeof options.height		!== 'undefined' ? options.height	: 400;
		var top			= typeof options.top		!== 'undefined' ? options.top		: null;
		var left		= typeof options.left		!== 'undefined' ? options.left		: null;
		var right		= typeof options.right		!== 'undefined' ? options.right		: null;
		var bottom		= typeof options.bottom		!== 'undefined' ? options.bottom	: null;
		var position	= (top !== null ? 'top: ' + top + '; ' : '') + (left !== null ? 'left: ' + left + '; ' : '') + (right !== null ? 'right: ' + right + '; ' : '') + (bottom !== null ? 'bottom: ' + bottom + '; ' : '');

		var widget = $('<div class="emuos-widget" style="display: ' + (hidden ? 'none' : 'block') +  '; position: absolute; ' + position + ' width: ' + width + 'px; height: ' + height + 'px; z-index: 9999;">' + content + '</div>');

		self.$body.append(widget);
		self.$taskbar = $('.taskbar').first();

		widget.find('iframe').off('load').on('load', function() {
			if (title === 'Chat') {
				var net = {};

				net.badge = 0;

				net.show = function() {
					if (typeof window['NETWORK_CONNECTION'] !== 'undefined') {
						if (typeof window['NETWORK_CONNECTION']['socket'] !== 'undefined') {
							// noinspection JSUnresolvedVariable
							if (typeof window['NETWORK_CONNECTION']['socket']['emit_event'] === 'function') {
								// noinspection JSUnresolvedFunction
								window['NETWORK_CONNECTION']['socket']['emit_event']('chat.show', {});
							}
						}
					}

					widget.slideDown(300);
					net.badge = 0;
					var $icon = self.$body.find('.emuos-desktop-icon span:contains("EmuChat")').siblings('i.icon').first();
					$icon.attr('class', 'icon overlay shortcut badge');
				};

				net.hide = function() {
					if (typeof window['NETWORK_CONNECTION'] !== 'undefined') {
						if (typeof window['NETWORK_CONNECTION']['socket'] !== 'undefined') {
							// noinspection JSUnresolvedVariable
							if (typeof window['NETWORK_CONNECTION']['socket']['emit_event'] === 'function') {
								// noinspection JSUnresolvedFunction
								window['NETWORK_CONNECTION']['socket']['emit_event']('chat.hide', {});
							}
						}
					}

					widget.slideUp(300);
				};

				net.toggle = function() {
					if (widget.is(':hidden')) {
						net.badge = 0;
						var $icon = self.$body.find('.emuos-desktop-icon span:contains("EmuChat")').siblings('i.icon').first();
						$icon.attr('class', 'icon overlay shortcut badge');

						if (typeof window['NETWORK_CONNECTION'] !== 'undefined') {
							if (typeof window['NETWORK_CONNECTION']['socket'] !== 'undefined') {
								// noinspection JSUnresolvedVariable
								if (typeof window['NETWORK_CONNECTION']['socket']['emit_event'] === 'function') {
									// noinspection JSUnresolvedFunction
									window['NETWORK_CONNECTION']['socket']['emit_event']('chat.show', {});
								}
							}
						}
					} else {
						if (typeof window['NETWORK_CONNECTION'] !== 'undefined') {
							if (typeof window['NETWORK_CONNECTION']['socket'] !== 'undefined') {
								// noinspection JSUnresolvedVariable
								if (typeof window['NETWORK_CONNECTION']['socket']['emit_event'] === 'function') {
									// noinspection JSUnresolvedFunction
									window['NETWORK_CONNECTION']['socket']['emit_event']('chat.hide', {});
								}
							}
						}
					}

					widget.slideToggle(300);
				};

				self.$taskbar.taskbar('option', 'buttons.chat').$element.off('click').on('click', function() {
					net.toggle();
				});

				self.$window.off('keydown').on('keydown', function (e) {
					// noinspection JSRedundantSwitchStatement
					switch (e.keyCode) {
						case 192:
							net.toggle();
							e.preventDefault();
							return false;
					}
				});

				var $icon = self.$body.find('.emuos-desktop-icon span:contains("EmuChat")').siblings('i.icon').first();
				$icon.attr('class', 'icon overlay shortcut badge');

				if (typeof window['NETWORK_CONNECTION'] !== 'undefined') {
					// noinspection JSUnresolvedVariable
					if (typeof window['NETWORK_CONNECTION'].register_iframe === 'function') {
						// noinspection JSUnresolvedVariable,JSUnresolvedFunction
						window['NETWORK_CONNECTION'].register_iframe(title);
					}
				}
			}
		});

		return widget;
	};

	// noinspection DuplicatedCode
	EmuOS.prototype.window = function (options) {
		var self = this;

		var title	= typeof options.title		!== 'undefined'	? options.title		: '';
		var icon	= typeof options.icon		!== 'undefined'	? options.icon		: '';
		var content	= typeof options.content	!== 'undefined'	? options.content	: '';
		var width	= typeof options.width		!== 'undefined' ? options.width	: 640;
		var height	= typeof options.height		!== 'undefined' ? options.height	: 400;
		var position = typeof options.position !== 'undefined' ? options.position : {
			my: 'center',
			at: 'center center-' + (height / 2 + 14),
			of: this.$window.get(0),
			collision: 'fit'
		};
		var beforeClose = typeof options.beforeClose === 'function' ? options.beforeClose : null;
		var close = typeof options.close === 'function' ? options.close : null;
		var dragStop = typeof options.dragStop === 'function' ? options.dragStop : null;
		var resizeStop = typeof options.resizeStop === 'function' ? options.resizeStop : null;
		var widgetClass = typeof options.widgetClass !== 'undefined' ? options.widgetClass : '';
		var startMaximized = self._shouldOpenMaximized(width, height);

		var win	= $('<div class="window" data-title="'+ title +'">' + content + '</div>');

		self.$body.append(win);

		// noinspection JSValidateTypes
		win.window({
			width: width,
			height: height,
			maximized: startMaximized,
			position: position,
			widgetClass: widgetClass,
			beforeClose: beforeClose,
			close: close,
			dragStop: dragStop,
			resizeStop: resizeStop,
			icons: {
				main: this._themeShowsIcons() ? (icon !== '' ? this._iconUrl(icon) : null) : '',
				// the taskbar button shows the icon under every theme, also under Windows 3.1, which has no app icon in the title bar
				taskbar: icon !== '' ? this._iconUrl(icon) : null
			}
		});

		if (startMaximized) {
			setTimeout(function() {
				if (win && win.length) {
					// noinspection JSUnresolvedFunction
					if (!win.window('maximized')) {
						// noinspection JSUnresolvedFunction
						win.window('maximize');
					}
				}
			}, 0);
		}

		self._enableWindowMenus();

		// noinspection JSValidateTypes
		return win.window('instance');
	};

	// The menu of the icon in the corner of a window (Restore, Move, Size, Minimize, Maximize, Close, Next). It is decorated like the other menus
	// (label and mark column, the emuos-folder-menu classes), so that every theme draws it like its right-click menu and Start menu.
	EmuOS.prototype._enableWindowMenus = function () {
		var self = this;

		$('.emuos-window').contextmenu({
			autoTrigger: false,
			delegate: '.emuos-window-icon',
			addClass: 'ui-contextmenu emuos-folder-menu emuos-folder-context-menu emuos-window-menu',
			// menus appear and disappear at once, like the right-click menu (the default is a slide)
			show: { effect: 'show', duration: 0 },
			hide: { effect: 'hide', duration: 0 },
			menu: [{
				title: 'Restore',
				cmd: 'restore',
				disabled: true
			} , {
				title: 'Move',
				cmd: 'move'
			} , {
				title: 'Size',
				cmd: 'size'
			} , {
				title: 'Minimize',
				cmd: 'minimize'
			} , {
				title: 'Maximize',
				cmd: 'maximize'
			} , {
				title: '----'
			} , {
				title: 'Close',
				cmd: 'close'
			} , {
				title: '----'
			} , {
				title: 'Next',
				cmd: 'next'
			}],
			// before the menu is shown ("open" comes after the show effect, a moment too late: the menu would be drawn plain for a frame)
			beforeOpen: function(event, ui) {
				self._decorateFolderContextMenu(ui.menu);
			},
			select: function(e, ui) {
				// noinspection JSRedundantSwitchStatement
				switch (ui.cmd) {
					case 'close':
						// noinspection JSUnresolvedFunction
						$(e.target).children('.window, .iframe').first().window('close');
						break;
				}

				return true;
			}
		});

		// one handler for every icon, however many windows were opened
		$('.emuos-window-icon').off('click.emuosWindowMenu').on('click.emuosWindowMenu', function(e) {
			// noinspection JSUnresolvedFunction
			$(this).parents('.emuos-window').first().contextmenu('open', $(this));
			e.preventDefault();
		});
	};

	// noinspection DuplicatedCode
	EmuOS.prototype.iframe = function (options) {
		var self = this;

		var title			= typeof options.title		!== 'undefined' ? options.title		: '';
		var icon			= typeof options.icon		!== 'undefined' ? options.icon		: '';
		var src			= typeof options.src		!== 'undefined' ? options.src		: '';
		var width		= typeof options.width		!== 'undefined' ? options.width		: 640;
		var height		= typeof options.height		!== 'undefined' ? options.height	: 400;
		var credits		= typeof options.credits	!== 'undefined' ? options.credits	: '';
		var key			= typeof options.key		!== 'undefined' ? options.key		: title;
		var newtab			= typeof options.newtab		!== 'undefined';
		var startMaximized			= self._shouldOpenMaximized(width, height);
		var referrerPolicy	= 'same-origin';
		// cross-origin-isolated lets a frame be cross-origin isolated when the page around it is (a game that needs threads and shared memory, like Halo). It does nothing while the EmuOS page is not isolated.
		var allowAttr		= 'autoplay; fullscreen; accelerometer; gyroscope; geolocation; microphone; camera; midi; encrypted-media; clipboard-read; clipboard-write; cross-origin-isolated';
		var allowFullscreen	= '';

		src = youtubeEmbedUrl(src);

		if (isYoutubeEmbed(src)) {
			referrerPolicy = 'strict-origin-when-cross-origin';
			allowAttr = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
			allowFullscreen = ' allowfullscreen';
		}

		// noinspection HtmlDeprecatedAttribute,JSUnresolvedVariable,JSUnresolvedFunction
		var win = $('<div class="iframe" data-title="'+ title +'" data-lookandfeel-key="' + key + '"><iframe id="' + key + '" src="' + src + '" onload="this.focus();this.contentWindow.focus();" frameborder="0"' + credentialless(src) + ' referrerpolicy="' + referrerPolicy + '" allowTransparency="true" allow="' + allowAttr + '"' + allowFullscreen + ' sandbox="allow-forms allow-downloads allow-modals allow-pointer-lock allow-popups allow-popups-to-escape-sandbox allow-presentation allow-same-origin allow-scripts allow-top-navigation-by-user-activation"></iframe></div>');

		self.$body.append(win);

		win.find('iframe').off('load').on('load', function() {
			var $el = $(this);

			if (key === 'EmuChat') {
				var net = window['NETWORK_CONNECTION'];

				if (typeof net !== 'undefined') {
					// noinspection JSUnresolvedVariable
					if (typeof net.register_iframe === 'function') {
						// noinspection JSUnresolvedFunction
						net.register_iframe(key);
						net.badge = 0;
						var $icon = self.$body.find('.emuos-desktop-icon span:contains("EmuChat")').siblings('i.icon').first();
						$icon.attr('class', 'icon overlay shortcut badge');
					}
				}
			}

			$el.focus();
			$el.get(0).focus();
			$el.get(0).contentWindow.focus();

			if (typeof window['NETWORK_CONNECTION'] !== 'undefined') {
				if (typeof window['NETWORK_CONNECTION']['socket'] !== 'undefined') {
					// noinspection JSUnresolvedVariable
					if (typeof window['NETWORK_CONNECTION']['socket']['emit_event'] === 'function') {
						// noinspection JSUnresolvedFunction
						window['NETWORK_CONNECTION']['socket']['emit_event']('chat.show', {});
					}
				}
			}
		});

		// noinspection JSValidateTypes
		win.window({
			help: credits ? self._formatAboutDialog(self._formatSidebarCredits(credits, true)) : credits,
			helpTitle: key,
			newtab: newtab,
			newtabUrl: src,
			fullscreen: true,
			embeddedContent: true,
			// group: title,
			width: width,
			height: height,
			maximized: startMaximized,
			position: {
				my: 'center',
				at: 'center center-' + (height/2 + 14),
				of: this.$window.get(0),
				collision: 'fit'
			},
			icons: {
				main: this._themeShowsIcons() ? (icon !== '' ? this._iconUrl(icon) : null) : '',
				// the taskbar button shows the icon under every theme, also under Windows 3.1, which has no app icon in the title bar
				taskbar: icon !== '' ? this._iconUrl(icon) : null
			}
		});

		if (startMaximized) {
			setTimeout(function() {
				if (win && win.length) {
					// noinspection JSUnresolvedFunction
					if (!win.window('maximized')) {
						// noinspection JSUnresolvedFunction
						win.window('maximize');
					}
				}
			}, 0);
		}

		self._enableWindowMenus();

		// noinspection JSValidateTypes
		return win.window('instance');
	};

	return EmuOS;
}));
