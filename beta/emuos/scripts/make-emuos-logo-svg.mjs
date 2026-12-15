// Draws the vector version of the 2025 Emupedia logo, the file that the page names as its image/svg+xml icon and that the README shows:
//   assets/images/logos/emupedia/emupedia-logo.svg
// The logo is a few crystals with straight edges, a gear cut into six pieces by circular arcs, and three balls, so the file is drawn like that and not traced: every piece is a list
// of corners (a line from one corner to the next, or a circular arc where the piece has a radius), the bevel of a piece is its outline moved inward edge by edge (a lit band
// along the edges that face the light, a darker one along the others), and the faces and bevels are filled with flat colours or with ramps of two stops, fitted to the colours
// of the picture (assets/images/logos/emupedia/emupeda-2025-logo-v2.png, 1024 px) under each shape. No Bezier curve, no stacked tones, no filter. (The first vector logo was
// VectorCraft's trace of the picture: 344 shapes, wobbling edges, rounded corners and steps in the shading.)
// The corners and radii below were measured on the picture: the outline of each piece was fitted with straight lines and circles (every edge to within 0.2 px, every arc to
// within 1 px), the corner is where two neighbours meet, and an edge that was within 3 degrees of vertical or horizontal was made exactly vertical or horizontal.
// Run: node scripts/make-emuos-logo-svg.mjs [out.svg]   (without an argument the file in the repository is replaced)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPng } from './png-tools.mjs';

const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = path.join(emuos, 'assets/images/logos/emupedia/emupeda-2025-logo-v2.png');
const OUT = path.resolve(process.argv[2] || path.join(emuos, 'assets/images/logos/emupedia/emupedia-logo.svg'));

// ---- the drawing ----------------------------------------------------------------------------------------------------------------------------------------------------------------
// corners[k] is where edge k ends (it starts at the corner before); arcs[k] is the radius of edge k when that is an arc (negative: it turns the other way)
const PIECES = [
	{ corners: [[270.3, 421.9], [366.7, 483.4], [508.2, 408.3], [508.2, 306.4], [447.8, 279.7], [425.3, 312.7], [369.4, 333], [270.3, 304.4]], arcs: { 2: 181.4 } },
	{ corners: [[519.2, 407.9], [655.3, 481.4], [750.3, 420.6], [750.3, 305.5], [649.9, 333.9], [596.8, 316], [572.7, 279.8], [519.2, 303.2]], arcs: { 1: 207.5 } },
	{ corners: [[370.9, 602.3], [794.3, 602.3], [862.2, 526.8], [750, 433], [624, 510.8], [414.1, 510.8], [355.2, 584.9]], arcs: {} },
	{ corners: [[158.4, 525.4], [230.2, 604.5], [241, 645.1], [210.5, 697], [246.3, 711.3], [359.1, 634], [364.1, 492.1], [274, 434.4]], arcs: { 6: 160.7 } },
	{ corners: [[514.5, 831.5], [608.3, 907.4], [647, 806.2], [683.3, 777.2], [740.8, 788], [804.9, 700.7], [777.9, 650.1], [786.2, 614.2], [666.6, 614.2], [514.5, 726]], arcs: { 5: 77.6, 9: 168.2 } },
	{ corners: [[256.6, 713.7], [271.6, 788.4], [331.3, 769.5], [376.6, 804.7], [410.5, 908.5], [502.6, 831.6], [502.6, 728.7], [359.9, 645]], arcs: { 1: 185, 7: 197.1 } }
];
// a crystal is a polygon cut into faces that meet at one corner (the junction); the face list names corners by index, 'arc' is the face that has the arc of the outline
const CRYSTALS = [
	{ corners: [[511.2, 13.4], [454.5, 174.9], [511.9, 146.6], [563, 168.2]], arcs: {}, junction: [511.2, 131.5], faces: [[0, 1, 'J'], [0, 'J', 3], ['J', 1, 2], ['J', 2, 3]] },
	{ corners: [[140, 762.3], [194.9, 835], [43.2, 892.4]], arcs: { 1: -66.1 }, junction: [127.8, 826.3], faces: [[2, 0, 'J'], [2, 'J', 1], ['J', 1, 'arc', 0]] },
	{ corners: [[879.4, 765.3], [819.7, 835], [975.2, 893.2]], arcs: { 1: 69.6 }, junction: [890.4, 826.3], faces: [[2, 0, 'J'], [2, 'J', 1], ['J', 1, 'arc', 0]] }
];
const BALLS = [{ cx: 511.2, cy: 227.2, r: 63.9 }, { cx: 205.4, cy: 766.8, r: 56.6 }, { cx: 810.9, cy: 767.1, r: 56.5 }];
const LIGHT = [-0.5, -0.87]; // unit vector to the light: up and to the left
const BASE = '#ee8300'; // under the bevel, so that no seam between two facets lets the page through
const OUTLINE = '#b85600'; // the thin dark line along the outside of every shape

