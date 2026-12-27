/*
COI-SW.JS

On by default in browsers that can mark a frame credentialless (beta/emuos/index.html registers this worker; ?coi=0 removes it and keeps it off in that browser, ?coi=1 turns it on).

It gives EmuOS the two headers that make a page cross-origin isolated, which GitHub Pages cannot send:

  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: credentialless

A page that is isolated can start the games that need threads and shared memory (Halo, for one) in a window of its own. The cost is that every frame of the page must then send the same
headers or be marked credentialless. The frames of other sites are marked in emuos.js (in Chromium); the frames of this site, the games and apps of emupedia.net, get the headers here, which
is why this file is at the root of the site and its scope is the whole site: a document that a frame loads from this site, and every worker of this site, is answered with the headers.
A page at the top of a tab gets them only in /beta/emuos/: the rest of the site is left as it is, though its requests pass through this worker (it answers none of them).

Only the documents and workers of this site are answered here (those are what the headers are read from); everything else, and everything from another site, is left to the browser.
A page that this worker controls is the page that the headers are on, so the first visit loads once without them and again with them (index.html reloads it).

A game that registers a worker of its own for its folder: that worker has the narrower scope, so it, not this one, answers for the game's frame, and the frame is blocked ("refused to
connect") unless the headers are added there too. Such a worker adds them itself to what a frame and a worker load (the workers of Doom, Doom 2, X-COM, Pikachu Volleyball and Halo do).
In the same way, a frame of another site inside a page of this site needs the credentialless attribute, as the frames that emuos.js makes have (the videos of Happy Tree Friends do).
*/

'use strict';

self.addEventListener('install', () => {
	self.skipWaiting();
});

self.addEventListener('activate', (event) => {
	event.waitUntil(self.clients.claim());
});

const EMUOS = '/beta/emuos/';
const IN_A_FRAME_OR_WORKER = /^(iframe|frame|worker|sharedworker)$/;

self.addEventListener('fetch', (event) => {
	const request = event.request;
	const url = new URL(request.url);

	if (url.origin !== self.location.origin) {
		return;
	}

	// a page at the top of a tab: only EmuOS; a frame or a worker of this site: always (the page around a frame may be EmuOS, or a game that EmuOS shows, which has its own frames and workers)
	const top = request.mode === 'navigate' && request.destination === 'document';

	if (!(top ? url.pathname.startsWith(EMUOS) : IN_A_FRAME_OR_WORKER.test(request.destination))) {
		return;
	}

	// the browser asks for a cached answer only from the same origin; the worker cannot give one
	if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') {
		return;
	}

	event.respondWith(fetch(request).then((response) => {
		// a redirect that is not followed, or a failed request, has no headers to add
		if (response.status === 0) {
			return response;
		}

		const headers = new Headers(response.headers);

		headers.set('Cross-Origin-Embedder-Policy', 'credentialless');
		headers.set('Cross-Origin-Opener-Policy', 'same-origin');

		return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
	}).catch(() => Response.error()));
});
