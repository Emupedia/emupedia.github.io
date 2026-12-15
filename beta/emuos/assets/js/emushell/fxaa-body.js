// FXAA (fast approximate anti-aliasing): the pixel shader of libretro's anti-aliasing/shaders/fxaa.glsl (https://github.com/libretro/glsl-shaders), preset 5, in the dialect of
// scaler-shaders.js, once for the scaler (scaler-fxaa.js) and the screen effect (effect-shaders.js).  Positions are in pixels of what is smoothed (a pixel's middle at .5);
// whoever includes this gives `vec3 fxaaTex(vec2 q)`, the colour (0..1) at q, filtered bilinearly.
//
// Copyright (c) 2011 NVIDIA Corporation. All rights reserved.
//
// TO  THE MAXIMUM  EXTENT PERMITTED  BY APPLICABLE  LAW, THIS SOFTWARE  IS PROVIDED *AS IS*  AND NVIDIA AND  ITS SUPPLIERS DISCLAIM  ALL WARRANTIES,  EITHER  EXPRESS
// OR IMPLIED, INCLUDING, BUT NOT LIMITED  TO, NONINFRINGEMENT,IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE.  IN NO EVENT SHALL  NVIDIA
// OR ITS SUPPLIERS BE  LIABLE  FOR  ANY  DIRECT, SPECIAL,  INCIDENTAL,  INDIRECT,  OR CONSEQUENTIAL DAMAGES WHATSOEVER (INCLUDING, WITHOUT LIMITATION,  DAMAGES FOR LOSS
// OF BUSINESS PROFITS, BUSINESS INTERRUPTION, LOSS OF BUSINESS INFORMATION, OR ANY OTHER PECUNIARY LOSS) ARISING OUT OF THE  USE OF OR INABILITY  TO USE THIS SOFTWARE,
// EVEN IF NVIDIA HAS BEEN ADVISED OF THE POSSIBILITY OF SUCH DAMAGES.
//
// The numbers of preset 5: an edge where the brightness around differs by 1/8 of its highest and by 1/24 at least; up to 32 steps along it; a search that ends where the
// brightness differs by a quarter of the step across the edge; sub-pixel removal trimmed by 1/4 and capped at 3/4.

export const FXAA_BODY = `
float fxaaLuma(vec3 c) {
  return c.y * (0.587 / 0.299) + c.x;
}
vec3 fxaaAt(vec2 p) {
  vec3 rgbN = fxaaTex(p + vec2(0.0, -1.0));
  vec3 rgbW = fxaaTex(p + vec2(-1.0, 0.0));
  vec3 rgbM = fxaaTex(p);
  vec3 rgbE = fxaaTex(p + vec2(1.0, 0.0));
  vec3 rgbS = fxaaTex(p + vec2(0.0, 1.0));
  float lumaN = fxaaLuma(rgbN);
  float lumaW = fxaaLuma(rgbW);
  float lumaM = fxaaLuma(rgbM);
  float lumaE = fxaaLuma(rgbE);
  float lumaS = fxaaLuma(rgbS);
  float rangeMin = min(lumaM, min(min(lumaN, lumaW), min(lumaS, lumaE)));
  float rangeMax = max(lumaM, max(max(lumaN, lumaW), max(lumaS, lumaE)));
  float contrast = rangeMax - rangeMin;
  if (contrast < max(1.0 / 24.0, rangeMax * 0.125)) {
    return rgbM;
  }
  float lumaL = (lumaN + lumaW + lumaE + lumaS) * 0.25;
  float blendL = max(0.0, abs(lumaL - lumaM) / contrast - 0.25) * (1.0 / 0.75);
  blendL = min(0.75, blendL);
  vec3 rgbNW = fxaaTex(p + vec2(-1.0, -1.0));
  vec3 rgbNE = fxaaTex(p + vec2(1.0, -1.0));
  vec3 rgbSW = fxaaTex(p + vec2(-1.0, 1.0));
  vec3 rgbSE = fxaaTex(p + vec2(1.0, 1.0));
  vec3 rgbL = (rgbN + rgbW + rgbM + rgbE + rgbS + rgbNW + rgbNE + rgbSW + rgbSE) * (1.0 / 9.0);
  float lumaNW = fxaaLuma(rgbNW);
  float lumaNE = fxaaLuma(rgbNE);
  float lumaSW = fxaaLuma(rgbSW);
  float lumaSE = fxaaLuma(rgbSE);
  float edgeVert = abs(0.25 * lumaNW - 0.5 * lumaN + 0.25 * lumaNE) + abs(0.5 * lumaW - lumaM + 0.5 * lumaE) + abs(0.25 * lumaSW - 0.5 * lumaS + 0.25 * lumaSE);
  float edgeHorz = abs(0.25 * lumaNW - 0.5 * lumaW + 0.25 * lumaSW) + abs(0.5 * lumaN - lumaM + 0.5 * lumaS) + abs(0.25 * lumaNE - 0.5 * lumaE + 0.25 * lumaSE);
  bool horzSpan = edgeHorz >= edgeVert;
  float lengthSign = -1.0;
  float sideN = lumaN;
  float sideS = lumaS;
  if (!horzSpan) {
    sideN = lumaW;
    sideS = lumaE;
  }
  float gradientN = abs(sideN - lumaM);
  float gradientS = abs(sideS - lumaM);
  float lumaAcross = (sideN + lumaM) * 0.5;
  if (gradientN < gradientS) {
    lumaAcross = (sideS + lumaM) * 0.5;
    gradientN = gradientS;
    lengthSign = 1.0;
  }
  vec2 posN = p;
  vec2 along = vec2(1.0, 0.0);
  if (horzSpan) {
    posN.y = posN.y + lengthSign * 0.5;
  } else {
    posN.x = posN.x + lengthSign * 0.5;
    along = vec2(0.0, 1.0);
  }
  gradientN = gradientN * 0.25;
  vec2 posP = posN;
  float lumaEndN = lumaAcross;
  float lumaEndP = lumaAcross;
  bool doneN = false;
  bool doneP = false;
  posN = posN - along;
  posP = posP + along;
  for (int i = 0; i < 32; i++) {
    if (!doneN) {
      lumaEndN = fxaaLuma(fxaaTex(posN));
    }
    if (!doneP) {
      lumaEndP = fxaaLuma(fxaaTex(posP));
    }
    doneN = doneN || (abs(lumaEndN - lumaAcross) >= gradientN);
    doneP = doneP || (abs(lumaEndP - lumaAcross) >= gradientN);
    if (doneN && doneP) {
      break;
    }
    if (!doneN) {
      posN = posN - along;
    }
    if (!doneP) {
      posP = posP + along;
    }
  }
  float dstN = p.x - posN.x;
  float dstP = posP.x - p.x;
  if (!horzSpan) {
    dstN = p.y - posN.y;
    dstP = posP.y - p.y;
  }
  float spanLength = dstP + dstN;
  float nearest = dstP;
  float lumaEnd = lumaEndP;
  if (dstN < dstP) {
    nearest = dstN;
    lumaEnd = lumaEndN;
  }
  if (((lumaM - lumaAcross) < 0.0) == ((lumaEnd - lumaAcross) < 0.0)) {
    lengthSign = 0.0;
  }
  float offset = (0.5 - nearest / spanLength) * lengthSign;
  vec2 posF = p;
  if (horzSpan) {
    posF.y = posF.y + offset;
  } else {
    posF.x = posF.x + offset;
  }
  vec3 rgbF = fxaaTex(posF);
  return rgbF + (rgbL - rgbF) * blendL;
}
`;
