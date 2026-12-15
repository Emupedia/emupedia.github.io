// Draws the vector version of the 2025 Emupedia logo, the file that the page names as its image/svg+xml icon and that the README shows:
//   assets/images/logos/emupedia/emupedia-logo.svg
// The logo is a few crystals with straight edges, a gear cut into six pieces by circular arcs, and three balls, so the file is drawn like that and not traced: every piece is a list
// of corners (a line from one corner to the next, or a circular arc where the piece has a radius), the bevel of a piece is its outline moved inward edge by edge (a lit band
// along the edges that face the light, a darker one along the others), and the faces and bevels are filled with flat colours or with ramps of two stops, fitted to the colours
// of the picture (assets/images/logos/emupedia/emupeda-2025-logo-v2.png, 1024 px) under each shape. No Bezier curve, no stacked tones, no filter. (The first vector logo was
// VectorCraft's trace of the picture: 344 shapes, wobbling edges, rounded corners and steps in the shading.)
// The logo is symmetric about a vertical line, and the drawing is too: the left half is drawn below and the right half is its mirror image, to the corner. What is not
// mirrored is the "e": the logo is meant to be a spiky letter e, a gear with the crossbar of an e in its hollow, joined to the piece on the right, and under the bar, between
// it and the piece at the bottom right, the mouth of the letter. Those cuts are the picture's; the outlines of the four pieces they touch are still mirror images, only the
// cuts differ. The picture is not quite symmetric (its two halves differ by up to 8 px, its inner arcs lie on circles of five different radii, its seams are between 8 and 12 px
// wide), so the numbers below are the picture measured and then made regular:
//   - the corners of the outer teeth were measured on the picture (the outline of each piece fitted with straight lines and circles, every edge to within 0.2 px) and, where
//     the picture has the same corner on both sides, averaged with the mirror image of the other side;
//   - every inner arc of the gear lies on one circle (the hub, fitted to the ten ends of the five arcs the picture has: 3.6 px off on average);
//   - every seam is GAP wide, and the slanted ones lie at the same angle (the picture has 32.6 and 34 degrees);
//   - the three balls have one radius (the picture has 63.9 for the top one and 56.5 for the other two), and the crystals' arcs and the notch of the piece at the bottom right run
//     round their balls at one distance;
//   - an edge within 3 degrees of vertical or horizontal is exactly vertical or horizontal.
// The colours still come from the picture: each shape takes the colours that the picture has under it, and the ridges between the faces of a crystal (thin bright or dark lines in
// the picture, a bright one with a dark one beside it) are thin bands drawn along the ridges, coloured from the picture's own lines; where the ridges meet, the bands are mitred (cut along the
// line between two ridges) and do not lie over one another. The junctions of the crystals were found by tracing those lines (the highlights of the
// three ridges meet in one point to within 0.5 px); the picture's two lower crystals have their junctions 8 px off the mirror image of each other, the drawing has the mean.
// Run: node scripts/make-emuos-logo-svg.mjs [out.svg]   (without an argument the file in the repository is replaced)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPng } from './png-tools.mjs';

const emuos = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = path.join(emuos, 'assets/images/logos/emupedia/emupeda-2025-logo-v2.png');
const OUT = path.resolve(process.argv[2] || path.join(emuos, 'assets/images/logos/emupedia/emupedia-logo.svg'));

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

// ---- the design -----------------------------------------------------------------------------------------------------------------------------------------------------------------
const AXIS = 510; // the mirror line: x = 510 (the picture's two halves are 510 +- 1.5 apart)
const HUB = { c: [510, 567.5], r: 163.5 }; // the circle that every inner arc of the gear lies on, centred on the axis
const GAP = 10; // the width of every seam between two pieces
const SLANT = 33 * Math.PI / 180; // the slanted seams (two on the left, one on the right at the top) lie at 33 degrees to the horizontal
const BAR = { top: 510.8, bottom: 602.3, end: [[414.1, 510.8], [355.2, 584.9], [370.9, 602.3]] }; // the crossbar of the "e": its top and bottom edges, and the three corners of its free (left) end
const BALL_R = 58; // the radius of all three balls (the picture has 63.9 for the one on the axis and 56.5 for the two below)
const ROUND = 11; // how far the arc of a crystal runs round its ball

