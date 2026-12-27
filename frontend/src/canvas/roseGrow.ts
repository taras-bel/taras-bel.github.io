import { clamp01, lerp, roseBloomOpen, roseBudScale, roseStemHeight, smoothstep } from "./craftStages";

export interface RoseRenderer {
  draw(ctx: CanvasRenderingContext2D, timeMs: number, progress: number): void;
}

function seeded(n: number): number {
  let x = Math.imul(n, 1664525) + 1013904223;
  x ^= x >>> 16;
  x = Math.imul(x, 2246822519);
  x ^= x >>> 13;
  return (x >>> 0) / 4294967295;
}

const SOIL_CRUMBS = Array.from({ length: 55 }, (_, i) => ({
  dx: (seeded(i * 3 + 1) - 0.5) * 2,
  dy: (seeded(i * 3 + 2) - 0.5) * 2,
  r: 1 + seeded(i * 3 + 3) * 2.2,
  light: seeded(i * 7 + 4) > 0.5,
}));

const MOTES = Array.from({ length: 18 }, (_, i) => ({
  x: 40 + seeded(i * 11 + 2) * 320,
  y: seeded(i * 13 + 5) * 360,
  ph: seeded(i * 17 + 9) * 6.28,
}));

interface LeafNode {
  atP: number;
  tOnStem: number;
  side: number;
  scale: number;
}

const LEAF_NODES: LeafNode[] = [
  { atP: 0.22, tOnStem: 0.48, side: -1, scale: 0.8 },
  { atP: 0.30, tOnStem: 0.62, side: 1, scale: 0.9 },
  { atP: 0.40, tOnStem: 0.76, side: -1, scale: 1.0 },
  { atP: 0.52, tOnStem: 0.84, side: 1, scale: 0.95 },
  { atP: 0.64, tOnStem: 0.56, side: 1, scale: 1.05 },
  { atP: 0.72, tOnStem: 0.9, side: -1, scale: 0.9 },
];

function drawLeaflet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  len: number,
  width: number,
  lit: boolean,
) {
  if (len < 0.8) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const g = ctx.createLinearGradient(0, -width, len, width);
  if (lit) {
    g.addColorStop(0, "#8fd65c");
    g.addColorStop(0.5, "#4da33e");
    g.addColorStop(1, "#2b6d2b");
  } else {
    g.addColorStop(0, "#63b447");
    g.addColorStop(0.5, "#378634");
    g.addColorStop(1, "#1f5124");
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  // Slightly serrated rose-leaf outline via small quadratic bumps
  ctx.bezierCurveTo(len * 0.22, -width * 1.05, len * 0.72, -width * 0.95, len, 0);
  ctx.bezierCurveTo(len * 0.72, width * 0.95, len * 0.22, width * 1.05, 0, 0);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(205, 245, 160, 0.38)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, 0, len * 0.92, 0);
  ctx.stroke();

  // Fine veins
  ctx.strokeStyle = "rgba(205, 245, 160, 0.22)";
  ctx.lineWidth = 0.8;
  for (let v = 0.25; v <= 0.75; v += 0.25) {
    ctx.beginPath();
    ctx.moveTo(len * v, 0);
    ctx.lineTo(len * (v + 0.12), -width * (0.6 - v * 0.4));
    ctx.moveTo(len * v, 0);
    ctx.lineTo(len * (v + 0.12), width * (0.6 - v * 0.4));
    ctx.stroke();
  }
  ctx.restore();
}

function drawCompoundLeaf(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  angle: number,
  scale: number,
) {
  if (scale <= 0.02) return;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(angle);
  // Petiole stalk
  const stalkLen = 24 * scale;
  ctx.strokeStyle = "#3e8b38";
  ctx.lineWidth = 2 * Math.min(1, scale + 0.3);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(stalkLen, 0);
  ctx.stroke();

  // Two lateral leaflets + one terminal leaflet (rose compound leaf!)
  const litLeft = Math.cos(angle) < 0;
  drawLeaflet(ctx, stalkLen * 0.45, 0, -0.68, 22 * scale, 7.5 * scale, litLeft);
  drawLeaflet(ctx, stalkLen * 0.45, 0, 0.68, 22 * scale, 7.5 * scale, !litLeft);
  drawLeaflet(ctx, stalkLen * 0.8, 0, 0, 27 * scale, 9.2 * scale, litLeft);
  ctx.restore();
}

