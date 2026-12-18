// Draws the vector versions of the 2025 Emupedia logo: v0 (no flag), the drawing of the picture, and v2 to v5 (see below), in
//   assets/images/logos/emupedia/new/emupedia-logo-v<n>.svg
// The version that was chosen (v2) is copied to assets/images/logos/emupedia/emupedia-logo.svg, the file that the page names as its image/svg+xml icon and that the README shows.
// The logo is a few crystals with straight edges, a gear cut into six pieces by circular arcs, and three balls, so the file is drawn like that and not traced: every piece is a list
// of corners (a line from one corner to the next, or a circular arc where the piece has a radius), the bevel of a piece is its outline moved inward edge by edge (the stripes of
// each edge measured across it in the picture: see bevelStripes), and the faces and bevels are filled with flat colours or with ramps of two stops, fitted to the colours
// of the picture (assets/images/logos/emupedia/old-2025/emupeda-2025-logo-v2.png, 1024 px) under each shape. No Bezier curve, no stacked tones, no filter. (The first vector logo was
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
//     round their balls at one distance; the top crystal ends in an arc like the two hooks (the picture has a notch of two straight edges there);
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
const SOURCE = path.join(emuos, 'assets/images/logos/emupedia/old-2025/emupeda-2025-logo-v2.png');
// `--v2` draws emupedia-logo-v2.svg instead: the same logo with some features of the old one (emupedia-logo-old.png), see V2 below. A path as an argument is where the file is written.
// `--v3` is v2 with the sides of the top pieces as long as those of the pieces at the side (the tooth is raised), the other way round to v2, where the sides have the one length of the old logo.
// `--v4` is v3 with the outline of the piece at the side redrawn as marked in green on a picture of the logo: a tip, a notch and a straight side down to the ball (see `ZIG`).
const V5 = process.argv.includes('--v5'); // `--v5` is v2 on the geometry of the old logo, emupedia-logo-old.svg: see V5 below
const V4 = process.argv.includes('--v4');
const V3 = process.argv.includes('--v3') || V4;
const V2 = process.argv.includes('--v2') || V3 || V5;
const MODE = V5 ? 'equal' : V4 ? 'zig' : (V3 ? 'tall' : (V2 ? 'equal' : null));
const RAISED = MODE === 'tall' || MODE === 'zig'; // (the teeth of the top pieces are not the drawing's)
const OUT = path.resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) || path.join(emuos, 'assets/images/logos/emupedia/new', V5 ? 'emupedia-logo-v5.svg' : V4 ? 'emupedia-logo-v4.svg' : (V3 ? 'emupedia-logo-v3.svg' : (V2 ? 'emupedia-logo-v2.svg' : 'emupedia-logo-v0.svg'))));
// (the versions are in logos/emupedia/new, the 2025 picture in old-2025 and the old logo in old; logos/emupedia/emupedia-logo.svg is the version that was chosen, a copy of one of them)

const LIGHT = [-0.5, -0.87]; // unit vector to the light: up and to the left
const BASE = '#ee8300'; // under the bevel, so that no seam between two facets lets the page through
const BLEND_MAX = 36; // the ends of two bands that lie against each other at a corner are moved towards one another when they are 4 to this many of 255 apart
const PIN_FLAT = 8; // a stripe of one colour becomes a ramp where its end is more than this far (of 255) from the picture at the corner (a ramp is a gradient more in the file)
const PIN_FAR = 40; // the farthest (of 255) the picture's colour at a corner may be from the stripe's end for the end to be pinned to it
const PIN_MIN = 6; // a ramp has its end colour set where it is this far or more from the picture at the corner
const PLATEAU = 10; // the face is one colour to this many of 255 over the last stretch of the profile ...
const PLATEAU_RUN = 5; // ... of this many px or more
const HL_DEV = 9; // a pixel at the foot of the bevel that is this far (of 255) from the mean of its stripe gets a stripe of its own
const HL_MAX = 2; // ... twice along an edge at most
const HL_BOOST = 0.6; // and is pushed that much further from its neighbours (a line of 1 px is blurred when it is drawn)
const PROFILE_GAIN = 0.7; // how much a line in a measured profile (a pixel above or below both its neighbours) is pushed away from their mean
const OUTLINE = '#b85600'; // the thin dark line along the outside of every shape