const mirror = (p) => [2 * AXIS - p[0], p[1]];
const flip = (arcs) => Object.fromEntries(Object.entries(arcs).map(([k, r]) => [k, -r])); // the other half turns the other way
const mirrored = (shape) => ({ ...shape, corners: shape.corners.map(mirror), arcs: flip(shape.arcs), ...(shape.junction ? { junction: mirror(shape.junction) } : {}) });
const line = (p, d) => ({ arc: false, p, d: unit(d) });
const hub = { arc: true, c: HUB.c, r: HUB.r };
const vertical = (x) => line([x, 0], [0, 1]);
const horizontal = (y) => line([0, y], [1, 0]);
const shifted = (l, k, n) => line(add(l.p, mul(n, k)), l.d); // the line moved by k along the unit normal n
const at = (l, x) => add(l.p, mul(l.d, (x - l.p[0]) / l.d[0])); // the point of a (not vertical) line that has this x
const snap = (p, c, r) => add(c, mul(unit(sub(p, c)), r)); // the point of the circle round c, of radius r, that lies in the direction of p
// pic: where the picture has the ball, for its colours; ring and shadow: where the bright ring and the dark line inside it lie, as fractions of the ball's radius (measured on the picture)
const ballLeft = { cx: 207.3, cy: 767, r: BALL_R, pic: { cx: 205.4, cy: 766.8, r: 56.6 }, ring: 0.86, shadow: 0.82 };
const ballRight = { ...ballLeft, cx: mirror([ballLeft.cx, 0])[0], pic: { cx: 810.9, cy: 767.1, r: 56.5 } };

// the two slanted seams on the left: between the top piece and the one at the side, and between that one and the bottom piece (the first is mirrored to the right). A seam is a centre line; the edge of each of
// its two pieces lies GAP / 2 to either side
const seamUpper = line([313.3, 454.8], [Math.cos(SLANT), Math.sin(SLANT)]); // down and to the right
const seamLower = line([305, 676.4], [Math.cos(SLANT), -Math.sin(SLANT)]); // up and to the right
const toLower = [-Math.sin(SLANT), Math.cos(SLANT)]; // from the upper seam towards the side piece, and ...
const toBottom = [Math.sin(SLANT), Math.cos(SLANT)]; // ... from the lower seam towards the bottom piece (both point downward)
const topEdge = shifted(seamUpper, -GAP / 2, toLower); // the top piece's edge of the upper seam
const sideTop = shifted(seamUpper, GAP / 2, toLower); // the side piece's
const sideBottom = shifted(seamLower, -GAP / 2, toBottom);
const bottomEdge = shifted(seamLower, GAP / 2, toBottom);
const seamX = AXIS - GAP / 2; // the vertical seams between the pieces on either side of the axis (top and bottom) have their left edge here

