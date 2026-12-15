// SameBoy's screen effects (CRT, Flat CRT, LCD, Monochrome LCD) as fragment shaders for the WebGL, WebGL 2 and WebGPU renderers.
//
// SameBoy (https://github.com/LIJI32/SameBoy, the Expat licence, Copyright (c) 2015-2026 Lior Halphon) has four shaders in Shaders/ that are looks, not scalers:
// CRT.fsh, FlatCRT.fsh, LCD.fsh and MonoLCD.fsh (the unchanged files are in tools/sameboy/).  They draw the screen itself, one pixel of the screen at a time: a
// function of the place on the screen (0..1), the size of the picture they look at (its pixels are the cells of the LCD grid and the rows of the scanlines) and
// the size of the screen (the CRT's edges are anti-aliased to a pixel of it).  Like the scalers they are written once here, in the dialect of scaler-shaders.js
// (see its first lines), and turned into GLSL ES 1.00 and 3.00 here and into WGSL in effect-wgsl.js (so that a page that draws only the GLSL, display.js, loads none
// of the scaler code); the preludes below give them what SameBoy's wrapper (MasterShader.fsh) gives its
// filters: the picture read in linear light (to the power of 2.2), the result written with the power of 1 / 2.2.
//
// What they look at is the frame as the renderer has drawn it into a texture of its own (the picture, the playfield moved by the sub-pixel scroll, the information
// bar, the CRT scanlines of the Scanlines choice when they are on): `uLogical` says how many of its pixels make a pixel of the picture to the effect: 320x200 for
// a browser filter as the Scaler (what SameBoy's own effects see), and the scaler's result (320x200 times the Scale) for a pixel-art scaler.  A cell of it is read at its middle, so a texture that
// is a whole multiple of it, drawn with nearest pixels, gives the colour of the cell.
//
//   rel(position, dx, dy)  the colour of the cell (floor(position * uLogical) + (dx, dy)), the edge cell for what is outside: SameBoy's texture_relative
//   cellAt(position)         the colour of the cell the position is in: SameBoy's texture() of a picture with nearest pixels
//   fetch(cell)            the colour of a cell
// and the effect is `vec4 effect(vec2 position)`, position 0..1 from the top left of the screen, returning the colour in linear light.

import { FXAA_BODY } from './fxaa-body.js';
import { FSR_BODY } from './fsr-body.js';

export const EFFECT_NAMES = ['crt', 'flatcrt', 'lcd', 'monolcd', 'zfast', 'dotmask', 'phosphor', 'tv', 'tvzero', 'bevel', 'retro', 'bead', 'rgbprinter', 'neon', 'emboss', 'kuwahara', 'fxaafx', 'fsrfx', 'grayscale', 'gbgreen', 'sgbgreen'];
/** The effects that need the derivatives of the card (fwidth): WebGL 1 has them only with an extension. */
export const EFFECT_DERIVATIVES = new Set(['crt']);

const EFFECTS = {};

// The six-part pattern of the red, green and blue sub-pixels of an LCD or CRT across a cell, as SameBoy has it: for the part of the cell the position is in, a mix of
// two colours of the three neighbours' (left, centre, right) light.  The same in CRT, Flat CRT and LCD.
const SUBPIXELS = `
  vec4 midleft = mix(left, center, 0.5);
  vec4 midright = mix(right, center, 0.5);
  vec4 ret;
  if (sub_pos.x < 1.0) {
    ret = mix(vec4(COLOR_HIGH * center.r, COLOR_LOW * center.g, COLOR_HIGH * left.b, 1.0),
              vec4(COLOR_HIGH * center.r, COLOR_LOW * center.g, COLOR_LOW * left.b, 1.0),
              sub_pos.x);
  } else if (sub_pos.x < 2.0) {
    ret = mix(vec4(COLOR_HIGH * center.r, COLOR_LOW * center.g, COLOR_LOW * left.b, 1.0),
              vec4(COLOR_HIGH * center.r, COLOR_HIGH * center.g, COLOR_LOW * midleft.b, 1.0),
              sub_pos.x - 1.0);
  } else if (sub_pos.x < 3.0) {
    ret = mix(vec4(COLOR_HIGH * center.r, COLOR_HIGH * center.g, COLOR_LOW * midleft.b, 1.0),
              vec4(COLOR_LOW * midright.r, COLOR_HIGH * center.g, COLOR_LOW * center.b, 1.0),
              sub_pos.x - 2.0);
  } else if (sub_pos.x < 4.0) {
    ret = mix(vec4(COLOR_LOW * midright.r, COLOR_HIGH * center.g, COLOR_LOW * center.b, 1.0),
              vec4(COLOR_LOW * right.r, COLOR_HIGH * center.g, COLOR_HIGH * center.b, 1.0),
              sub_pos.x - 3.0);
  } else if (sub_pos.x < 5.0) {
    ret = mix(vec4(COLOR_LOW * right.r, COLOR_HIGH * center.g, COLOR_HIGH * center.b, 1.0),
              vec4(COLOR_LOW * right.r, COLOR_LOW * midright.g, COLOR_HIGH * center.b, 1.0),
              sub_pos.x - 4.0);
  } else {
    ret = mix(vec4(COLOR_LOW * right.r, COLOR_LOW * midright.g, COLOR_HIGH * center.b, 1.0),
              vec4(COLOR_HIGH * right.r, COLOR_LOW * right.g, COLOR_HIGH * center.b, 1.0),
              sub_pos.x - 5.0);
  }
`;