// ---- geometry -------------------------------------------------------------------------------------------------------------------------------------------------------------------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, s) => [a[0] * s, a[1] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const unit = (a) => mul(a, 1 / Math.hypot(a[0], a[1]));
const area = (v) => v.reduce((sum, p, i) => { const q = v[(i + 1) % v.length]; return sum + (p[0] * q[1] - q[0] * p[1]); }, 0) / 2;
// (a coordinate is to 0.01 px: at 0.1 the ends of two stripes that lie on one corner line were rounded apart, 0.07 px at the most, and left a wedge between them with the stripe under it
// showing in a speck at the corner of the bottom right piece, 12 px across at 300 times the size, and steps in the lines where they meet: 5 percent more in the file)
const num = (x) => String(Math.round(x * 100) / 100).replace(/^-0$/, '0');
const pt = (p) => num(p[0]) + ' ' + num(p[1]);
const num1 = (x) => String(Math.round(x * 10) / 10).replace(/^-0$/, '0'); // (the ends of a gradient: a tenth of a pixel is plenty, and a gradient is 203 of them)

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

			if (half > r + 1e-6) { throw new Error(`an arc of radius ${r} cannot join ${a.map((v) => v.toFixed(2))} and ${b.map((v) => v.toFixed(2))}, ${(2 * half).toFixed(2)} apart`); }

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
// (an edge with a `taper` is moved by a different fraction of the distance at each end: its bevel is not as wide along all of it, so the line it makes is not parallel to the edge; `fixed`
// of the distance, the thin lines at the foot of the bevel, is not scaled, they are as thick at the narrow end as at the wide one)
const offsetOf = (e, distance, tapered = true, fixed = 0) => {
	if (e.arc) { return { arc: true, c: e.c, r: e.r + e.away * distance }; }

	if (tapered && e.taper) {
		const [p, q] = [add(e.a, mul(e.nIn, (distance - fixed) * e.taper[0] + fixed)), add(e.b, mul(e.nIn, (distance - fixed) * e.taper[1] + fixed))];

		return { arc: false, p, d: unit(sub(q, p)) };
	}

	return { arc: false, p: add(e.a, mul(e.nIn, distance)), d: e.d };
};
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
const inset = (edges, distances, tapered = true, fixed = []) => {
	const n = edges.length;
	const offsets = edges.map((e, k) => offsetOf(e, distances[k], tapered, fixed[k] || 0));
	const corners = edges.map((e, k) => {
		const next = (k + 1) % n;
		const hint = add(e.b, mul(unit(add(e.nIn, edges[next].nIn)), (distances[k] + distances[next]) / 2));

		return meet(offsets[k], offsets[next], hint);
	});

	return edges.map((e, k) => {
		const moved = { ...e, a: corners[(k + n - 1) % n], b: corners[k] };

		if (!e.arc && tapered && e.taper && Math.hypot(...sub(moved.b, moved.a)) > 1e-6) { moved.d = unit(sub(moved.b, moved.a)); }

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
const BAR = { top: 510.8, bottom: 603, end: [[414.1, 510.8], [355.2, 584.9], [371.5, 603]] }; // the crossbar of the "e": its top and bottom edges, and the three corners of its free (left) end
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
const ballTop = { cx: AXIS, cy: 227.2, r: BALL_R, pic: { cx: 511.2, cy: 227.2, r: 63.9 }, ring: 0.823, shadow: 0.788 }; // the top ball is bigger in the picture (63.9 px against 56.6) and its ring lies further out in the ball's radius
// the circle round a ball that the pieces and crystals next to it follow, ROUND from its edge: every ball sits in a round hollow
const hollow = (ball) => ({ arc: true, c: [ball.cx, ball.cy], r: ball.r + ROUND });

// the two slanted seams on the left: between the top piece and the one at the side, and between that one and the bottom piece (the first is mirrored to the right). A seam is a centre line; the edge of each of
// its two pieces lies GAP / 2 to either side
// (emupedia-logo-v2.svg: "the splits pass virtually in the center of the circles ... they need to split symmetrically in 2 halves": in the old logo every slanted seam is a radius of the hub, a line
// through its centre, and the two at the bottom run on through the centres of the balls to the tips of the crystals: the line from the centre of the hub through the centre of the ball is
// 33.4 degrees to the horizontal, and the four seams are that line and its mirror images in the horizontal line through the centre and in the axis; the old logo's are at 30)
const SEAM_ANGLE = V2 ? Math.atan2(ballLeft.cy - HUB.c[1], HUB.c[0] - ballLeft.cx) : SLANT;
// the four edges that a pair of seams makes, from the two centre lines and the angle of the seams to the horizontal
const seamsOf = (upper, lower, angle) => {
	const toLower = [-Math.sin(angle), Math.cos(angle)]; // from the upper seam towards the side piece, and ...
	const toBottom = [Math.sin(angle), Math.cos(angle)]; // ... from the lower seam towards the bottom piece (both point downward)

	return {
		topEdge: shifted(upper, -GAP / 2, toLower), // the top piece's edge of the upper seam
		sideTop: shifted(upper, GAP / 2, toLower), // the side piece's
		sideBottom: shifted(lower, -GAP / 2, toBottom),
		bottomEdge: shifted(lower, GAP / 2, toBottom)
	};
};
const OLD_SEAMS = seamsOf(line([313.3, 454.8], [Math.cos(SLANT), Math.sin(SLANT)]), line([305, 676.4], [Math.cos(SLANT), -Math.sin(SLANT)]), SLANT); // down and to the right, up and to the right
const NEW_SEAMS = seamsOf(line(HUB.c, [Math.cos(SEAM_ANGLE), Math.sin(SEAM_ANGLE)]), line(HUB.c, [Math.cos(SEAM_ANGLE), -Math.sin(SEAM_ANGLE)]), SEAM_ANGLE);
const { sideTop } = V2 ? NEW_SEAMS : OLD_SEAMS;
const seamX = AXIS - GAP / 2; // the vertical seams between the pieces on either side of the axis (top and bottom) have their left edge here

// emupedia-logo-v4.svg (`--v4`): "from v3 create v4 but with green changes", the reply to a picture of the logo with the new outline of the piece at the side drawn on it in green, on both sides: from
// the seam, where the vertical side of the top piece ends, a straight side down and out to a tip, a straight side back in to a notch, and one down and out again to the tooth at the ball. On the left
// that is the whole outline of the piece; on the right the second side goes down to the bottom edge of the bar, where the bar ends and the arm begins. The marks were measured on the picture (its scale
// is that of the logo: the tips of the "e" 703.8 px apart, 467 on the picture) and are these corners; the right tip is the mirror image of the left one, the two were drawn 8 and 13 px apart
// and the logo is symmetric.
const ZIG = { tip: [211.2, 494], notchCorner: [283.9, 578.2], barEnd: [778.7, BAR.bottom] };

// the top piece, the piece at the side and the bottom piece on the left, for the seams that are given
// (`mode`: null, the drawing; 'equal', emupedia-logo-v2.svg, "the sides marked by red lines should be same size" and "this had almost perfect symmetry for the sides, try to re-create it for v2 but
// keep the v1 aesthetic": the old logo has the vertical side of the top piece, from the top of its tooth to the seam, and the two sides of the tip of the piece at the side one length (117, 116
// and 115 px of its 1200), the upper one ending in a bend and a short steep side up to the seam; so the outline of the piece at the side has a corner more, the bend, and the tip, kept where the
// drawing has it, has two sides of the length of the vertical side, at the angles of the old logo (30 degrees up, 50 down); 'tall', emupedia-logo-v3.svg, the other way to the same end: the tooth
// of the top piece is raised until the line of its vertical side and the line of the slanted side of the piece at the side, which is not changed, are one length from their ends to the point
// where they cross, in the seam (the first try raised it until the visible sides were one length, 162 px: "too pointy ... they should follow red lines", the reply, with the red lines on
// both sides to their crossing; 12 px above the tooth of the drawing now); 'zig', emupedia-logo-v4.svg, v3 with the outline of the piece at the side redrawn as marked in green, see `ZIG`)
const piecesOn = ({ topEdge, sideTop, sideBottom, bottomEdge }, mode = null) => {
	const sideLength = at(topEdge, 270)[1] - 305; // (the vertical side of the top piece)
	const tipLine = line([158.1, 526.1], [113.9, -91.7]);
	const crossing = meet(vertical(270), tipLine, [270, 436]); // (the vertical outer side of the top piece and the slanted outer side of the piece at the side, as lines, cross here, in the seam)
	const toothTop = crossing[1] - Math.hypot(...sub(crossing, [158.1, 526.1])); // (the tooth that has both lines to their crossing one length)
	const TOP = {
		corners: [at(topEdge, 270), meet(topEdge, hub, [369, 485]), meet(vertical(seamX), hub, [seamX, 404]), meet(vertical(seamX), hollow(ballTop), [seamX, 300]), snap([447.6, 279.8], [ballTop.cx, ballTop.cy], hollow(ballTop).r), [424.3, 314.4], [369.8, 333.5], [270, mode === 'tall' || mode === 'zig' ? toothTop : 305]],
		arcs: { 2: HUB.r, 4: hollow(ballTop).r }
	};
	const tooth = snap([212.8, 698.9], [ballLeft.cx, ballLeft.cy], hollow(ballLeft).r);
	const [notch, foot] = [meet(sideBottom, hollow(ballLeft), [246, 711]), meet(sideBottom, hub, [360, 633])];
	const [seamHub, tip] = [meet(sideTop, hub, [364, 493]), [158.1, 526.1]];
	let side;

	if (mode === 'equal') {
		const degrees = (d) => d * Math.PI / 180;
		const bend = add(tip, mul([Math.cos(degrees(29.8)), -Math.sin(degrees(29.8))], sideLength));
		const lowerCorner = [tip[0] + Math.sqrt(sideLength ** 2 - (BAR.bottom - tip[1]) ** 2), BAR.bottom]; // (the lower side ends on the line of the bottom edge of the bar, where it ends on the right: the same length on both sides, at 51.5 degrees where the old logo has 49.6)
		const seamCorner = meet(sideTop, line(bend, [0.479, -0.878]), [276, 419]); // (the short steep side runs up from the bend at the angle that the old logo has it, 61 degrees)

		side = { corners: [tip, lowerCorner, [241.5, 647.6], tooth, notch, foot, seamHub, seamCorner, bend], arcs: { 4: hollow(ballLeft).r, 6: HUB.r }, names: ['tip', 'lower', 'waist', 'tooth', 'notch', 'foot', 'hubLeft', 'seamLeft', 'bendLeft'] };
	} else if (mode === 'zig') {
		side = { corners: [ZIG.tip, ZIG.notchCorner, tooth, notch, foot, seamHub, meet(sideTop, vertical(270), [270, 415])], arcs: { 3: hollow(ballLeft).r, 5: HUB.r }, names: ['tip', 'notchCorner', 'tooth', 'notch', 'foot', 'hubLeft', 'seamLeft'], barEnd: ZIG.barEnd };
	} else {
		side = { corners: [tip, [230.2, 604.5], [241.5, 647.6], tooth, notch, foot, seamHub, meet(sideTop, tipLine, [272, 434])], arcs: { 4: hollow(ballLeft).r, 6: HUB.r }, names: ['tip', 'lower', 'waist', 'tooth', 'notch', 'foot', 'hubLeft', 'seamLeft'] };
	}

	const BOTTOM = {
		corners: [meet(bottomEdge, hollow(ballLeft), [256.6, 713.8]), snap([275.4, 788.2], [ballLeft.cx, ballLeft.cy], hollow(ballLeft).r), [334, 773.4], [374.8, 805.5], [411.1, 908], [seamX, 831.6], meet(vertical(seamX), hub, [seamX, 731]), meet(bottomEdge, hub, [364, 642])],
		arcs: { 1: hollow(ballLeft).r, 7: HUB.r }
	};

	return { TOP, side, BOTTOM };
};
const { TOP, side, BOTTOM } = V2 ? piecesOn(NEW_SEAMS, MODE) : piecesOn(OLD_SEAMS);
// (emupedia-logo-v2.svg: the seams moved, and the picture has them where they were: the bevel of the edges that run along a seam is measured on the old edges, `standIns` of the pieces below)
const OLD = V2 ? piecesOn(OLD_SEAMS) : null;
// The "e". Its bar is the one thing that is not mirrored, and the cuts on the right are the picture's, not the slanted seam of the left (without them the logo is a gear with a bar,
// no longer a spiky letter): the piece at the right side has the outline of the mirror image of the one on the left but ends in the bar, whose flat bottom edge runs on across the
// hollow of the gear; below it a gap, the mouth of the "e", separates it from the piece at the bottom right, which has a flat top and carries the tooth and the notch round the
// ball that on the left belong to the side piece and the bottom piece. The outline of both is the mirror image of the left, all but the notch (one arc round the ball).
const sideRight = (() => {
	const m = mirrored(MODE === 'zig' ? OLD.side : side).corners; // (the picture's piece, for the stand-ins, where the piece at the side has another outline)

	return {
		corners: [m[0], meet(line(m[0], sub(m[1], m[0])), horizontal(BAR.bottom), [792, BAR.bottom]), BAR.end[2], BAR.end[1], BAR.end[0], meet(line(mirror(sideTop.p), [-sideTop.d[0], sideTop.d[1]]), horizontal(BAR.top), [628, BAR.top]), m[7]],
		arcs: {}
	};
})();
// emupedia-logo-v2.svg (`--v2`): the 2025 logo with some features of the old logo, the picture emupedia-logo-old.png, marked by the user one at a time ("let's create emupedia-logo-v2.svg that starts
// as a basis from emupedia-logo.svg and has some features of the old one"):
//   - the bar of the "e" is joined to the piece at the side: in the old logo the bar runs on into the piece at the left with no seam between them ("connect"), so the two pieces and the
//     bar are one shape (`eShape`), the bar ending where it meets the hub, and the face and the bevel go on across the joint;
//   - the mouth of the "e", the gap between the bar and the piece at the bottom right, is wider ("increase gap"): the old logo has 38 px of 1200 between the two faces, 16 of them clear
//     between the outlines, where the new one has the seam of 10 px (GAP) like every other. The bottom edge of the bar and the top of the piece below are MOUTH_GAP apart.
const MOUTH_GAP = V2 ? 24 : GAP;
// (the piece at the bottom right with its top at `mouth`, and the piece at the side that it is the mirror image of the lower part of: the old one, for the stand-ins)
const bottomRightAt = (mouth, from = side) => {
	const m = mirrored(from).corners;
	const b = mirrored(BOTTOM).corners;
	const notch = ballRight.r + ROUND; // the notch runs round the ball at the distance the crystals do
	const round = (p) => snap(p, [ballRight.cx, ballRight.cy], notch);

	return {
		corners: [meet(line(m[1], sub(m[2], m[1])), horizontal(mouth), [788, mouth]), m[2], round(m[3]), round(b[1]), b[2], b[3], b[4], b[5], b[6], meet(horizontal(mouth), hub, [667, mouth])],
		arcs: { 3: -notch, 9: -HUB.r }
	};
};
const MOUTH = BAR.bottom + MOUTH_GAP; // the top of the piece at the bottom right
const bottomRight = bottomRightAt(MOUTH);
// The side piece, the bar and the piece at the right side as one shape: its outline goes round the side piece as before as far as the hub, up the hub to where the bottom edge of the bar
// meets it, along the bar, round the piece at the right side, back along the top edge of the bar to the hub and up the hub to the seam. The bevel of every edge that is the old one longer or
// shorter is measured on the old edge (`standIns`: the picture has the bevel of the bar, and of the hub, only where they were drawn), the bar's edges in the direction that the outline now
// runs along them.
const eShape = (() => {
	const [s, m] = [side.corners, mirrored(side).corners];
	const names = side.names;
	const [bend, zig] = [names.includes('bendLeft'), names.includes('notchCorner')]; // (the piece at the side has a bend in its outline, between the seam and its tip; or the zigzag of emupedia-logo-v4.svg)
	const corner = (list, name) => list[names.indexOf(name)];
	const [barTop, barBottom] = [horizontal(BAR.top), horizontal(BAR.bottom)];
	const [lower, upper] = [meet(barBottom, hub, [350, BAR.bottom]), meet(barTop, hub, [357, BAR.top])]; // where the bar meets the hub on the left, below and above
	const upperRight = meet(barTop, hub, [663, BAR.top]); // and the top edge of the bar on the right: the hole above the bar is a half disc, the same on both sides
	const reversed = (e) => ({ ...e, a: e.b, b: e.a, d: mul(e.d, -1) }); // (a straight edge the other way: the side of the piece that it bevels is the same)
	const reversedArc = (e) => ({ ...e, a: e.b, b: e.a, d: mul(e.d, -1), turn: -e.turn, sweep: 1 - e.sweep }); // (an arc the other way)
	// ("there should be symmetry": the seam above the bar on the right ran on past the hub into the hole, to the top edge of the bar; it ends on the hub now, as on the left, and the hub
	// goes on down to the bar: mirror images of one another. "the split should be in the middle": the piece at the bottom right is split as the one on the left is, see `arm`)
	const list = [...names.slice(0, names.indexOf('foot') + 1).map((name) => [name, corner(s, name)]), ['barLeftBottom', lower], ['barBottom', side.barEnd || meet(line(m[0], sub(m[1], m[0])), barBottom, [792, BAR.bottom])], ['tipRight', m[0]], ...(bend ? [['bendRight', corner(m, 'bendLeft')]] : []), ['seamRight', corner(m, 'seamLeft')], ['hubRight', corner(m, 'hubLeft')], ['barRightTop', upperRight], ['barLeftTop', upper], ['hubLeft', corner(s, 'hubLeft')], ['seamLeft', corner(s, 'seamLeft')], ...(bend ? [['bendLeft', corner(s, 'bendLeft')]] : [])];
	const at = (label) => list.findIndex(([l]) => l === label);

	return {
		corners: list.map(([, p]) => p),
		arcs: { [at('notch')]: side.arcs[names.indexOf('notch')], [at('barLeftBottom')]: HUB.r, [at('barRightTop')]: HUB.r, [at('hubLeft')]: HUB.r },
		standIns: () => {
			const [was, right, topRight, wasRight] = [edgesOf(OLD.side.corners, OLD.side.arcs), edgesOf(sideRight.corners, sideRight.arcs), edgesOf(mirrored(OLD.TOP).corners, mirrored(OLD.TOP).arcs), edgesOf(mirrored(OLD.side).corners, mirrored(OLD.side).arcs)];

			// (an edge by the corner that it ends at; the hub above the bar on the right has the bevel that the hub has just above it, on the piece at the top right, going on the way round: the picture
			// has no hub edge there, the bar and the piece were one)
			return {
				[at('tip')]: was[0], ...(zig ? { [at('notchCorner')]: was[1], [at('tooth')]: was[3] } : { [at('lower')]: was[1], [at('waist')]: was[2] }), [at('foot')]: was[5], [at('barLeftBottom')]: was[6], [at('barBottom')]: reversed(right[2]), [at('tipRight')]: reversed(wasRight[1]),
				[at(bend ? 'bendRight' : 'seamRight')]: reversed(wasRight[0]), ...(bend ? { [at('seamRight')]: reversed(wasRight[0]) } : {}), [at('hubRight')]: reversed(wasRight[7]), [at('barRightTop')]: reversedArc(topRight[2]),
				[at('barLeftTop')]: reversed(right[5]), [at('hubLeft')]: was[6], [at('seamLeft')]: was[7], ...(bend ? { [at('bendLeft')]: was[0] } : {})
			};
		}
	};
})();
// The piece at the bottom right of the new logo: the mirror image of the one at the bottom left, and above the seam that is the mirror image of the seam on the left (the old logo has it: it runs
// from the hub to the ball, between the body of the piece and its arm that hangs from the mouth) the arm, the lower part of the mirror image of the piece at the side, below the mouth. The bevel
// of its top is that of the top of the old piece (measured where it was), the hub edge, 7 px long, takes that of the hub.
const armAt = (mouth) => {
	const m = mirrored(side).corners;
	const names = side.names;
	const notch = ballRight.r + ROUND;
	const [first, second] = names.includes('notchCorner') ? ['notchCorner', 'tooth'] : ['lower', 'waist']; // (the line that the right side of the arm lies on, the right side of the mirror image of the piece at the side)
	const [from, to] = [names.indexOf(second), names.indexOf('foot')];
	const corners = [meet(line(m[names.indexOf(first)], sub(m[from], m[names.indexOf(first)])), horizontal(mouth), [788, mouth]), ...m.slice(from, to + 1), meet(horizontal(mouth), hub, [662, mouth])];

	return { corners, arcs: { [1 + names.indexOf('notch') - from]: -notch, [corners.length - 1]: -HUB.r } };
};
const arm = armAt(MOUTH);
// (the pieces of the new logo that have a seam for an edge measure it where it was: the picture's seams are at the old places)
const edgesIn = (piece) => edgesOf(piece.corners, piece.arcs);
const [topLeftV2, topRightV2, bottomLeftV2, bottomRightV2] = V2 ? [
	{ ...TOP, standIns: () => ({ 1: edgesIn(OLD.TOP)[1], ...(RAISED ? { 0: edgesIn(OLD.TOP)[0], 7: edgesIn(OLD.TOP)[7] } : {}) }) },
	{ ...mirrored(TOP), standIns: () => ({ 1: edgesIn(mirrored(OLD.TOP))[1], ...(RAISED ? { 0: edgesIn(mirrored(OLD.TOP))[0], 7: edgesIn(mirrored(OLD.TOP))[7] } : {}) }) },
	{ ...BOTTOM, standIns: () => ({ 0: edgesIn(OLD.BOTTOM)[0] }) },
	{ ...mirrored(BOTTOM), standIns: () => ({ 0: edgesIn(mirrored(OLD.BOTTOM))[0] }) }
] : [];
let PIECES = V2 ? [topLeftV2, topRightV2, eShape, bottomLeftV2, bottomRightV2, arm] : [TOP, mirrored(TOP), side, sideRight, BOTTOM, bottomRight];
// (the old pieces, whose bevel the pieces of the new logo that changed take: the bottom right piece with its top at the old place)
const OLD_BOTTOM_RIGHT = bottomRightAt(BAR.bottom + GAP, OLD ? OLD.side : side); // (the picture has the right side of the arm where the old piece at the side has the lower right edge, which v2 moves)
if (V2) { arm.standIns = () => ({ 0: edgesOf(OLD_BOTTOM_RIGHT.corners, OLD_BOTTOM_RIGHT.arcs)[0], 1: edgesOf(OLD_BOTTOM_RIGHT.corners, OLD_BOTTOM_RIGHT.arcs)[1], [arm.corners.length - 2]: edgesIn(mirrored(OLD.side))[5], [arm.corners.length - 1]: edgesOf(OLD_BOTTOM_RIGHT.corners, OLD_BOTTOM_RIGHT.arcs)[9] }); }

// a crystal is a polygon cut into faces that meet at one corner (the junction); the face list names corners by index, 'arc' is the face that has the arc of the outline
const FACES = { spike: [[0, 1, 'J'], [0, 'J', 2], ['J', 1, 'arc', 2]], hook: [[2, 0, 'J'], [2, 'J', 1], ['J', 1, 'arc', 0]] };
const hookCorner = (p) => snap(p, [ballLeft.cx, ballLeft.cy], ballLeft.r + ROUND); // on the circle round the ball
const HOOK = { corners: [hookCorner([140.3, 763.8]), hookCorner([197.6, 835]), [44, 892.8]], arcs: { 1: -(ballLeft.r + ROUND) }, junction: [130.8, 826.9], faces: FACES.hook };
// (emupedia-logo-v2.svg keeps the crystals as they are: "the arrows now are very different, copy them from old version" was the answer to a first try that turned them onto the lines of the seams)
const topCorner = (p) => snap(p, [ballTop.cx, ballTop.cy], ballTop.r + ROUND);
// The top crystal ends in an arc round its ball like the two hooks. (The picture has a notch there, two straight edges that meet in a point above the ball; the drawing was made like that
// first, and "the top arrow is inconsistent with the others that have a bottom curve" was the answer.) The ridges are followed in the picture where it has them (`trace`: the corners
// it has), and drawn to the corners of the drawing, which lie on the circle round the ball.
const SPIKE = { corners: [[AXIS, 13.4], topCorner([AXIS - 54.3, 171.5]), topCorner([AXIS + 54.3, 171.5])], arcs: { 2: ballTop.r + ROUND }, junction: [AXIS, 129.5], faces: FACES.spike, trace: [[AXIS, 13.4], [AXIS - 54.3, 171.5], [AXIS + 54.3, 171.5]] };
let CRYSTALS = [SPIKE, HOOK, mirrored(HOOK)];
let BALLS = [ballTop, ballLeft, ballRight];
let SAMPLE = null; // (where the picture is read for the drawing at (x, y): a crystal that is not where the picture has it, see V5)

// ---- emupedia-logo-v5.svg (`--v5`) --------------------------------------------------------------------------------------------------------------------------------------------
// "starting from emupedia-logo-old.svg which is symmetric modify emupedia-logo-v2.svg to match and name it v5": the drawing of v2 (the bevels, colours and gradients measured on the 2025
// picture) on the geometry of the old logo. The old logo is a hexagonal design: one hub (164.5 px in its canvas of 1200, the 163.5 of this drawing), six seams that are radii of it 60 degrees apart
// (the vertical one, and the four at 30 degrees to the horizontal, and the one below), an outer ring 309.4 px from the centre that the teeth rise from to tips 390 px from it, the three balls
// 411.5 px from it at 90, 30 and 150 degrees with a notch of 70 round each, and three crystals that are one shape turned by 120 degrees. The corners were read from the paths of that file
// (`scripts` of this kind of work: Illustrator's paths split the arcs in two, the ends of an arc were put on its circle again here) and the two halves of the drawing made one mirror image of
// the other (the old file is symmetric to 1 px, the right hook is 7 px shorter than the left one and the spike). The scale is the one that puts the hub of the old logo on this one: 0.9939.
// The bevel of every edge is the stripes measured on the picture at the edge of the 2025 pieces that is the same one (`standIns`), drawn along the new edge.
if (V5) {
	const S = HUB.r / 164.5;
	const rad = (d) => d * Math.PI / 180;
	const O = (x, y) => [AXIS + (x - 603.5) * S, HUB.c[1] + (y - 733.5) * S]; // a point of the old logo (its canvas as centred), in this frame
	const [RING, TIPR, HALF, NOTCH, BALL, BALLD] = [309.4 * S, 390 * S, 9.2 * S / 2, 70 * S, 52.3 * S, 411.5 * S];
	const ringC = { arc: true, c: HUB.c, r: RING };
	const ballAt = (deg) => [AXIS + BALLD * Math.cos(rad(deg)), HUB.c[1] - BALLD * Math.sin(rad(deg))]; // degrees to the horizontal, counter-clockwise, as on a page with y up
	const [bTop, bLeft, bRight] = [ballAt(90), ballAt(210), ballAt(330)];
	const notchOf = (b) => ({ arc: true, c: b, r: NOTCH });
	const seamAt = (deg) => line(HUB.c, [Math.cos(rad(deg)), -Math.sin(rad(deg))]); // a seam is a line through the hub
	const edge = (deg, n) => shifted(seamAt(deg), HALF, n); // one edge of the seam, moved HALF to the side n
	const onRing = (p) => snap(p, HUB.c, RING);
	const arcsOf = (corners, spec) => Object.fromEntries(spec.map(([k, c, r]) => { const a = corners[(k + corners.length - 1) % corners.length]; return [k, (cross(sub(corners[k], a), sub(c, a)) > 0 ? 1 : -1) * r]; }));
	const xv = AXIS - HALF; // the edge of the vertical seam on the left
	const xSide = O(353.8, 0)[0]; // the vertical side of the tooth of the top piece
	const [yBarTop, yBarBottom, yMouth] = [HUB.c[1] - 49.85 * S, HUB.c[1] + 49.85 * S, O(0, 824.4)[1]];
	const reversed = (e) => ({ ...e, a: e.b, b: e.a, d: mul(e.d, -1) });
	const reversedArc = (e) => ({ ...e, a: e.b, b: e.a, d: mul(e.d, -1), turn: -e.turn, sweep: 1 - e.sweep });
	const ref = (piece) => edgesOf(piece.corners, piece.arcs);

	// the top piece on the left: F, G, H, I, J, B, C, D, E (the corners round the piece, from the foot of its vertical side)
	const topCorners = [
		[xSide, HUB.c[1] - Math.sqrt(RING ** 2 - (xSide - AXIS) ** 2)], // F: the vertical side meets the ring
		meet(edge(150, [0.5, -0.866]), ringC, O(338.6, 573.6)), // G: the seam meets the ring
		meet(edge(150, [0.5, -0.866]), hub, O(464, 646)), // H: the seam meets the hub
		meet(vertical(xv), hub, O(598.9, 569.1)), // I: the vertical seam meets the hub
		meet(vertical(xv), notchOf(bTop), O(598.9, 393.2)), // J: ... and the notch round the ball
		snap(O(552.7, 372.7), bTop, NOTCH), // B: the end of the notch
		onRing(O(523.4, 434.7)), // C: the foot of the wall of the notch, in the ring
		onRing(O(470.2, 454.3)), // D: the foot of the tooth
		[xSide, HUB.c[1] - Math.sqrt(TIPR ** 2 - (xSide - AXIS) ** 2)] // E: the tip of the tooth
	];
	const TOP5 = { corners: topCorners, arcs: arcsOf(topCorners, [[1, HUB.c, RING], [3, HUB.c, HUB.r], [5, bTop, NOTCH], [7, HUB.c, RING]]) };

	// the bottom piece on the left: b, d, e, f, g, h, i, j, a
	const bottomCorners = [
		meet(edge(210, [0.5, 0.866]), notchOf(bLeft), O(311.9, 910.1)), // b: the seam meets the notch round the ball
		snap(O(315.5, 957.6), bLeft, NOTCH), // d: the end of the notch
		onRing(O(385.1, 952.5)), // e
		onRing(O(432, 990.8)), // f: the foot of the tooth
		snap(O(471.9, 1100.3), HUB.c, TIPR), // g: the tip
		onRing(O(572, 1041)), // h
		meet(vertical(xv), ringC, O(598.9, 1042.5)), // i
		meet(vertical(xv), hub, O(598.9, 897.7)), // j
		meet(edge(210, [0.5, 0.866]), hub, O(463.6, 820.1)) // a
	];
	const BOTTOM5 = { corners: bottomCorners, arcs: arcsOf(bottomCorners, [[1, bLeft, NOTCH], [3, HUB.c, RING], [6, HUB.c, RING], [8, HUB.c, HUB.r]]) };

	// the "e": the piece at the side, the bar and the piece at the right side, one shape (the old logo has the bar run into both)
	const wall = [-40.65, 59.5]; // the direction of the wall under the tooth, going down
	const eNames = ['tip', 'lower', 'waist', 'tooth', 'notch', 'foot', 'barLeftBottom', 'barBottom', 'ringRight', 'tipRight', 'bendRight', 'seamRight', 'hubRight', 'barRightTop', 'barLeftTop', 'hubLeft', 'seamLeft', 'bendLeft'];
	const waist = onRing(O(304.2, 811.5));
	const upperEdge = edge(150, [-0.5, 0.866]); // the edge of the upper seam on the side of the "e"
	const lowerEdge = edge(210, [-0.5, -0.866]); // ... and of the lower seam
	const eCorners = [
		O(219.9, 663.1), // the tip
		onRing(O(294.7, 750.9)), // lower: the lower side of the tip meets the ring
		waist, // the ring runs on down to the wall under the tooth
		meet(line(waist, wall), notchOf(bLeft), O(263.4, 869.7)), // tooth: the wall meets the notch round the ball
		meet(lowerEdge, notchOf(bLeft), O(307.7, 902)), // notch: the lower seam meets it
		meet(lowerEdge, hub, O(459.1, 812.2)), // foot
		meet(horizontal(yBarBottom), hub, O(446.5, 782.7)), // barLeftBottom: the bottom of the bar meets the hub
		meet(horizontal(yBarBottom), ringC, O(908.5, 782.7)), // barBottom: ... and the ring on the right
		null, null, null, null, null, null, null,
		meet(upperEdge, hub, O(459.5, 653.8)), // hubLeft
		meet(upperEdge, ringC, O(334.1, 581.4)), // seamLeft
		onRing(O(321, 605.3)) // bendLeft
	];
	const mirrorOf = (p) => mirror(p);
	eCorners[8] = mirrorOf(eCorners[1]); // ringRight
	eCorners[9] = mirrorOf(eCorners[0]); // tipRight
	eCorners[10] = mirrorOf(eCorners[17]); // bendRight
	eCorners[11] = mirrorOf(eCorners[16]); // seamRight
	eCorners[12] = mirrorOf(eCorners[15]); // hubRight
	eCorners[13] = meet(horizontal(yBarTop), hub, mirrorOf(O(446.9, 683))); // barRightTop
	eCorners[14] = meet(horizontal(yBarTop), hub, O(446.9, 683)); // barLeftTop
	const E5 = { corners: eCorners, arcs: arcsOf(eCorners, [[2, HUB.c, RING], [4, bLeft, NOTCH], [6, HUB.c, HUB.r], [8, HUB.c, RING], [11, HUB.c, RING], [13, HUB.c, HUB.r], [15, HUB.c, HUB.r], [17, HUB.c, RING]]), names: eNames };
	const eStand = () => {
		const [was, right, topRight, wasRight] = [ref(OLD.side), ref(sideRight), ref(mirrored(OLD.TOP)), ref(mirrored(OLD.side))];
		const at = (name) => eNames.indexOf(name);

		return {
			[at('tip')]: was[0], [at('lower')]: was[1], [at('waist')]: was[2], [at('tooth')]: was[3], [at('notch')]: was[4], [at('foot')]: was[5], [at('barLeftBottom')]: was[6],
			[at('barBottom')]: reversed(right[2]), [at('tipRight')]: reversed(wasRight[1]), [at('bendRight')]: reversed(wasRight[0]), [at('hubRight')]: reversed(wasRight[7]),
			[at('barRightTop')]: reversedArc(topRight[2]), [at('barLeftTop')]: reversed(right[5]), [at('hubLeft')]: was[6], [at('seamLeft')]: was[7]
		};
	};

	// the arm: the lower part of the mirror image of the piece at the side, under the mouth, round the corners p0 (top right), p3 (the wall meets the notch), p2 (the seam meets it) and p1 (the mouth meets the seam)
	const wallRight = line(mirror(waist), [-wall[0], wall[1]]);
	const armEdge = edge(330, [0.5, -0.866]);
	const armCorners = [
		meet(wallRight, horizontal(yMouth), O(911.9, 824.4)),
		meet(wallRight, notchOf(bRight), O(943.3, 872.3)),
		meet(armEdge, notchOf(bRight), O(904.3, 900.2)),
		meet(armEdge, horizontal(yMouth), O(773, 824.4))
	];
	const ARM5 = { corners: armCorners, arcs: arcsOf(armCorners, [[2, bRight, NOTCH]]) };

	const [TOPL, BOTL] = [TOP5, BOTTOM5];
	const mirrorPiece = (piece, standIns) => ({ ...mirrored(piece), standIns });
	const [oldTop, oldBottom] = [() => ref(OLD.TOP), () => ref(OLD.BOTTOM)];
	const topIn = (s) => ({ 0: s[0], 2: s[1], 3: s[2], 4: s[3], 5: s[4], 6: s[5], 7: s[6], 8: s[7] });
	const bottomIn = (s) => ({ 0: s[0], 1: s[1], 2: s[2], 3: s[3], 4: s[4], 5: s[5], 7: s[6], 8: s[7] });
	const armIn = () => { const br = ref(OLD_BOTTOM_RIGHT); return { 0: br[0], 1: br[1], 2: br[3], 3: ref(mirrored(OLD.side))[5] }; };

	PIECES = [
		{ ...TOPL, standIns: () => topIn(oldTop()) },
		mirrorPiece(TOPL, () => topIn(ref(mirrored(OLD.TOP)))),
		{ ...E5, standIns: eStand },
		{ ...BOTL, standIns: () => bottomIn(oldBottom()) },
		mirrorPiece(BOTL, () => bottomIn(ref(mirrored(OLD.BOTTOM)))),
		{ ...ARM5, standIns: armIn }
	];

	// the balls: on the radii of the hexagon, the radius of the old logo's
	BALLS = [{ ...ballTop, cx: bTop[0], cy: bTop[1], r: BALL }, { ...ballLeft, cx: bLeft[0], cy: bLeft[1], r: BALL }, { ...ballRight, cx: mirror(bLeft)[0], cy: bLeft[1], r: BALL }];

	// the crystals: one shape, from the tip 230.8 px of the old logo from the centre of the ball to the two corners on the notch, 32.65 degrees either side of its axis; the faces and the ridges are
	// those of the 2025 crystals (`junction` and the colours go with the corners by an affine map, see `sample`)
	const solve3 = (m, v) => { const d = (a) => a[0] * (a[4] * a[8] - a[5] * a[7]) - a[1] * (a[3] * a[8] - a[5] * a[6]) + a[2] * (a[3] * a[7] - a[4] * a[6]); const base = d(m); return [0, 1, 2].map((k) => { const c = [...m]; for (let r = 0; r < 3; r++) { c[r * 3 + k] = v[r]; } return d(c) / base; }); };
	const affine = (from, to) => { // x' = a x + b y + c, y' = d x + e y + f taking the three points from to the three points to
		const m = from.flatMap(([x, y]) => [x, y, 1]);
		const [a, b, c] = solve3(m, to.map((p) => p[0]));
		const [d, e, f] = solve3(m, to.map((p) => p[1]));

		return [a, b, c, d, e, f];
	};
	const applyTo = (t, [x, y]) => [t[0] * x + t[1] * y + t[2], t[3] * x + t[4] * y + t[5]];
	const crystalOn = (reference, corners, centre) => {
		const t = affine(reference.corners, corners);
		const back = affine(corners, reference.corners);
		const arcs = Object.fromEntries(Object.keys(reference.arcs).map((k) => { const a = corners[(Number(k) + 2) % 3]; return [k, (cross(sub(corners[k], a), sub(centre, a)) > 0 ? 1 : -1) * NOTCH]; }));

		return { ...reference, corners, arcs, junction: applyTo(t, reference.junction), ...(reference.trace ? { trace: reference.trace.map((p) => applyTo(t, p)) } : {}), sample: (x, y) => applyTo(back, [x, y]) };
	};
	const tipOf = (centre, deg) => [centre[0] + 230.8 * S * Math.cos(rad(deg)), centre[1] + 230.8 * S * Math.sin(rad(deg))];
	const baseOf = (centre, deg) => [centre[0] + NOTCH * Math.cos(rad(deg)), centre[1] + NOTCH * Math.sin(rad(deg))]; // degrees clockwise on the page
	const spike = crystalOn(SPIKE, [tipOf(bTop, -90), baseOf(bTop, -90 - 32.65), baseOf(bTop, -90 + 32.65)], bTop);
	const hookLeft = crystalOn(HOOK, [baseOf(bLeft, 150 + 32.65), baseOf(bLeft, 150 - 32.65), tipOf(bLeft, 150)], bLeft);
	const hookRightRef = mirrored(HOOK);
	const hookRight = crystalOn(hookRightRef, hookLeft.corners.map(mirror), mirror(bLeft));

	CRYSTALS = [spike, hookLeft, hookRight];
	if (process.env.DEBUG_V5) { PIECES.forEach((p, i) => console.log(i, p.corners.map((c) => c.map((v) => v.toFixed(1)).join(',')).join(' | '), JSON.stringify(p.arcs))); console.log('crystals', CRYSTALS.map((c) => c.corners.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' | '))); }
}


// ---- colour: what the picture has under a shape ---------------------------------------------------------------------------------------------------------------------------
const picture = readPng(SOURCE);
const pixel = (x, y) => {
	if (SAMPLE) { [x, y] = SAMPLE(x, y); }

	const i = (Math.min(picture.height - 1, Math.max(0, Math.round(y))) * picture.width + Math.min(picture.width - 1, Math.max(0, Math.round(x)))) * 4;
	const a = picture.pixels[i + 3] / 255;

	return [0, 1, 2].map((k) => picture.pixels[i + k] * a + 255 * (1 - a)); // over white
};
const solid = (x, y) => (SAMPLE ? ([x, y] = SAMPLE(x, y)) : 0, picture.pixels[(Math.min(picture.height - 1, Math.max(0, Math.round(y))) * picture.width + Math.min(picture.width - 1, Math.max(0, Math.round(x)))) * 4 + 3] >= 248); // not on the soft edge of the picture, where the colour under a half-clear pixel is not the colour of the face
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

// ---- the bevel of a gear piece, measured on the picture -----------------------------------------------------------------------------------------------------------------------
// Every edge of a piece has a profile across it in the picture: a thin dark rim, then (on the edges that face the light) a thin bright line, a band, a paler band or a pale line,
// and at the bottom of the bevel a thin dark line and a thin bright one before the face begins. The width of the bevel differs from edge to edge (5 to 20 px), and so do the
// colours; fixed widths and colours fitted over a band that is not as wide as that mixed the band with the face and with the clear seam (a brown wedge on the left edge of the top
// right piece). So each edge is measured: along its middle, at every pixel, the picture is read across the edge from where the piece starts in the picture (the drawing's edge may
// lie a few px off the picture's), the mean profile is cut into a few stripes of one colour each (the best cut, by dynamic programming), and each stripe is drawn as a band
// along the edge, with the colour it has near the start of the edge and near the end (a ramp along the edge).
const BEVEL_DEPTH = 26;
const alphaAt = (p) => (SAMPLE ? (p = SAMPLE(p[0] - 0.5, p[1] - 0.5).map((v) => v + 0.5)) : 0, picture.pixels[(Math.min(picture.height - 1, Math.max(0, Math.round(p[1] - 0.5))) * picture.width + Math.min(picture.width - 1, Math.max(0, Math.round(p[0] - 0.5)))) * 4 + 3]);
const colourAt = (p) => pixel(p[0] - 0.5, p[1] - 0.5);
// Between the pixels: the four pixels round a point, weighted by how near they are (the centre of a pixel is at half a pixel). The edge of a piece in the picture is a ramp of alpha,
// and the lines in the bevel are a pixel or two wide, so reading the nearest pixel at points that lie anywhere on the pixels (as colourAt does) blurs them and puts them off by up to
// half a pixel, differently on each row of an oblique edge, and the mean of the rows is blurred again.
const texels = (p) => {
	if (SAMPLE) { p = SAMPLE(p[0] - 0.5, p[1] - 0.5).map((v) => v + 0.5); }

	const [fx, fy] = [p[0] - 0.5, p[1] - 0.5];
	const [x0, y0] = [Math.floor(fx), Math.floor(fy)];
	const [tx, ty] = [fx - x0, fy - y0];
	const at = (x, y) => (Math.min(picture.height - 1, Math.max(0, y)) * picture.width + Math.min(picture.width - 1, Math.max(0, x))) * 4;

	return [[x0, y0, (1 - tx) * (1 - ty)], [x0 + 1, y0, tx * (1 - ty)], [x0, y0 + 1, (1 - tx) * ty], [x0 + 1, y0 + 1, tx * ty]].map(([x, y, w]) => ({ i: at(x, y), w }));
};
const alphaSoft = (p) => texels(p).reduce((s, { i, w }) => s + w * picture.pixels[i + 3], 0);
const colourSoft = (p) => { // the colour of the material: the pixels weighted by their coverage as well, so that the soft edge of the picture does not lighten it
	const set = texels(p).map(({ i, w }) => ({ i, w: w * picture.pixels[i + 3] / 255 }));
	const weight = set.reduce((s, { w }) => s + w, 0);

	return weight < 0.001 ? [255, 255, 255] : [0, 1, 2].map((ch) => set.reduce((s, { i, w }) => s + w * picture.pixels[i + ch], 0) / weight);
};
const edgeLength = (e) => (e.arc ? e.r * Math.abs(e.turn) : Math.hypot(...sub(e.b, e.a)));
const edgeAt = (e, t) => { // the point at the fraction t of the edge, and the unit normal that points into the piece
	if (e.arc) {
		const angle = Math.atan2(e.a[1] - e.c[1], e.a[0] - e.c[0]) + e.turn * t;
		const out = [Math.cos(angle), Math.sin(angle)];

		return { p: add(e.c, mul(out, e.r)), n: mul(out, e.away) };
	}

	return { p: add(e.a, mul(sub(e.b, e.a), t)), n: e.nIn };
};
// the best cut of a list of colours into k stripes of one colour each: [{ from, to }] and the squared error
const stripesOf = (colours, k) => {
	const n = colours.length;
	const cost = Array.from({ length: n + 1 }, (_, a) => Array.from({ length: n + 1 }, (_, b) => {
		if (b <= a) { return 0; }

		const c = [0, 1, 2].map((ch) => colours.slice(a, b).reduce((s, v) => s + v[ch], 0) / (b - a));

		return colours.slice(a, b).reduce((s, v) => s + [0, 1, 2].reduce((t, ch) => t + (v[ch] - c[ch]) ** 2, 0), 0);
	}));
	const best = Array.from({ length: k + 1 }, () => Array(n + 1).fill(null));

	best[0][0] = { err: 0, starts: [] };

	for (let j = 1; j <= k; j++) {
		for (let i = j; i <= n; i++) {
			for (let a = j - 1; a < i; a++) {
				if (best[j - 1][a]) {
					const err = best[j - 1][a].err + cost[a][i];

					if (!best[j][i] || err < best[j][i].err) { best[j][i] = { err, starts: [...best[j - 1][a].starts, a] }; }
				}
			}
		}
	}

	const { err, starts } = best[k][n];

	return { err, stripes: starts.map((from, i) => ({ from, to: i + 1 < starts.length ? starts[i + 1] : n })) };
};
// the stripes of the bevel along one edge, [{ to, fill }] with `to` the depth where a stripe ends (the first starts at 0), or null where the edge is too short or not found
const bevelStripes = (e, rim = 0, around = null) => { // rim: the number of px to measure, for an edge that has only a rim (0: find where the bevel ends); around: the edges before and after it
	const length = edgeLength(e);

	if (length < 22) { return null; }

	let rows = [];

	for (let t = 0.12; t <= 0.88; t += 1 / length) {
		const { p, n } = edgeAt(e, t);
		let start = null;

		for (let off = -5; off <= 14 && start === null; off += 0.5) { // where the picture's piece begins along the normal: opaque pixels, after clear ones
			const q = add(p, mul(n, off));

			if ([0, 1, 2, 3].every((j) => alphaAt(add(q, mul(n, j))) >= 200) && alphaAt(sub(q, mul(n, 1.5))) < 120) { start = off; }
		}

		if (start !== null) { // the edge to a twentieth of a pixel: where the alpha of the picture, read between its pixels, passes the half
			let edge = start - 0.5;

			for (let off = start - 1.5; off <= start + 0.5; off += 0.05) { if (alphaSoft(add(p, mul(n, off))) >= 128) { edge = off; break; } }

			rows.push({ t, p, n, start: edge });
		}
	}

	if (rows.length < 12) { return null; }

	const middle = rows.map((r) => r.start).sort((a, b) => a - b)[Math.floor(rows.length / 2)];

	rows = rows.filter((r) => Math.abs(r.start - middle) <= 2.5);

	if (rows.length < 12) { return null; }

	// How deep a row can be read before it runs past the corner line into the bevel of the next edge: a row at s px from a convex corner of interior angle A reaches that line s tan(A/2)
	// px in (at a reflex corner it never does). The short edge at the tip of the left side piece (35 px, the tip 55 degrees) was read 20 px deep along all of its length, through the
	// pale band of the edge next to it, and drew a pale block 13 px deep where the picture has the face. A depth is read from the rows that reach it, or, with fewer than 4, not at all.
	const limitAt = (t) => {
		if (!around) { return Infinity; }

		return [[0, around[0], false], [1, around[1], true]].reduce((least, [end, other, forward]) => {
			const [mine, theirs] = [tangent(e, end === 1), tangent(other, !forward)]; // (the directions of the two edges at their shared corner, both travelling the way of the polygon)
			const turn = Math.acos(Math.max(-1, Math.min(1, dot(mine, theirs))));
			const convex = dot(theirs, e.nIn) > 0;
			const s = (end === 0 ? t : 1 - t) * edgeLength(e);

			return convex ? Math.min(least, s / Math.tan(turn / 2) - 1) : least;
		}, Infinity);
	};

	for (const r of rows) { r.limit = limitAt(r.t); }

	const coloursOf = (r, scale) => [...Array(BEVEL_DEPTH).keys()].map((j) => colourSoft(add(r.p, mul(r.n, r.start + (j + 0.5) * scale))));

	for (const r of rows) { r.colours = coloursOf(r, 1); }

	// The bevel is not always as wide along all of its edge: the upper edge of the notch of the bottom right piece is 0 px wide at one end and 15 at the other (the face and the outline are
	// not parallel there), and constant bands with a ramp of colour along them drew a wedge of the face's colour in the bevel and lines that did not meet the neighbour's ("we should fix
	// where the lines meet"). On each row of a straight edge the foot of the bevel is where the luminance rises most going in; when those feet lie on a line (inliers within 1.5 px of it
	// are at least 70 percent of the rows that have a foot, 0.8 px of fit, and the line runs 4 px or more across the edge) the edge gets a taper, the width at its two ends as a fraction
	// of the width in the middle, and the rows are read at that scale (so that the profile of every row has its feet at one depth). An edge whose feet lie within 4 px, or not on a
	// line, has none.
	const taper = (() => {
		if (rim || e.arc) { return null; }

		const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
		const feet = rows.map((r) => {
			const l = r.colours.map(lum);
			let best = null;

			for (let j = 2; j < 19; j++) { if (!best || l[j + 1] - l[j] > best.rise) { best = { t: r.t, foot: j + 0.5, rise: l[j + 1] - l[j] }; } }

			return best;
		}).filter((p) => p.rise >= 25);
		const fit = (set) => {
			const [mt, mf] = [set.reduce((s, p) => s + p.t, 0) / set.length, set.reduce((s, p) => s + p.foot, 0) / set.length];
			const slope = set.reduce((s, p) => s + (p.t - mt) * (p.foot - mf), 0) / Math.max(1e-9, set.reduce((s, p) => s + (p.t - mt) ** 2, 0));

			return { at0: mf - slope * mt, slope };
		};
		const near = (line, set) => set.filter((p) => Math.abs(p.foot - (line.at0 + line.slope * p.t)) <= 1.5);

		if (feet.length < 12) { return null; }

		let line = fit(feet);

		for (let pass = 0; pass < 3 && near(line, feet).length >= 8; pass++) { line = fit(near(line, feet)); }

		const inliers = near(line, feet);
		const rms = Math.sqrt(inliers.reduce((s, p) => s + (p.foot - line.at0 - line.slope * p.t) ** 2, 0) / Math.max(1, inliers.length));
		const middle = line.at0 + line.slope / 2;

		if (inliers.length < 12 || inliers.length < 0.7 * feet.length || rms > 0.8 || Math.abs(line.slope) < 4 || middle < 3) { return null; }

		return [line.at0, line.at0 + line.slope].map((foot) => Math.min(3, Math.max(0.12, foot / middle)));
	})();
	const scaleAt = (t) => (taper ? taper[0] + (taper[1] - taper[0]) * t : 1);

	if (taper) { for (const r of rows) { r.colours = coloursOf(r, scaleAt(r.t)); } }

	// the mean of the rows that reach each depth (a depth that fewer than 4 of them reach is that of `backup`, or the one before it)
	const mean = (set, backup = null) => {
		const found = [...Array(BEVEL_DEPTH).keys()].map((j) => {
			const reach = set.filter((r) => (j + 1) * scaleAt(r.t) <= r.limit);

			return reach.length >= 4 ? [0, 1, 2].map((ch) => reach.reduce((s, r) => s + r.colours[j][ch], 0) / reach.length) : (backup && backup[j]) || null;
		});

		return found.map((c, j) => c || found.slice(0, j).reverse().find(Boolean) || [255, 255, 255]);
	};
	// A line of a pixel or two is blurred twice before it is seen again: once in the picture, which was drawn at its own place on the pixels, and once when Chrome draws a stripe of 1 px
	// (it lies between two pixels, and the line is half as strong in each: 137 lines along the edges were drawn at 73 percent of the picture's strength in the middle, "some edge
	// highlights ... don't seem to have the same intensity"). So the profile is sharpened by as much as one such blur takes away: a pixel that is above both its neighbours or below
	// both (a line) is pushed away from their mean. A pixel on a ramp or a step is not: that would put a dark line next to every step, which the picture does not have.
	const sharp = (m) => (m ? m.map((v, j) => (j < 2 || j > m.length - 2 ? v : v.map((x, ch) => { const [before, after] = [m[j - 1][ch], m[j + 1][ch]]; return (x - before) * (x - after) > 0 ? Math.max(0, Math.min(255, x + PROFILE_GAIN * (x - (before + after) / 2))) : x; }))) : m);
	const raw = mean(rows);
	const all = sharp(raw);
	const [startMean, endMean] = [sharp(mean(rows.filter((r) => r.t < 0.4), raw)), sharp(mean(rows.filter((r) => r.t > 0.6), raw))];
	let end = 0;

	for (let j = 0; j < BEVEL_DEPTH - 6; j++) { // the bevel ends where the colour stops changing: the last depth that differs from the mean of the four after it by more than 14
		const next = [0, 1, 2].map((ch) => (all[j + 2][ch] + all[j + 3][ch] + all[j + 4][ch] + all[j + 5][ch]) / 4);

		if (Math.max(...[0, 1, 2].map((ch) => Math.abs(all[j][ch] - next[ch]))) > 14) { end = j + 1; }
	}

	if (rim) { end = rim - 1; } // the edge of a crystal has no bevel, only a rim of a pixel or two, and its face is shaded: take that many rows and no more

	end = Math.min(end, 19);

	// The bevel ends where the face begins: a stretch of 6 px or more at the end of the profile that is one colour to 10 of 255 (a face has a slow gradient, not more) is the face, and
	// the cut stops where it starts. The short edge at the tip of the left side piece (35 px) was cut 19 px deep, because the profile changes again beyond that, 12 px into the face
	// (the ring of the ball under it), and drew a stripe of the face's colour, 13 px thick, with a ramp of its own along it: a pale block with edges where the picture has the face
	// ("we should fix the areas marked in red").
	if (!rim && end >= 9) {
		let start = end;

		for (; start > 3; start--) {
			const run = all.slice(start - 1, end + 1);
			const mid = [0, 1, 2].map((ch) => run.reduce((s, v) => s + v[ch], 0) / run.length);

			if (run.some((v) => Math.max(...[0, 1, 2].map((ch) => Math.abs(v[ch] - mid[ch]))) > PLATEAU)) { break; }
		}

		if (end - start >= PLATEAU_RUN && start >= 3) { end = start; }
	}

	if (end < (rim ? 1 : 3)) { return null; }

	// The foot lies 3 px after the dark line (the picture's bevel has one profile on every edge: the dark line, a pixel of the band, a pixel of highlight, then the face). Where the cut
	// ended an edge a pixel late, with the pixel of the face that follows the highlight as a margin, its dark line lay 4 px from the foot against 3 on the next edge, and the two lines
	// did not meet at the corner between them (the vertical edge and the slanted one at the bottom of the bottom left piece: "make sure the lines meet properly"). The rule holds where
	// the dark line is clear (the same test as the one that gives it a stripe of its own, below) and the cut ended 4 px after it (a cut that ended earlier, with the dark line 1 or 2 px from it, is not
	// moved: it would take a pixel of the face in), or ended further on, with a dark line 15 of 255 under the band and the pale line 2 px after it, 25 over it (the slanted edge of the zigzag of
	// the bottom left piece had the decay of its pale line, 2 more px, in the cut: its ring began 2 px after its dark line and the lines of the flat edge next to it, which had the dark line
	// at the start of its ring, ended at the corner against the wrong stripes: "the lines marked the red boxes don't meet correctly").
	if (!rim) {
		const light = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
		let dark = -1;

		for (let j = Math.max(3, end - 6); j < end; j++) { if (dark < 0 || light(all[j]) < light(all[dark])) { dark = j; } }

		const level = dark > 3 ? (light(all[dark - 4]) + light(all[dark - 3]) + light(all[dark - 2])) / 3 : Infinity;

		if (dark > 3 && light(all[dark]) <= level - 3 && end - dark >= 3 && (end - dark === 3 || (light(all[dark]) <= level - 15 && light(all[dark + 2]) >= light(all[dark]) + 25))) { end = dark + 2; }

		// An edge that is lit has the pale line where the dark line is: the foot lies 3 px after the pale line (the pale line, a pixel of its fading, a pixel of the orange line, then the
		// face). The cut ended one edge a pixel after the other because the orange line is 8 of 255 under the face on one and 24 on the other, which is under the 14 that counts as a
		// change, and on the second it took in the orange line as a pixel of its own: the feet of the flat and the slanted edge that meet at the top of the right piece lay 1 px apart,
		// and the pale bands ended in lines that did not meet at the corner ("small issue with lines connecting marked in red box").
		else {
			let peak = -1;

			for (let j = Math.max(3, end - 6); j <= end; j++) { if (peak < 0 || light(all[j]) > light(all[peak])) { peak = j; } }

			const lifted = peak > 5 && light(all[peak]) - (light(all[peak - 3]) + light(all[peak - 4]) + light(all[peak - 5])) / 3 >= 15;

			if (lifted && end - peak === 3) { end = peak + 2; } else if (lifted && end - peak >= 1 && end - peak <= 2) {
				// A pale peak that fades into the face with no orange line under it (nothing in the 3 px after it is 3 under the face) is the last line: the foot lies right after it. The
				// vertical edge of the top left piece was cut 2 px after its pale line, with the fading of it as two face coloured stripes, so the pale line lay 2 px out from the face corner
				// and the yellow line of the slanted edge that meets it there began 2.7 px along: "the lines should connect correctly".
				const face = (light(all[peak + 4]) + light(all[peak + 5]) + light(all[peak + 6])) / 3;

				if (![1, 2, 3].some((i) => light(all[peak + i]) <= face - 3)) { end = peak; }
			}
		}
	}

	const used = all.slice(0, end + 1);
	let fitted = stripesOf(used, Math.min(2, used.length));

	for (let k = 3; k <= Math.min(6, used.length) && Math.sqrt(fitted.err / used.length / 3) > 5.5; k++) { fitted = stripesOf(used, k); }

	// The foot of the bevel (where it meets the face): the picture has a thin dark red line there, one pixel, and then a bright line that fades into the face. The cut into stripes
	// merged the dark line into the band above it and made the bright one 3 px or more, so one edge ended its bright line in a block, 3 px thick, against the thin line of the next
	// (a spike at the corner, reported with a red square). So the dark line gets a stripe of its own, and the last stripe, when it is thicker than 2.5 px, is drawn 1.6 px thick. A dark
	// line counts when its darkest pixel is 3 of 255 below the band (it was 5): the band along the bottom of the bottom left piece has a foot line only 5 of 255 darker than itself, which
	// stayed in the band, and the dark red line of the strip along its seam edge ended against it at the corner ("that seems to not connect properly inside the red square").
	const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
	let parts = fitted.stripes.map((stripe) => ({ from: stripe.from, to: stripe.to, drawTo: stripe.to }));
	const isolated = new Set(); // the depths of the pixels that were given a stripe of their own

	if (!rim) {
		let dark = -1;

		for (let j = Math.max(3, end - 6); j < end; j++) { if (dark < 0 || lum(all[j]) < lum(all[dark])) { dark = j; } }

		const body = dark > 3 ? (lum(all[dark - 4]) + lum(all[dark - 3]) + lum(all[dark - 2])) / 3 : Infinity;
		const holder = parts.findIndex((p) => p.from <= dark && dark < p.to);

		if (dark > 3 && lum(all[dark]) <= body - 3 && holder >= 0 && parts[holder].to - parts[holder].from > 1) {
			const p = parts[holder];
			const split = [{ from: p.from, to: dark }, { from: dark, to: dark + 1 }, { from: dark + 1, to: p.to }].filter((q) => q.to > q.from).map((q) => ({ ...q, drawTo: q.to }));

			parts = [...parts.slice(0, holder), ...split, ...parts.slice(holder + 1)];
		}

		// The thin highlight at the foot, which the cut averaged into the stripe that holds it (a stripe of 2 or 3 px with one pixel that is 9 or more of 255 off its mean: the pale line along
		// the face of the bottom piece was 13 of 255 over the face and the cut made it one stripe with the face's first pixels), gets a stripe of its own, a pixel, twice along an edge at most.
		for (let n = 0; n < HL_MAX; n++) {
			let worst = null;

			parts.forEach((p, i) => {
				if (p.from < end - 6 || p.to - p.from < 2) { return; }

				const m = [0, 1, 2].map((ch) => all.slice(p.from, p.to).reduce((s, v) => s + v[ch], 0) / (p.to - p.from));

				for (let j = p.from; j < p.to; j++) {
					const dev = Math.max(...[0, 1, 2].map((ch) => Math.abs(all[j][ch] - m[ch])));

					if (!worst || dev > worst.dev) { worst = { i, j, dev }; }
				}
			});

			if (!worst || worst.dev < HL_DEV) { break; }

			const p = parts[worst.i];
			const split = [{ from: p.from, to: worst.j }, { from: worst.j, to: worst.j + 1 }, { from: worst.j + 1, to: p.to }].filter((q) => q.to > q.from).map((q) => ({ ...q, drawTo: q.to }));

			parts = [...parts.slice(0, worst.i), ...split, ...parts.slice(worst.i + 1)];
			isolated.add(worst.j);
		}

		for (let i = parts.length - 1; i >= Math.max(2, parts.length - 2); i--) { // the last two stripes: a thick one among them is the bright line (the last may be the face's first pixel)
			const thick = parts[i].drawTo - parts[i - 1].drawTo;

			if (thick > 2.5 && thick <= 5) { parts[i - 1].drawTo = parts[i].drawTo - 1.6; } // (a stripe that is the whole band, or most of it, is not a line)
		}
	}

	const [from, to] = [edgeAt(e, 0.26), edgeAt(e, 0.74)];

	// The depths were read from where the piece begins in the picture, which lies `start` px off the drawn edge along the normal, and not the same at every row: the drawn outline is
	// regular (every seam GAP wide, the slanted edges at one angle) and lies up to 3 px off the picture's, and askew to it. Drawn from the drawn edge, the lines lay that far from the
	// picture's: at the peak of the left side piece the foot line of one slope ended 2 px above that of the other, in the picture they meet, and the lines of the long slanted edge at the
	// bottom of that piece ended 3 to 4 px past the picture's at its corners ("don't ever leave stuff as not fixed": the boxes on the peak, the kink, the tip and the right corner). So the
	// stripes are moved to where they lie in the picture: all of them, after the rim, by the offset in the middle of the edge (the first bands take up the difference, the thin lines at the foot
	// keep their width), and where the offset is not the same at the two ends the edge gets a taper that puts its foot where the
	// picture's is at each end.
	let drawn = taper;

	if (!rim) {
		const [mt, ms] = [rows.reduce((s, r) => s + r.t, 0) / rows.length, rows.reduce((s, r) => s + r.start, 0) / rows.length];
		const slope = rows.reduce((s, r) => s + (r.t - mt) * (r.start - ms), 0) / Math.max(1e-9, rows.reduce((s, r) => s + (r.t - mt) ** 2, 0));
		const startAt = (t) => ms + slope * (t - mt);
		const shift = startAt(0.5);
		const foot = parts[parts.length - 1].drawTo;
		const absolute = (taper || [1, 1]).map((s, i) => foot * s + startAt(i)); // (the foot at each end, from the drawn edge)

		if (foot + shift >= 4 && parts.length > 1) {
			const ends = absolute.map((f) => Math.min(3, Math.max(0.12, f / (foot + shift))));

			const axis = Math.min(Math.abs(e.d[0]), Math.abs(e.d[1])) < Math.sin(3.5 * Math.PI / 180); // (an edge within 3.5 degrees of vertical or horizontal keeps its lines parallel to it: they are exactly so, like its outline)

			drawn = taper || (!axis && !e.arc && ends.some((s) => Math.abs(s - 1) >= TILT_MIN)) ? ends : null; // (an arc has no taper: its circle is moved in as a whole)

			if (Math.abs(shift) >= SHIFT_MIN) {
				// (the stripes keep their place in the proportions of the bevel, so that at a corner they face the stripes of the next edge that they faced: the body is scaled to the new foot, the ring at the foot is moved with it)
				const [rimEnd, newFoot] = [parts[0].drawTo, foot + shift];
				const [rigid, bodyOld, bodyNew] = [ringOf(foot), foot - ringOf(foot) - rimEnd, newFoot - ringOf(newFoot) - rimEnd]; // (the ring at the foot keeps its spacing: the polygons scale the body and keep the ring, so every stripe keeps its place in u)
				let before = rimEnd;

				parts.forEach((stripe, i) => {
					if (i === 0) { return; }

					const moved = bodyOld > 0.5 && stripe.drawTo <= foot - rigid + 1e-9 ? rimEnd + ((stripe.drawTo - rimEnd) * bodyNew) / bodyOld : newFoot - (foot - stripe.drawTo);

					stripe.drawTo = Math.max(before + 0.5, moved);
					before = stripe.drawTo;
				});
			}
		}
	}

	const result = parts.map((stripe) => {
		// (a pixel of its own is a line of 1 px, which Chrome draws between two pixels, and is blurred again: it is pushed away from its neighbours once more, as the whole profile was)
		const lone = stripe.to - stripe.from === 1 && isolated.has(stripe.from);
		const range = (m) => [0, 1, 2].map((ch) => (lone ? Math.max(0, Math.min(255, LINE_CAP === null ? 255 : raw[stripe.from][ch] + LINE_CAP, m[stripe.from][ch] + HL_BOOST * (m[stripe.from][ch] - (m[stripe.from - 1][ch] + m[stripe.from + 1][ch]) / 2))) : m.slice(stripe.from, stripe.to).reduce((s, v) => s + v[ch], 0) / (stripe.to - stripe.from)));
		const [c0, c1] = [range(startMean), range(endMean)];
		const depth = (stripe.from + stripe.to) / 2;

		const [a, b] = [add(from.p, mul(from.n, depth * scaleAt(0.26))), add(to.p, mul(to.n, depth * scaleAt(0.74)))];

		if (Math.max(...c0.map((v, ch) => Math.abs(v - c1[ch]))) < 10) { return { to: stripe.drawTo, fill: { flat: hex(range(all)), axis: [a[0], a[1], b[0], b[1]] } }; } // (the axis: where a ramp would run along the edge, for pinCorners)

		return { to: stripe.drawTo, fill: { x1: a[0], y1: a[1], x2: b[0], y2: b[1], c0: hex(c0), c1: hex(c1) } };
	});

	result.taper = drawn; // (null, or how wide the bevel is at the start and at the end of the edge, as a fraction of its width in the middle)

	return result;
};

// ---- the file -------------------------------------------------------------------------------------------------------------------------------------------------------------------
const defs = [];
const paint = (fill) => {
	if (fill.flat) { return fill.flat; }

	const id = (defs.length + 10).toString(36);

	defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${num1(fill.x1)}" y1="${num1(fill.y1)}" x2="${num1(fill.x2)}" y2="${num1(fill.y2)}"><stop offset="0" stop-color="${fill.c0}"/><stop offset="1" stop-color="${fill.c1}"${fill.o1 === undefined ? '' : ` stop-opacity="${fill.o1}"`}/></linearGradient>`);

	return `url(#${id})`;
};
// (the thin dark line along the outside of every shape, one fifth of OUTLINE, is the rim of each edge tinted once more, `rimTints`: a stroke along the outline went on past the end of a rim
// that ends on a hip, over the band of the next edge, a wedge a fifth darker beside it. Only an edge with a taper, which has no rim, and the crystals and balls have it as a stroke, `outlines`.)
const bases = [], shapes = [], outlines = [], rimTints = [];
const ink = []; // points on the outline of everything that is drawn, to find the middle of the logo
const shape = (d, points, margin) => `<path d="${d}" fill="${paint(fitFill(pixelsIn(points, margin)))}"/>`;

// The stripes along the edges of a polygon, [{ to, fill }] for each edge (`fill` is a fill, or a function of the polygon outside the stripe, the polygon inside it and the edge that
// makes one). The bevel is mitred: edge k has its own depth, the foot of its last stripe, and the corners of the polygons that the stripes lie between run in a straight line from the
// corner of the piece to the corner of its face, so that the stripes of two neighbouring edges meet along that line, wherever each of them changes colour. (First the stripes of the edges
// were lined up by their number, the first of every edge at the first level and the last at the last, and where one edge had a stripe more than the next, its stripe ended against a
// stripe of another depth: wedges and blobs at the corners, reported with three red boxes: "some things are still not correct".)
// How far along that line a stripe ends is the fraction u of the way from the corner of the piece to the corner of its face. For most of the way it is proportional (edge k is moved
// inward by u / BODY of its depth less the foot), and the last FOOT px of every edge are one ring of one width round the piece (every edge is moved by the same amount, up to FOOT px,
// over the rest of the way). The thin lines at the foot of the bevel, where it meets the face, are then of one width round a corner whatever the depths of the two edges are; moved
// by a fraction of their own depth, the thin line of an edge 10 px deep ended against the next edge, 18 px deep, in a long thin wedge of the wrong colour (reported with two red boxes:
// "some more problems in red squares").
// Each stripe is drawn from a little (0.6 px) before its own start, deepest first, so that the one on top covers the start of the one under it and no seam lets the base colour through
// between two of them. Returns the polygon inside the last stripes.
// Where a short edge between sharp corners would be moved inward right through itself (the polygon at some depth has that edge turned round or shorter than 1.5 px: the tip of the
// bar of the "e" is a chamfer of 23 px), the stripes of that edge and the two next to it are made thinner (15 percent at a time) until every polygon is a proper one.
const FOOT = 3; // the width of the ring at the foot of the bevel
const BODY = 0.8; // the part of the way (0 to 1) that is proportional, before the ring
const ringOf = (d) => Math.min(FOOT, d / 2); // the width of the ring of an edge of depth d
// The rim along the outline is one width on every edge, like the ring at the foot: where two edges of very different depths meet (17 px and 8) the corner lines of a proportional bevel run
// at a shallow angle to the shallow one, and a rim of 1 px was cut into a tip of 2.9 px that stood out over the stripes of the next edge at the outline corner (the top right piece,
// where its vertical edge meets the slanted one, and the same at the other corners: "small issue marked in red box"). So u runs from 0 to RIM_U over the rim (the same on all edges, whose
// corner lines are then the bisectors), then proportionally over the body, then over the ring.
const RIM = 1; // the width of the rim, px
const RIM_U = 0.06; // the part of the way (0 to 1) that it takes
const rimOf = (foot) => (foot - ringOf(foot) >= 3 ? RIM : 0); // (an edge too shallow for a body besides the rim has none)
const fractionOf = (d, foot, rim = rimOf(foot)) => { // the u (0 to 1, from the corner of the piece to the corner of its face) at which an edge of depth foot is d deep
	const ring = ringOf(foot);

	if (rim && d <= rim) { return (RIM_U * d) / rim; }

	if (d <= foot - ring) { return rim ? RIM_U + ((BODY - RIM_U) * (d - rim)) / (foot - ring - rim) : (BODY * d) / (foot - ring); }

	return BODY + ((1 - BODY) * (d - foot + ring)) / ring;
};
const depthAt = (u, foot, rim = rimOf(foot)) => { // how deep an edge of depth foot is moved at u
	const ring = ringOf(foot);

	if (rim && u <= RIM_U) { return (rim * u) / RIM_U; }

	if (u <= BODY) { return rim ? rim + ((u - RIM_U) / (BODY - RIM_U)) * (foot - ring - rim) : (u / BODY) * (foot - ring); }

	return foot - ring + ((u - BODY) / (1 - BODY)) * ring;
};
const fixedAt = (u, foot, rim = rimOf(foot)) => (rim ? Math.min(1, u / RIM_U) * rim : 0) + (u > BODY ? ((u - BODY) / (1 - BODY)) * ringOf(foot) : 0); // the part of the depth that is a rim and a ring: a taper does not scale it
// the polygon at level u, the edges with their feet `depths` moved in
const insetAt = (edges, depths, u) => {
	// a taper is the width of the whole bevel at an end of the edge as a fraction of its width in the middle; the ring at the foot keeps its width, so what is scaled is the body
	const rims = depths.map((foot, k) => (edges[k].taper ? 0 : rimOf(foot))); // (a tapered edge has no rim zone)
	const scaled = edges.map((e, k) => (e.taper ? { ...e, taper: e.taper.map((s) => Math.max(0, (depths[k] * s - ringOf(depths[k])) / (depths[k] - ringOf(depths[k])))) } : e));
	const fixed = depths.map((foot, k) => fixedAt(u, foot, rims[k]));

	return u <= 0 ? edges : inset(scaled, depths.map((foot, k) => depthAt(u, foot, rims[k])), true, fixed);
};
// Where two neighbouring stripes meet exactly on a line (the corner line of two edges, or the foot of the stripes, where the face starts), both are anti-aliased there and each lets some
// of the base through: a hairline of the orange base along every corner of the bevel and round every face (reported, with three red boxes on the notch of the top left piece: "close small
// gaps and seams"; 4230 pixels inside the pieces were not the colour of a stripe). So a stripe has a few slivers more, parts of the same path (one element is anti-aliased as a whole, the
// parts add up): one BLEED px wide across its end corner line into the stripe of the next edge, which is drawn after it and covers it again (the first edge reaches back across its start
// into the last edge, which is drawn last), and, on the last stripe of an edge, one FACE_BLEED px deep under the face, which is drawn after all stripes. The sliver across a corner line is
// that line moved along the next edge (its polygon of the stripe's own depth), so that it is BLEED px wide, up to 3 px.
const SHIFT_MIN = 0.4; // the least offset (px) between the picture's edge and the drawn one, in the middle, that moves the stripes
const TILT_MIN = 0.08; // the least difference of the foot from the middle one, at an end of an edge, as a fraction of it, that gives the edge a taper
const CHORD_CONTRAST = 20; // (it was 30, and the bend below 0.6 px: the bar's upper left corner, 21 apart, and the top corner of the left side piece, bending 0.55 px, had their thin lines end on a line with a kink in it: "more issues") how far apart (of 255) the last bands of the two edges must be for a corner to be made straight: where they are one colour the thin lines go round the corner in one line, and it is the bisector
const CHORD_BEND = 0.25; // how far (px) the corner line of two edges must bend, at the end of the body, to be made straight
const FOOT_BEND = 1; // the least bend (px) of the corner line of an arc for the colours of the thin lines at the foot, and not only of the bands, to decide that it is made straight
const LINE_CAP = 11; // a pale line of one pixel is drawn at most this much (of 255) brighter than the picture's own pixel: sharpened twice it was 17 over, white against the arc's pale 233
const BLEED = 0.6;
const SLIVER_MAX = 3; // the longest a sliver across a corner line runs along the next edge (px)
const FACE_BLEED = 0.8;
const tangent = (e, atEnd) => { // the unit direction of an edge, travelling from a to b, at its start or at its end
	if (!e.arc) { return e.d; }

	const [x, y] = atEnd ? e.b : e.a;
	const angle = Math.atan2(y - e.c[1], x - e.c[0]);

	return [-Math.sin(angle) * Math.sign(e.turn), Math.cos(angle) * Math.sign(e.turn)];
};
const across = (corner, line, t) => { // the corner moved along t (the next edge, going away from the corner line) until it lies BLEED px across the line, whose direction is `line`
	const length = Math.hypot(...line);

	return length < 1e-6 ? corner : add(corner, mul(t, Math.min(BLEED / Math.max(Math.abs(cross(mul(line, 1 / length), t)), 0.2), SLIVER_MAX)));
};
const turning = (points) => Math.sign(points.reduce((sum, p, i) => sum + cross(p, points[(i + 1) % points.length]), 0));
// the slivers of the band of edge k between two polygons, as parts of its path: across the end corner line (not on the last edge), across the start corner line (on the first edge) and,
// when `deeper` (the polygon FACE_BLEED px below the inner one) is given, under the face. Each is turned the way the band turns, so that where they overlap the winding adds up, not cancels.
// (`apart`: whether the start and the end of the stripe lie on a hip, a rim that ends on the straight line of two edges whose outlines differ in colour: the rims are drawn after the other
// stripes of all the edges, so such a sliver, over the band of the next edge, was a tooth of the rim's colour beside the rim's end, 0.6 px wide, a dark triangle on the yellow. Those slivers
// are returned apart, `early`, with the edge whose stripes they lie under: drawn before them, the next edge's stripes cover them, as they cover the slivers of the other stripes.)
const slivers = (outer, inner, k, deeper, runOn = null, apart = [false, false]) => {
	const n = outer.length;
	const [before, after] = [(k + n - 1) % n, (k + 1) % n];
	const [oa, ob, ia, ib] = [outer[k].a, outer[k].b, inner[k].a, inner[k].b];
	const turn = turning([oa, ob, ib, ia]);
	const [parts, early] = [[], []];

	if (runOn) { // the stripe runs on, along its edge, to the line of `runOn` (the outline of a chamfer, less its rim), over what lies there: the picture's lines run straight to the outline
		const reach = (p) => meet({ arc: false, p, d: outer[k].d }, runOn, p);

		parts.push({ points: [ob, reach(ob), reach(ib), ib] });
	} else if (k < n - 1) { (apart[1] ? early : parts).push({ edge: after, points: [ob, across(ob, sub(ib, ob), tangent(outer[after], false)), across(ib, sub(ob, ib), tangent(inner[after], false)), ib] }); }

	if (k === 0) { (apart[0] ? early : parts).push({ edge: before, points: [oa, across(oa, sub(ia, oa), mul(tangent(outer[before], true), -1)), across(ia, sub(oa, ia), mul(tangent(inner[before], true), -1)), ia] }); }

	const draw = (list) => list.map(({ points }) => 'M' + (turning(points) === turn ? points : [...points].reverse()).map(pt).join('L') + 'Z').join('');
	const [was, is] = deeper ? [sub(inner[k].b, inner[k].a), sub(deeper[k].b, deeper[k].a)] : [null, null];

	return { d: draw(parts) + (deeper && dot(was, is) > 0 && Math.hypot(...is) > 1 ? band(inner, deeper, k) : ''), early: early.map((p) => ({ edge: p.edge, d: draw([p]) })) };
};
// (runOn: { edge, chamfer }: the stripes of that edge that start 2 px or more in run on, at their end, to the outline of the chamfer, which is drawn before them)
const drawBevel = (edges, given, runOn = null) => {
	let stripes = given;
	const feet = () => stripes.map((list) => list[list.length - 1].to);
	const ring = ringOf;
	const rimAt = (k, foot) => (edges[k].taper ? 0 : rimOf(foot)); // the rim of edge k, when its foot is `foot`
	const polygons = new Map();
	const polygonAt = (u) => {
		const key = Math.round(u * 1e6);

		if (!polygons.has(key)) { polygons.set(key, insetAt(edges, feet(), u)); }

		return polygons.get(key);
	};

	for (let attempt = 0; attempt < 40; attempt++) {
		polygons.clear();

		const depth = feet();
		const fractions = [...new Set([BODY, 1, ...stripes.flatMap((list, k) => list.map((s) => fractionOf(s.to, depth[k], rimAt(k, depth[k]))))])];
		let broken = -1;

		for (const u of fractions) {
			polygonAt(u).forEach((moved, k) => {
				const [was, is] = [sub(edges[k].b, edges[k].a), sub(moved.b, moved.a)];

				if (broken < 0 && (!edges[k].arc || V2) && (dot(was, is) <= 0 || Math.hypot(...is) < 1.5)) { broken = k; } // (an arc too in the new logo: the 7 px of hub at the tip of the arm)
			});
		}

		if (broken < 0) { break; }

		const near = [broken - 1, broken, broken + 1].map((k) => (k + edges.length) % edges.length);

		stripes = stripes.map((list, k) => (near.includes(k) ? list.map((s) => ({ ...s, to: s.to * 0.85 })) : list));
	}

	// The ramp over a chamfer (the tip of the bar) ends in the colour of the band of the bottom edge that lies against it, but the band has been blended with the stripes at its other
	// corner since the ramp took its colour (0xe8 0x64 0x00 against the 0xe6 0x61 0x00 that was measured), and the corner line between them, steep, 12 px long, showed down the face of the bar
	// ("small issues marked in red"). So the ramp takes the colour that the band has at its end now.
	if (runOn) {
		const chamfer = stripes[runOn.chamfer];
		const last = chamfer[chamfer.length - 1];
		const band = last.fill.follow >= 0 ? stripes[runOn.edge][last.fill.follow] : null;
		const first = runOn.edge === (runOn.chamfer + edges.length - 1) % edges.length; // (the bottom edge comes before the chamfer: its stripes end at the chamfer)

		if (band && typeof band.fill !== 'function' && (band.fill.flat || band.fill.c0)) {
			stripes = stripes.map((list, k) => (k === runOn.chamfer ? list.map((s, i) => (i === list.length - 1 ? { ...s, fill: { ...s.fill, c1: band.fill.flat || (first ? band.fill.c1 : band.fill.c0) } } : s)) : list));
		}
	}

	const depth = feet();
	// The levels at which any stripe of any edge begins or ends. The corner of two polygons moves in a straight line from level to level, unless one of the two edges has a taper: then
	// it is a slight curve (1.9 px off the chord at the most, at the notch), and two stripes that are cut along different chords of it do not meet. So where an edge or one of its
	// neighbours has a taper, the end sides of a stripe go through the corners of every level between its own two, and the stripes of both edges follow one line.
	const levels = [...new Set([RIM_U, BODY, 1, ...stripes.flatMap((list, k) => list.map((s) => fractionOf(s.to, depth[k], rimAt(k, depth[k]))))])].sort((p, q) => p - q);
	const bent = (k) => [k - 1, k, k + 1].some((i) => edges[(i + edges.length) % edges.length].taper || edges[(i + edges.length) % edges.length].arc);
	const sag = (from, to, p) => Math.abs(cross(sub(to, from), sub(p, from))) / Math.max(1e-9, Math.hypot(...sub(to, from))); // how far p is off the line from `from` to `to`
	// A corner line that is a curve (a corner of a tapered edge) is drawn as a polyline through the corners of the levels where it is SAG_MIN or more off the chord from the corner of the piece to
	// the corner of the face, for the stripes of BOTH its edges alike: when one edge's stripe followed the polyline and the other's, 0.1 px off it, a chord, a hairline or a wedge of the stripe
	// under them showed along the corner line (the dark red line of the steep edge at the notch of the bottom right piece, a tooth of orange 0.12 px across: "more problems"; and a hole
	// 0.02 px wide at the ring corner of the left bottom piece when only one of the two followed it).
	const curved = edges.map((e, k) => {
		const next = (k + 1) % edges.length;

		if (!(e.taper || edges[next].taper || e.arc || edges[next].arc)) { return false; }

		const [first, last] = [0, 1].map((u) => polygonAt(u)[k].b);

		return levels.some((u) => sag(first, last, polygonAt(u)[k].b) >= SAG_MIN);
	});
	const through = (outer, inner, k, uOuter, uInner, straightA = false, straightB = false) => { // the band of edge k with the end sides through the corners of the levels between the two polygons (straight: an end that lies on a chord)
		const mids = bent(k) ? levels.filter((u) => u > uOuter + 1e-6 && u < uInner - 1e-6).map((u) => polygonAt(u)) : [];
		const [useA, useB] = [!straightA && curved[(k + edges.length - 1) % edges.length], !straightB && curved[k]];

		return mids.length && (useA || useB) ? 'M' + pt(outer[k].a) + edgeTo(outer[k], outer[k].b) + (useB ? mids.map((m) => 'L' + pt(m[k].b)).join('') : '') + 'L' + pt(inner[k].b) + edgeTo(inner[k], inner[k].a) + (useA ? [...mids].reverse().map((m) => 'L' + pt(m[k].a)).join('') : '') + 'Z' : band(outer, inner, k);
	};

	polygons.clear();
	const again = []; // the shapes that are drawn a second time, over the rest
	// Where two edges of very different depths meet (18 px and 7: the lower left corner of the top left piece, 2.3 px of bend, the inner corner of the bottom right piece, where the vertical
	// edge is tapered, 1.6 px) the corner line of the bevel is not straight: it runs proportionally over the body, then the ring of 3 px at the foot has the same width on both edges and
	// turns it towards the bisector, so the band of the deep edge ended in a wedge below the line from the corner of the piece to the corner of its face ("this doesn't seems fixed, follow
	// the red line slope example"), and each way of keeping the thin lines of the ring on their own corner line left a plug, a wedge, a tooth or a spike beside the straight line ("actual line
	// where it all other lines should meet": the line from the outer corner of the piece to the corner of the face, that the user drew over the corner). So at a corner that bends CHORD_BEND
	// or more, every stripe of both edges (the body and the thin lines of the ring) ends on that one straight line, from the end of the rim to the corner of the face, each edge keeping its
	// own depth lines: the stripes of the two edges lie on its two sides and fill the corner between them, with nothing to plug.
	const lineAt = (k, u) => { // the line that edge k has in the polygon at level u (insetAt: a tapered edge has no rim, its taper is for the body only and its ring keeps its width)
		const [e, foot] = [edges[k], depth[k]];

		if (!e.taper) { return offsetOf(e, depthAt(u, foot, rimAt(k, foot))); }

		return offsetOf({ ...e, taper: e.taper.map((s) => Math.max(0, (foot * s - ringOf(foot)) / (foot - ringOf(foot)))) }, depthAt(u, foot, 0), true, fixedAt(u, foot, 0));
	};
	const bandOf = (i) => { // the colour of the last band of edge i, the stripe that holds the end of its body
		const body = depth[i] - ring(depth[i]);
		const s = stripes[i].find((s, n) => (n ? stripes[i][n - 1].to : 0) < body - 0.01 && s.to >= body - 0.01);

		if (!s || typeof s.fill === 'function') { return null; }

		const hexes = s.fill.flat ? [s.fill.flat] : [s.fill.c0, s.fill.c1];

		return [1, 3, 5].map((c) => hexes.reduce((sum, h) => sum + parseInt(h.slice(c, c + 2), 16), 0) / hexes.length);
	};
	const chords = edges.map((e, k) => {
		const next = (k + 1) % edges.length;

		// (not at the two ends of the bottom edge of the bar, whose stripes run on over the chamfer to its outline: the other corners of the bar, its tip and its upper left corner, have one)
		if (runOn && (k === runOn.edge || next === runOn.edge)) { return null; }

		const [bandA, bandB] = [bandOf(k), bandOf(next)];
		// (at the corner of an arc the thin line at the foot of each edge, its last stripe, counts too: where the two lines are two colours, a pale line against an amber one, the colour changes
		// along the corner line even if the bands are one colour, and a line that ends on the bisector overshoots it in a tip, the wedge at the lower right of the left side piece)
		const footOf = (i) => { const f = stripes[i][stripes[i].length - 1].fill; return !f || typeof f === 'function' ? null : (f.flat ? [f.flat] : [f.c0, f.c1]).map((h) => [1, 3, 5].map((c) => parseInt(h.slice(c, c + 2), 16))).reduce((sum, rgb) => sum.map((v, c) => v + rgb[c] / (f.flat ? 1 : 2)), [0, 0, 0]); };
		const [footA, footB] = [footOf(k), footOf(next)];
		const [corner, body, face] = [0, BODY, 1].map((u) => polygonAt(u)[k].b);
		const length = Math.hypot(...sub(face, corner));
		const bend = length > 1e-6 ? Math.abs(cross(sub(face, corner), sub(corner, body))) / length : 0;
		// (only where the corner line bends FOOT_BEND or more: the overshoot of a line that ends on the bisector is a tip of that size, and a line at a shallow angle to the arc made tips 12 px long)
		const apart = Math.max(bandA && bandB ? Math.max(...bandA.map((v, c) => Math.abs(v - bandB[c]))) : 0, footA && footB && (e.arc || edges[next].arc) && bend >= FOOT_BEND ? Math.max(...footA.map((v, c) => Math.abs(v - footB[c]))) : 0);

		if (apart < CHORD_CONTRAST || bend < CHORD_BEND) { return null; }

		// (the line runs from the outer corner of the piece, as the one drawn over the corners: where it lies at a shallow angle to an edge, the end of a stripe of the rim, 1 px wide, is a tip
		// of up to 3 px, and the thin lines of both edges end on it all the same, with no corner line of their own to bend off it)
		// (and whether the outlines of the two edges, their outermost stripes, differ in colour: then the colour changes along the line, and the outlines end on it like the rest; where they are
		// one colour they go round the corner as one outline, and meet along the bisector)
		const outline = (i) => { const f = stripes[i][0].fill; return !f || typeof f === 'function' ? null : (f.flat ? [f.flat] : [f.c0, f.c1]).map((h) => [1, 3, 5].map((c) => parseInt(h.slice(c, c + 2), 16))).reduce((sum, rgb) => sum.map((v, c) => v + rgb[c] / (f.flat ? 1 : 2)), [0, 0, 0]); };
		const [rimA, rimB] = [outline(k), outline(next)];

		return { arc: false, p: corner, d: unit(sub(face, corner)), rimsDiffer: !!(rimA && rimB && Math.max(...rimA.map((v, c) => Math.abs(v - rimB[c]))) >= CHORD_CONTRAST) };
	});
	const liveChord = (c) => c;
	const alongChords = (polygon, k, u, pick) => { // the polygon's edge k with its two ends on the chords of its corners (`pick`: the two that this stripe uses)
		const [start, end] = pick;

		if (!start && !end) { return polygon; }

		// (in the rim the corner lines are the bisectors: the chord carried back there, to the overlap of a stripe that begins at the end of the rim, can leave the piece, past the outline of the
		// next edge, and throw the end of the stripe out in a spike. Then the overlap ends where its line meets that outline: it stays a line parallel to the edge, a line that is nearly
		// vertical stays exactly so, and the end lies a little off the chord, 0.3 px at the most)
		const own = lineAt(k, u);
		const rim = u < RIM_U + 1e-9;
		const [before, after] = [(k + edges.length - 1) % edges.length, (k + 1) % edges.length];
		const corner = (chord, was, neighbour) => {
			const p = meet(own, chord, was);

			return rim && dot(sub(p, edges[neighbour].a), edges[neighbour].nIn) < 0 ? meet(own, { arc: false, p: edges[neighbour].a, d: edges[neighbour].d }, was) : p;
		};

		return polygon.map((m, i) => (i === k ? { ...m, a: start ? corner(start, m.a, before) : m.a, b: end ? corner(end, m.b, after) : m.b } : m));
	};
	const order = [...stripes.keys()].sort((p, q) => (runOn && q === runOn.chamfer ? 1 : 0) - (runOn && p === runOn.chamfer ? 1 : 0)); // the chamfer first, so that the stripes that run on to it lie over it
	// (a fill that is fitted to the picture is fitted once for the whole stripe, so that its two pieces, when it is cut, have one colour)
	const colours = stripes.map((list, k) => list.map((s, j) => {
		const from = j ? list[j - 1].to : 0;

		return paint(typeof s.fill === 'function' ? s.fill(polygonAt(from > 0 ? fractionOf(Math.max(0, from - 0.6), depth[k], rimAt(k, depth[k])) : 0), polygonAt(fractionOf(s.to, depth[k], rimAt(k, depth[k]))), k) : s.fill);
	}));

	// Two stripes of one colour each that lie against each other at a corner, a few levels apart (the dark rim of the two edges at the tip of the left bottom piece, 0xb3 0x45 against 0xb5 0x46;
	// the bands of the body, 0xeb 0x69 against 0xea 0x67), show the corner line as a faint seam: each is set to the mean of the two (weighted by how much of the corner they share).
	// (Stripes with a gradient, and corners where the two colours are far apart, are left as they are.)
	const flat = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : null);
	const shares = stripes.map((list, k) => list.map((s, j) => [fractionOf(j ? list[j - 1].to : 0, depth[k], rimAt(k, depth[k])), fractionOf(s.to, depth[k], rimAt(k, depth[k]))]));
	const joined = colours.map((list) => [...list]);

	if (!runOn) {
		edges.forEach((e, k) => {
			const next = (k + 1) % edges.length;

			if (e.arc || edges[next].arc) { return; }

			colours[k].forEach((ca, i) => colours[next].forEach((cb, j) => {
				const [a, b] = [flat(ca), flat(cb)];
				const overlap = Math.min(shares[k][i][1], shares[next][j][1]) - Math.max(shares[k][i][0], shares[next][j][0]);

				if (!a || !b || overlap <= 0.02 || ca === cb) { return; }

				const apart = Math.max(...a.map((v, ch) => Math.abs(v - b[ch])));

				if (apart > 0 && apart <= JOIN_COLOUR) {
					const mean = hex(a.map((v, ch) => (v + b[ch]) / 2));

					joined[k][i] = mean;
					joined[next][j] = mean;
				}
			}));
		});

		joined.forEach((list, k) => list.forEach((c, j) => { colours[k][j] = c; }));
	}

	// The outermost stripe of every edge (the rim, 1 px) is drawn after the other stripes of all the edges: the body of one edge, drawn after the rim of its neighbour, lay over that rim at an
	// acute corner (the tip of the right bottom piece: the orange of the body ran in between the two rims, 1.5 px long, "lines don't meet correctly").
	const passes = [[1, Infinity], [0, 0]];
	const [early, firstOf] = [[], []]; // (the slivers of the rims that end on a hip, and where the stripes of each edge begin in `shapes`: see `slivers`)

	passes.forEach(([lowest, highest]) => order.forEach((k) => {
		if (lowest === 1) { firstOf[k] = shapes.length; }

		const list = stripes[k];
		const body = depth[k] - ring(depth[k]); // how deep the proportional part ends and the ring begins: the corner lines bend there
		const straightBody = !!(chords[k] && chords[(k + edges.length - 1) % edges.length]); // (both ends of the edge on a chord: the end lines do not bend there)

		for (let j = Math.min(list.length - 1, highest); j >= lowest; j--) {
			const [from, to] = [j ? list[j - 1].to : 0, list[j].to];
			const cuts = [[from, to]]; // a stripe across the end of the rim or of the body is cut there: on both sides of it the corner lines are straight

			for (const at of [straightBody ? 0 : body, rimAt(k, depth[k])].filter(Boolean).sort((p, q) => q - p)) { // (from the last cut back, so that each piece keeps its place in the list)
				const i = cuts.findIndex(([x, y]) => x < at - 0.5 && y > at + 0.5);

				if (i >= 0) { cuts.splice(i, 1, [cuts[i][0], at], [at, cuts[i][1]]); }
			}
			const colour = colours[k][j];

			for (let c = cuts.length - 1; c >= 0; c--) {
				const [a, b] = cuts[c];
				const [uOuter, uInner] = [a > 0 ? fractionOf(Math.max(0, a - 0.6), depth[k], rimAt(k, depth[k])) : 0, fractionOf(b, depth[k], rimAt(k, depth[k]))];
				let [outer, inner] = [polygonAt(uOuter), polygonAt(uInner)];

				// A stripe that begins where the body ends, with its overlap 0.6 px back into the body, had the ends of the overlap on the corner line of the body and its own ends on that
				// of the ring: the line between them, shallow where the angle of the corner is wide, was a tooth of 2.7 px that stood out of the next edge's stripes (the dark red line of the
				// slanted edge of the top right piece, where it meets the vertical one: "small issue marked in red box"). So the overlap ends along the corner line of the ring, carried on
				// past the stripe's own corners.
				for (const [at, from0, to0] of [[body, BODY, 1]]) { // the bend of the corner lines at the end of the body (at the end of the rim the two lines lie close, the stripe begins 0.6 px before it, and carrying the line back threw its end 2 px out past the outline corner)
					if (at && a > 0 && Math.abs(a - at) <= 0.01 && uOuter < from0 - 1e-9 && !edges[k].arc && !edges[k].taper) {
						const [ring0, ring1] = [polygonAt(from0)[k], polygonAt(to0)[k]];
						const [lineA, lineB] = [[inner[k].a, sub(ring1.a, ring0.a)], [inner[k].b, sub(ring1.b, ring0.b)]];
						const own = offsetOf(edges[k], depthAt(uOuter, depth[k], rimAt(k, depth[k])));
						const [na, nb] = [lineA, lineB].map(([p, d]) => (Math.hypot(...d) < 1e-6 ? null : meet(own, { arc: false, p, d: unit(d) }, p)));

						if (na && nb) { outer = outer.map((m, i) => (i === k ? { ...m, a: na, b: nb } : m)); }
					}
				}

				const straight = [false, false]; // (the ends of this piece that lie on a chord)

				// (the outermost stripe, the rim, 1 px, does not: its two edges' rims are one dark outline that goes round the corner, and a line along the straight line to the corner of the face, at a
				// shallow angle to one of the edges, gave its inner side a step 0.8 px high where the two rims meet. The rim meets the next edge's along the bisector, over the other stripes
				// that end on the straight line, which is seen from the inner side of the rim on, along the line that was drawn over the corner)
				const [chordBefore, chordAfter] = [chords[(k + edges.length - 1) % edges.length], chords[k]].map((c) => (c && (a > 0 || c.rimsDiffer) ? c : null));

				if (chordBefore || chordAfter) { [outer, inner] = [alongChords(outer, k, uOuter, [chordBefore, chordAfter]), alongChords(inner, k, uInner, [chordBefore, chordAfter])]; straight[0] = !!chordBefore; straight[1] = !!chordAfter; }

				// The outermost stripe of each of two edges that meet in a corner is about 1 px wide, but the same part of the way to the foot (the same level) on neither of them where one has a taper
				// (it has no rim) or the two are of different depths: the corners of two polygons at one level are not the ends of those two stripes, and the end lines of the two stripes, from the
				// corner of the piece to where each one's inner line ends, were two lines a wedge apart, with the body showing in it (the tip of the right bottom piece: "fix seam", "lines don't
				// meet correctly"). So the inner corner of the two stripes is the point where their inner lines meet, and both end on the line from the corner of the piece to it.
				if (a === 0 && Math.abs(b - stripes[k][0].to) < 1e-9 && !runOn) {
					const [before, after] = [(k + edges.length - 1) % edges.length, (k + 1) % edges.length];
					const levelOf = (i) => fractionOf(Math.min(stripes[i][0].to, rimAt(i, depth[i]) || Infinity), depth[i], rimAt(i, depth[i])); // (an edge whose first stripe is a wide band, the edge along a seam: its rim is the 1 px that it is cut at)
					const meetAt = (i, j, was) => (edges[i].arc && edges[j].arc ? null : meet(lineAt(i, levelOf(i)), lineAt(j, levelOf(j)), was));
					const [na, nb] = [chordBefore ? null : meetAt(before, k, inner[k].a), chordAfter ? null : meetAt(k, after, inner[k].b)];

					if (na || nb) { inner = inner.map((m, i) => (i === k ? { ...m, a: na || m.a, b: nb || m.b } : m)); }

					if (na) { straight[0] = true; } // (the end side is the straight line from the corner of the piece to that point, not a polyline through the corners of the levels)

					if (nb) { straight[1] = true; }
				}

				// Every coordinate is rounded to 0.01 px, so the end lines of the stripes of one edge, which lie on one corner line, are 0.005 px apart at the most; the end of the 0.6 px that a stripe is
				// drawn back over the one before it could lie that far past the end of the stripe on top of it, and a hairline of its colour (the bright thin line at the foot of the vertical edge of the
				// left bottom piece, 0xfc 0x8d, against the 0xe3 0x5f of the band) ran along the corner line for 0.6 px: "seams present". So the two corners of that overlap are drawn back along the
				// edge by END_BACK, a little more than the rounding.
				// (not at a corner with an arc: its end line is a chord of the curved corner line, and the stripe drawn back left a hole 0.03 px wide between it and the arc's stripe)
				// (nor at an end that lies on a hip: its side is straight from the overlap's corner to the stripe's inner corner, and the corner drawn back 0.1 px along the edge left the visible part
				// of that side up to 0.09 px off the hip, a slit between the stripe and the line where the slivers of the stripes of the other edge showed: the yellow dot at the end of the pale
				// band, "more issues")
				if (a > 0 && !edges[k].arc) { const [pulled, pushed] = [straight[0] || edges[(k + edges.length - 1) % edges.length].arc ? 0 : END_BACK, straight[1] || edges[(k + 1) % edges.length].arc ? 0 : END_BACK]; outer = outer.map((m, i) => (i === k ? { ...m, a: add(m.a, mul(edges[k].d, pulled)), b: sub(m.b, mul(edges[k].d, pushed)) } : m)); }

				const bleeding = outer; // (the slivers across the end line are made from the outer level, with its ends on the chord where there is one)

				const foot = j === list.length - 1 && c === cuts.length - 1;

				const bits = slivers(bleeding, inner, k, foot ? polygonAt(fractionOf(b + FACE_BLEED, depth[k], rimAt(k, depth[k]))) : null, runOn && k === runOn.edge && a >= 2 ? offsetOf(edges[runOn.chamfer], 1) : null, [a === 0 && !!chordBefore, a === 0 && !!chordAfter]);
				const main = through(outer, inner, k, uOuter, uInner, straight[0], straight[1]);
				const drawn = `<path d="${main}${bits.d}" fill="${colour}"/>`;

				shapes.push(drawn);

				if (a === 0 && j === 0) { rimTints.push(main); } // (the rim, tinted again at the end: see `rimTints`)
				bits.early.forEach(({ edge, d }) => early.push({ edge, tag: `<path d="${d}" fill="${colour}"/>` }));

				if (runOn && k === runOn.chamfer && j === 0) { again.push(drawn); }
			}
		}
	}));

	// (the slivers of the rims that end on a hip go in before the stripes of the edge that they lie under, last first, so that the places of the ones before do not move)
	[...early].sort((p, q) => firstOf[q.edge] - firstOf[p.edge]).forEach(({ edge, tag }) => shapes.splice(firstOf[edge], 0, tag));

	// The rim of the chamfer is drawn again over everything: the stripes of the bottom edge run on over the chamfer and, where they end at the foot of its outline, a needle of the band
	// 0.3 px wide and 1.5 px long lay over the rim at the corner, between the rim of the chamfer and the rim of the bottom edge ("small issues marked in red", the foot of the slanted edge).
	shapes.push(...again);

	return polygonAt(1);
};

const CHAMFER = 4; // the least depth of the bevel of a chamfer (an edge shorter than 30 px)

// Where two bevels meet in a corner, the stripes of the two edges that lie against each other (the same part of the way from the corner of the piece to the corner of its face) end in
// the colours that each edge has over its whole length. Where the picture has one band running round the corner, the two colours differ a little (a pale band 24 of 255 apart, the top
// left corner of the bottom right piece: "we should fix where the lines meet") and the corner line shows. So the two ends that lie against each other are moved halfway towards one
// another, when they are 4 to 30 apart: that is a band that goes on round the corner (further apart is a bevel that is lit on one edge and not on the next: the picture has the step).
// A stripe that is one colour along its edge takes the new colour whole (a move is 15 of 255 at the most, and a ramp is a gradient more in the file: 105 KB with them, 91 without), a ramp
// has the colour moved at its end. (An edge of 30 px or less, a chamfer, and fills that are fitted to the picture later are left alone.)
const blendCorners = (edges, stripes, least = 4, most = BLEND_MAX) => {
	const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
	const plain = (list) => list && list.every((s) => typeof s.fill !== 'function' && (s.fill.flat || s.fill.c0));
	const ends = (fill, atEnd) => rgb(fill.flat || (atEnd ? fill.c1 : fill.c0));
	const ranges = (list, e) => { const foot = list[list.length - 1].to; const rim = e.taper ? 0 : rimOf(foot); return list.map((s, i) => [fractionOf(i ? list[i - 1].to : 0, foot, rim), fractionOf(s.to, foot, rim)]); };
	const moved = stripes.map((list) => (plain(list) ? list.map((s) => ({ ...s, fill: { ...s.fill } })) : list));
	const set = (s, atEnd, colour) => { s.fill = s.fill.flat ? { flat: hex(colour) } : { ...s.fill, [atEnd ? 'c1' : 'c0']: hex(colour) }; };

	edges.forEach((e, k) => {
		const next = (k + 1) % edges.length;
		const [A, B] = [moved[k], moved[next]];

		if (!plain(stripes[k]) || !plain(stripes[next]) || edgeLength(e) < 30 || edgeLength(edges[next]) < 30) { return; }

		const [ra, rb] = [ranges(A, e), ranges(B, edges[next])];
		const [forA, forB] = [A.map(() => []), B.map(() => [])];

		A.forEach((sa, i) => B.forEach((sb, j) => {
			const overlap = Math.min(ra[i][1], rb[j][1]) - Math.max(ra[i][0], rb[j][0]);
			const [ca, cb] = [ends(sa.fill, true), ends(sb.fill, false)];
			const apart = Math.max(...ca.map((v, ch) => Math.abs(v - cb[ch])));

			if (overlap > 0.02 && apart >= least && apart <= most) { forA[i].push({ w: overlap, c: cb }); forB[j].push({ w: overlap, c: ca }); }
		}));

		const towards = (own, others) => { const w = others.reduce((s, o) => s + o.w, 0); return own.map((v, ch) => (v + others.reduce((s, o) => s + o.w * o.c[ch], 0) / w) / 2); };
		const [endsA, startsB] = [A.map((s) => ends(s.fill, true)), B.map((s) => ends(s.fill, false))]; // (before any of them is moved: both sides of the corner meet the same colours)

		A.forEach((s, i) => { if (forA[i].length) { set(s, true, towards(endsA[i], forA[i])); } });
		B.forEach((s, j) => { if (forB[j].length) { set(s, false, towards(startsB[j], forB[j])); } });
	});

	return moved;
};

// Where the picture runs on round a corner (the notch of the left side piece: its upper edge is orange there and the edge below it a soft yellow, with no line between them in the
// picture; the tip of that piece, where the pale band along its left edge goes dark as it reaches the bottom band: "we should fix the areas marked in red"), the colour that a band
// has over the whole of its edge is not the colour it has at the corner. So the end of each band at a corner (a stripe 2.5 px or more thick, of an edge of 30 px or more) is read from
// the picture itself: 1.5 px in from the corner line, at the middle of the stripe. Where that is PIN_MIN or more of 255 off the end colour a ramp has, the ramp ends in it; a stripe of one colour
// is made a ramp only where it is more than PIN_FLAT off (a ramp is a gradient more in the file).
const pinCorners = (edges, stripes) => {
	const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
	const plain = (list) => list && list.every((s) => typeof s.fill !== 'function' && (s.fill.flat || s.fill.c0));
	const feet = stripes.map((list) => (list && list.length ? list[list.length - 1].to : 1));
	const moved = stripes.map((list) => (plain(list) ? list.map((s) => ({ ...s, fill: { ...s.fill } })) : list));

	edges.forEach((e, k) => {
		const list = moved[k];

		if (!plain(stripes[k]) || edgeLength(e) < 30) { return; }

		[false, true].forEach((atEnd) => {
			list.forEach((s, i) => {
				const from = i ? list[i - 1].to : 0;

				if (s.to - from < 2.5 || s.to - from > 14) { return; }

				const corner = insetAt(edges, feet, fractionOf((from + s.to) / 2, feet[k], e.taper ? 0 : rimOf(feet[k])))[k][atEnd ? 'b' : 'a'];
				const sample = colourSoft(add(corner, mul(tangent(e, atEnd), atEnd ? -1.5 : 1.5)));
				const own = rgb(s.fill.flat || (atEnd ? s.fill.c1 : s.fill.c0));
				const apart = Math.max(...own.map((v, ch) => Math.abs(v - sample[ch])));

				if (apart > PIN_FAR) { return; } // (further off, the drawing's corner lies off the picture's and the sample is of the next edge's band)

				if (s.fill.flat) {
					if (apart > PIN_FLAT && s.fill.axis) { s.fill = { x1: s.fill.axis[0], y1: s.fill.axis[1], x2: s.fill.axis[2], y2: s.fill.axis[3], c0: atEnd ? s.fill.flat : hex(sample), c1: atEnd ? hex(sample) : s.fill.flat }; }
				} else if (apart >= PIN_MIN) {
					s.fill = { ...s.fill, [atEnd ? 'c1' : 'c0']: hex(sample) };
				}
			});
		});
	});

	return moved;
};

// The thin lines at the foot of two bevels that meet in a corner are one line in the picture, going round it, in one colour; each edge's has the mean colour of its own end (a ramp from the
// middle of the edge to its end), so at a corner the two lines lay against each other in different colours: a pale line against an orange one (the right piece at the bottom, where the
// pale line of its vertical edge meets the line of the slanted one: "small problems", boxes on the inner corners, and in 25 more corners, from 40 to 216 of 255 apart). So where two thin
// stripes of the ring face each other and their ends are more than BLEND_MAX apart, the darker end is moved MEET of the way to the brighter one, which stays (the picture's foot line is bright at the corner, and goes on bright round it: its colour there is read to see that
// the stripes are the line, 1 px in along the first edge, and not the band of the next edge): they meet in about one colour, and no line is weakened where it is right.
const END_BACK = 0.1; // px
const SAG_MIN = 0.1; // the least distance (px) that the corner line of a tapered edge must lie off its chord, at some level, for the ends of the stripes to be polylines through the corners of the levels
const JOIN_COLOUR = 10; // two flat colours of stripes that lie against each other at a corner, this far apart (of 255) at the most, are made one
const JOIN_LEAST = 2; // the least and the most (of 255) that the ends of two stripes that lie against each other at a corner may be apart for the last blend to join them
const JOIN_MOST = 16;
const MEET = 0.85;
const MEET_APART = 100; // the least distance (of 255) between two facing ends for the nearer one to be followed
const meetLines = (edges, stripes) => {
	const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
	const plain = (list) => list && list.every((s) => typeof s.fill !== 'function' && (s.fill.flat || s.fill.c0));
	const feet = stripes.map((list) => (list && list.length ? list[list.length - 1].to : 1));
	const ends = (fill, atEnd) => rgb(fill.flat || (atEnd ? fill.c1 : fill.c0));
	const rangesOf = (list, e) => { const foot = list[list.length - 1].to; const rim = e.taper ? 0 : rimOf(foot); return list.map((s, i) => [fractionOf(i ? list[i - 1].to : 0, foot, rim), fractionOf(s.to, foot, rim)]); };
	const moved = stripes.map((list) => (plain(list) ? list.map((s) => ({ ...s, fill: { ...s.fill } })) : list));
	const ramp = (s, atEnd, colour) => { // a stripe of one colour becomes a ramp that has the new colour at that end (it needs its axis)
		if (s.fill.flat) {
			if (!s.fill.axis) { return false; }

			s.fill = { x1: s.fill.axis[0], y1: s.fill.axis[1], x2: s.fill.axis[2], y2: s.fill.axis[3], c0: atEnd ? s.fill.flat : hex(colour), c1: atEnd ? hex(colour) : s.fill.flat };
		} else { s.fill = { ...s.fill, [atEnd ? 'c1' : 'c0']: hex(colour) }; }

		return true;
	};

	edges.forEach((e, k) => {
		const next = (k + 1) % edges.length;
		const [A, B] = [moved[k], moved[next]];

		if (!plain(stripes[k]) || !plain(stripes[next]) || edgeLength(e) < 30 || edgeLength(edges[next]) < 30 || e.arc || edges[next].arc) { return; }

		const [ra, rb] = [rangesOf(A, e), rangesOf(B, edges[next])];

		A.forEach((sa, i) => B.forEach((sb, j) => {
			const [from, to] = [Math.max(ra[i][0], rb[j][0]), Math.min(ra[i][1], rb[j][1])];
			const [ca, cb] = [ends(sa.fill, true), ends(sb.fill, false)];
			const apart = Math.max(...ca.map((v, ch) => Math.abs(v - cb[ch])));
			const thin = (list, n, e2) => { const foot = list[list.length - 1].to; return list[n].to - (n ? list[n - 1].to : 0) < 2.5 && list[n].to > foot - 3.5; };

			if (to - from <= 0.02 || i !== A.length - 1 || j !== B.length - 1 || apart <= MEET_APART || !thin(A, i, e) || !thin(B, j, edges[next])) { return; } // (the last stripe of each: the foot line, the one line that goes round the corner; the others face a line of another kind where the two edges have theirs at different depths)

			const corner = insetAt(edges, feet, (from + to) / 2)[k].b;
			const sample = colourSoft(sub(corner, mul(tangent(e, true), 1)));
			const [dA, dB] = [ca, cb].map((own) => Math.max(...sample.map((v, ch) => Math.abs(v - own[ch]))));

			if (Math.min(dA, dB) > 70) { return; } // (the sample is far from both: it is the band of the next edge, the drawing's corner lies off the picture's)

			const toward = (own, goal) => own.map((v, ch) => v + (goal[ch] - v) * MEET);

			const light = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];

			if (light(ca) >= light(cb)) { ramp(sb, false, toward(cb, ca)); } else { ramp(sa, true, toward(ca, cb)); } // (the end that is nearer the picture's colour stays: a line is not weakened where it is right)
		}));
	});

	return moved;
};