function drawWateringCan(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  tilt: number,
): { spoutX: number; spoutY: number } {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);

  const bodyGrad = ctx.createLinearGradient(-34, 0, 34, 0);
  bodyGrad.addColorStop(0, "#7fb7a3");
  bodyGrad.addColorStop(0.45, "#5c9782");
  bodyGrad.addColorStop(1, "#3d6e5c");

  // Handle behind body
  ctx.strokeStyle = "#4b8570";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(-6, -24, 25, Math.PI * 0.95, Math.PI * 2.05, false);
  ctx.stroke();

  // Long spout pointing down-right (local coords)
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(24, 12);
  ctx.lineTo(64, -12);
  ctx.lineTo(69, -4);
  ctx.lineTo(28, 26);
  ctx.closePath();
  ctx.fill();
  // Spout rose head (sprinkler)
  ctx.save();
  ctx.translate(67, -8);
  ctx.rotate(0.5);
  ctx.fillStyle = "#4a836e";
  ctx.beginPath();
  ctx.ellipse(0, 0, 4, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Body cylinder
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-32, -26, 62, 60, 11);
  ctx.fill();
  // Top opening
  ctx.fillStyle = "#2e5748";
  ctx.beginPath();
  ctx.ellipse(-1, -26, 24, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Front strap handle
  ctx.strokeStyle = "#6aa991";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-30, -14);
  ctx.quadraticCurveTo(-50, -6, -30, 20);
  ctx.stroke();

  ctx.restore();

  // Compute spout tip in world coords after rotation
  const rad = tilt;
  const lx = 67, ly = -8;
  return {
    spoutX: cx + lx * Math.cos(rad) - ly * Math.sin(rad),
    spoutY: cy + lx * Math.sin(rad) + ly * Math.cos(rad),
  };
}

function drawRosePetalFan(
  ctx: CanvasRenderingContext2D,
  angle: number,
  dist: number,
  len: number,
  wid: number,
  tone: number,
) {
  ctx.save();
  ctx.rotate(angle);
  ctx.translate(dist, 0);
  const g = ctx.createRadialGradient(len * 0.45, 0, 2, len * 0.55, 0, len);
  if (tone === 0) {
    g.addColorStop(0, "#8f1238");
    g.addColorStop(0.6, "#d92660");
    g.addColorStop(1, "#ff6497");
  } else if (tone === 1) {
    g.addColorStop(0, "#7c0e30");
    g.addColorStop(0.55, "#c91f56");
    g.addColorStop(1, "#ff4f86");
  } else {
    g.addColorStop(0, "#6d0a28");
    g.addColorStop(0.5, "#df2f6a");
    g.addColorStop(1, "#ff85ad");
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -wid * 0.22);
  ctx.bezierCurveTo(len * 0.25, -wid * 0.95, len * 0.78, -wid * 1.12, len, -wid * 0.42);
  ctx.quadraticCurveTo(len * 1.16, 0, len, wid * 0.42);
  ctx.bezierCurveTo(len * 0.78, wid * 1.12, len * 0.25, wid * 0.95, 0, wid * 0.22);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 190, 210, 0.28)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(len * 0.3, -wid * 0.55);
  ctx.quadraticCurveTo(len * 0.85, -wid * 0.72, len * 1.03, -wid * 0.1);
  ctx.stroke();
  ctx.restore();
}