// ---- geometry -------------------------------------------------------------------------------------------------------------------------------------------------------------------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, s) => [a[0] * s, a[1] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const unit = (a) => mul(a, 1 / Math.hypot(a[0], a[1]));
const area = (v) => v.reduce((sum, p, i) => { const q = v[(i + 1) % v.length]; return sum + (p[0] * q[1] - q[0] * p[1]); }, 0) / 2;
const num = (x) => String(Math.round(x * 10) / 10).replace(/^-0$/, '0');
const pt = (p) => num(p[0]) + ' ' + num(p[1]);

// the edges of a polygon: {line|arc, a, b}; an arc has its centre c (the one on the side that its turning says), radius r and sweep flag
const edgesOf = (corners, arcs) => {
	const n = corners.length;
	const edges = corners.map((b, k) => {
		const a = corners[(k + n - 1) % n];
		const edge = { arc: false, a, b };

		if (arcs[k]) {
			const r = Math.abs(arcs[k]);
			const sweep = arcs[k] > 0 ? 1 : 0;
			const chord = sub(b, a);
			const half = Math.hypot(chord[0], chord[1]) / 2;
			const side = unit([-chord[1], chord[0]]);
			const toCentre = mul(side, Math.sqrt(r * r - half * half));
			const middle = mul(add(a, b), 0.5);
			const options = [add(middle, toCentre), sub(middle, toCentre)];

			// turning clockwise on the page (sweep 1) means the centre lies to the right of the direction of travel
			edge.arc = true;
			edge.r = r;
			edge.sweep = sweep;
			edge.c = options.find((c) => (cross(chord, sub(c, a)) > 0) === (sweep === 1));
		}

		return edge;
	});
	const inwardSign = -Math.sign(area(corners));

	for (const e of edges) {
		e.d = unit(sub(e.b, e.a));
		e.nIn = mul([e.d[1], -e.d[0]], inwardSign); // the unit normal that points into the piece

		if (e.arc) {
			const am = Math.atan2(e.a[1] - e.c[1], e.a[0] - e.c[0]);
			let turn = Math.atan2(e.b[1] - e.c[1], e.b[0] - e.c[0]) - am;

			while (turn > Math.PI) { turn -= 2 * Math.PI; }
			while (turn < -Math.PI) { turn += 2 * Math.PI; }

			e.turn = turn;
			e.away = dot(e.nIn, sub([e.c[0] + e.r * Math.cos(am + turn / 2), e.c[1] + e.r * Math.sin(am + turn / 2)], e.c)) > 0 ? 1 : -1; // 1: the piece lies on the far side of the arc from its centre
		}
	}

	return edges;
};
const along = (e, steps) => { // the points of an edge from a up to, not including, b: for hit tests and the colour of a region
	const points = [e.a];

	if (e.arc) {
		const am = Math.atan2(e.a[1] - e.c[1], e.a[0] - e.c[0]);

		for (let i = 1; i < steps; i++) {
			points.push([e.c[0] + e.r * Math.cos(am + e.turn * i / steps), e.c[1] + e.r * Math.sin(am + e.turn * i / steps)]);
		}
	}

	return points;
};
const outlinePoints = (edges) => edges.flatMap((e) => along(e, 16));

