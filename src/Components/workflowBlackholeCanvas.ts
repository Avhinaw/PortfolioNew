export type RgbColor = { r: number; g: number; b: number };

export type BlackholePalette = {
  accent: RgbColor;
  ink: RgbColor;
  pageBg: RgbColor;
  isLightBg: boolean;
};

export type BlackholeRenderState = {
  width: number;
  height: number;
  time: number;
  dt: number;
  bhX: number;
  bhY: number;
  bhVx: number;
  bhVy: number;
  coreRadius: number;
  hasActiveTarget: boolean;
  targetX: number;
  targetY: number;
  targetHalfW: number;
  targetHalfH: number;
  suckT: number;
  abductionTokens: readonly string[];
  absorbedIndices: readonly number[];
  pulseIntensity: number;
};

type AccretionStreak = {
  angle: number;
  arcLen: number;
  radiusMul: number;
  speed: number;
  width: number;
  alpha: number;
  hotMix: number;
  yJitter: number;
};

type AmbientStar = {
  angle: number;
  distMul: number;
  size: number;
  twinklePhase: number;
};

type BeamSpark = {
  t: number;
  speed: number;
  spread: number;
  size: number;
  alpha: number;
  isPixel: boolean;
};

type AbductionGlyph = {
  active: boolean;
  text: string;
  t: number;
  speed: number;
  lane: number;
  rot: number;
  rotSpeed: number;
  fontSize: number;
  orbitSpin: number;
};

type WakePoint = {
  x: number;
  y: number;
  age: number;
};

const HOT_WHITE: RgbColor = { r: 255, g: 252, b: 244 };

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const mixColor = (a: RgbColor, b: RgbColor, t: number): RgbColor => {
  const k = clamp(t, 0, 1);
  return {
    r: Math.round(lerp(a.r, b.r, k)),
    g: Math.round(lerp(a.g, b.g, k)),
    b: Math.round(lerp(a.b, b.b, k)),
  };
};

const rgba = (c: RgbColor, a: number) =>
  `rgba(${c.r}, ${c.g}, ${c.b}, ${clamp(a, 0, 1).toFixed(3)})`;

let colorProbeCtx: CanvasRenderingContext2D | null = null;

/**
 * Resolves any CSS color string (hex, rgb, hsl, etc.) into an RGB tuple.
 */
export const resolveCssColor = (cssColor: string, fallback: RgbColor): RgbColor => {
  if (typeof document === "undefined" || !cssColor) return fallback;
  if (!colorProbeCtx) {
    const probe = document.createElement("canvas");
    probe.width = 1;
    probe.height = 1;
    colorProbeCtx = probe.getContext("2d", { willReadFrequently: true });
  }
  if (!colorProbeCtx) return fallback;

  colorProbeCtx.clearRect(0, 0, 1, 1);
  colorProbeCtx.fillStyle = "rgba(0, 0, 0, 0)";
  colorProbeCtx.fillStyle = cssColor;
  colorProbeCtx.fillRect(0, 0, 1, 1);
  const data = colorProbeCtx.getImageData(0, 0, 1, 1).data;
  if (data[3] === 0) return fallback;
  return { r: data[0], g: data[1], b: data[2] };
};

export const readThemePalette = (shell: Element | null): BlackholePalette => {
  const fallback: BlackholePalette = {
    accent: { r: 140, g: 243, b: 198 },
    ink: { r: 248, g: 251, b: 255 },
    pageBg: { r: 7, g: 16, b: 20 },
    isLightBg: false,
  };
  if (typeof window === "undefined" || !shell) return fallback;

  const styles = window.getComputedStyle(shell);
  const accent = resolveCssColor(styles.getPropertyValue("--accent").trim(), fallback.accent);
  const ink = resolveCssColor(styles.getPropertyValue("--ink").trim(), fallback.ink);
  const pageBg = resolveCssColor(styles.getPropertyValue("--page-bg").trim(), fallback.pageBg);
  const luminance = (0.2126 * pageBg.r + 0.7152 * pageBg.g + 0.0722 * pageBg.b) / 255;

  return {
    accent,
    ink,
    pageBg,
    isLightBg: luminance > 0.58,
  };
};