// The vertical blur between rows, the scanlines, and the separators of a shadow mask that CRT and Flat CRT share (everything up to the sub-pixels)
const CRT_BODY = `
  vec2 pos = fract(position * uLogical);
  vec2 sub_pos = pos * 6.0;
  vec4 center = rel(position, 0.0, 0.0);
  vec4 left = rel(position, -1.0, 0.0);
  vec4 right = rel(position, 1.0, 0.0);

  // vertical blurring
  if (sub_pos.y < 1.0) {
    center = mix(center, rel(position, 0.0, -1.0), 0.5 - sub_pos.y / 2.0);
    left = mix(left, rel(position, -1.0, -1.0), 0.5 - sub_pos.y / 2.0);
    right = mix(right, rel(position, 1.0, -1.0), 0.5 - sub_pos.y / 2.0);
  } else if (sub_pos.y > 5.0) {
    center = mix(center, rel(position, 0.0, 1.0), (sub_pos.y - 5.0) / 2.0);
    left = mix(left, rel(position, -1.0, 1.0), (sub_pos.y - 5.0) / 2.0);
    right = mix(right, rel(position, 1.0, 1.0), (sub_pos.y - 5.0) / 2.0);
  }

  // scanlines
  float scanline_multiplier = ((1.0 - pos.y) * 2.0) * SCANLINE_DEPTH + (1.0 - SCANLINE_DEPTH);
  if (pos.y < 0.5) {
    scanline_multiplier = (pos.y * 2.0) * SCANLINE_DEPTH + (1.0 - SCANLINE_DEPTH);
  }
  center *= scanline_multiplier;
  left *= scanline_multiplier;
  right *= scanline_multiplier;

  // vertical separator for shadow masks: every other column is half a row lower
  float column = floor(position.x * uLogical.x);
  if (column - 2.0 * floor(column / 2.0) > 0.5) {
    pos.y = fract(pos.y + 0.5);
  }
  if (pos.y < 1.0 / 3.0) {
    float gradient_position = pos.y * 3.0;
    center *= gradient_position * VERTICAL_BORDER_DEPTH + (1.0 - VERTICAL_BORDER_DEPTH);
    left *= gradient_position * VERTICAL_BORDER_DEPTH + (1.0 - VERTICAL_BORDER_DEPTH);
    right *= gradient_position * VERTICAL_BORDER_DEPTH + (1.0 - VERTICAL_BORDER_DEPTH);
  } else if (pos.y > 2.0 / 3.0) {
    float gradient_position = (1.0 - pos.y) * 3.0;
    center *= gradient_position * VERTICAL_BORDER_DEPTH + (1.0 - VERTICAL_BORDER_DEPTH);
    left *= gradient_position * VERTICAL_BORDER_DEPTH + (1.0 - VERTICAL_BORDER_DEPTH);
    right *= gradient_position * VERTICAL_BORDER_DEPTH + (1.0 - VERTICAL_BORDER_DEPTH);
  }

  // blur the edges of the separators of adjacent columns
  if (sub_pos.x < 1.0 || sub_pos.x > 5.0) {
    pos.y = fract(pos.y + 0.5);
    if (pos.y < 1.0 / 3.0) {
      float gradient_position = pos.y * 3.0;
      if (pos.x < 0.5) {
        gradient_position = 1.0 - (1.0 - gradient_position) * (1.0 - pos.x * 6.0);
      } else {
        gradient_position = 1.0 - (1.0 - gradient_position) * (1.0 - (1.0 - pos.x) * 6.0);
      }
      center *= gradient_position * VERTICAL_BORDER_DEPTH + (1.0 - VERTICAL_BORDER_DEPTH);
      left *= gradient_position * VERTICAL_BORDER_DEPTH + (1.0 - VERTICAL_BORDER_DEPTH);
      right *= gradient_position * VERTICAL_BORDER_DEPTH + (1.0 - VERTICAL_BORDER_DEPTH);
    } else if (pos.y > 2.0 / 3.0) {
      float gradient_position = (1.0 - pos.y) * 3.0;
      if (pos.x < 0.5) {
        gradient_position = 1.0 - (1.0 - gradient_position) * (1.0 - pos.x * 6.0);
      } else {
        gradient_position = 1.0 - (1.0 - gradient_position) * (1.0 - (1.0 - pos.x) * 6.0);
      }
      center *= gradient_position * VERTICAL_BORDER_DEPTH + (1.0 - VERTICAL_BORDER_DEPTH);
      left *= gradient_position * VERTICAL_BORDER_DEPTH + (1.0 - VERTICAL_BORDER_DEPTH);
      right *= gradient_position * VERTICAL_BORDER_DEPTH + (1.0 - VERTICAL_BORDER_DEPTH);
    }
  }
${SUBPIXELS}
  // anti-alias the edge of the screen
  vec2 pixel_position = position * uOut;
  if (pixel_position.x < 1.0) {
    ret *= pixel_position.x;
  } else if (pixel_position.x > uOut.x - 1.0) {
    ret *= uOut.x - pixel_position.x;
  }
  if (pixel_position.y < 1.0) {
    ret *= pixel_position.y;
  } else if (pixel_position.y > uOut.y - 1.0) {
    ret *= uOut.y - pixel_position.y;
  }
`;