// where two edges (pushed inward by some distance) meet, the one of the candidates that is nearest to `hint`
const offsetOf = (e, distance) => (e.arc ? { arc: true, c: e.c, r: e.r + e.away * distance } : { arc: false, p: add(e.a, mul(e.nIn, distance)), d: e.d });
const meet = (p, q, hint) => {
	let found = [];

	if (!p.arc && !q.arc) {
		const det = cross(p.d, q.d);

		if (Math.abs(det) > 1e-9) {
			const s = cross(sub(q.p, p.p), q.d) / det;

			found = [add(p.p, mul(p.d, s))];
		}
	} else if (p.arc && q.arc) {
		const dx = q.c[0] - p.c[0], dy = q.c[1] - p.c[1], d = Math.hypot(dx, dy), x = (p.r * p.r - q.r * q.r + d * d) / (2 * d), h2 = p.r * p.r - x * x;

		if (h2 >= 0) {
			const h = Math.sqrt(h2), mx = p.c[0] + dx * x / d, my = p.c[1] + dy * x / d;

			found = [[mx + h * dy / d, my - h * dx / d], [mx - h * dy / d, my + h * dx / d]];
		}
	} else {
		const [l, c] = p.arc ? [q, p] : [p, q];
		const f = sub(l.p, c.c), b = dot(f, l.d), disc = b * b - (dot(f, f) - c.r * c.r);

		if (disc >= 0) {
			found = [-b - Math.sqrt(disc), -b + Math.sqrt(disc)].map((s) => add(l.p, mul(l.d, s)));
		}
	}

	return found.length ? found.reduce((best, c) => (Math.hypot(...sub(c, hint)) < Math.hypot(...sub(best, hint)) ? c : best)) : hint;
};

// the polygon with edge k moved inward by distances[k]: the same edges with new corners
const inset = (edges, distances) => {
	const n = edges.length;
	const offsets = edges.map((e, k) => offsetOf(e, distances[k]));
	const corners = edges.map((e, k) => {
		const next = (k + 1) % n;
		const hint = add(e.b, mul(unit(add(e.nIn, edges[next].nIn)), (distances[k] + distances[next]) / 2));

		return meet(offsets[k], offsets[next], hint);
	});

	return edges.map((e, k) => {
		const moved = { ...e, a: corners[(k + n - 1) % n], b: corners[k] };

		if (e.arc) {
			let turn = Math.atan2(moved.b[1] - e.c[1], moved.b[0] - e.c[0]) - Math.atan2(moved.a[1] - e.c[1], moved.a[0] - e.c[0]);

			while (turn > Math.PI) { turn -= 2 * Math.PI; }
			while (turn < -Math.PI) { turn += 2 * Math.PI; }

			moved.r = offsets[k].r;
			moved.turn = turn;
		}

		return moved;
	});
};
const arcTo = (e, from) => 'A' + num(e.r) + ' ' + num(e.r) + ' 0 0 ' + (from === e.a ? e.sweep : 1 - e.sweep) + ' ';
const edgeTo = (e, to) => (e.arc ? arcTo(e, to === e.b ? e.a : e.b) + pt(to) : 'L' + pt(to));
const closed = (edges) => 'M' + pt(edges[edges.length - 1].b) + edges.map((e) => edgeTo(e, e.b)).join('') + 'Z';
// the band of edge k between two outlines: along the outer edge, across, back along the inner edge
const band = (outer, inner, k) => 'M' + pt(outer[k].a) + edgeTo(outer[k], outer[k].b) + 'L' + pt(inner[k].b) + edgeTo(inner[k], inner[k].a) + 'Z';
const bandPoints = (outer, inner, k) => [...along(outer[k], 16), outer[k].b, ...along({ ...inner[k], a: inner[k].b, b: inner[k].a, turn: -inner[k].turn }, 16)];