const TOP = {
	corners: [at(topEdge, 270), meet(topEdge, hub, [369, 485]), meet(vertical(seamX), hub, [seamX, 404]), [seamX, 304.8], [447.6, 279.8], [424.3, 314.4], [369.8, 333.5], [270, 305]],
	arcs: { 2: HUB.r }
};
const side = (() => {
	const tip = [158.1, 526.1];
	const tooth = [212.8, 698.9];

	return {
		corners: [tip, [230.2, 604.5], [241.5, 647.6], tooth, meet(line(tooth, [35.8, 14.3]), sideBottom, [246, 711]), meet(sideBottom, hub, [360, 633]), meet(sideTop, hub, [364, 493]), meet(sideTop, line(tip, [113.9, -91.7]), [272, 434])],
		arcs: { 6: HUB.r }
	};
})();
const BOTTOM = {
	corners: [at(bottomEdge, 256.6), [275.4, 788.2], [334, 773.4], [374.8, 805.5], [411.1, 908], [seamX, 831.6], meet(vertical(seamX), hub, [seamX, 731]), meet(bottomEdge, hub, [364, 642])],
	arcs: { 1: 185, 7: HUB.r }
};
// The "e". Its bar is the one thing that is not mirrored, and the cuts on the right are the picture's, not the slanted seam of the left (without them the logo is a gear with a bar,
// no longer a spiky letter): the piece at the right side has the outline of the mirror image of the one on the left but ends in the bar, whose flat bottom edge runs on across the
// hollow of the gear; below it a gap, the mouth of the "e", separates it from the piece at the bottom right, which has a flat top and carries the tooth and the notch round the
// ball that on the left belong to the side piece and the bottom piece. The outline of both is the mirror image of the left, all but the notch (one arc round the ball).
const sideRight = (() => {
	const m = mirrored(side).corners;

	return {
		corners: [m[0], meet(line(m[0], sub(m[1], m[0])), horizontal(BAR.bottom), [792, BAR.bottom]), BAR.end[2], BAR.end[1], BAR.end[0], meet(line(mirror(sideTop.p), [-sideTop.d[0], sideTop.d[1]]), horizontal(BAR.top), [628, BAR.top]), m[7]],
		arcs: {}
	};
})();
const MOUTH = BAR.bottom + GAP; // the top of the piece at the bottom right
const bottomRight = (() => {
	const m = mirrored(side).corners;
	const b = mirrored(BOTTOM).corners;
	const notch = ballRight.r + ROUND; // the notch runs round the ball at the distance the crystals do
	const round = (p) => snap(p, [ballRight.cx, ballRight.cy], notch);

	return {
		corners: [meet(line(m[1], sub(m[2], m[1])), horizontal(MOUTH), [788, MOUTH]), m[2], round(m[3]), round(b[1]), b[2], b[3], b[4], b[5], b[6], meet(horizontal(MOUTH), hub, [667, MOUTH])],
		arcs: { 3: -notch, 9: -HUB.r }
	};
})();
const PIECES = [TOP, mirrored(TOP), side, sideRight, BOTTOM, bottomRight];

// a crystal is a polygon cut into faces that meet at one corner (the junction); the face list names corners by index, 'arc' is the face that has the arc of the outline
const FACES = { spike: [[0, 1, 'J'], [0, 'J', 3], ['J', 1, 2], ['J', 2, 3]], hook: [[2, 0, 'J'], [2, 'J', 1], ['J', 1, 'arc', 0]] };
const hookCorner = (p) => snap(p, [ballLeft.cx, ballLeft.cy], ballLeft.r + ROUND); // on the circle round the ball
const HOOK = { corners: [hookCorner([140.3, 763.8]), hookCorner([197.6, 835]), [44, 892.8]], arcs: { 1: -(ballLeft.r + ROUND) }, junction: [130.8, 826.9], faces: FACES.hook };
const CRYSTALS = [
	{ corners: [[AXIS, 13.4], [AXIS - 54.3, 171.5], [AXIS, 146.6], [AXIS + 54.3, 171.5]], arcs: {}, junction: [AXIS, 129.5], faces: FACES.spike },
	HOOK,
	mirrored(HOOK)
];
const BALLS = [{ cx: AXIS, cy: 227.2, r: BALL_R, pic: { cx: 511.2, cy: 227.2, r: 63.9 }, ring: 0.823, shadow: 0.788 }, ballLeft, ballRight]; // the top ball is bigger in the picture (63.9 px against 56.6) and its ring lies further out in the ball's radius