// a gear piece: the bevel of each edge is the stripes measured on the picture (bevelStripes); an edge too short to measure has the old rule, a lit band of two tones (6 px, then 10
// more) where it faces the light, one band (13 px) where it faces away, a narrow one (8 px) between.
for (const piece of PIECES) {
	const edges = edgesOf(piece.corners, piece.arcs);

	ink.push(...outlinePoints(edges));
	const fallback = (e) => { const lit = dot(mul(e.nIn, -1), unit(LIGHT)); return (lit > 0.35 ? [6, 16] : lit < -0.35 ? [13] : [8]).map((to) => ({ to, fill: (outer, inner, k) => fitFill(pixelsIn(bandPoints(outer, inner, k), 1.4)) })); };

	bases.push(`<path d="${closed(edges)}"/>`);

	// (the edges as the picture has them where an edge is not where it was: see `standIns`)
	const stand = piece.standIns ? piece.standIns() : {};
	const standOf = (k) => stand[(k + edges.length) % edges.length] || edges[(k + edges.length) % edges.length];
	const measured = edges.map((e, k) => bevelStripes(standOf(k), 0, [standOf(k - 1), standOf(k + 1)]));

	edges.forEach((e, k) => { if (measured[k] && measured[k].taper && (stand[k] || edgeLength(e) >= 30)) { e.taper = measured[k].taper; } }); // (not a chamfer: it takes the stripes of its neighbour)
	let runOn = null; // the edge whose stripes run on to a chamfer, and the chamfer
	const flat = (fill) => (fill.flat ? fill : { flat: hex([1, 3, 5].map((i) => (parseInt(fill.c0.slice(i, i + 2), 16) + parseInt(fill.c1.slice(i, i + 2), 16)) / 2)) });
	const stripes = edges.map((e, k) => {
		if (edgeLength(e) < 30 && !stand[k]) { // a chamfer (the tip of the bar of the "e" has one, 23 px): what is measured across it is mostly its two corners, so it takes the stripes of the longer neighbour that faces the same way
			const options = [k - 1, k + 1].map((i) => (i + edges.length) % edges.length).filter((i) => measured[i] && edgeLength(edges[i]) > edgeLength(e));

			if (options.length) {
				const like = options.reduce((a, b) => (dot(edges[a].nIn, e.nIn) > dot(edges[b].nIn, e.nIn) ? a : b));

				// What the picture has at the tip of the bar: the yellow and the red line along the bottom of the face run on to the tip, the pale bevel of the upper edge lies over them and the
				// dark band under them, the chamfer itself having hardly any bevel (reported, with a red box on the tip and the picture beside it: "i think there is an issue there"). The
				// chamfer took the 17 px of the bottom edge as they were, the dark band with its two lines, its face corner lay that deep, and a dark wedge stood over the red line, where the
				// picture has the yellow. So the chamfer has a rim (the one of the bottom edge) and a band as deep as the face corner allows (the corner where the bevels of its two neighbours
				// meet, and a little more, so that its own edge in the face keeps a length: shallower it turns round, and the stripes of its neighbours are made thinner until it does not),
				// in a colour fitted to the picture along it: yellow where the lines meet it, dark orange at its lower end.
				const [before, after] = [k - 1, k + 1].map((i) => (i + edges.length) % edges.length);
				const corner = [before, after].every((i) => measured[i] && !edges[i].arc) ? meet(offsetOf(edges[before], measured[before][measured[before].length - 1].to), offsetOf(edges[after], measured[after][measured[after].length - 1].to), e.a) : null;

				if (corner) {
					runOn = { edge: like, chamfer: k };

					const list = measured[like];
					const wide = list.reduce((best, s, i) => (s.to - (i ? list[i - 1].to : 0) > best.thick ? { thick: s.to - (i ? list[i - 1].to : 0), to: s.to, fill: s.fill } : best), { thick: 0 }); // the dark band
					const widest = wide.fill;
					// The stripes of the bottom edge run on over the chamfer (drawn after it, see `runOn`), so what shows of it is a sliver between them and the pale bevel above: the ramp runs
					// across the lines, from the level of the yellow one (c0) to the end of the dark band (c1), and the sliver is yellow.
					const base = like === before ? edges[like].b : edges[like].a; // the end of the bottom edge at the chamfer
					const level = (depth) => add(base, mul(edges[like].nIn, depth));
					const [glow, tip] = [level(list[list.length - 1].to), level(wide.to)];

					// the colour: the yellow line of the bottom edge at the tip, the dark band halfway down (a fit to the picture along the chamfer came out red at its lower end), both as they
					// are at the end of their edge where the chamfer is (the stripes are ramps along their edge: its first end has c0, its last c1), so that the glow goes on from the line
					const atChamfer = (fill) => fill.flat || (like === before ? fill.c1 : fill.c0);

					// Above the lines (towards the face) the band is the pale bevel of the upper edge, as in the picture: the ramp began in the yellow of the line, at the middle of the last two stripes,
					// and that yellow, 1.2 px of it above the line and brighter than the picture's, stood out as a stub where the line goes on over the chamfer, thicker than the line itself and ending
					// in a step at the corner (reported, with a red box on the tip: "small issue marked in red box"). So the ramp begins at the top of the line, in the colour of the picture just above it.
					const above = colourSoft(add(level(list[list.length - 1].to + 1.3), mul(edges[like].d, dot(sub(mul(add(e.a, e.b), 0.5), base), edges[like].d) * 0.5)));

					// (`follow`: which stripe of the bottom edge it ends in the colour of, see drawBevel)
					return [{ to: 1, fill: flat(list[0].fill) }, { to: Math.max(CHAMFER, dot(sub(corner, e.a), e.nIn) + 1.5), fill: { x1: glow[0], y1: glow[1], x2: tip[0], y2: tip[1], c0: hex(above), c1: atChamfer(widest), follow: list.findIndex((s) => s.to === wide.to) } }];
				}

				return measured[like].map((s) => ({ to: s.to, fill: flat(s.fill) }));
			}
		}

		return measured[k] || fallback(e);
	});
	// (the corner colours are blended once more at the end, from JOIN_LEAST to JOIN_MOST apart: pinning the ends of the bands to the picture, after the first blend, put a step back into a band that
	// goes on round a corner, 8 of 255 at the left bottom piece, a faint line across the corner: "seams present")
	const face = drawBevel(edges, blendCorners(edges, meetLines(edges, pinCorners(edges, blendCorners(edges, stripes))), JOIN_LEAST, JOIN_MOST), runOn);

	shapes.push(shape(closed(face), outlinePoints(face), 2.5));
	// (an edge with a taper has no rim: the thin dark line is drawn along it, from corner to corner of the line 0.5 px inside its outline)
	const ring = inset(edges, edges.map(() => 0.5), false);

	edges.forEach((e, k) => { if (e.taper) { outlines.push(`<path d="M${pt(ring[k].a)}${edgeTo(ring[k], ring[k].b)}"/>`); } });
}