EFFECTS.flatcrt = `
const float COLOR_LOW = 0.45;
const float COLOR_HIGH = 1.0;
const float VERTICAL_BORDER_DEPTH = 0.6;
const float SCANLINE_DEPTH = 0.55;

vec4 effect(vec2 position) {${CRT_BODY}
  return ret;
}
`;

// CRT: the same, on a screen that bulges (the picture is bent by a cosine, and the corners are rounded by a superellipse, both anti-aliased with the derivatives of
// the place on the screen), and black outside.  The derivatives are taken first, where every pixel of the screen takes the same way.
EFFECTS.crt = `
const float COLOR_LOW = 0.45;
const float COLOR_HIGH = 1.0;
const float VERTICAL_BORDER_DEPTH = 0.6;
const float SCANLINE_DEPTH = 0.55;
const float CURVENESS = 0.3;

vec4 effect(vec2 curved) {
  vec2 position = curved;
  float y_curve = cos(position.x - 0.5) * CURVENESS + (1.0 - CURVENESS);
  float y_multiplier = 1.0 / y_curve;
  position.y *= y_multiplier;
  position.y -= (y_multiplier - 1.0) / 2.0;

  float x_curve = cos(position.y - 0.5) * CURVENESS + (1.0 - CURVENESS);
  float x_multiplier = 1.0 / x_curve;
  position.x *= x_multiplier;
  position.x -= (x_multiplier - 1.0) / 2.0;

  float aa_x = max(fwidth(position.x), 0.00001);
  float aa_y = max(fwidth(position.y), 0.00001);
  float edge_mask = smoothstep(-aa_x, aa_x, position.x) * smoothstep(-aa_x, aa_x, 1.0 - position.x) * smoothstep(-aa_y, aa_y, position.y) * smoothstep(-aa_y, aa_y, 1.0 - position.y);
  float superellipse = pow(abs(position.x * 2.0 - 1.0), 16.0) + pow(abs(position.y * 2.0 - 1.0), 16.0);
  float edge_aa = max(fwidth(superellipse), 0.00001);
  float corner_mask = 1.0 - smoothstep(1.0 - edge_aa, 1.0 + edge_aa, superellipse);
  float total_mask = edge_mask * corner_mask;
  if (total_mask <= 0.0) {
    return vec4(0.0, 0.0, 0.0, 1.0);
  }
  position = clamp(position, vec2(0.0), vec2(1.0));
${CRT_BODY}
  return mix(vec4(0.0, 0.0, 0.0, 1.0), ret, corner_mask);
}
`;

