// FSR 1 (FidelityFX Super Resolution 1.0) as one fragment shader, for the display of a game that draws its own canvas (display.js): it enlarges a picture smaller than the window, finding the direction of the edges
// and keeping them sharp and smooth, and sharpens it a little.  The code is the optimised single pass for phones by atyuwen (EASU, the enlargement, and RCAS, the sharpening, in one:
// https://atyuwen.github.io/posts/optimizing-fsr/, opt_fsr.fxh), which is based on AMD's ffx_fsr1.h (https://github.com/GPUOpen-Effects/FidelityFX-FSR), translated into GLSL ES 3.00.
//
// What differs from it: WebGL 2 has no textureGather, so the twelve taps are read one at a time; the sharpness is its own uniform (opt_fsr.fxh scales the sharpening by the same constant it scales positions
// with); the divisions that are by zero on a flat black or white area are guarded; and the result stays within the colours of the four pixels around (the phone version leaves out the clamp of the
// enlargement that FSR has, and its sharpening is worked out from the picture before it is enlarged: together they ring along strong edges).
//
// Copyright (c) 2021 Advanced Micro Devices, Inc. All rights reserved.
// Copyright (c) 2021 atyuwen.
//
// Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without
// limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the
// following conditions:
//
// The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO
// EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE
// OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

/** How much it sharpens, 1 the most: two tenths of a stop below the most. */
export const FSR_SHARPNESS = 2 ** -0.2;

/** The fragment shader.  Uniforms: uTex, the picture (rows bottom first, filtered bilinearly); uOut, the size of what is drawn; uLogical, the size of the picture; uSharp. */
export const FSR_FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uTex;
uniform vec2 uOut;
uniform vec2 uLogical;
uniform float uSharp;
out vec4 fragColor;

const float RCAS_LIMIT = 0.25 - 1.0 / 16.0;
const float TINY = 1.0 / 32768.0;

vec3 soft(vec2 uv) { return textureLod(uTex, uv, 0.0).rgb; }
vec3 texel(ivec2 p) { return texelFetch(uTex, clamp(p, ivec2(0), ivec2(uLogical) - 1), 0).rgb; }
float luma(vec3 c) { return c.r * 0.5 + c.g; }

// one of the twelve taps: its weight is a windowed sinc stretched along the edge
void tap(inout vec3 sum, inout float weight, vec2 off, vec2 dir, vec2 len, float lob, float clp, vec3 c) {
  vec2 v = vec2(off.x * dir.x + off.y * dir.y, off.x * -dir.y + off.y * dir.x) * len;
  float d2 = min(dot(v, v), clp);
  float base = 0.4 * d2 - 1.0, window = lob * d2 - 1.0;
  float w = (25.0 / 16.0 * base * base - (25.0 / 16.0 - 1.0)) * window * window;
  sum += c * w;
  weight += w;
}

void main() {
  // where the pixel lies in the picture, in its pixels (0 at the middle of the first one)
  vec2 ratio = uLogical / uOut;
  vec2 pp = floor(gl_FragCoord.xy) * ratio + 0.5 * ratio - 0.5;
  vec2 tc = (pp + 0.5) / uLogical;
  vec2 dx = vec2(1.0 / uLogical.x, 0.0), dy = vec2(0.0, 1.0 / uLogical.y);
  vec3 sA = soft(tc - dy), sB = soft(tc - dx), sC = soft(tc), sD = soft(tc + dx), sE = soft(tc + dy);

  // the sharpening: how much of the four around can be taken out of the pixel without leaving the range of their colours
  vec3 mn4 = min(min(sA, sB), min(sD, sE)), mx4 = max(max(sA, sB), max(sD, sE));
  vec3 hitMin = mn4 / max(4.0 * mx4, vec3(TINY));
  vec3 hitMax = (1.0 - mx4) / min(4.0 * mn4 - 4.0, vec3(-TINY));
  vec3 lobes = max(-hitMin, hitMax);
  float lobe = max(-RCAS_LIMIT, min(max(lobes.r, max(lobes.g, lobes.b)), 0.0)) * uSharp;
  float rcpL = 1.0 / (4.0 * lobe + 1.0);
  vec3 ring = lobe * (sA + sB + sD + sE) * rcpL;

  // at the size of the picture there is nothing to enlarge: the sharpening alone, within the colours of the pixel and the four beside it
  if (all(lessThan(abs(ratio - 1.0), vec2(0.01)))) {
    fragColor = vec4(clamp(ring + sC * rcpL, min(mn4, sC), max(mx4, sC)), 1.0);
    return;
  }

  // the result stays within the colours of the four pixels around where it lies: the sharpening of this single pass would otherwise leave coloured halos along strong edges
  vec2 fp = floor(pp), at = pp - fp;
  ivec2 f = ivec2(fp);
  vec3 n0 = texel(f), n1 = texel(f + ivec2(1, 0)), n2 = texel(f + ivec2(0, 1)), n3 = texel(f + ivec2(1, 1));
  vec3 low = min(min(n0, n1), min(n2, n3)), high = max(max(n0, n1), max(n2, n3));

  // the direction of the edge through the pixel, from the brightness of the same five
  float lA = luma(sA), lB = luma(sB), lC = luma(sC), lD = luma(sD), lE = luma(sE);
  vec2 dir = vec2(lD - lB, lE - lA);
  float lenX = clamp(abs(dir.x) / max(max(abs(lD - lC), abs(lC - lB)), TINY), 0.0, 1.0);
  float lenY = clamp(abs(dir.y) / max(max(abs(lE - lC), abs(lC - lA)), TINY), 0.0, 1.0);
  float len = lenX * lenX + lenY * lenY;
  float dirR = dot(dir, dir);
  if (dirR < 1.0 / 64.0) {                                              // no edge: the bilinear colour, sharpened
    fragColor = vec4(clamp(ring + sC * rcpL, low, high), 1.0);
    return;
  }
  dir *= inversesqrt(dirR);
  len *= 0.5;
  len *= len;
  float stretch = dot(dir, dir) / max(abs(dir.x), abs(dir.y));
  vec2 len2 = vec2(1.0 + (stretch - 1.0) * len, 1.0 - 0.5 * len);
  float lob = 0.5 + ((0.25 - 0.04) - 0.5) * len;
  float clp = 1.0 / lob;

  // the twelve pixels around, those of the kernel of FSR:   b c
  //                                                       e f g h      (f is the pixel just before where we are)
  //                                                       i j k l
  //                                                         n o
  vec3 sum = vec3(0.0);
  float weight = 0.0;
#define TAP(x, y) tap(sum, weight, vec2(x, y) - at, dir, len2, lob, clp, texel(f + ivec2(x, y)));
  TAP(0, -1) TAP(1, -1)
  TAP(-1, 0) TAP(0, 0) TAP(1, 0) TAP(2, 0)
  TAP(-1, 1) TAP(0, 1) TAP(1, 1) TAP(2, 1)
  TAP(0, 2) TAP(1, 2)
  fragColor = vec4(clamp(ring + sum / weight * rcpL, low, high), 1.0);
}
`;