// ---- colour: what the picture has under a shape ---------------------------------------------------------------------------------------------------------------------------
const picture = readPng(SOURCE);
const pixel = (x, y) => {
	const i = (Math.min(picture.height - 1, Math.max(0, Math.round(y))) * picture.width + Math.min(picture.width - 1, Math.max(0, Math.round(x)))) * 4;
	const a = picture.pixels[i + 3] / 255;

	return [0, 1, 2].map((k) => picture.pixels[i + k] * a + 255 * (1 - a)); // over white
};
const hex = (c) => '#' + c.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
const inside = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) { c = !c; } } return c; };
const toBorder = (poly, x, y) => { let m = Infinity; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1e-9))); m = Math.min(m, Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy)); } return m; };
// the pixels inside a polygon, at least `margin` px from its border (the outline and the seams of the picture are not part of a face)
const pixelsIn = (poly, margin) => {
	const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
	let points = [];

	for (let pass = 0; pass < 2 && points.length < 6; pass++) {
		points = [];

		for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
			for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
				if (inside(poly, x + 0.5, y + 0.5) && (pass === 1 || toBorder(poly, x + 0.5, y + 0.5) >= margin)) {
					points.push({ x: x + 0.5, y: y + 0.5, c: pixel(x, y) });
				}
			}
		}
	}

	return points;
};
// a flat colour, or a ramp of two stops along the direction in which the brightness changes most: the least squares plane through the pixels (colour = c0 + g . (p - mean))
const fitFill = (points) => {
	const plane = (set) => {
		const n = set.length, mx = set.reduce((s, p) => s + p.x, 0) / n, my = set.reduce((s, p) => s + p.y, 0) / n;
		let sxx = 0, sxy = 0, syy = 0;

		for (const p of set) { sxx += (p.x - mx) ** 2; sxy += (p.x - mx) * (p.y - my); syy += (p.y - my) ** 2; }

		const det = sxx * syy - sxy * sxy || 1e-9;
		const fit = { mx, my, c0: [], g: [] };

		for (let k = 0; k < 3; k++) {
			const mean = set.reduce((s, p) => s + p.c[k], 0) / n;
			let sxc = 0, syc = 0;

			for (const p of set) { sxc += (p.x - mx) * (p.c[k] - mean); syc += (p.y - my) * (p.c[k] - mean); }

			fit.c0.push(mean);
			fit.g.push([(sxc * syy - syc * sxy) / det, (syc * sxx - sxc * sxy) / det]);
		}

		return fit;
	};
	let set = points;
	let fit = plane(set);

	for (let pass = 0; pass < 2; pass++) { // leave out the pixels that are far off the plane: a highlight line, the seam of two facets
		const miss = set.map((p) => Math.hypot(...[0, 1, 2].map((k) => p.c[k] - (fit.c0[k] + fit.g[k][0] * (p.x - fit.mx) + fit.g[k][1] * (p.y - fit.my)))));
		const spread = Math.sqrt(miss.reduce((s, m) => s + m * m, 0) / miss.length);
		const kept = set.filter((_, i) => miss[i] < Math.max(8, 2.2 * spread));

		if (kept.length < 6) { break; }

		set = kept;
		fit = plane(set);
	}

	const light = [0, 1].map((j) => 0.3 * fit.g[0][j] + 0.59 * fit.g[1][j] + 0.11 * fit.g[2][j]);
	const strength = Math.hypot(...light);

	if (strength < 1e-6) { return { flat: hex(fit.c0) }; }

	const dir = mul(light, 1 / strength);
	const ts = set.map((p) => (p.x - fit.mx) * dir[0] + (p.y - fit.my) * dir[1]).sort((a, b) => a - b);
	const [t0, t1] = [ts[Math.floor(ts.length * 0.02)], ts[Math.floor(ts.length * 0.98)]];
	const at = (t) => [0, 1, 2].map((k) => fit.c0[k] + (fit.g[k][0] * dir[0] + fit.g[k][1] * dir[1]) * t);
	const [c0, c1] = [at(t0), at(t1)];

	if (Math.max(...c0.map((v, k) => Math.abs(v - c1[k]))) < 12) { return { flat: hex(fit.c0) }; } // too little change to be worth a gradient

	return { x1: fit.mx + dir[0] * t0, y1: fit.my + dir[1] * t0, x2: fit.mx + dir[0] * t1, y2: fit.my + dir[1] * t1, c0: hex(c0), c1: hex(c1) };
};