EFFECTS.lcd = `
const float COLOR_LOW = 0.6;
const float COLOR_HIGH = 1.0;
const float SCANLINE_DEPTH = 0.2;

vec4 effect(vec2 position) {
  vec2 pos = fract(position * uLogical);
  vec2 sub_pos = pos * 6.0;
  vec4 center = rel(position, 0.0, 0.0);
  vec4 left = rel(position, -1.0, 0.0);
  vec4 right = rel(position, 1.0, 0.0);
  if (sub_pos.y < 1.0) {
    center = mix(center, rel(position, 0.0, -1.0), 0.5 - sub_pos.y / 2.0);
    left = mix(left, rel(position, -1.0, -1.0), 0.5 - sub_pos.y / 2.0);
    right = mix(right, rel(position, 1.0, -1.0), 0.5 - sub_pos.y / 2.0);
    center *= sub_pos.y * SCANLINE_DEPTH + (1.0 - SCANLINE_DEPTH);
    left *= sub_pos.y * SCANLINE_DEPTH + (1.0 - SCANLINE_DEPTH);
    right *= sub_pos.y * SCANLINE_DEPTH + (1.0 - SCANLINE_DEPTH);
  } else if (sub_pos.y > 5.0) {
    center = mix(center, rel(position, 0.0, 1.0), (sub_pos.y - 5.0) / 2.0);
    left = mix(left, rel(position, -1.0, 1.0), (sub_pos.y - 5.0) / 2.0);
    right = mix(right, rel(position, 1.0, 1.0), (sub_pos.y - 5.0) / 2.0);
    center *= (6.0 - sub_pos.y) * SCANLINE_DEPTH + (1.0 - SCANLINE_DEPTH);
    left *= (6.0 - sub_pos.y) * SCANLINE_DEPTH + (1.0 - SCANLINE_DEPTH);
    right *= (6.0 - sub_pos.y) * SCANLINE_DEPTH + (1.0 - SCANLINE_DEPTH);
  }
${SUBPIXELS}
  return ret;
}
`;

// Monochrome LCD: no sub-pixels; the picture's own colours, smoothed between cells (a smoothstep of the bilinear mix), bloomed a little, with dark borders to the cells
// and a shadow cast down and to the right
EFFECTS.monolcd = `
const float SCANLINE_DEPTH = 0.25;
const float BLOOM = 0.4;

vec4 effect(vec2 position) {
  vec2 pixel = position * uLogical - vec2(0.5, 0.5);
  vec4 q11 = fetch(floor(pixel));
  vec4 q12 = fetch(vec2(floor(pixel.x), ceil(pixel.y)));
  vec4 q21 = fetch(vec2(ceil(pixel.x), floor(pixel.y)));
  vec4 q22 = fetch(ceil(pixel));
  vec2 s = smoothstep(vec2(0.0), vec2(1.0), fract(pixel));
  vec4 r1 = mix(q11, q21, s.x);
  vec4 r2 = mix(q12, q22, s.x);

  vec2 pos = fract(position * uLogical);
  vec2 sub_pos = pos * 6.0;
  float multiplier = 1.0;
  if (sub_pos.y < 1.0) {
    multiplier *= sub_pos.y * SCANLINE_DEPTH + (1.0 - SCANLINE_DEPTH);
  } else if (sub_pos.y > 5.0) {
    multiplier *= (6.0 - sub_pos.y) * SCANLINE_DEPTH + (1.0 - SCANLINE_DEPTH);
  }
  if (sub_pos.x < 1.0) {
    multiplier *= sub_pos.x * SCANLINE_DEPTH + (1.0 - SCANLINE_DEPTH);
  } else if (sub_pos.x > 5.0) {
    multiplier *= (6.0 - sub_pos.x) * SCANLINE_DEPTH + (1.0 - SCANLINE_DEPTH);
  }
  vec4 pre_shadow = mix(cellAt(position) * multiplier, mix(r1, r2, s.y), BLOOM);
  pre_shadow.a = 1.0;

  vec2 shifted = pixel + vec2(-0.6, -0.8);
  q11 = fetch(floor(shifted));
  q12 = fetch(vec2(floor(shifted.x), ceil(shifted.y)));
  q21 = fetch(vec2(ceil(shifted.x), floor(shifted.y)));
  q22 = fetch(ceil(shifted));
  r1 = mix(q11, q21, fract(shifted.x));
  r2 = mix(q12, q22, fract(shifted.x));
  vec4 shadow = mix(r1, r2, fract(shifted.y));
  return mix(min(shadow, pre_shadow), pre_shadow, 0.75);
}
`;

// ---- more effects: the screen looks of libretro's shaders and of PixelFilterJS (https://github.com/daelsepara/PixelFilterJS, MIT) -----------------------------------------------
// These work in the colours of the screen as they are (the gamma of the picture), the way those shaders do, not in linear light as SameBoy's: fetchG, relG and cellAtG
// give the cell's colour as it is, 0..1, and gout() turns a colour of the screen into what an effect returns (the page raises it to the power of 1 / 2.2 again).
const G_HELP = `
vec4 gout(vec3 g) { return vec4(pow(clamp(g, vec3(0.0), vec3(1.0)), vec3(2.2)), 1.0); }
float lumInt(vec3 g) { return floor(dot(g * 255.0, vec3(0.299, 0.587, 0.114))); }
vec3 bilinG(vec2 position) {
  vec2 pixel = position * uLogical - vec2(0.5);
  vec2 lo = floor(pixel);
  vec2 t = pixel - lo;
  vec3 a = fetchG(lo).rgb;
  vec3 b = fetchG(lo + vec2(1.0, 0.0)).rgb;
  vec3 c = fetchG(lo + vec2(0.0, 1.0)).rgb;
  vec3 d = fetchG(lo + vec2(1.0, 1.0)).rgb;
  return mix(mix(a, b, t.x), mix(c, d, t.x), t.y);
}
`;

