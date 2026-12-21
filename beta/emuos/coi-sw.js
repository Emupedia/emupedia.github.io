/*
COI-SW.JS

On by default (index.html registers this worker; ?coi=0 removes it and keeps it off in that browser, ?coi=1 turns it on again).

It gives EmuOS the two headers that make a page cross-origin isolated, which GitHub Pages cannot send:

  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: credentialless

A page that is isolated can start the games that need threads and shared memory (Halo, for one) in a window of its own. The cost is that every frame of another site must then
send the same headers or be marked credentialless (emuos.js does that, in Chromium); same-origin frames outside this folder (the games of emupedia.net) get no header from this worker
(it covers only this folder), so one of them that does not send them itself will not load.

Only the documents and workers of this site are answered here (those are what the headers are read from); everything else, and everything from another site, is left to the browser.
A page that this worker controls is the page that the headers are on, so the first visit loads once without them and again with them (index.html reloads it).
*/

'use strict';

self.addEventListener('install', () => {
	self.skipWaiting();
});

self.addEventListener('activate', (event) => {
	event.waitUntil(self.clients.claim());
});

const WITH_HEADERS = /^(document|iframe|frame|worker|sharedworker)$/;

self.addEventListener('fetch', (event) => {
	const request = event.request;

	if (new URL(request.url).origin !== self.location.origin || !(request.mode === 'navigate' || WITH_HEADERS.test(request.destination))) {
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