// ---- the file -------------------------------------------------------------------------------------------------------------------------------------------------------------------
const defs = [];
const paint = (fill) => {
	if (fill.flat) { return fill.flat; }

	const id = (defs.length + 10).toString(36);

	defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${num(fill.x1)}" y1="${num(fill.y1)}" x2="${num(fill.x2)}" y2="${num(fill.y2)}"><stop offset="0" stop-color="${fill.c0}"/><stop offset="1" stop-color="${fill.c1}"/></linearGradient>`);

	return `url(#${id})`;
};
const bases = [], shapes = [], outlines = [];
const shape = (d, points, margin) => `<path d="${d}" fill="${paint(fitFill(pixelsIn(points, margin)))}"/>`;

// a gear piece: the bevel is a lit band of two tones (6 px, then 10 more) on the edges that face the light, one band (13 px) on those that face away, a narrow one (8 px) between
for (const piece of PIECES) {
	const edges = edgesOf(piece.corners, piece.arcs);
	const widths = edges.map((e) => { const lit = dot(mul(e.nIn, -1), unit(LIGHT)); return lit > 0.35 ? [6, 16] : lit < -0.35 ? [13] : [8]; });
	const levels = [edges];

	for (let j = 0; j < Math.max(...widths.map((w) => w.length)); j++) {
		levels.push(inset(edges, widths.map((w) => w[Math.min(j, w.length - 1)])));
	}

	bases.push(`<path d="${closed(edges)}"/>`);
	edges.forEach((e, k) => widths[k].forEach((_, j) => shapes.push(shape(band(levels[j], levels[j + 1], k), bandPoints(levels[j], levels[j + 1], k), 1.4))));

	const face = levels[levels.length - 1];

	shapes.push(shape(closed(face), outlinePoints(face), 2.5));
	outlines.push(`<path d="${closed(inset(edges, edges.map(() => 0.5)))}"/>`);
}

// a crystal: its faces, each filled from the picture
for (const crystal of CRYSTALS) {
	const edges = edgesOf(crystal.corners, crystal.arcs);
	const corner = (i) => (i === 'J' ? crystal.junction : crystal.corners[i]);
	const arcEdge = edges.find((e) => e.arc);

	bases.push(`<path d="${closed(edges)}"/>`);

	for (const face of crystal.faces) {
		if (face.includes('arc')) { // J, the corner where the arc starts, the arc, back to J
			const [, from, , to] = face;
			const e = arcEdge;
			const start = corner(from) === e.a ? e.a : e.b;
			const points = [crystal.junction, corner(from), ...(start === e.a ? along(e, 16).slice(1) : along({ ...e, a: e.b, b: e.a, turn: -e.turn }, 16).slice(1)), corner(to)];

			shapes.push(shape('M' + pt(crystal.junction) + 'L' + pt(corner(from)) + arcTo(e, start) + pt(corner(to)) + 'Z', points, 1.2));
		} else {
			const points = face.map(corner);

			shapes.push(shape('M' + points.map(pt).join('L') + 'Z', points, 1.2));
		}
	}

	outlines.push(`<path d="${closed(inset(edges, edges.map(() => 0.5)))}"/>`);
}