// Dot mask: the VGA-style shadow mask of cgwg's CRT shader and Timothy Lottes' (libretro crt/shaders/dotmask.glsl, "License: GPL", the style it has by default): every
// screen pixel is red, green or blue (1.5 of it, the other two 0.5), in a pattern that shifts three places on every row.  By the pixels of the screen, not of the picture.
EFFECTS.dotmask = `
vec4 effect(vec2 position) {
  vec2 frag = vec2(position.x * uOut.x, (1.0 - position.y) * uOut.y);
  vec2 pos = floor(1.000001 * frag + vec2(0.5));
  vec3 mask = vec3(0.5);
  float x = fract((pos.x + pos.y * 3.0) / 6.0);
  if (x < 0.3333) {
    mask.x = 1.5;
  } else if (x < 0.6666) {
    mask.y = 1.5;
  } else {
    mask.z = 1.5;
  }
  return vec4(cellAt(position).rgb * mask, 1.0);
}
`;

// zfast CRT by Greg Hogan (2017; GPL 2 or later; libretro crt/shaders/zfast_crt.glsl), with its own defaults: the picture is enlarged with a sharpened bilinear (after Inigo
// Quilez), scanlines that are darker for dark pixels and thinner for bright ones, and a mask of every other screen column.
EFFECTS.zfast = `${G_HELP}
vec4 effect(vec2 position) {
  vec2 p = position * uLogical;
  vec2 i = floor(p) + vec2(0.5);
  vec2 f = p - i;
  vec2 q = (i + 4.0 * f * f * f) / uLogical;
  q.x = mix(q.x, position.x, 0.45);
  float Y = f.y * f.y;
  float YY = Y * Y;
  float whichmask = floor(position.x * uOut.x) * -0.5;
  float mask = 1.0;
  if (fract(whichmask) < 0.5) { mask = 1.0 - 0.25; }
  vec3 colour = bilinG(q);
  float scanLineWeight = 1.25 - 5.0 * (Y - 2.05 * YY);
  float scanLineWeightB = 1.0 - 10.0 * (YY - 2.8 * YY * Y);
  float maskFade = 0.3333 * 0.8;
  return gout(colour * mix(scanLineWeight * mask, scanLineWeightB, dot(colour, vec3(maskFade))));
}
`;

// Bevel by Hyllian (2011-2014; GPL 2 or later; libretro handheld/shaders/bevel.glsl): every pixel of the picture is a cell that is lighter at its top left corner and darker at
// its bottom right, as a bevelled tile, more for the dark colours.
EFFECTS.bevel = `
vec4 effect(vec2 position) {
  vec2 pos = fract(position * uLogical);
  vec3 color = pow(cellAtG(position).rgb, vec3(2.4));
  float r = sqrt(dot(pos, vec2(1.0)));
  vec3 delta = mix(vec3(0.2), vec3(0.8), color);
  color = clamp(color + delta * (1.0 - r), vec3(0.0), vec3(1.0));
  return vec4(color, 1.0);
}
`;

// Retro by Hyllian (2013, "a re-implementation from the original made by Hyllian and DOLLS"; GPL 2 or later; libretro handheld/shaders/retro-v2.glsl): the pixels of the picture
// are bright tiles (brighter to the bottom right) with a dark gap, 0.84 of the cell, to the right and below.
EFFECTS.retro = `
vec4 effect(vec2 position) {
  vec3 E = pow(cellAtG(position).rgb, vec3(2.4));
  vec2 fp = fract(position * uLogical);
  vec2 ps = uLogical / uOut;
  vec2 f = clamp(clamp(fp + 0.5 * ps, vec2(0.0), vec2(1.0)) - vec2(0.84), vec2(0.0), ps) / ps;
  float maxCoord = max(f.x, f.y);
  return vec4(mix(E * (1.04 + fp.x * fp.y), E * 0.36, maxCoord), 1.0);
}
`;