// ---- colour: what the picture has under a shape ---------------------------------------------------------------------------------------------------------------------------
const picture = readPng(SOURCE);
const pixel = (x, y) => {
	const i = (Math.min(picture.height - 1, Math.max(0, Math.round(y))) * picture.width + Math.min(picture.width - 1, Math.max(0, Math.round(x)))) * 4;
	const a = picture.pixels[i + 3] / 255;

	return [0, 1, 2].map((k) => picture.pixels[i + k] * a + 255 * (1 - a)); // over white
};
const solid = (x, y) => picture.pixels[(Math.min(picture.height - 1, Math.max(0, Math.round(y))) * picture.width + Math.min(picture.width - 1, Math.max(0, Math.round(x)))) * 4 + 3] >= 248; // not on the soft edge of the picture, where the colour under a half-clear pixel is not the colour of the face
const hex = (c) => '#' + c.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
const inside = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) { c = !c; } } return c; };
const toBorder = (poly, x, y) => { let m = Infinity; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1e-9))); m = Math.min(m, Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy)); } return m; };
// the pixels inside a polygon, at least `margin` px from its border (the outline and the seams of the picture are not part of a face)
const pixelsIn = (poly, margin) => {
	const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
	let points = [];

	// a thin band that the drawing has moved off the picture's own (a seam that was made regular) may have no solid pixels away from its border: first without the margin,
	// and last of all with any pixel (a clear pixel of the picture reads as white, which on a dark page shows as a pale line along the seam, so that is the last resort)
	for (let pass = 0; pass < 3 && points.length < 6; pass++) {
		points = [];

		for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
			for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
				if (inside(poly, x + 0.5, y + 0.5) && (pass === 2 || (solid(x, y) && (pass === 1 || toBorder(poly, x + 0.5, y + 0.5) >= margin)))) {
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

	defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${num(fill.x1)}" y1="${num(fill.y1)}" x2="${num(fill.x2)}" y2="${num(fill.y2)}"><stop offset="0" stop-color="${fill.c0}"/><stop offset="1" stop-color="${fill.c1}"${fill.o1 === undefined ? '' : ` stop-opacity="${fill.o1}"`}/></linearGradient>`);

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

// The ridge between two faces of a crystal is a pair of thin lines in the picture: a bright yellow one on the side that faces the light and, right beside it (1 to 4 px), a dark red
// one, its shadow. The faces (fitted away from their borders) have neither. At a point of the ridge the bright line is the pixel across it, up to 6 px either side (the drawing
// has moved the junction a little), that is lightest against the pixels 3 px away on both sides, and the shadow is the darkest pixel within 4 px of it, on whichever side it
// lies in the picture (where nothing is lighter by 20 of 255 the darkest line is the ridge, with no shadow). Along the ridge each line has two colours, the mean near the junction and
// the mean near the corner, and fades out towards the corner (a ridge runs out into its tip).
const ridgeLines = (from, to) => {
	const delta = sub(to, from);
	const d = unit(delta);
	const n = [-d[1], d[0]];
	const light = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
	const across = (t) => {
		const middle = add(from, mul(delta, t));
		const sample = (k) => pixel(middle[0] + n[0] * k - 0.5, middle[1] + n[1] * k - 0.5);
		const stands = (k) => { const c = sample(k); return { k, c, off: light(c) - (light(sample(k - 3)) + light(sample(k + 3))) / 2 }; }; // a line is lighter (or darker) than its surroundings; the border of two faces is not, it lies between them
		let bright = null;

		for (let k = -6; k <= 6; k += 0.5) {
			const found = stands(k);

			if (!bright || found.off > bright.off) { bright = found; }
		}

		if (bright.off < 20) {
			let dark = null;

			for (let k = -6; k <= 6; k += 0.5) {
				const found = stands(k);

				if (!dark || found.off < dark.off) { dark = found; }
			}

			return { line: dark.c, shadow: null };
		}

		const faces = (light(sample(bright.k - 6)) + light(sample(bright.k + 6))) / 2;
		let shadow = null;

		for (let k = bright.k - 4; k <= bright.k + 4; k += 0.5) { // the darkest pixel beside the highlight, clearly darker than the faces further out
			const c = sample(k);

			if (Math.abs(k - bright.k) >= 1.5 && (!shadow || light(c) < shadow.l)) { shadow = { k, c, l: light(c) }; }
		}

		return { line: bright.c, shadow: shadow.l <= faces - 25 ? { c: shadow.c, shift: shadow.k - bright.k } : null };
	};
	const along = (first, last) => {
		const found = [];

		for (let t = first; t <= last + 1e-9; t += 0.04) { found.push(across(t)); }

		return { lines: found.map((r) => r.line), shadows: found.filter((r) => r.shadow).map((r) => r.shadow), count: found.length };
	};
	const mean = (list) => [0, 1, 2].map((i) => list.reduce((sum, c) => sum + c[i], 0) / list.length);
	const [first, last] = [along(0.12, 0.4), along(0.6, 0.88)];
	const a = add(from, mul(delta, 0.3));
	const ramp = (c0, c1, o1) => ({ x1: a[0], y1: a[1], x2: to[0], y2: to[1], c0: hex(c0), c1: hex(c1), o1 }); // fading out towards the corner
	const shifts = [...first.shadows, ...last.shadows].map((r) => r.shift).sort((x, y) => x - y);
	const side = Math.sign(shifts[Math.floor(shifts.length / 2)] || 0); // the shadow lies on one side of the highlight: the side most of the samples found it on
	const [near, far] = [first.shadows, last.shadows].map((list) => list.filter((r) => Math.sign(r.shift) === side));
	const kept = [...near, ...far];

	return {
		light: ramp(mean(first.lines), mean(last.lines), 0.2),
		shadow: side && kept.length >= 0.6 * (first.count + last.count) && near.length && far.length
			? { fill: ramp(mean(near.map((r) => r.c)), mean(far.map((r) => r.c)), 0), offset: Math.sign(side) * Math.min(Math.abs(kept.reduce((sum, r) => sum + r.shift, 0) / kept.length), (RIDGE + SHADOW) / 2) }
			: null
	};
};
const RIDGE = 2; // the width of a ridge line, about that of the bright line in the picture
const SHADOW = 1.6; // and of the dark line beside it, which lies against it (the offset is at most half of both widths)

// a crystal: its faces, each filled from the picture, and its ridges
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

	// the ridges, the lines where two faces meet: from the junction to every corner, a little short of it (the outline closes the tip). Each is a thin quadrilateral, not a stroked line: at
	// the junction the ridges meet, and strokes with square ends would stick out over one another (a corner of one line over the next ridge, the shadow of one past the junction); here
	// the start of each band lies on the bisector between its ridge and the next one on that side, so the bands meet in mitres, as the lines of the picture do.
	const rays = crystal.corners.map((c) => unit(sub(c, crystal.junction)));

	for (const to of crystal.corners) {
		const ridge = ridgeLines(crystal.junction, to);
		const d = unit(sub(to, crystal.junction));
		const n = [-d[1], d[0]];
		const turns = rays.map((r) => Math.atan2(d[0] * r[1] - d[1] * r[0], d[0] * r[0] + d[1] * r[1])).filter((a) => Math.abs(a) > 1e-6); // the angles to the other ridges: positive on the side of n
		const half = [Math.min(...turns.filter((a) => a > 0)), Math.min(...turns.filter((a) => a < 0).map(Math.abs))].map((a) => a / 2); // half the angle to the next ridge on the n side and on the other side
		const band = (fill, lo, hi, reach) => { // the stretch of the ridge between the distances lo and hi from its axis (n side positive), up to reach of the way to the corner
			const start = (w) => add(add(crystal.junction, mul(d, Math.abs(w) / Math.tan(half[w > 0 ? 0 : 1]))), mul(n, w));
			const end = (w) => add(add(crystal.junction, mul(sub(to, crystal.junction), reach)), mul(n, w));
			const points = lo < 0 && hi > 0 ? [start(lo), crystal.junction, start(hi), end(hi), end(lo)] : [start(lo), start(hi), end(hi), end(lo)];

			return `<path d="M${points.map(pt).join('L')}Z" fill="${paint(fill)}"/>`;
		};

		if (ridge.shadow) { shapes.push(band(ridge.shadow.fill, ridge.shadow.offset - SHADOW / 2, ridge.shadow.offset + SHADOW / 2, 0.88)); } // the shadow under the highlight, a little shorter (the offset band would reach out of the tip)

		shapes.push(band(ridge.light, -RIDGE / 2, RIDGE / 2, 0.94));
	}

	outlines.push(`<path d="${closed(inset(edges, edges.map(() => 0.5)))}"/>`);
}

// a ball: a rim, a disc shaded like a sphere (a radial gradient round the highlight, three stops fitted to the picture), a bright ring with a dark one against its inner edge (the
// ring's shadow) and the soft highlight at the upper left. Measured on the picture every 15 degrees, on the two lower balls the ring's brightest line lies at 0.860 of the ball's
// radius (48.7 of 56.6 px) and the dark line at 0.820 (46.4 px), 2.3 px inside it; on the top ball, which is bigger, at 0.823 and 0.788 (52.6 and 50.3 of 63.9 px). The dark line is a shade
// darker than the disc on the lit side and much darker (a red orange) on the other. (The drawing had the ring at 0.812 on all three before: where the top ball's dark line is.)
const RING_SHADOW = 1.4; // the width of the ring's shadow; the ring itself is 2 wide
for (const ball of BALLS) {
	const ring = ball.r * ball.ring;
	const around = (from, to) => { const points = []; for (let y = Math.floor(ball.cy - ball.r); y <= Math.ceil(ball.cy + ball.r); y++) { for (let x = Math.floor(ball.cx - ball.r); x <= Math.ceil(ball.cx + ball.r); x++) { const d = Math.hypot(x + 0.5 - ball.cx, y + 0.5 - ball.cy); if (d >= from && d <= to) { points.push({ x: x + 0.5, y: y + 0.5, c: pixel(ball.pic.cx + (x + 0.5 - ball.cx) * ball.pic.r / ball.r - 0.5, ball.pic.cy + (y + 0.5 - ball.cy) * ball.pic.r / ball.r - 0.5) }); } } } return points; };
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
	shapes.push(`<circle cx="${cx}" cy="${cy}" r="${num(ball.r * ball.shadow)}" fill="none" stroke="${paint(fitFill(around(ball.r * ball.shadow - 0.5, ball.r * ball.shadow + 0.5)))}" stroke-width="${RING_SHADOW}"/>`); // the colour of the dark line in the picture, a ramp from the lit side to the other
	shapes.push(`<circle cx="${cx}" cy="${cy}" r="${num(ring)}" fill="none" stroke="${paint(fitFill(around(ring - 0.7, ring + 0.7)))}" stroke-width="2"/>`); // pale yellow on the lit side, orange on the other, as in the picture
	shapes.push(`<circle cx="${num(lit[0])}" cy="${num(lit[1])}" r="${num(0.27 * ball.r)}" fill="url(#${glow})"/>`);
	outlines.push(`<circle cx="${cx}" cy="${cy}" r="${num(ball.r - 0.5)}"/>`);
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><defs>${defs.join('')}</defs><g fill="${BASE}">${bases.join('')}</g>${shapes.join('')}<g fill="none" stroke="${OUTLINE}" stroke-opacity=".45">${outlines.join('')}</g></svg>\n`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, svg);
console.log('written', OUT, (Buffer.byteLength(svg) / 1024).toFixed(1) + ' KB,', shapes.length + bases.length + outlines.length, 'shapes,', defs.length, 'gradients');