// a ball: a rim, a disc shaded like a sphere (a radial gradient round the highlight, three stops fitted to the picture), a bright ring and the soft highlight at the upper left
for (const ball of BALLS) {
	const ring = ball.r * 0.812;
	const around = (from, to) => { const points = []; for (let y = Math.floor(ball.cy - ball.r); y <= Math.ceil(ball.cy + ball.r); y++) { for (let x = Math.floor(ball.cx - ball.r); x <= Math.ceil(ball.cx + ball.r); x++) { const d = Math.hypot(x + 0.5 - ball.cx, y + 0.5 - ball.cy); if (d >= from && d <= to) { points.push({ x: x + 0.5, y: y + 0.5, c: pixel(x, y) }); } } } return points; };
	const [cx, cy] = [num(ball.cx), num(ball.cy)];
	const lit = [ball.cx - 0.28 * ball.r, ball.cy - 0.41 * ball.r];
	const glow = (defs.length + 10).toString(36);
	const sphere = (defs.length + 11).toString(36);
	const reach = Math.hypot(...sub(lit, [ball.cx, ball.cy])) + ring; // from the highlight to the far side of the disc
	const stops = [[0, 0.14], [0.45, 0.55], [0.86, 1]].map(([from, to]) => { // the mean colour of the disc at these distances from the highlight
		const near = around(0, ring - 4).filter((p) => { const t = Math.hypot(p.x - lit[0], p.y - lit[1]) / reach; return t >= from && t <= to; });

		return hex([0, 1, 2].map((k) => near.reduce((s, p) => s + p.c[k], 0) / near.length));
	});

	defs.push(`<radialGradient id="${glow}" gradientUnits="userSpaceOnUse" cx="${num(lit[0])}" cy="${num(lit[1])}" r="${num(0.27 * ball.r)}"><stop offset="0" stop-color="#fff3a0" stop-opacity=".95"/><stop offset=".65" stop-color="#ffe45a" stop-opacity=".8"/><stop offset="1" stop-color="#ffd000" stop-opacity="0"/></radialGradient>`);
	defs.push(`<radialGradient id="${sphere}" gradientUnits="userSpaceOnUse" cx="${num(lit[0])}" cy="${num(lit[1])}" r="${num(reach)}"><stop offset="0" stop-color="${stops[0]}"/><stop offset=".5" stop-color="${stops[1]}"/><stop offset="1" stop-color="${stops[2]}"/></radialGradient>`);
	shapes.push(`<circle cx="${cx}" cy="${cy}" r="${num(ball.r)}" fill="${paint(fitFill(around(ring + 2.5, ball.r - 2)))}"/>`);
	shapes.push(`<circle cx="${cx}" cy="${cy}" r="${num(ring - 0.8)}" fill="url(#${sphere})"/>`);
	shapes.push(`<circle cx="${cx}" cy="${cy}" r="${num(ring)}" fill="none" stroke="#ffe83a" stroke-width="2"/>`);
	shapes.push(`<circle cx="${num(lit[0])}" cy="${num(lit[1])}" r="${num(0.27 * ball.r)}" fill="url(#${glow})"/>`);
	outlines.push(`<circle cx="${cx}" cy="${cy}" r="${num(ball.r - 0.5)}"/>`);
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><defs>${defs.join('')}</defs><g fill="${BASE}">${bases.join('')}</g>${shapes.join('')}<g fill="none" stroke="${OUTLINE}" stroke-opacity=".45">${outlines.join('')}</g></svg>\n`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, svg);
console.log('written', OUT, (Buffer.byteLength(svg) / 1024).toFixed(1) + ' KB,', shapes.length + bases.length + outlines.length, 'shapes,', defs.length, 'gradients');