// Neon by Themaister (public domain; libretro neon/shaders/neon-variation-1.cg): the edges of the picture glow, in the colour of what is on both sides
EFFECTS.neon = `${G_HELP}
vec4 effect(vec2 position) {
  vec2 d = vec2(0.5) / uLogical;
  vec3 c00 = cellAtG(position + vec2(-d.x, -d.y)).rgb;
  vec3 c01 = cellAtG(position + vec2(-d.x, 0.0)).rgb;
  vec3 c02 = cellAtG(position + vec2(-d.x, d.y)).rgb;
  vec3 c10 = cellAtG(position + vec2(0.0, -d.y)).rgb;
  vec3 c12 = cellAtG(position + vec2(0.0, d.y)).rgb;
  vec3 c20 = cellAtG(position + vec2(d.x, -d.y)).rgb;
  vec3 c21 = cellAtG(position + vec2(d.x, 0.0)).rgb;
  vec3 c22 = cellAtG(position + vec2(d.x, d.y)).rgb;
  float fx = fract(position.x * uLogical.x + 0.5);
  float fy = fract(position.y * uLogical.y + 0.5);
  vec3 first = mix(c00, c20, fx);
  vec3 second = mix(c02, c22, fx);
  vec3 midHoriz = mix(c01, c21, fx);
  vec3 midVert = mix(c10, c12, fy);
  vec3 res = mix(first, second, fy);
  return gout(0.28 * (res + midHoriz + midVert) + 4.7 * abs(res - mix(midHoriz, midVert, 0.5)));
}
`;

// Phosphor by Themaister (an "inaccurate" one; public domain; libretro crt/shaders/phosphor.cg): every pixel of the picture is three phosphor stripes, each lit by the pixel and
// the two to its left (smeared to the right), brighter at the top of the row than the bottom
EFFECTS.phosphor = `${G_HELP}
vec3 toFocus(float pixel) {
  float px = pixel + 3.0;
  px = px - 3.0 * floor(px / 3.0);
  if (px >= 2.0) { return vec3(px - 2.0, 0.0, 3.0 - px); }
  if (px >= 1.0) { return vec3(0.0, 2.0 - px, px - 1.0); }
  return vec3(1.0 - px, px, 0.0);
}
vec4 effect(vec2 position) {
  vec2 index = position * uLogical;
  float intensity = exp(-0.2 * fract(index.y));
  vec2 one = vec2(1.0 / (3.0 * uLogical.x), 0.0);
  vec3 color = pow(cellAtG(position).rgb, vec3(2.4));
  vec3 colorPrev = pow(cellAtG(position - one).rgb, vec3(2.4));
  vec3 colorPrevPrev = pow(cellAtG(position - 2.0 * one).rgb, vec3(2.4));
  float pixelX = 3.0 * index.x;
  vec3 result = 0.8 * color * toFocus(pixelX) + 0.6 * colorPrev * toFocus(pixelX - 1.0) + 0.3 * colorPrevPrev * toFocus(pixelX - 2.0);
  result = 2.3 * pow(result, vec3(1.4)) * vec3(1.45);
  return vec4(clamp(intensity * result, vec3(0.0), vec3(1.0)), 1.0);
}
`;

// Bead by Themaister (libretro retro/shaders/bead.cg), as PixelFilterJS has it: every pixel of the picture is a round bead, full in a ring between 0.2 and 0.35 of the cell from
// its middle, falling off exponentially inside and outside
EFFECTS.bead = `${G_HELP}
vec4 effect(vec2 position) {
  float delta = distance(fract(position * uLogical), vec2(0.5));
  float f = 1.0;
  if (delta >= 0.35) {
    f = exp(-6.0 * (delta - 0.35));
  } else if (delta <= 0.2) {
    f = exp(-6.0 * (0.2 - delta));
  }
  return gout(cellAtG(position).rgb * f);
}
`;

// TV and TV (interlaced), of PixelFilterJS: the rows of the picture darken in four steps (the colour times 1, 5/8, 5/16, 5/32): TV the four rows inside every pixel of the picture,
// TV (interlaced) the rows of the picture itself, one in four bright
const TV_ROWS = `
vec4 tvRow(float row) {
  float k = 1.0;
  if (row > 2.5) { k = 5.0 / 32.0; } else if (row > 1.5) { k = 5.0 / 16.0; } else if (row > 0.5) { k = 5.0 / 8.0; }
  return vec4(k);
}
`;
EFFECTS.tv = `${G_HELP}${TV_ROWS}
vec4 effect(vec2 position) {
  float row = floor(fract(position.y * uLogical.y) * 4.0);
  vec3 b = floor(cellAtG(position).rgb * 255.0 + vec3(0.5));
  return gout(floor(b * tvRow(row).rgb) / 255.0);
}
`;
EFFECTS.tvzero = `${G_HELP}${TV_ROWS}
vec4 effect(vec2 position) {
  float line = floor(position.y * uLogical.y);
  float row = line - 4.0 * floor(line / 4.0);
  vec3 b = floor(cellAtG(position).rgb * 255.0 + vec3(0.5));
  return gout(floor(b * tvRow(row).rgb) / 255.0);
}
`;

