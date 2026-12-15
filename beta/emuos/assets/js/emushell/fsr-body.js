// FSR 1 (FidelityFX Super Resolution 1.0) in the dialect of scaler-shaders.js, once for the scaler (scaler-fsr.js) and the screen effect (effect-shaders.js): the same single
// pass as fsr-shader.js.  The code is the optimised single pass for phones by atyuwen (EASU, the enlargement, and RCAS, the sharpening, in one:
// https://atyuwen.github.io/posts/optimizing-fsr/, opt_fsr.fxh), which is based on AMD's ffx_fsr1.h (https://github.com/GPUOpen-Effects/FidelityFX-FSR).
//
// Whoever includes this gives `vec3 fsrTex(vec2 q)`, the colour (0..1) of the whole pixel q.  fsrAt(base, at) is the pixel of the result that lies at `at` (0..1) between
// the pixel `base` and the next; fsrSharpen is the sharpening alone, of a pixel and the four beside it, for a result of the size of what it reads.
//
// What differs from fsr-shader.js: the five filtered samples are mixed here from the twelve pixels of the kernel (whole pixels are read), and 1 / sqrt stands for
// inversesqrt, which WGSL spells another way.
//
// Copyright (c) 2021 Advanced Micro Devices, Inc. All rights reserved.
// Copyright (c) 2021 atyuwen.
// The MIT licence, in full at the head of fsr-shader.js.

