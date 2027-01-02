// One svg that holds several drawings of an icon and shows the one that fits the size it is drawn at, for make-classic-icons.mjs, make-xp-icons.mjs and make-aero-icons.mjs.
// A drawing is shown up to a quarter over its own size, then the next one; on a screen of 1.5 pixels and more to a pixel of the page, where a drawing covers half
// as much of the page, up to half of that.
//   drawings: [{ size, data, over }], smallest first; data is a png, over an optional picture laid on it: { data, x, y, size, transform } in the 256 of the svg
//   top: a picture laid over whichever drawing is shown: a png that is as large as the svg, or the markup of a drawing
//   gray: drawn without its colour; pixelatedUpTo: the drawings that are pixel art, kept sharp when they are scaled
const GRAY = '<filter id="gray" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="0.55" intercept="0.45"/><feFuncG type="linear" slope="0.55" intercept="0.45"/><feFuncB type="linear" slope="0.55" intercept="0.45"/></feComponentTransfer></filter>\n<g filter="url(#gray)">';

const href = (data) => `xlink:href="data:image/png;base64,${data.toString('base64')}"`;

export const sizedSvg = (drawings, { gray = false, pixelatedUpTo = 0, top = null } = {}) => {
	const rules = (divisor, select) => drawings.map(({ size }, index) => {
		const from = index ? Math.floor(drawings[index - 1].size * 1.25 / divisor) + 0.02 : 0;
		const to = index < drawings.length - 1 ? Math.floor(size * 1.25 / divisor) : 0;
		const range = [from ? `(min-width:${from}px)` : '', to ? `(max-width:${to}px)` : ''].filter(Boolean).join(' and ');

		return `@media ${select}${select && range ? ' and ' : ''}${range || (select ? '' : 'all')}{image.s${size}{display:inline}}`;
	}).join('\n');
	const images = drawings.map(({ size, data, over }) => {
		const sharp = size <= pixelatedUpTo ? ' style="image-rendering:pixelated"' : '';
		const base = `<image class="s${size}" data-size="${size}" width="256" height="256"${sharp} ${href(data)}/>`;

		return over ? `${base}\n<image class="s${size}"${over.transform ? ` transform="${over.transform}"` : ''} x="${over.x}" y="${over.y}" width="${over.size}" height="${over.size}"${sharp} ${href(over.data)}/>` : base;
	}).join('\n');

	return [
		'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 256 256">',
		'<style>',
		'image{display:none}',
		rules(1, ''),
		'@media (min-resolution:1.5dppx){image[class]{display:none}}',
		rules(2, '(min-resolution:1.5dppx)'),
		'</style>',
		gray ? GRAY : '<g>',
		images,
		'</g>',
		// its style, not the rules above, shows it: it is there at every size
		...(top ? [typeof top === 'string' ? top : `<image width="256" height="256" style="display:inline" ${href(top)}/>`] : []),
		'</svg>',
		''
	].join('\n');
};