// Dot-matrix printer of PixelFilterJS (its RGB): each pixel of the picture is four dots, top left the whole colour, top right only its green, bottom left only its blue, bottom
// right only its red
EFFECTS.rgbprinter = `${G_HELP}
vec4 effect(vec2 position) {
  vec2 q = floor(fract(position * uLogical) * 2.0);
  vec3 c = cellAtG(position).rgb;
  if (q.y < 0.5) {
    if (q.x > 0.5) { return gout(vec3(0.0, c.y, 0.0)); }
    return gout(c);
  }
  if (q.x < 0.5) { return gout(vec3(0.0, 0.0, c.z)); }
  return gout(vec3(c.x, 0.0, 0.0));
}
`;

// Emboss (PixelFilterJS): the grey of the difference between the picture a screen pixel down and to the right and a screen pixel up and to the left, around the middle grey: lit
// edges only where two pixels of the picture meet
EFFECTS.emboss = `${G_HELP}
vec4 effect(vec2 position) {
  vec2 d = vec2(1.0) / uOut;
  vec3 col = vec3(0.5) - 2.0 * cellAtG(position - d).rgb + 2.0 * cellAtG(position + d).rgb;
  float g = (col.x + col.y + col.z) / 3.0;
  return gout(vec3(g));
}
`;

// Kuwahara (PixelFilterJS, its smallest window, 3): the brightness of a pixel is the mean of that of the 2x2 pixels around it that vary least (of the four 2x2 squares that hold
// the pixel), the colour is the pixel's own: flat, painted areas with the edges kept.  PixelFilterJS turns brightness and colour back to red with 1.042 for 1.402 of the standard
// (a slip that dulls the reds); the standard here.
EFFECTS.kuwahara = `${G_HELP}
float lumAt(vec2 cell) { return lumInt(fetchG(cell).rgb); }
vec2 kuwahara(vec2 start) {
  float a = lumAt(start);
  float b = lumAt(start + vec2(1.0, 0.0));
  float c = lumAt(start + vec2(0.0, 1.0));
  float d = lumAt(start + vec2(1.0, 1.0));
  float sum = a + b + c + d;
  float mean = sum / 4.0;
  return vec2(mean, a * a + b * b + c * c + d * d - sum * mean);
}
vec4 effect(vec2 position) {
  vec2 cell = floor(position * uLogical);
  vec2 best = kuwahara(cell + vec2(-1.0, -1.0));
  vec2 w1 = kuwahara(cell + vec2(-1.0, 0.0));
  vec2 w2 = kuwahara(cell + vec2(0.0, -1.0));
  vec2 w3 = kuwahara(cell);
  if (w1.y < best.y) { best = w1; }
  if (w2.y < best.y) { best = w2; }
  if (w3.y < best.y) { best = w3; }
  vec3 pix = fetchG(cell).rgb * 255.0;
  float lum = best.x + 0.5;
  float cr = floor(0.5 * pix.x - 0.418688 * pix.y - 0.081312 * pix.z + 127.5) - 127.5;
  float cb = floor(-0.168736 * pix.x - 0.331264 * pix.y + 0.5 * pix.z + 127.5) - 127.5;
  vec3 rgb = vec3(lum + 1.402 * cr, lum - 0.344 * cb - 0.714 * cr, lum + 1.772 * cb);
  return gout(floor(clamp(rgb, vec3(0.0), vec3(255.0))) / 255.0);
}
`;

// Grey, and the greens of the Game Boy and the Super Game Boy: the brightness of a pixel (0.299, 0.587, 0.114, whole numbers) on its own, or in four bands of 64 as the four colours of
// the screen.  PixelFilterJS has the red and blue of both palettes the wrong way round (olive greens come out blue-green); the palettes here are the published ones
// (#0f380f #306230 #8bac0f #9bbc0f; #5a3921 #6b8c42 #7bc67b #ffffb5).
EFFECTS.grayscale = `${G_HELP}
vec4 effect(vec2 position) {
  return gout(vec3(lumInt(cellAtG(position).rgb) / 255.0));
}
`;
const PALETTE_EFFECT = (c0, c1, c2, c3) => `${G_HELP}
vec4 effect(vec2 position) {
  float band = floor(lumInt(cellAtG(position).rgb) / 64.0);
  vec3 c = vec3(${c0}) / 255.0;
  if (band > 2.5) { c = vec3(${c3}) / 255.0; } else if (band > 1.5) { c = vec3(${c2}) / 255.0; } else if (band > 0.5) { c = vec3(${c1}) / 255.0; }
  return gout(c);
}
`;
EFFECTS.gbgreen = PALETTE_EFFECT('15.0, 56.0, 15.0', '48.0, 98.0, 48.0', '139.0, 172.0, 15.0', '155.0, 188.0, 15.0');
EFFECTS.sgbgreen = PALETTE_EFFECT('90.0, 57.0, 33.0', '107.0, 140.0, 66.0', '123.0, 198.0, 123.0', '255.0, 255.0, 181.0');