export const FSR_BODY = `
const float FSR_SHARP = 0.8705506;
const float FSR_LIMIT = 0.1875;
const float FSR_TINY = 0.000030517578125;
float fsrLuma(vec3 c) {
  return c.x * 0.5 + c.y;
}
vec4 fsrTap(vec2 off, vec2 dir, vec2 stretched, float lob, float clp, vec3 c) {
  vec2 v = vec2(off.x * dir.x + off.y * dir.y, off.y * dir.x - off.x * dir.y) * stretched;
  float d2 = min(dot(v, v), clp);
  float core = 0.4 * d2 - 1.0;
  float fall = lob * d2 - 1.0;
  float w = (1.5625 * core * core - 0.5625) * fall * fall;
  return vec4(c * w, w);
}
float fsrLobe(vec3 mn4, vec3 mx4) {
  vec3 hitMin = mn4 / max(4.0 * mx4, vec3(FSR_TINY));
  vec3 hitMax = (vec3(1.0) - mx4) / min(4.0 * mn4 - vec3(4.0), vec3(-FSR_TINY));
  vec3 lobes = max(-hitMin, hitMax);
  return max(-FSR_LIMIT, min(max(lobes.x, max(lobes.y, lobes.z)), 0.0)) * FSR_SHARP;
}
vec3 fsrSharpen(vec3 sC, vec3 sA, vec3 sB, vec3 sD, vec3 sE) {
  vec3 mn4 = min(min(sA, sB), min(sD, sE));
  vec3 mx4 = max(max(sA, sB), max(sD, sE));
  float lobe = fsrLobe(mn4, mx4);
  float rcpL = 1.0 / (4.0 * lobe + 1.0);
  vec3 ring = lobe * (sA + sB + sD + sE) * rcpL;
  return clamp(ring + sC * rcpL, min(mn4, sC), max(mx4, sC));
}
vec3 fsrAt(vec2 base, vec2 at) {
  vec3 b0 = fsrTex(base + vec2(0.0, -1.0));
  vec3 b1 = fsrTex(base + vec2(1.0, -1.0));
  vec3 e0 = fsrTex(base + vec2(-1.0, 0.0));
  vec3 f0 = fsrTex(base);
  vec3 g0 = fsrTex(base + vec2(1.0, 0.0));
  vec3 h0 = fsrTex(base + vec2(2.0, 0.0));
  vec3 i0 = fsrTex(base + vec2(-1.0, 1.0));
  vec3 j0 = fsrTex(base + vec2(0.0, 1.0));
  vec3 k0 = fsrTex(base + vec2(1.0, 1.0));
  vec3 l0 = fsrTex(base + vec2(2.0, 1.0));
  vec3 n0 = fsrTex(base + vec2(0.0, 2.0));
  vec3 o0 = fsrTex(base + vec2(1.0, 2.0));
  vec3 sA = mix(mix(b0, b1, at.x), mix(f0, g0, at.x), at.y);
  vec3 sB = mix(mix(e0, f0, at.x), mix(i0, j0, at.x), at.y);
  vec3 sC = mix(mix(f0, g0, at.x), mix(j0, k0, at.x), at.y);
  vec3 sD = mix(mix(g0, h0, at.x), mix(k0, l0, at.x), at.y);
  vec3 sE = mix(mix(j0, k0, at.x), mix(n0, o0, at.x), at.y);
  vec3 mn4 = min(min(sA, sB), min(sD, sE));
  vec3 mx4 = max(max(sA, sB), max(sD, sE));
  float lobe = fsrLobe(mn4, mx4);
  float rcpL = 1.0 / (4.0 * lobe + 1.0);
  vec3 ring = lobe * (sA + sB + sD + sE) * rcpL;
  vec3 low = min(min(f0, g0), min(j0, k0));
  vec3 high = max(max(f0, g0), max(j0, k0));
  float lA = fsrLuma(sA);
  float lB = fsrLuma(sB);
  float lC = fsrLuma(sC);
  float lD = fsrLuma(sD);
  float lE = fsrLuma(sE);
  vec2 dir = vec2(lD - lB, lE - lA);
  float lenX = clamp(abs(dir.x) / max(max(abs(lD - lC), abs(lC - lB)), FSR_TINY), 0.0, 1.0);
  float lenY = clamp(abs(dir.y) / max(max(abs(lE - lC), abs(lC - lA)), FSR_TINY), 0.0, 1.0);
  float edge = lenX * lenX + lenY * lenY;
  float dirR = dot(dir, dir);
  if (dirR < 0.015625) {
    return clamp(ring + sC * rcpL, low, high);
  }
  vec2 d = dir * (1.0 / sqrt(dirR));
  float long1 = edge * 0.5;
  float long2 = long1 * long1;
  float stretch = dot(d, d) / max(abs(d.x), abs(d.y));
  vec2 stretched = vec2(1.0 + (stretch - 1.0) * long2, 1.0 - 0.5 * long2);
  float lob = 0.5 + (0.21 - 0.5) * long2;
  float clp = 1.0 / lob;
  vec4 sum = fsrTap(vec2(0.0, -1.0) - at, d, stretched, lob, clp, b0);
  sum += fsrTap(vec2(1.0, -1.0) - at, d, stretched, lob, clp, b1);
  sum += fsrTap(vec2(-1.0, 0.0) - at, d, stretched, lob, clp, e0);
  sum += fsrTap(vec2(0.0, 0.0) - at, d, stretched, lob, clp, f0);
  sum += fsrTap(vec2(1.0, 0.0) - at, d, stretched, lob, clp, g0);
  sum += fsrTap(vec2(2.0, 0.0) - at, d, stretched, lob, clp, h0);
  sum += fsrTap(vec2(-1.0, 1.0) - at, d, stretched, lob, clp, i0);
  sum += fsrTap(vec2(0.0, 1.0) - at, d, stretched, lob, clp, j0);
  sum += fsrTap(vec2(1.0, 1.0) - at, d, stretched, lob, clp, k0);
  sum += fsrTap(vec2(2.0, 1.0) - at, d, stretched, lob, clp, l0);
  sum += fsrTap(vec2(0.0, 2.0) - at, d, stretched, lob, clp, n0);
  sum += fsrTap(vec2(1.0, 2.0) - at, d, stretched, lob, clp, o0);
  return clamp(ring + sum.xyz / sum.w * rcpL, low, high);
}
`;