const evalQuadBezier = (
  p0x: number,
  p0y: number,
  cpx: number,
  cpy: number,
  p1x: number,
  p1y: number,
  t: number,
) => {
  const inv = 1 - t;
  const x = inv * inv * p0x + 2 * inv * t * cpx + t * t * p1x;
  const y = inv * inv * p0y + 2 * inv * t * cpy + t * t * p1y;
  const tx = 2 * inv * (cpx - p0x) + 2 * t * (p1x - cpx);
  const ty = 2 * inv * (cpy - p0y) + 2 * t * (p1y - cpy);
  const len = Math.hypot(tx, ty) || 1;
  return { x, y, nx: -ty / len, ny: tx / len };
};

export class BlackholeCanvasEngine {
  private streaks: AccretionStreak[] = [];
  private stars: AmbientStar[] = [];
  private sparks: BeamSpark[] = [];
  private glyphs: AbductionGlyph[] = [];
  private wake: WakePoint[] = [];
  private glyphSpawnCooldown = 0;
  private wakeCooldown = 0;
  private tokenCursor = 0;

  constructor() {
    for (let i = 0; i < 240; i += 1) {
      const radiusMul = 1.18 + Math.pow(Math.random(), 1.5) * 2.55;
      const innerBias = clamp(1 - (radiusMul - 1.18) / 2.55, 0, 1);
      this.streaks.push({
        angle: Math.random() * Math.PI * 2,
        arcLen: 0.09 + Math.random() * 0.28 + innerBias * 0.14,
        radiusMul,
        speed: (1.85 / Math.pow(radiusMul, 0.9)) * (0.82 + Math.random() * 0.36),
        width: 0.8 + Math.random() * 1.65 + innerBias * 0.95,
        alpha: 0.18 + Math.random() * 0.56 + innerBias * 0.2,
        hotMix: innerBias * (0.35 + Math.random() * 0.5),
        yJitter: (Math.random() - 0.5) * 0.08,
      });
    }

    for (let i = 0; i < 26; i += 1) {
      this.stars.push({
        angle: Math.random() * Math.PI * 2,
        distMul: 2.0 + Math.random() * 2.5,
        size: 0.8 + Math.random() * 1.3,
        twinklePhase: Math.random() * Math.PI * 2,
      });
    }

    for (let i = 0; i < 64; i += 1) {
      this.sparks.push({
        t: Math.random(),
        speed: 0.45 + Math.random() * 0.85,
        spread: (Math.random() - 0.5) * 2,
        size: Math.random() < 0.35 ? 2.6 : 1.3 + Math.random() * 1.5,
        alpha: 0.3 + Math.random() * 0.65,
        isPixel: Math.random() < 0.38,
      });
    }

    for (let i = 0; i < 22; i += 1) {
      this.glyphs.push({
        active: false,
        text: "",
        t: 0,
        speed: 0.7,
        lane: 0,
        rot: 0,
        rotSpeed: 0,
        fontSize: 16,
        orbitSpin: 1,
      });
    }
  }