// The ridge between two faces of a crystal is a pair of thin lines in the picture: a bright yellow one on the side that faces the light and, right beside it (1 to 4 px), a dark red
// one, its shadow. The faces (fitted away from their borders) have neither. At a point of the ridge the bright line is the pixel across it, up to 6 px either side (the drawing
// has moved the junction a little), that is lightest against the pixels 3 px away on both sides, and the shadow is the darkest pixel within 4 px of it, on whichever side it
// lies in the picture (where nothing is lighter by 20 of 255 the darkest line is the ridge, with no shadow). Along the ridge each line has two colours, the mean near the junction and
// the mean near the corner, and fades out towards the corner (a ridge runs out into its tip).
const ridgeLines = (from, to, traced = to) => { // traced: the corner that the picture's ridge runs to (it differs from `to` where the drawing has moved the corner)
	const delta = sub(traced, from);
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
	const a = add(from, mul(sub(to, from), 0.3));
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
// Two lines that meet on an edge they share (two bright lines in a mitre, two dark lines round a junction, a bright line and its shadow) are both anti-aliased there, and each lets some of
// what lies under them through: a hairline of the face along every mitre and between a line and its shadow, which shows as soon as the drawing is zoomed in (reported, with three crops of
// the junctions of the crystals: "there are still seams and gaps where the lines meet in the middle"). So every line is also stroked in its own colour SEAM wide: it reaches SEAM / 2 past
// its polygon on every side, over the line next to it, and the polygon is that much narrower so that the line keeps its width (RIDGE and SHADOW are what is seen). A shadow reaches UNDER
// farther in, under the bright line, which is drawn over it.
const SEAM = 0.5;
const UNDER = 0.6;
const ROOM = 0.9; // how far inside the outline of a crystal the sides of a ridge line stay until it narrows into the tip
const seamed = (lo, hi, side) => [lo + SEAM / 2 - (side > 0 ? UNDER : 0), hi - SEAM / 2 + (side < 0 ? UNDER : 0)]; // the polygon's side edges of a line seen from lo to hi, a shadow (side not 0) reaching under the bright line on its inner side
// a crystal: its faces, each filled from the picture, and its ridges
for (const crystal of CRYSTALS) {
	SAMPLE = crystal.sample || null;
	const edges = edgesOf(crystal.corners, crystal.arcs);

	ink.push(...outlinePoints(edges));
	const corner = (i) => (i === 'J' ? crystal.junction : crystal.corners[i]);
	const arcEdge = edges.find((e) => e.arc);
	const J = crystal.junction;

	// The corners of a crystal are sharp, and the ridge that leads to one of them runs at a few degrees to the edge there (to the arc round the ball, 2 degrees at the base corners of the top
	// crystal), so a straight line ran along the outline for tens of px and touched it ("lines should be in the middle of the tips, now it touches"). A line that bends in a corner halfway
	// ("instead of the extreme bend, make the lines a curve that goes to the middle of the tip") was not the answer either: each ridge is an arc of a circle from the junction to its corner,
	// the one that arrives along the bisector of the tip, in the middle of it. The edge between the two faces beside it is that arc, and so are the sides of the lines on it. The tip of a
	// line is the corner of the hull, the outline 0.4 px in. (A ridge that already runs along its bisector, the one to the point of the top crystal, stays straight.)
	const hullEdges = inset(edges, edges.map(() => 0.4));
	const tips = hullEdges.map((e) => e.b);
	const ridges = crystal.corners.map((c, k) => {
		const [back, forward] = [mul(tangent(hullEdges[k], true), -1), tangent(hullEdges[(k + 1) % edges.length], false)]; // away from the tip along the edge before it and along the edge after it
		const bisector = unit(add(back, forward));
		const normal = [-bisector[1], bisector[0]];
		const chord = sub(J, c);
		const side = dot(normal, chord);

		if (Math.abs(side) < 0.05) { return { c, straight: true }; }

		const s = dot(chord, chord) / (2 * side); // the centre lies on the normal to the bisector at the corner, as far from it as from the junction
		const O = add(c, mul(normal, s));
		let turn = Math.atan2(c[1] - O[1], c[0] - O[0]) - Math.atan2(J[1] - O[1], J[0] - O[0]);

		while (turn > Math.PI) { turn -= 2 * Math.PI; }
		while (turn < -Math.PI) { turn += 2 * Math.PI; }

		return { c, straight: false, O, R: Math.abs(s), phi: Math.atan2(J[1] - O[1], J[0] - O[0]), turn, sweep: turn > 0 ? 1 : 0 };
	});
	// the point of a ridge t of the way from the junction to its corner, w to the n side of it (n is the normal of its direction there: to the left of the direction of travel)
	const pointOn = (q, t, w) => {
		if (q.straight) { const d = unit(sub(q.c, J)); return add(add(J, mul(sub(q.c, J), t)), mul([-d[1], d[0]], w)); }

		const angle = q.phi + q.turn * t;
		const u = [Math.cos(angle), Math.sin(angle)];
		const travel = q.sweep ? [-u[1], u[0]] : [u[1], -u[0]];

		return add(add(q.O, mul(u, q.R)), mul([-travel[1], travel[0]], w));
	};
	const travelAt = (q, t) => { // the direction of a ridge t of the way from the junction to its corner
		if (q.straight) { return unit(sub(q.c, J)); }

		const angle = q.phi + q.turn * t;
		const u = [Math.cos(angle), Math.sin(angle)];

		return q.sweep ? [-u[1], u[0]] : [u[1], -u[0]];
	};
	const heading = (q) => travelAt(q, 0); // the direction of a ridge at the junction
	const radiusAt = (q, w) => Math.max(1, q.R + (q.sweep ? -w : w)); // the radius of the arc that lies w to the n side of the ridge
	const arcTowards = (q, w, to, flag) => (q.straight ? 'L' + pt(to) : 'A' + num(radiusAt(q, w)) + ' ' + num(radiusAt(q, w)) + ' 0 0 ' + flag + ' ' + pt(to));
	const ridgeAlong = (k, forward) => { // from the junction to corner k and back: the path, and the points on it for the colours of the faces
		const q = ridges[k];
		const samples = q.straight ? [] : [0.2, 0.4, 0.6, 0.8].map((t) => pointOn(q, t, 0));

		return forward ? { d: arcTowards(q, 0, q.c, q.sweep), points: [...samples, q.c] } : { d: arcTowards(q, 0, J, 1 - q.sweep), points: [...samples.reverse(), J] };
	};

	bases.push(`<path d="${closed(edges)}"/>`);

	for (const face of crystal.faces) {
		const items = face.filter((item) => item !== 'arc');
		const parts = ['M' + pt(corner(items[0]))];
		const points = [corner(items[0])];

		items.forEach((item, i) => {
			const next = items[(i + 1) % items.length];

			if (item === 'J' && next !== 'J') { const got = ridgeAlong(next, true); parts.push(got.d); points.push(...got.points); } // along the ridge to the corner
			else if (next === 'J') { const got = ridgeAlong(item, false); parts.push(got.d); points.push(...got.points); } // and back along one
			else if (face.includes('arc') && face[face.indexOf(item) + 1] === 'arc') { // the arc round the ball, from the corner where it starts to the one where it ends
				const e = arcEdge;
				const start = corner(item) === e.a ? e.a : e.b;

				parts.push(arcTo(e, start) + pt(corner(next)));
				points.push(...(start === e.a ? along(e, 16).slice(1) : along({ ...e, a: e.b, b: e.a, turn: -e.turn }, 16).slice(1)), corner(next));
			} else { parts.push('L' + pt(corner(next))); points.push(corner(next)); }
		});

		shapes.push(shape(parts.join('') + 'Z', points, 1.2));
	}

	// the rim along every edge of the crystal, 3 px measured on the picture (a thin line of its own colour, bright gold where the edge faces the light, dark orange where it does not)
	drawBevel(edges, edges.map((e) => bevelStripes(e, 3) || [{ to: 1.5, fill: { flat: '#c8640a' } }]));

	// the ridges, the lines where two faces meet: from the junction to every corner, a little short of it (the outline closes the tip). Each is a thin quadrilateral, not a stroked line: at
	// the junction the ridges meet, and strokes with square ends would stick out over one another (a corner of one line over the next ridge, the shadow of one past the junction); here
	// the start of each band lies on the bisector between its ridge and the next one on that side, so the bands meet in mitres, as the lines of the picture do.
	const rays = ridges.map(heading);
	const room = outlinePoints(inset(edges, edges.map(() => ROOM))); // the outline of the crystal ROOM px in: a line keeps its full width as far as its sides stay inside it
	const info = crystal.corners.map((to, i) => {
		const d = rays[i];
		const turns = rays.map((r, j) => ({ j, a: Math.atan2(d[0] * r[1] - d[1] * r[0], d[0] * r[0] + d[1] * r[1]) })).filter(({ j }) => j !== i); // the angles to the other ridges: positive on the side of n
		const ridge = ridgeLines(J, to, crystal.trace && crystal.trace[i]); // (the colours are read along the ridge of the picture, to the corner)

		return {
			i, curve: ridges[i], tip: tips[i], d, n: [-d[1], d[0]], ridge,
			plus: turns.filter(({ a }) => a > 0).sort((p, q) => p.a - q.a)[0], // the next ridge on the n side
			minus: turns.filter(({ a }) => a < 0).sort((p, q) => q.a - p.a)[0], // and on the other side
			side: ridge.shadow ? Math.sign(ridge.shadow.offset) : 0
		};
	});

	// Two ridges next to each other whose shadows both lie away from the sector between them are the boundary of one face that faces the light (in the picture the bright line and
	// the dark line beside it bend round the corner of that face at the junction, the dark one on the outside). Their shadows are joined round the junction: each starts on the outer
	// bisector between the two, so that the two dark bands meet in one mitre outside the bend, as the bright ones do inside it. (The mitre with the third ridge, which is what every
	// band got before, left a step of the dark bands at the bend: "that's where the meeting lines don't meet correctly".)
	info.forEach((r, i) => {
		if (!r.side) { return; }

		const other = (r.side > 0 ? r.minus : r.plus).j;
		const o = info[other];

		if (o.side === (o.plus.j === i ? -1 : 1)) { r.bend = other; } // the lit face's two lines, bending round its corner

		if (r.bend !== undefined && !info.some((s, k) => k !== i && k !== other && s.ridge.shadow)) { r.wrap = other; } // their shadows wrap round the outside of the bend only where no third line, with a shadow of its own, runs out of it there
	});

	// What the lines are at a junction (reported, with a crop of a hook at 50x: "the meeting of the lines in the center still doesn't look right, make it look nice"). The two lines of the lit
	// face are one bright line bending round its corner, in a mitre on both sides. A third line with a shadow of its own (on the hooks) is a branch that leaves it on the outside: it is
	// drawn first and starts square at the junction, under the bend, so that the bend is the one clean shape over it and no mitre of the three leaves an ear (the end of the third line, cut
	// on the bisectors, stuck up over the bend) and the bend's outer corner is whole. The shadow of a line ends against what it meets: against the shadow of the next ridge, where both lie
	// in the wedge between them, in a mitre (the red line under the diagonal runs on under the third line as one bent line), and against a bright line, where it runs on under it to the
	// axis of that line (the orange shadow of the vertical ridge ended in a diagonal cut over the third line, leaving a wedge of the face between them), so that the bright line is its edge.
	info.forEach((r) => {
		r.tee = Boolean(r.ridge.shadow) && r.bend === undefined;

		if (r.side) {
			const o = info[(r.side > 0 ? r.plus : r.minus).j];

			r.shared = o.side === (o.plus.j === r.i ? 1 : -1) ? o.i : undefined; // the ridge next to it on the side of its shadow, if the shadow of that one lies in the same wedge
		}
	});

	// In the picture the two bright lines of such a boundary are one line bending round the corner of the face. Measured on the two ridges separately their colours near the junction
	// differ a little (#fff024 and #ffe510 on the hooks), and that step shows across the mitre once the hairline there is closed. So the two start in the mean of their colours.
	info.forEach((r, i) => {
		if (r.bend === undefined || r.bend < i) { return; }

		const [a, b] = [r.ridge.light, info[r.bend].ridge.light];

		a.c0 = b.c0 = hex([1, 3, 5].map((p) => (parseInt(a.c0.slice(p, p + 2), 16) + parseInt(b.c0.slice(p, p + 2), 16)) / 2));
	});

	// Two shadows that meet in a mitre are one line bending round the corner, and start in the same colour (#da4400 and #d83200 on the hooks, a step across the mitre).
	info.forEach((r) => {
		if (r.shared === undefined || r.shared < r.i || info[r.shared].shared !== r.i) { return; }

		const [a, b] = [r.ridge.shadow.fill, info[r.shared].ridge.shadow.fill];

		a.c0 = b.c0 = hex([1, 3, 5].map((p) => (parseInt(a.c0.slice(p, p + 2), 16) + parseInt(b.c0.slice(p, p + 2), 16)) / 2));
	});

	// The stretch of the ridge between the distances lo and hi from its axis (n side positive), all the way to the corner: of full width as far as that fits inside the crystal, and from
	// there narrowing to a point in the corner. The base corners are sharp (a straight edge and the arc round the ball), and a line of full width cut off square stopped 7 to 21 px short
	// of them, further back the sharper the corner ("the lines don't go fully to the tips like they should"). The tip is the corner of the hull (the outline 0.4 px in), so it lies inside.
	const band = (r, fill, lo, hi, wrapped, shadow) => {
		const half = [r.plus.a / 2, Math.abs(r.minus.a) / 2]; // half the angle to the next ridge on the n side and on the other side
		const mitre = (w) => add(add(J, mul(r.d, Math.abs(w) / Math.tan(half[w > 0 ? 0 : 1]))), mul(r.n, w)); // on the bisector with the next ridge on that side
		const outer = wrapped === undefined ? null : mul(unit(add(r.d, info[wrapped].d)), -1); // away from the face that the two ridges bound
		let start = mitre;

		// On the outside of the bend (the side of the shadow) a line starts on the outer bisector, shared with the other ridge of the lit face; cut on the bisector with the third ridge it
		// left a wedge beside the junction that neither line covered. (The bright line has a shadow only on the outside, so w on that side is the outside; both edges of a shadow are.)
		if (outer && Math.abs(dot(outer, r.n)) > 0.05) { start = (w) => (Math.sign(w) === r.side ? add(add(J, mul(r.d, w * dot(outer, r.d) / dot(outer, r.n))), mul(r.n, w)) : mitre(w)); }
		else if (!shadow && r.tee) { start = (w) => add(J, mul(r.n, w)); } // the branch starts square at the junction, under the bend
		else if (shadow && wrapped === undefined && r.shared === undefined) { // a shadow that meets a bright line runs on under it, as far as the axis of that line
			const o = info[(r.side > 0 ? r.plus : r.minus).j];

			start = (w) => add(add(J, mul(r.d, -w * cross(r.n, o.d) / cross(r.d, o.d))), mul(r.n, w));
		}

		const endAt = (w, t) => pointOn(r.curve, t, w);
		const tip = r.tip;
		let stop = 1; // where the full width ends

		while (stop > 0.3 && ![lo, hi].every((w) => inside(room, ...endAt(w, stop)))) { stop -= 0.002; }

		const end = (w) => endAt(w, stop);
		const sweep = r.curve.straight ? 0 : r.curve.sweep;
		const colour = paint(fill);
		const tau = travelAt(r.curve, stop);
		// from each shoulder to the tip the line narrows along an arc that leaves the shoulder in the direction of the side (a bend there, 8 to 17 degrees, was the "extreme bend"); the other
		// side is the same arc the other way
		const narrowing = (shoulder, backwards) => {
			const chord = sub(tip, shoulder);
			const across = dot([-tau[1], tau[0]], chord);

			if (Math.hypot(...chord) < 0.5 || Math.abs(across) < 0.02) { return 'L' + pt(backwards ? shoulder : tip); }

			const rho = dot(chord, chord) / (2 * across); // the centre lies on the normal of the side at the shoulder, as far from it as from the tip
			const flag = (rho > 0 ? 1 : 0) ^ (backwards ? 1 : 0);

			return 'A' + num(Math.abs(rho)) + ' ' + num(Math.abs(rho)) + ' 0 0 ' + flag + ' ' + pt(backwards ? shoulder : tip);
		};
		const d = 'M' + pt(start(lo)) + (lo < 0 && hi > 0 ? 'L' + pt(J) : '') + 'L' + pt(start(hi)) + arcTowards(r.curve, hi, end(hi), sweep) + narrowing(end(hi), false) + narrowing(end(lo), true) + arcTowards(r.curve, lo, start(lo), 1 - sweep) + 'Z';

		return `<path d="${d}" fill="${colour}" stroke="${colour}" stroke-width="${SEAM}" stroke-linejoin="round"/>`;
	};

	// The ridge that has no shadow (the one that leads away from the lit face) is drawn first, under everything: its start lies at the junction, where the dark lines bend round the corner
	// of the lit face, and drawn last it was a small block over that bend ("it seems a line is overlapping the others"). Then the shadows, and the bright lines over them.
	for (const r of info) { if (!r.ridge.shadow) { shapes.push(band(r, r.ridge.light, ...seamed(-RIDGE / 2, RIDGE / 2, 0))); } }

	for (const r of info) {
		if (r.ridge.shadow) { shapes.push(band(r, r.ridge.shadow.fill, ...seamed(r.ridge.shadow.offset - SHADOW / 2, r.ridge.shadow.offset + SHADOW / 2, Math.sign(r.ridge.shadow.offset)), r.wrap, true)); }
	}

	// The bright lines: the branch first (a third line with a shadow of its own, under the bend), then the two that bend round the lit face, on top.
	const lit = info.filter((r) => r.ridge.shadow);

	for (const r of [...lit.filter((s) => s.bend === undefined), ...lit.filter((s) => s.bend !== undefined)]) { shapes.push(band(r, r.ridge.light, ...seamed(-RIDGE / 2, RIDGE / 2, 0), r.bend)); }

	outlines.push(`<path d="${closed(inset(edges, edges.map(() => 0.5)))}"/>`);
}

SAMPLE = null;

// a ball: a rim, a disc shaded like a sphere (a radial gradient round the highlight, three stops fitted to the picture), a bright ring with a dark one against its inner edge (the
// ring's shadow) and the soft highlight at the upper left. Measured on the picture every 15 degrees, on the two lower balls the ring's brightest line lies at 0.860 of the ball's
// radius (48.7 of 56.6 px) and the dark line at 0.820 (46.4 px), 2.3 px inside it; on the top ball, which is bigger, at 0.823 and 0.788 (52.6 and 50.3 of 63.9 px). The dark line is a shade
// darker than the disc on the lit side and much darker (a red orange) on the other. (The drawing had the ring at 0.812 on all three before: where the top ball's dark line is.)
const RING_SHADOW = 1.4; // the width of the ring's shadow; the ring itself is 2 wide
for (const ball of BALLS) {
	ink.push([ball.cx - ball.r, ball.cy], [ball.cx + ball.r, ball.cy], [ball.cx, ball.cy - ball.r], [ball.cx, ball.cy + ball.r]);
	const ring = ball.r * ball.ring;
	const around = (from, to) => { // the pixels of the picture between two distances from the centre of the ball (the picture's ball is scaled to the drawing's), solid ones only: the soft edge reads as white
		const points = [];

		for (let y = Math.floor(ball.cy - ball.r); y <= Math.ceil(ball.cy + ball.r); y++) {
			for (let x = Math.floor(ball.cx - ball.r); x <= Math.ceil(ball.cx + ball.r); x++) {
				const d = Math.hypot(x + 0.5 - ball.cx, y + 0.5 - ball.cy);
				const [px, py] = [ball.pic.cx + (x + 0.5 - ball.cx) * ball.pic.r / ball.r - 0.5, ball.pic.cy + (y + 0.5 - ball.cy) * ball.pic.r / ball.r - 0.5];

				if (d >= from && d <= to && solid(px, py)) { points.push({ x: x + 0.5, y: y + 0.5, c: pixel(px, py) }); }
			}
		}

		return points;
	};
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
	shapes.push(`<circle cx="${cx}" cy="${cy}" r="${num(ball.r - 0.7)}" fill="none" stroke="${paint(fitFill(around(ball.r - 1.5, ball.r - 0.2)))}" stroke-width="1.4"/>`); // the thin rim at the very edge: dark brown on the shade side, orange where it is lit
	shapes.push(`<circle cx="${cx}" cy="${cy}" r="${num(ring - 0.8)}" fill="url(#${sphere})"/>`);
	shapes.push(`<circle cx="${cx}" cy="${cy}" r="${num(ball.r * ball.shadow)}" fill="none" stroke="${paint(fitFill(around(ball.r * ball.shadow - 0.5, ball.r * ball.shadow + 0.5)))}" stroke-width="${RING_SHADOW}"/>`); // the colour of the dark line in the picture, a ramp from the lit side to the other
	shapes.push(`<circle cx="${cx}" cy="${cy}" r="${num(ring)}" fill="none" stroke="${paint(fitFill(around(ring - 0.7, ring + 0.7)))}" stroke-width="2"/>`); // pale yellow on the lit side, orange on the other, as in the picture
	shapes.push(`<circle cx="${num(lit[0])}" cy="${num(lit[1])}" r="${num(0.27 * ball.r)}" fill="url(#${glow})"/>`);
	outlines.push(`<circle cx="${cx}" cy="${cy}" r="${num(ball.r - 0.5)}"/>`);
}

// The logo is in the middle of its canvas (reported, with a screenshot of the file in a viewer: "center the whole logo inside the canvas"). The drawing keeps the coordinates of the picture
// it was made from, where the ink lies 14 px from the top edge and 116 px from the bottom one (and 44 from the left, 48 from the right), so the viewBox is moved by whole pixels until the
// middle of the box round the ink is the middle of the canvas, and the coordinates of every shape stay those of the picture.
const [middleX, middleY] = [[0, 1].map((i) => Math.min(...ink.map((p) => p[i]))), [0, 1].map((i) => Math.max(...ink.map((p) => p[i])))].reduce((lo, hi) => lo.map((v, i) => (v + hi[i]) / 2));
const VBOX = V5 ? Math.ceil((Math.max(...ink.map((p) => p[0])) - Math.min(...ink.map((p) => p[0])) + 60) / 4) * 4 : 1024; // (the old logo's gear is bigger than the 2025 one: the box of v5 is as big as the ink needs, 30 px clear all round)
const view = [Math.round(middleX - VBOX / 2), Math.round(middleY - VBOX / 2)]; // the viewBox starts here: the drawing lies this far the other way
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="${view[0]} ${view[1]} ${VBOX} ${VBOX}"><defs>${defs.join('')}</defs><g fill="${BASE}">${bases.join('')}</g>${shapes.join('')}<g fill="${OUTLINE}" fill-opacity=".2">${rimTints.map((d) => `<path d="${d}"/>`).join('')}</g><g fill="none" stroke="${OUTLINE}" stroke-opacity=".2">${outlines.join('')}</g></svg>\n`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, svg);
console.log('written', OUT, (Buffer.byteLength(svg) / 1024).toFixed(1) + ' KB,', shapes.length + bases.length + outlines.length, 'shapes,', defs.length, 'gradients');