/** The dialect source of an effect (EFFECT_NAMES). */
// FXAA over the frame as the effect sees it (the scaler's result, or the picture), at the size of the screen, filtered bilinearly: libretro's shader (fxaa-body.js)
// run as its scaler is (scaler-fxaa.js).  The name is not 'fxaa', which is the scaler's: a game with its own canvas keeps both in one list of names (display.js).
EFFECTS.fxaafx = `${G_HELP}
vec3 fxaaTex(vec2 q) {
  return bilinG(q / uLogical);
}
${FXAA_BODY}
vec4 effect(vec2 position) {
  return gout(fxaaAt(position * uLogical));
}
`;

// FSR 1 from the frame as the effect sees it (the scaler's result, or the picture) to the screen: the pass of fsr-body.js, and its sharpening alone where the screen is
// the size of what it reads, as fsr-shader.js does.  A result pixel on the middle of a cell takes the cells after it, as the scaler does.  (The name is not 'fsr',
// which is the scaler's: see fxaafx.)
EFFECTS.fsrfx = `${G_HELP}
vec3 fsrTex(vec2 q) {
  return fetchG(q).rgb;
}
${FSR_BODY}
vec4 effect(vec2 position) {
  vec2 ratio = uLogical / uOut;
  vec2 pp = position * uLogical - vec2(0.5);
  if (abs(ratio.x - 1.0) < 0.01 && abs(ratio.y - 1.0) < 0.01) {
    vec2 c = floor(pp + vec2(0.5));
    return gout(fsrSharpen(fsrTex(c), fsrTex(c + vec2(0.0, -1.0)), fsrTex(c + vec2(-1.0, 0.0)), fsrTex(c + vec2(1.0, 0.0)), fsrTex(c + vec2(0.0, 1.0))));
  }
  vec2 base = floor(pp + vec2(0.0001));
  return gout(fsrAt(base, pp - base));
}
`;

export function effectSource(name) {
  if (!EFFECTS[name]) throw new Error(`no effect ${name}`);
  return EFFECTS[name];
}

/** A complete fragment shader in GLSL for WebGL (es3 false: GLSL ES 1.00, which needs OES_standard_derivatives for fwidth) or WebGL2 (es3 true: GLSL ES 3.00).  It reads
 * the frame in the texture uTex (the frame the renderer has drawn: its top row is the last row of the texture) and writes the screen, uOut pixels, of which the effect
 * sees the frame as uLogical cells. */
export function glslEffect(name, es3) {
  const head = es3
    ? '#version 300 es\nprecision highp float;\nprecision highp sampler2D;\nout vec4 fragColor;\n#define texture2D texture\n'
    : '#extension GL_OES_standard_derivatives : enable\nprecision highp float;\n';
  return `${head}uniform sampler2D uTex;
uniform vec2 uOut;
uniform vec2 uLogical;
uniform float uAvg;
// The colour of a cell as the frame has it: the texel at its middle, or (uAvg: the frame has the playfield moved by a fraction of a pixel by the sub-pixel scroll, which
// the cell would not see at its middle) the mean of four rows across it, so that a picture that moves by a quarter of a cell moves a quarter of the way into the next one
vec4 sampleCell(vec2 c, float gamma) {
  vec2 uv = (c + 0.5) / uLogical;
  vec3 s = vec3(0.0);
  for (int j = 0; j < 4; j++) {
    float dy = uAvg > 0.5 ? ((float(j) + 0.5) / 4.0 - 0.5) / uLogical.y : 0.0;
    vec3 t = texture2D(uTex, vec2(uv.x, 1.0 - (uv.y + dy))).rgb;
    s += gamma > 0.5 ? pow(t, vec3(2.2)) : t;
    if (uAvg < 0.5) { s *= 4.0; break; }
  }
  return vec4(s / 4.0, 1.0);
}
vec4 fetch(vec2 cell) { return sampleCell(clamp(cell, vec2(0.0), uLogical - vec2(1.0)), 1.0); }
vec4 rel(vec2 position, float dx, float dy) { return fetch(floor(position * uLogical) + vec2(dx, dy)); }
vec4 cellAt(vec2 position) { return fetch(floor(position * uLogical)); }
vec4 fetchG(vec2 cell) { return sampleCell(clamp(cell, vec2(0.0), uLogical - vec2(1.0)), 0.0); }
vec4 cellAtG(vec2 position) { return fetchG(floor(position * uLogical)); }
${effectSource(name)}
void main() {
  vec4 c = effect(vec2(gl_FragCoord.x, uOut.y - gl_FragCoord.y) / uOut);
  vec4 o = vec4(pow(max(c.rgb, vec3(0.0)), vec3(1.0 / 2.2)), 1.0);
  ${es3 ? 'fragColor = o;' : 'gl_FragColor = o;'}
}
`;
}