  public updateAndRender(
    ctx: CanvasRenderingContext2D,
    palette: BlackholePalette,
    state: BlackholeRenderState,
  ) {
    const {
      width,
      height,
      time,
      dt,
      bhX,
      bhY,
      bhVx,
      bhVy,
      coreRadius,
      hasActiveTarget,
      targetX,
      targetY,
      targetHalfW,
      targetHalfH,
      suckT,
      abductionTokens,
      absorbedIndices,
      pulseIntensity,
    } = state;

    ctx.clearRect(0, 0, width, height);

    const speed = Math.hypot(bhVx, bhVy);
    const beamStrength = hasActiveTarget ? clamp(0.24 + suckT * 0.76, 0, 1) : 0;

    // 1. Spacetime wake ripples as blackhole glides horizontally
    this.wakeCooldown -= dt;
    if (speed > 45 && this.wakeCooldown <= 0) {
      this.wake.push({ x: bhX, y: bhY, age: 0 });
      if (this.wake.length > 12) this.wake.shift();
      this.wakeCooldown = 0.036;
    }

    for (let i = this.wake.length - 1; i >= 0; i -= 1) {
      const pt = this.wake[i];
      pt.age += dt;
      if (pt.age >= 0.44) {
        this.wake.splice(i, 1);
        continue;
      }
      const life = 1 - pt.age / 0.44;
      const radius = coreRadius * (1.02 + (1 - life) * 0.8);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(palette.accent, life * 0.14);
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // 2. Curved gravitational tractor funnel + spiraling particles + abduction glyphs
    if (hasActiveTarget) {
      const startX = targetX;
      const startY = targetY - targetHalfH * (0.42 - suckT * 0.25);
      const dx = bhX - startX;
      const dy = bhY - startY;
      const dist = Math.hypot(dx, dy) || 1;

      const cpX = lerp(startX, bhX, 0.5) - clamp(bhVx * 0.14, -65, 65) + Math.sin(time * 2.1) * 14 * (1 - suckT * 0.5);
      const cpY = lerp(startY, bhY, 0.46) - clamp(bhVy * 0.08, -32, 32) - Math.min(48, dist * 0.12);

      this.drawTractorBeam(
        ctx,
        palette,
        startX,
        startY,
        cpX,
        cpY,
        bhX,
        bhY,
        targetHalfW,
        coreRadius,
        beamStrength,
        suckT,
        time,
        dt,
      );

      this.updateAndDrawGlyphs(
        ctx,
        palette,
        startX,
        startY,
        cpX,
        cpY,
        bhX,
        bhY,
        targetHalfW,
        suckT,
        abductionTokens,
        dt,
      );
    } else {
      for (let i = 0; i < this.glyphs.length; i += 1) {
        this.glyphs[i].active = false;
      }
    }

    // 3. Relativistic Black Hole Geometry
    const tiltRoll = clamp(bhVx * 0.00045, -0.26, 0.26) - 0.12;
    const diskTiltY = 0.24;

    // Deep volumetric nebular halo around the black hole
    const outerGlowR = coreRadius * (4.1 + suckT * 0.6 + pulseIntensity * 0.85);
    const aura = ctx.createRadialGradient(bhX, bhY, coreRadius * 0.88, bhX, bhY, outerGlowR);
    aura.addColorStop(0, rgba(palette.accent, 0.42 + suckT * 0.24 + pulseIntensity * 0.25));
    aura.addColorStop(0.28, rgba(palette.accent, 0.19 + suckT * 0.12));
    aura.addColorStop(0.62, rgba(palette.accent, 0.05));
    aura.addColorStop(1, rgba(palette.accent, 0));
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(bhX, bhY, outerGlowR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle lensed micro-stars around outer gravitational field
    this.drawLensedStars(ctx, palette, bhX, bhY, coreRadius, time);

    // Update orbital angles
    const spinBoost = 1 + suckT * 1.45 + Math.min(speed / 900, 0.75);
    for (let i = 0; i < this.streaks.length; i += 1) {
      const s = this.streaks[i];
      s.angle = (s.angle + s.speed * spinBoost * dt) % (Math.PI * 2);
    }

    // Back half of horizontal accretion disk (behind the shadow & lensed arch)
    this.drawAccretionDiskHalf(ctx, palette, bhX, bhY, coreRadius, tiltRoll, diskTiltY, suckT, true);

    // Upper & lower Einstein gravitational-lensing arches (light from far side bent over/under shadow)
    this.drawEinsteinLensingArches(ctx, palette, bhX, bhY, coreRadius, tiltRoll, suckT, time);

    // Pure pitch-black Event Horizon shadow + incandescent photon ring
    this.drawEventHorizon(ctx, palette, bhX, bhY, coreRadius, tiltRoll, suckT, pulseIntensity, time);

    // Front half of accretion disk crossing cleanly in front of the black shadow
    this.drawAccretionDiskHalf(ctx, palette, bhX, bhY, coreRadius, tiltRoll, diskTiltY, suckT, false);

    // Orbiting captured workflow nodes
    this.drawCapturedSatellites(ctx, palette, bhX, bhY, coreRadius, tiltRoll, diskTiltY, absorbedIndices, time);
  }

  private drawLensedStars(
    ctx: CanvasRenderingContext2D,
    palette: BlackholePalette,
    bhX: number,
    bhY: number,
    coreRadius: number,
    time: number,
  ) {
    ctx.save();
    for (let i = 0; i < this.stars.length; i += 1) {
      const st = this.stars[i];
      const r = coreRadius * st.distMul;
      const sx = bhX + Math.cos(st.angle) * r;
      const sy = bhY + Math.sin(st.angle) * r * 0.72;
      const twinkle = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2.2 + st.twinklePhase));

      ctx.fillStyle = rgba(palette.ink, twinkle * 0.55);
      ctx.beginPath();
      ctx.arc(sx, sy, st.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawEinsteinLensingArches(
    ctx: CanvasRenderingContext2D,
    palette: BlackholePalette,
    bhX: number,
    bhY: number,
    coreRadius: number,
    tiltRoll: number,
    suckT: number,
    time: number,
  ) {
    const hotColor = palette.isLightBg ? palette.accent : mixColor(palette.accent, HOT_WHITE, 0.52);
    const shimmer = 0.92 + 0.08 * Math.sin(time * 4.1);

    ctx.save();
    ctx.translate(bhX, bhY);
    ctx.rotate(tiltRoll);
    if (!palette.isLightBg) {
      ctx.globalCompositeOperation = "lighter";
    }

    // Upper lensed arch (bright plasma curving over the top of the shadow)
    const upperLayers = [
      { radiusMul: 1.32, yScale: 0.96, width: coreRadius * 0.34, alpha: 0.22 },
      { radiusMul: 1.2, yScale: 0.94, width: coreRadius * 0.19, alpha: 0.38 },
      { radiusMul: 1.11, yScale: 0.93, width: coreRadius * 0.085, alpha: 0.62 },
    ];

    for (let l = 0; l < upperLayers.length; l += 1) {
      const layer = upperLayers[l];
      const rx = coreRadius * layer.radiusMul;
      const ry = rx * layer.yScale;
      const grad = ctx.createLinearGradient(-rx, -ry * 0.4, rx, -ry * 0.2);
      // Doppler beaming: approaching left side glows hotter/brighter than receding right side
      grad.addColorStop(0, rgba(hotColor, (layer.alpha + suckT * 0.14) * shimmer));
      grad.addColorStop(0.55, rgba(palette.accent, (layer.alpha * 0.85 + suckT * 0.1) * shimmer));
      grad.addColorStop(1, rgba(palette.accent, layer.alpha * 0.34 * shimmer));

      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, Math.PI * 1.03, Math.PI * 1.97);
      ctx.strokeStyle = grad;
      ctx.lineWidth = layer.width;
      ctx.lineCap = "round";
      ctx.stroke();
    }

    // Lower lensed secondary arch (light from bottom face of disk bent underneath shadow)
    const lowerLayers = [
      { radiusMul: 1.21, yScale: 0.93, width: coreRadius * 0.18, alpha: 0.2 },
      { radiusMul: 1.11, yScale: 0.92, width: coreRadius * 0.075, alpha: 0.36 },
    ];

    for (let l = 0; l < lowerLayers.length; l += 1) {
      const layer = lowerLayers[l];
      const rx = coreRadius * layer.radiusMul;
      const ry = rx * layer.yScale;
      const grad = ctx.createLinearGradient(-rx, ry * 0.3, rx, ry * 0.3);
      grad.addColorStop(0, rgba(hotColor, layer.alpha * 1.15 * shimmer));
      grad.addColorStop(0.6, rgba(palette.accent, layer.alpha * 0.8 * shimmer));
      grad.addColorStop(1, rgba(palette.accent, layer.alpha * 0.28 * shimmer));

      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, Math.PI * 0.06, Math.PI * 0.94);
      ctx.strokeStyle = grad;
      ctx.lineWidth = layer.width;
      ctx.lineCap = "round";
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawAccretionDiskHalf(
    ctx: CanvasRenderingContext2D,
    palette: BlackholePalette,
    bhX: number,
    bhY: number,
    coreRadius: number,
    tiltRoll: number,
    diskTiltY: number,
    suckT: number,
    drawBack: boolean,
  ) {
    const hotColor = palette.isLightBg ? palette.accent : mixColor(palette.accent, HOT_WHITE, 0.58);

    ctx.save();
    ctx.translate(bhX, bhY);
    ctx.rotate(tiltRoll);
    if (!palette.isLightBg) {
      ctx.globalCompositeOperation = "lighter";
    }

    // Soft continuous glowing accretion plane bands
    const diskBands = [
      { mul: 1.65, width: coreRadius * 0.34, alpha: 0.16 },
      { mul: 2.15, width: coreRadius * 0.42, alpha: 0.11 },
      { mul: 2.8, width: coreRadius * 0.32, alpha: 0.065 },
    ];

    for (let b = 0; b < diskBands.length; b += 1) {
      const band = diskBands[b];
      const rx = coreRadius * band.mul;
      const ry = rx * diskTiltY;
      const bandGrad = ctx.createLinearGradient(-rx, 0, rx, 0);
      const sideFade = drawBack ? 0.65 : 1;
      bandGrad.addColorStop(0, rgba(hotColor, band.alpha * 1.35 * sideFade * (1 + suckT * 0.35)));
      bandGrad.addColorStop(0.5, rgba(palette.accent, band.alpha * sideFade * (1 + suckT * 0.3)));
      bandGrad.addColorStop(1, rgba(palette.accent, band.alpha * 0.38 * sideFade));

      ctx.beginPath();
      ctx.ellipse(
        0,
        0,
        rx,
        ry,
        0,
        drawBack ? Math.PI : 0,
        drawBack ? Math.PI * 2 : Math.PI,
      );
      ctx.strokeStyle = bandGrad;
      ctx.lineWidth = band.width;
      ctx.stroke();
    }

    // Swirling relativistic orbital plasma filaments with Doppler beaming
    for (let i = 0; i < this.streaks.length; i += 1) {
      const s = this.streaks[i];
      const sinA = Math.sin(s.angle);
      const isBack = sinA < 0;
      if (isBack !== drawBack) continue;

      const cosA = Math.cos(s.angle);
      // Approaching side (-X, cosA < 0) gets Doppler-boosted brighter & hotter
      const doppler = clamp(0.74 - cosA * 0.42, 0.36, 1.25);
      const depthFade = drawBack ? 0.52 : 1;
      const alpha = s.alpha * depthFade * doppler * (0.85 + suckT * 0.25);

      const rx = coreRadius * s.radiusMul;
      const ry = rx * diskTiltY;
      const color = palette.isLightBg
        ? palette.accent
        : mixColor(palette.accent, HOT_WHITE, clamp(s.hotMix * doppler, 0, 0.82));

      ctx.beginPath();
      ctx.ellipse(
        0,
        s.yJitter * coreRadius * diskTiltY,
        rx,
        ry,
        0,
        s.angle - s.arcLen * 0.5,
        s.angle + s.arcLen * 0.5,
      );
      ctx.strokeStyle = rgba(color, alpha);
      ctx.lineWidth = s.width * (drawBack ? 0.85 : 1.08);
      ctx.lineCap = "round";
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawEventHorizon(
    ctx: CanvasRenderingContext2D,
    palette: BlackholePalette,
    bhX: number,
    bhY: number,
    coreRadius: number,
    tiltRoll: number,
    suckT: number,
    pulseIntensity: number,
    time: number,
  ) {
    const r = coreRadius * (1 + Math.sin(time * 2.8) * 0.015 + suckT * 0.07 + pulseIntensity * 0.06);
    const photonWhite = palette.isLightBg ? palette.accent : mixColor(palette.accent, HOT_WHITE, 0.72);

    // Outer photon sphere glow around shadow edge
    const lensingGrad = ctx.createRadialGradient(bhX, bhY, r * 0.86, bhX, bhY, r * 1.42);
    lensingGrad.addColorStop(0, "rgba(0, 0, 0, 1)");
    lensingGrad.addColorStop(0.56, rgba(palette.accent, 0.65 + suckT * 0.25));
    lensingGrad.addColorStop(0.75, rgba(photonWhite, 0.28 + pulseIntensity * 0.25));
    lensingGrad.addColorStop(1, rgba(palette.accent, 0));

    ctx.fillStyle = lensingGrad;
    ctx.beginPath();
    ctx.arc(bhX, bhY, r * 1.42, 0, Math.PI * 2);
    ctx.fill();

    // Pure void black hole shadow
    const shadowGrad = ctx.createRadialGradient(bhX, bhY, r * 0.1, bhX, bhY, r);
    shadowGrad.addColorStop(0, "#000000");
    shadowGrad.addColorStop(0.84, "#010205");
    shadowGrad.addColorStop(1, "#05070d");
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.arc(bhX, bhY, r, 0, Math.PI * 2);
    ctx.fill();

    // Razor-sharp relativistic photon ring (Doppler-brighter on left/top)
    ctx.save();
    ctx.translate(bhX, bhY);
    ctx.rotate(tiltRoll);
    const ringGrad = ctx.createLinearGradient(-r, -r * 0.4, r, r * 0.4);
    ringGrad.addColorStop(0, rgba(photonWhite, 0.96));
    ringGrad.addColorStop(0.5, rgba(palette.accent, 0.85 + suckT * 0.15));
    ringGrad.addColorStop(1, rgba(palette.accent, 0.46));

    ctx.beginPath();
    ctx.arc(0, 0, r * 1.015, 0, Math.PI * 2);
    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = 2.1;
    ctx.stroke();

    // Ultra-thin inner photon hairline
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.05, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(photonWhite, 0.34 + suckT * 0.25);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // Absorption shockwave ring when a workflow completes suction
    if (pulseIntensity > 0.01) {
      const shockR = r * (1.16 + (1 - pulseIntensity) * 2.3);
      ctx.beginPath();
      ctx.arc(bhX, bhY, shockR, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(photonWhite, pulseIntensity * 0.78);
      ctx.lineWidth = 2.4 * pulseIntensity;
      ctx.stroke();
    }
  }

  private drawTractorBeam(
    ctx: CanvasRenderingContext2D,
    palette: BlackholePalette,
    startX: number,
    startY: number,
    cpX: number,
    cpY: number,
    bhX: number,
    bhY: number,
    targetHalfW: number,
    coreRadius: number,
    beamStrength: number,
    suckT: number,
    time: number,
    dt: number,
  ) {
    const mouthHalfW = clamp(targetHalfW * lerp(0.72, 0.28, suckT), 36, 175);
    const neckHalfW = coreRadius * 0.56;

    const segments = 18;
    const leftPts: Array<{ x: number; y: number }> = [];
    const rightPts: Array<{ x: number; y: number }> = [];

    for (let s = 0; s <= segments; s += 1) {
      const t = s / segments;
      const pt = evalQuadBezier(startX, startY, cpX, cpY, bhX, bhY, t);
      const halfW = lerp(mouthHalfW, neckHalfW, Math.pow(t, 0.85));
      leftPts.push({ x: pt.x + pt.nx * halfW, y: pt.y + pt.ny * halfW });
      rightPts.push({ x: pt.x - pt.nx * halfW, y: pt.y - pt.ny * halfW });
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(leftPts[0].x, leftPts[0].y);
    for (let s = 1; s <= segments; s += 1) {
      ctx.lineTo(leftPts[s].x, leftPts[s].y);
    }
    for (let s = segments; s >= 0; s -= 1) {
      ctx.lineTo(rightPts[s].x, rightPts[s].y);
    }
    ctx.closePath();

    const coneGrad = ctx.createLinearGradient(startX, startY, bhX, bhY);
    coneGrad.addColorStop(0, rgba(palette.accent, 0.03 + suckT * 0.08));
    coneGrad.addColorStop(0.45, rgba(palette.accent, 0.09 + suckT * 0.16));
    coneGrad.addColorStop(0.85, rgba(palette.accent, 0.18 + suckT * 0.24));
    coneGrad.addColorStop(1, rgba(palette.accent, 0.02));
    ctx.fillStyle = coneGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(cpX, cpY, bhX, bhY);
    ctx.strokeStyle = rgba(palette.accent, 0.12 + beamStrength * 0.26);
    ctx.lineWidth = lerp(2.5, 6.5, suckT);
    ctx.stroke();

    const ringCount = 5;
    for (let r = 0; r < ringCount; r += 1) {
      const phase = ((time * (0.55 + suckT * 1.15) + r / ringCount) % 1);
      const pt = evalQuadBezier(startX, startY, cpX, cpY, bhX, bhY, phase);
      const halfW = lerp(mouthHalfW * 0.78, neckHalfW * 0.85, Math.pow(phase, 0.85));
      const angle = Math.atan2(pt.ny, pt.nx);
      const fade = Math.sin(phase * Math.PI);

      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.ellipse(0, 0, halfW, Math.max(3, halfW * 0.22), 0, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(palette.accent, fade * (0.14 + suckT * 0.36));
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.restore();
    }

    const speedMul = 0.75 + suckT * 2.1;
    for (let i = 0; i < this.sparks.length; i += 1) {
      const sp = this.sparks[i];
      sp.t += sp.speed * speedMul * dt;
      if (sp.t >= 1) {
        sp.t -= 1;
        sp.spread = (Math.random() - 0.5) * 2;
      }

      const pt = evalQuadBezier(startX, startY, cpX, cpY, bhX, bhY, sp.t);
      const halfW = lerp(mouthHalfW * 0.9, neckHalfW * 0.55, Math.pow(sp.t, 0.82));
      const swirl = Math.sin(sp.t * 9 + time * 4 + i) * halfW * 0.28;
      const sx = pt.x + pt.nx * (sp.spread * halfW * 0.72 + swirl);
      const sy = pt.y + pt.ny * (sp.spread * halfW * 0.72 + swirl);
      const fade = Math.sin(sp.t * Math.PI) * (0.35 + beamStrength * 0.65);

      ctx.fillStyle = i % 4 === 0
        ? rgba(palette.ink, sp.alpha * fade * 0.85)
        : rgba(palette.accent, sp.alpha * fade);

      if (sp.isPixel) {
        const s = sp.size * (1 - sp.t * 0.45);
        ctx.fillRect(sx - s * 0.5, sy - s * 0.5, s, s);
      } else {
        ctx.beginPath();
        ctx.arc(sx, sy, sp.size * 0.55 * (1 - sp.t * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private updateAndDrawGlyphs(
    ctx: CanvasRenderingContext2D,
    palette: BlackholePalette,
    startX: number,
    startY: number,
    cpX: number,
    cpY: number,
    bhX: number,
    bhY: number,
    targetHalfW: number,
    suckT: number,
    abductionTokens: readonly string[],
    dt: number,
  ) {
    if (abductionTokens.length === 0) return;

    const spawnInterval = suckT > 0.05 ? lerp(0.14, 0.042, suckT) : 0.42;
    this.glyphSpawnCooldown -= dt;

    if (this.glyphSpawnCooldown <= 0) {
      this.glyphSpawnCooldown = spawnInterval;
      const slot = this.glyphs.find((g) => !g.active);
      if (slot) {
        slot.active = true;
        slot.text = abductionTokens[this.tokenCursor % abductionTokens.length];
        this.tokenCursor += 1;
        slot.t = 0.02;
        slot.speed = (suckT > 0.05 ? 0.68 + suckT * 0.72 : 0.38) + Math.random() * 0.25;
        slot.lane = (Math.random() - 0.5) * 1.45;
        slot.rot = (Math.random() - 0.5) * 0.7;
        slot.rotSpeed = (Math.random() - 0.5) * 4.4;
        slot.fontSize = slot.text.length <= 2 ? 17 + Math.random() * 8 : 11 + Math.random() * 4;
        slot.orbitSpin = Math.random() < 0.5 ? -1 : 1;
      }
    }

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (let i = 0; i < this.glyphs.length; i += 1) {
      const g = this.glyphs[i];
      if (!g.active) continue;

      g.t += g.speed * dt;
      g.rot += g.rotSpeed * dt;

      if (g.t >= 0.98) {
        g.active = false;
        continue;
      }

      const pt = evalQuadBezier(startX, startY, cpX, cpY, bhX, bhY, g.t);
      const funnelW = lerp(Math.min(targetHalfW * 0.68, 120), 10, Math.pow(g.t, 0.88));
      const spiralOffset = Math.sin(g.t * Math.PI * 2.2) * funnelW * 0.35 * g.orbitSpin;
      const gx = pt.x + pt.nx * (g.lane * funnelW * 0.55 + spiralOffset);
      const gy = pt.y + pt.ny * (g.lane * funnelW * 0.55 + spiralOffset);

      const scale = lerp(1.05, 0.14, Math.pow(g.t, 1.25));
      const fadeIn = clamp(g.t / 0.14, 0, 1);
      const fadeOut = g.t > 0.76 ? clamp(1 - (g.t - 0.76) / 0.22, 0, 1) : 1;
      const alpha = fadeIn * fadeOut * (suckT > 0.05 ? 0.94 : 0.56);

      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(g.rot);
      ctx.scale(scale, scale * (1 + g.t * 0.32));
      ctx.font = `800 ${g.fontSize.toFixed(0)}px "DM Mono", monospace`;
      ctx.shadowColor = rgba(palette.accent, 0.55 * alpha);
      ctx.shadowBlur = 10;
      ctx.fillStyle = g.t > 0.45
        ? rgba(palette.accent, alpha)
        : rgba(palette.ink, alpha * 0.92);
      ctx.fillText(g.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawCapturedSatellites(
    ctx: CanvasRenderingContext2D,
    palette: BlackholePalette,
    bhX: number,
    bhY: number,
    coreRadius: number,
    tiltRoll: number,
    diskTiltY: number,
    absorbedIndices: readonly number[],
    time: number,
  ) {
    if (absorbedIndices.length === 0) return;

    ctx.save();
    ctx.translate(bhX, bhY);
    ctx.rotate(tiltRoll);
    ctx.font = `700 9px "DM Mono", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (let k = 0; k < absorbedIndices.length; k += 1) {
      const wfIdx = absorbedIndices[k];
      const orbitR = coreRadius * (2.35 + k * 0.34);
      const angle = time * (0.95 + k * 0.18) + k * ((Math.PI * 2) / 3);
      const sx = Math.cos(angle) * orbitR;
      const sy = Math.sin(angle) * orbitR * (diskTiltY + 0.16);

      ctx.beginPath();
      ctx.arc(sx, sy, 8.5, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(3, 5, 10, 0.92)";
      ctx.fill();
      ctx.strokeStyle = rgba(palette.accent, 0.85);
      ctx.lineWidth = 1.25;
      ctx.stroke();

      ctx.fillStyle = rgba(palette.accent, 0.95);
      ctx.fillText(`0${wfIdx + 1}`, sx, sy + 0.5);
    }

    ctx.restore();
  }
}