function drawFlowerHead(ctx: CanvasRenderingContext2D, tx: number, ty: number, p: number, timeMs: number) {
  const budScale = roseBudScale(p);
  if (budScale <= 0.01) return;
  const open = roseBloomOpen(p);

  // Sepals (5 green pointed calyx leaves rising around bud flanks from its base)
  for (let s = 0; s < 5; s++) {
    const rel = s - 2;
    const bx0 = tx + rel * 2.4 * budScale;
    const by0 = ty + 6 * budScale;
    const spreadX = rel * (7.5 + 12 * open) * budScale;
    const tipLen = (21 - Math.abs(rel) * 2.8) * budScale * (1 - 0.15 * open);
    const tipX = tx + spreadX;
    const tipY = ty - tipLen + Math.abs(rel) * 2.2 * budScale;
    ctx.fillStyle = s % 2 === 0 ? "#4c9a3f" : "#367b31";
    ctx.beginPath();
    ctx.moveTo(bx0 - 2.6 * budScale, by0);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(bx0 + 2.6 * budScale, by0);
    ctx.closePath();
    ctx.fill();
  }

  if (open < 0.08) {
    // Closed rosebud: 4 overlapping ovoid petals tapering to a point
    const w = 12 * budScale;
    const h = 24 * budScale;
    const cx = tx, cy = ty - h * 0.62;
    const cols = [
      ["#d42c60", "#a81b48"],
      ["#f0447c", "#c72156"],
      ["#ff699c", "#dc2f68"],
      ["#ff8bb4", "#e63872"],
    ];
    for (let k = 0; k < 4; k++) {
      const ox = (k - 1.5) * w * 0.32;
      const g = ctx.createLinearGradient(cx + ox - w * 0.4, cy - h * 0.6, cx + ox + w * 0.4, cy + h * 0.5);
      g.addColorStop(0, cols[k][0]);
      g.addColorStop(1, cols[k][1]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy - h * 0.62);
      ctx.bezierCurveTo(cx + ox + w * 0.68, cy - h * 0.3, cx + ox + w * 0.62, cy + h * 0.42, cx + ox * 0.2, cy + h * 0.52);
      ctx.bezierCurveTo(cx + ox - w * 0.62, cy + h * 0.42, cx + ox - w * 0.68, cy - h * 0.3, cx + ox, cy - h * 0.62);
      ctx.closePath();
      ctx.fill();
    }
    // Pink blush tip even on young bud as it matures
    if (budScale < 0.35) {
      ctx.fillStyle = "#7ab35a";
      ctx.beginPath();
      ctx.ellipse(cx, cy + h * 0.42, w * 0.62, h * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  // Opening / blooming rose: lush 3-tier rosette with dark cup body and spiral heart
  const size = lerp(0.58, 1.0, open) * 56 * budScale;
  ctx.save();
  ctx.translate(tx, ty - size * 0.42);

  // Deep cup body so petals never show background between them
  ctx.fillStyle = "#7e0e30";
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.84 * lerp(0.75, 1, open), 0, Math.PI * 2);
  ctx.fill();

  // Outer tier: 8 wide overlapping rounded petals
  const nOuter = 8;
  const outerLen = size * lerp(0.78, 1.0, open);
  for (let i = 0; i < nOuter; i++) {
    const a = (i / nOuter) * Math.PI * 2 + 0.12;
    drawRosePetalFan(ctx, a, 0, outerLen * lerp(0.86, 1, Math.abs(Math.cos(a * 0.5))), size * 0.46, i % 2);
  }

  // Middle tier: 6 petals rotated half-step
  const nMid = 6;
  const midLen = size * lerp(0.68, 0.78, open);
  for (let i = 0; i < nMid; i++) {
    const a = (i / nMid) * Math.PI * 2 + Math.PI / 6;
    drawRosePetalFan(ctx, a, size * 0.04, midLen, size * 0.38, 0);
  }

  // Inner cup: 5 tighter petals in brighter pink
  const nIn = 5;
  const inLen = size * lerp(0.5, 0.52, open);
  for (let i = 0; i < nIn; i++) {
    const a = (i / nIn) * Math.PI * 2 + 0.4;
    drawRosePetalFan(ctx, a, size * 0.03, inLen, size * 0.28, 2);
  }

  // Rose swirl heart (concentric broken arcs) + tiny warm stamen flecks
  const heartDark = ctx.createRadialGradient(0, 0, 1, 0, 0, size * 0.24);
  heartDark.addColorStop(0, "#8a1134");
  heartDark.addColorStop(1, "rgba(138,17,52,0)");
  ctx.fillStyle = heartDark;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineCap = "round";
  const swirlR = [size * 0.17, size * 0.115, size * 0.065];
  const swirlCols = ["#ff7fa6", "#ff5c8e", "#ff9fbd"];
  for (let k = 0; k < 3; k++) {
    ctx.strokeStyle = swirlCols[k];
    ctx.lineWidth = Math.max(2.2, size * 0.045);
    for (let seg = 0; seg < 2; seg++) {
      const a0 = seg * Math.PI + k * 1.1 + 0.2;
      ctx.beginPath();
      ctx.arc(0, 0, swirlR[k], a0, a0 + Math.PI * 0.78);
      ctx.stroke();
    }
  }
  if (open > 0.85) {
    ctx.fillStyle = "#f7c948";
    for (let i = 0; i < 5; i++) {
      const a = i * 1.256 + 0.3;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * size * 0.045, Math.sin(a) * size * 0.045, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function createRoseRenderer(): RoseRenderer {
  return {
    draw(ctx: CanvasRenderingContext2D, timeMs: number, progress: number) {
      const p = clamp01(progress);
      const W = ctx.canvas.logicalW || 400;
      const H = ctx.canvas.logicalH || 430;
      ctx.clearRect(0, 0, W, H);

      // Warm sunlight halo grows with plant
      const glow = ctx.createRadialGradient(210, 180, 10, 210, 190, 200);
      glow.addColorStop(0, `rgba(255, 107, 157, ${0.03 + 0.10 * smoothstep(0.3, 1, p)})`);
      glow.addColorStop(0.6, `rgba(124, 220, 140, ${0.03 + 0.05 * p})`);
      glow.addColorStop(1, "rgba(124, 220, 140, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      // Ambient floating motes
      for (const m of MOTES) {
        const my = ((m.y - timeMs * 0.012) % 380 + 380) % 380 + 15;
        const mx = m.x + Math.sin(timeMs * 0.0008 + m.ph) * 10;
        ctx.fillStyle = `rgba(255, 220, 160, ${0.10 + 0.12 * p})`;
        ctx.beginPath();
        ctx.arc(mx, my, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Pot saucer shadow and saucer
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(200, 412, 82, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#6f3822";
      ctx.beginPath();
      ctx.roundRect(132, 402, 136, 12, 6);
      ctx.fill();

      // Terracotta pot body (tapered trapezoid with rounded corners)
      const potGrad = ctx.createLinearGradient(134, 0, 266, 0);
      potGrad.addColorStop(0, "#d37c53");
      potGrad.addColorStop(0.4, "#b8633e");
      potGrad.addColorStop(1, "#7a3d24");
      ctx.fillStyle = potGrad;
      ctx.beginPath();
      ctx.moveTo(140, 338);
      ctx.lineTo(260, 338);
      ctx.lineTo(244, 404);
      ctx.quadraticCurveTo(242, 408, 236, 408);
      ctx.lineTo(164, 408);
      ctx.quadraticCurveTo(158, 408, 156, 404);
      ctx.closePath();
      ctx.fill();

      // Pot rim
      const rimGrad = ctx.createLinearGradient(128, 0, 272, 0);
      rimGrad.addColorStop(0, "#e08d62");
      rimGrad.addColorStop(0.5, "#c46c45");
      rimGrad.addColorStop(1, "#854429");
      ctx.fillStyle = rimGrad;
      ctx.beginPath();
      ctx.roundRect(128, 324, 144, 19, 6);
      ctx.fill();

      // Soil ellipse inside rim
      const soilGrad = ctx.createRadialGradient(198, 331, 4, 200, 332, 60);
      soilGrad.addColorStop(0, "#4d3424");
      soilGrad.addColorStop(1, "#261911");
      ctx.fillStyle = soilGrad;
      ctx.beginPath();
      ctx.ellipse(200, 332, 64, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Soil crumbs
      for (const c of SOIL_CRUMBS) {
        const cx = 200 + c.dx * 56;
        const cy = 332 + c.dy * 9;
        ctx.fillStyle = c.light ? "rgba(122, 88, 58, 0.75)" : "rgba(26, 17, 11, 0.7)";
        ctx.beginPath();
        ctx.arc(cx, cy, c.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Water droplets landing on soil + small wet glints (drawn after soil so visible on soil)
      const stemH = roseStemHeight(p);
      const sway = Math.sin(timeMs * 0.0012) * 3.4 * clamp01(stemH / 30);

      // Watering can position: stays above-left, never covering flower (flower max y ~ 330-232-30 = 68, x=200)
      const canCx = 86, canCy = 128;
      const wateringFactor = 1 - smoothstep(0.975, 1.0, p);
      const tiltPour = -0.16 + Math.sin(timeMs * 0.0021) * 0.05;
      const tilt = lerp(0.08, tiltPour, wateringFactor);
      const spout = drawWateringCan(ctx, canCx, canCy, tilt);

      if (wateringFactor > 0.01) {
        // Parabolic droplets landing on soil around x = 185..200
        const g = 520;
        const vy0 = 26;
        const targetY = 329;
        const T = (-vy0 + Math.sqrt(vy0 * vy0 + 2 * g * (targetY - spout.spoutY))) / g;
        for (let i = 0; i < 22; i++) {
          const phase = ((timeMs * 0.0012) + i / 22) % 1;
          const t = phase * T;
          const vxTarget = (i % 5) * 5 - 12;
          const vx = vxTarget + (178 - spout.spoutX) / T * 0.92;
          const dx = spout.spoutX + vx * t;
          const dy = spout.spoutY + vy0 * t + 0.5 * g * t * t;
          if (dy < targetY) {
            ctx.fillStyle = `rgba(168, 226, 255, ${wateringFactor * 0.85})`;
            ctx.beginPath();
            ctx.ellipse(dx, dy, 1.7, 2.6, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // Tiny splash rings on soil
        for (let s = 0; s < 4; s++) {
          const ph = ((timeMs * 0.002) + s * 0.25) % 1;
          ctx.strokeStyle = `rgba(168, 226, 255, ${(1 - ph) * 0.35 * wateringFactor})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(190 + (s - 1.5) * 7, targetY, 3 + ph * 9, 1 + ph * 2.5, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Plant stem (drawn only when emerged above soil)
      if (stemH > 0.6) {
        const baseX = 200, baseY = 330;
        const tipX = baseX + sway, tipY = baseY - stemH;
        const cpX = baseX + sway * 0.25, cpY = baseY - stemH * 0.55;

        const pointAt = (u: number) => {
          const t = clamp01(u);
          const mt = 1 - t;
          return {
            x: mt * mt * baseX + 2 * mt * t * cpX + t * t * tipX,
            y: mt * mt * baseY + 2 * mt * t * cpY + t * t * tipY,
            dx: 2 * mt * (cpX - baseX) + 2 * t * (tipX - cpX),
            dy: 2 * mt * (cpY - baseY) + 2 * t * (tipY - cpY),
          };
        };

        const stemW = lerp(2.4, 5.6, smoothstep(0.05, 0.85, p));
        const sGrad = ctx.createLinearGradient(baseX - 4, 0, baseX + 4, 0);
        sGrad.addColorStop(0, "#6ec055");
        sGrad.addColorStop(0.5, "#43943b");
        sGrad.addColorStop(1, "#285f2a");
        ctx.strokeStyle = sGrad;
        ctx.lineCap = "round";
        ctx.lineWidth = stemW;
        ctx.beginPath();
        ctx.moveTo(baseX, baseY);
        ctx.quadraticCurveTo(cpX, cpY, tipX, tipY);
        ctx.stroke();

        // Thorns appear as stem matures
        if (p > 0.24) {
          const thornAlpha = smoothstep(0.24, 0.4, p);
          ctx.fillStyle = `rgba(122, 158, 74, ${thornAlpha})`;
          for (let k = 1; k <= 7; k++) {
            const u = k * 0.115;
            const pt = pointAt(u);
            const side = k % 2 === 0 ? 1 : -1;
            ctx.beginPath();
            ctx.moveTo(pt.x, pt.y - 3);
            ctx.lineTo(pt.x + side * (4.5 + 1.5 * p), pt.y + 2);
            ctx.lineTo(pt.x, pt.y + 2);
            ctx.closePath();
            ctx.fill();
          }
        }

        // Cotyledons (first small round leaves on the sprout - prominent at p~0.2!)
        const cotGrow = smoothstep(0.09, 0.2, p);
        if (cotGrow > 0.01) {
          const cotFade = 1 - smoothstep(0.42, 0.62, p) * 0.35;
          const pt = pointAt(0.88);
          const len = 16 * cotGrow;
          for (const side of [-1, 1]) {
            ctx.save();
            ctx.translate(pt.x, pt.y);
            ctx.rotate(side === -1 ? Math.PI - 0.35 : -0.35);
            ctx.scale(1, cotFade);
            const cg = ctx.createLinearGradient(0, -6, len, 6);
            cg.addColorStop(0, "#b8e77c");
            cg.addColorStop(1, "#6db84a");
            ctx.fillStyle = cg;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.bezierCurveTo(len * 0.3, -8, len * 0.9, -7, len, 0);
            ctx.bezierCurveTo(len * 0.9, 7, len * 0.3, 8, 0, 0);
            ctx.fill();
            ctx.restore();
          }
        }

        // Compound rose leaves at nodes
        for (const n of LEAF_NODES) {
          const grow = smoothstep(n.atP, n.atP + 0.11, p);
          if (grow <= 0.01) continue;
          const pt = pointAt(n.tOnStem);
          const stemAngle = Math.atan2(pt.dy, pt.dx);
          // Leaf points outward horizontally from stem
          const baseAng = n.side === -1 ? Math.PI - 0.38 : -0.38;
          const jitter = (stemAngle + Math.PI / 2) * 0.15;
          drawCompoundLeaf(ctx, pt.x, pt.y, baseAng + jitter, n.scale * grow);
        }

        // Flower head at stem apex (budScale grows from p~0.36)
        drawFlowerHead(ctx, tipX, tipY + 2, p, timeMs);
      }
    },
  };
}
