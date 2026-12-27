import { clamp01, lerp, smoothstep } from "./craftStages";

export interface GemRenderer {
  draw(ctx: CanvasRenderingContext2D, timeMs: number, progress: number): void;
  dispose(): void;
}

const BUF = 256;
const GRID = 96;
const FINE_GRID = 160;

function hashInt(n: number): number {
  n = (n ^ 61) ^ (n >>> 16);
  n = Math.imul(n, 9);
  n = n ^ (n >>> 4);
  n = Math.imul(n, 0x27d4eb2d);
  n = n ^ (n >>> 15);
  return (n >>> 0) / 4294967295;
}

function makeField(size: number, seed: number, octaves = 3, persist = 0.5): Float32Array {
  const out = new Float32Array(size * size);
  // Precompute random lattice per octave
  const lattices: { g: Float32Array; period: number }[] = [];
  for (let o = 0; o < octaves; o++) {
    const period = 4 << o;
    const g = new Float32Array(period * period);
    for (let i = 0; i < g.length; i++) {
      g[i] = hashInt(i * 7919 + period * 131 + seed * 104729 + o * 977);
    }
    lattices.push({ g, period });
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let sum = 0;
      let amp = 1;
      let norm = 0;
      const u = x / size;
      const v = y / size;
      for (let o = 0; o < octaves; o++) {
        const { g, period } = lattices[o];
        const fx = u * period;
        const fy = v * period;
        const ix = Math.floor(fx);
        const iy = Math.floor(fy);
        const tx = fx - ix;
        const ty = fy - iy;
        const sx = tx * tx * (3 - 2 * tx);
        const sy = ty * ty * (3 - 2 * ty);
        const x0 = ((ix % period) + period) % period;
        const x1 = (x0 + 1) % period;
        const y0 = ((iy % period) + period) % period;
        const y1 = (y0 + 1) % period;
        const a = g[y0 * period + x0];
        const b = g[y0 * period + x1];
        const c = g[y1 * period + x0];
        const d = g[y1 * period + x1];
        const val = (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
        sum += val * amp;
        norm += amp;
        amp *= persist;
      }
      out[y * size + x] = sum / norm;
    }
  }
  return out;
}

function sampleGrid(grid: Float32Array, size: number, u: number, v: number): number {
  const fx = clamp01(u) * (size - 1);
  const fy = clamp01(v) * (size - 1);
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const tx = fx - ix;
  const ty = fy - iy;
  const x1 = Math.min(size - 1, ix + 1);
  const y1 = Math.min(size - 1, iy + 1);
  const a = grid[iy * size + ix];
  const b = grid[iy * size + x1];
  const c = grid[y1 * size + ix];
  const d = grid[y1 * size + x1];
  return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
}

export function createGemRenderer(kind: "onyx" | "opal", seed = 7): GemRenderer {
  // Precomputed static spatial fields
  const macro = makeField(GRID, seed + 11, 4, 0.52);
  const fine = makeField(FINE_GRID, seed + 29, 2, 0.45);
  const dirt = makeField(64, seed + 53, 3, 0.55);
  const pore = makeField(128, seed + 71, 3, 0.5);
  const fireMaskF = makeField(GRID, seed + 97, 3, 0.55);
  const hueF = makeField(GRID, seed + 131, 2, 0.5);

  // Precomputed pixel coordinates, angles and LUT lookup indices
  const half = BUF / 2;
  const distArr = new Float32Array(BUF * BUF);
  const angleIdx = new Uint16Array(BUF * BUF);
  const insideSquare = new Uint8Array(BUF * BUF);
  for (let py = 0; py < BUF; py++) {
    for (let px = 0; px < BUF; px++) {
      const nx = (px - half) / half; // -1..1 relative to half
      const ny = (py - half) / half;
      const i = py * BUF + px;
      const r = Math.sqrt(nx * nx + ny * ny);
      distArr[i] = r;
      let ang = Math.atan2(ny, nx);
      if (ang < 0) ang += Math.PI * 2;
      angleIdx[i] = Math.min(1023, Math.floor((ang / (Math.PI * 2)) * 1024));
      insideSquare[i] = r < 1.25 ? 1 : 0;
    }
  }

  const rLut = new Float32Array(1024);
  const harmonics: { k: number; amp: number; ph: number }[] = [];
  for (let i = 0; i < 14; i++) {
    harmonics.push({
      k: 3 + i + (i > 5 ? 2 : 0),
      amp: (0.062 / (1 + i * 0.42)) * (0.6 + hashInt(seed * 31 + i * 17) * 0.8),
      ph: hashInt(seed * 97 + i * 53) * Math.PI * 2,
    });
  }

  // Offscreen buffer canvas reused across frames
  const off = document.createElement("canvas");
  off.width = BUF;
  off.height = BUF;
  const offCtx = off.getContext("2d")!;
  const imgData = offCtx.createImageData(BUF, BUF);
  const pix = imgData.data;

  let lastP = -1;

  function buildStoneBuffer(p: number) {
    const rough = Math.pow(1 - p, 1.35);
    for (let j = 0; j < 1024; j++) {
      const th = (j / 1024) * Math.PI * 2;
      let pert = 0;
      for (let h = 0; h < harmonics.length; h++) {
        const hm = harmonics[h];
        pert += hm.amp * Math.cos(hm.k * th + hm.ph);
      }
      const chip = 0.012 * Math.sin(53 * th + p * 0.0) * hashWave(th);
      rLut[j] = 0.80 * (1 + rough * pert * 2.0 + rough * chip);
    }

    // Light vectors (normalized)
    const Lx = -0.46, Ly = -0.56, Lz = 0.69;
    const Hx0 = Lx, Hy0 = Ly, Hz0 = Lz + 1.0;
    const hLen = Math.sqrt(Hx0 * Hx0 + Hy0 * Hy0 + Hz0 * Hz0);
    const Hx = Hx0 / hLen, Hy = Hy0 / hLen, Hz = Hz0 / hLen;

    const invSpan = 1 / (2 * 0.86);
    for (let i = 0; i < BUF * BUF; i++) {
      const o = i * 4;
      if (!insideSquare[i]) {
        pix[o + 3] = 0;
        continue;
      }
      const r = distArr[i];
      const rb = rLut[angleIdx[i]];
      const edgePx = (rb - r) * half;
      if (edgePx < -0.6) {
        pix[o + 3] = 0;
        continue;
      }
      const alpha = Math.max(0, Math.min(1, edgePx + 0.6));

      const px = (i % BUF - half) / half;
      const py = (Math.floor(i / BUF) - half) / half;
      const gu = px * invSpan * 0.86 + 0.5;
      const gv = py * invSpan * 0.86 + 0.5;

      const m = sampleGrid(macro, GRID, gu, gv);
      const f = sampleGrid(fine, FINE_GRID, gu, gv);
      const d = sampleGrid(dirt, 64, gu, gv);
      const po = sampleGrid(pore, 128, gu, gv);

      // Local polish state: stubborn dirt patches take slightly longer
      const threshold = (d - 0.5) * 0.22 + (po - 0.5) * 0.12;
      const loc = clamp01((p - threshold * 1.2) / (1 - Math.min(0.0, threshold)));

      // Height perturbation gradient (smoothed as polish rises)
      const eps = 2.5 / (GRID - 1);
      const mx1 = sampleGrid(macro, GRID, gu + eps, gv) - sampleGrid(macro, GRID, gu - eps, gv);
      const my1 = sampleGrid(macro, GRID, gu, gv + eps) - sampleGrid(macro, GRID, gu, gv - eps);
      const feps = 4.0 / (FINE_GRID - 1);
      const fx1 = sampleGrid(fine, FINE_GRID, gu + feps, gv) - sampleGrid(fine, FINE_GRID, gu - feps, gv);
      const fy1 = sampleGrid(fine, FINE_GRID, gu, gv + feps) - sampleGrid(fine, FINE_GRID, gu, gv - feps);

      const roughAmp = (1 - loc) * 1.1 * Math.pow(1 - p * 0.85, 0.8);
      const fineAmp = (1 - loc) * 0.075;

      // Base dome normal (cabochon hemisphere)
      const rr = Math.min(0.995, r / rb);
      const nx0 = px * 0.92, ny0 = py * 0.92, nz0 = Math.sqrt(Math.max(0.03, 1 - rr * rr * 0.86));
      let nx = nx0 - (mx1 * roughAmp * 8.5 + fx1 * fineAmp * 2.0);
      let ny = ny0 - (my1 * roughAmp * 8.5 + fy1 * fineAmp * 2.0);
      let nz = nz0;
      const nLen = Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx /= nLen; ny /= nLen; nz /= nLen;

      // Rock albedo (rough dirty host stone)
      let rockR: number, rockG: number, rockB: number;
      if (kind === "onyx") {
        rockR = lerp(34, 68, d) + (f - 0.5) * 14 + (m - 0.5) * 22;
        rockG = lerp(33, 54, d) + (f - 0.5) * 14 + (m - 0.5) * 20;
        rockB = lerp(36, 46, d) + (f - 0.5) * 14 + (m - 0.5) * 18;
      } else {
        rockR = lerp(50, 94, d) + (f - 0.5) * 15 + (m - 0.5) * 24;
        rockG = lerp(47, 84, d) + (f - 0.5) * 14 + (m - 0.5) * 22;
        rockB = lerp(43, 70, d) + (f - 0.5) * 13 + (m - 0.5) * 20;
      }
      // Rare tiny mineral glints in rough cracks
      if (f > 0.935 && m < 0.4) {
        rockR += 22; rockG += 22; rockB += 20;
      }
      // Pits / cavities darkening
      if (po > 0.76) {
        const cav = (po - 0.76) * 3.2;
        rockR -= 32 * cav; rockG -= 32 * cav; rockB -= 30 * cav;
      }

      // Polished gem albedo
      let gemR: number, gemG: number, gemB: number;
      if (kind === "onyx") {
        const inner = Math.exp(-rr * rr * 2.1);
        const band = 0.5 + 0.5 * Math.sin(rr * 11.0 + m * 4.5);
        gemR = 14 + 205 * inner * (0.38 + 0.48 * band);
        gemG = 12 + 112 * inner * (0.32 + 0.55 * band);
        gemB = 15 + 26 * inner * (0.4 + 0.4 * band);
      } else {
        // Black opal body with play-of-color islands
        gemR = 13; gemG = 17; gemB = 25;
        const fm = sampleGrid(fireMaskF, GRID, gu, gv);
        const hue = sampleGrid(hueF, GRID, gu, gv);
        const fire = smoothstep(0.43, 0.55, fm + (f - 0.5) * 0.16);
        // Play-of-color intensity reveals as polished (hints appear from p~0.18)
        const fireAmp = fire * smoothstep(0.12, 0.75, p);
        let cr = 0, cg = 0, cb = 0;
        if (hue < 0.3) { cr = 50; cg = 245; cb = 205; }
        else if (hue < 0.55) { cr = 62; cg = 145; cb = 255; }
        else if (hue < 0.78) { cr = 185; cg = 105; cb = 255; }
        else if (hue < 0.92) { cr = 85; cg = 255; cb = 135; }
        else { cr = 255; cg = 205; cb = 80; }
        const innerBody = 0.55 + 0.45 * Math.exp(-rr * rr * 2.2);
        gemR += cr * fireAmp * innerBody * 1.25;
        gemG += cg * fireAmp * innerBody * 1.25;
        gemB += cb * fireAmp * innerBody * 1.25;
        if (fire > 0.85) {
          gemR += 28 * fireAmp; gemG += 34 * fireAmp; gemB += 36 * fireAmp;
        }
      }

      const mixT = smoothstep(0.12, 0.88, loc);
      let rC = lerp(rockR, gemR, mixT);
      let gC = lerp(rockG, gemG, mixT);
      let bC = lerp(rockB, gemB, mixT);

      // Diffuse lighting + wrap subsurface on polished gem
      const ndl = Math.max(0, nx * Lx + ny * Ly + nz * Lz);
      const ambient = lerp(0.26, 0.34, mixT);
      const shade = ambient + (0.92 - ambient) * ndl + 0.10 * loc * (1 - rr * 0.5);
      rC *= shade; gC *= shade; bC *= shade;

      // Cavity ambient occlusion for rough rock
      if (loc < 0.7) {
        const ao = 1 - (1 - loc) * 0.28 * (1 - m);
        rC *= ao; gC *= ao; bC *= ao;
      }

      // Matte dust film on unpolished parts
      const dustFog = (1 - loc) * 0.05;
      rC = lerp(rC, 126, dustFog);
      gC = lerp(gC, 118, dustFog);
      bC = lerp(bC, 110, dustFog);

      // Blinn-Phong specular highlight (shiny only when polished)
      const nh = Math.max(0, nx * Hx + ny * Hy + nz * Hz);
      const specPow = 10 + 115 * loc;
      const specAmp = 0.012 + 1.5 * smoothstep(0.25, 0.92, loc);
      const spec = Math.pow(nh, specPow) * specAmp * 255;
      rC += spec; gC += spec; bC += spec;

      // Rim light
      const fres = Math.pow(1 - Math.max(0, nz), 3.2) * (0.05 + 0.22 * loc) * 255;
      if (kind === "onyx") { rC += fres * 1.0; gC += fres * 0.62; bC += fres * 0.2; }
      else { rC += fres * 0.45; gC += fres * 0.95; bC += fres * 1.0; }

      pix[o] = Math.min(255, Math.max(0, rC));
      pix[o + 1] = Math.min(255, Math.max(0, gC));
      pix[o + 2] = Math.min(255, Math.max(0, bC));
      pix[o + 3] = Math.round(alpha * 255);
    }
    offCtx.putImageData(imgData, 0, 0);
    lastP = p;
  }

  return {
    draw(ctx: CanvasRenderingContext2D, timeMs: number, progress: number) {
      const p = clamp01(progress);
      const W = ctx.canvas.logicalW || 400;
      const H = ctx.canvas.logicalH || 420;
      const cx = W / 2;
      const cy = H * 0.54;
      const R = 118;

      if (Math.abs(p - lastP) > 0.0015 || lastP < 0) {
        buildStoneBuffer(p);
      }

      ctx.clearRect(0, 0, W, H);

      // Ambient backdrop glow (warms up with polish)
      const bgGlow = ctx.createRadialGradient(cx, cy, 20, cx, cy, 190);
      if (kind === "onyx") {
        bgGlow.addColorStop(0, `rgba(255, 166, 52, ${0.05 + 0.13 * p})`);
        bgGlow.addColorStop(1, "rgba(255, 166, 52, 0)");
      } else {
        bgGlow.addColorStop(0, `rgba(94, 242, 214, ${0.05 + 0.15 * p})`);
        bgGlow.addColorStop(0.6, `rgba(125, 140, 255, ${0.04 * p})`);
        bgGlow.addColorStop(1, "rgba(94, 242, 214, 0)");
      }
      ctx.fillStyle = bgGlow;
      ctx.fillRect(0, 0, W, H);

      // Soft drop shadow under stone
      for (let s = 0; s < 4; s++) {
        ctx.fillStyle = `rgba(0,0,0,${0.12 - s * 0.022})`;
        ctx.beginPath();
        ctx.ellipse(cx + 10, cy + R * 0.88 + s * 3, R * (0.86 - s * 0.08), R * (0.2 - s * 0.03), 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Workbench surface subtle plate under gem? Keep floating gem on dark studio surface - clean.

      // Draw cached stone body
      const destHalf = R / 0.80; // unit radius 1.0 in buffer corresponds to R/0.8 logical px
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(off, cx - destHalf, cy - destHalf, destHalf * 2, destHalf * 2);

      // Frontier tool: polishing wheel at upper-right contact point
      const contactAngle = -0.78; // upper-right
      const lutIdx = Math.floor(((contactAngle + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 1024) & 1023;
      const rContact = rLut[lutIdx] * (R / 0.80);
      const nxC = Math.cos(contactAngle), nyC = Math.sin(contactAngle);
      const lift = smoothstep(0.975, 1.0, p) * 34;
      const contactX = cx + nxC * (rContact + lift);
      const contactY = cy + nyC * (rContact + lift);

      // Flying slurry droplets and sparks from contact point (only while wheel touches stone)
      if (p < 0.995) {
        // Sparks in rough cutting phase
        if (p < 0.55) {
          const sparkAmp = (1 - p / 0.55) * 0.85;
          ctx.save();
          ctx.lineCap = "round";
          for (let k = 0; k < 12; k++) {
            const life = ((timeMs * 0.0018) + k * 0.173) % 1;
            const spread = ((k % 5) - 2) * 0.24;
            const dirA = contactAngle + 0.6 + spread; // tangent away from wheel
            const speed = (45 + (k % 4) * 18) * life;
            const sx = contactX + Math.cos(dirA) * speed;
            const sy = contactY + Math.sin(dirA) * speed + 55 * life * life;
            ctx.strokeStyle = `rgba(255, 198, 92, ${(1 - life) * sparkAmp})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx - Math.cos(dirA) * 5, sy - Math.sin(dirA) * 5 - 2);
            ctx.stroke();
          }
          ctx.restore();
        }
        // Water/slurry droplets during grinding & polishing
        ctx.save();
        for (let k = 0; k < 14; k++) {
          const life = ((timeMs * 0.0011) + k * 0.097) % 1;
          const spread = ((k % 7) - 3) * 0.22;
          const dirA = contactAngle + 0.95 + spread;
          const speed = (28 + (k % 3) * 12) * life;
          const sx = contactX + Math.cos(dirA) * speed - life * life * 18;
          const sy = contactY + Math.sin(dirA) * speed + 90 * life * life;
          ctx.fillStyle = p > 0.4
            ? `rgba(214, 245, 255, ${(1 - life) * 0.65})`
            : `rgba(190, 176, 155, ${(1 - life) * 0.55})`;
          ctx.beginPath();
          ctx.arc(sx, sy, 1.5 + (k % 2) * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Draw lapidary wheel (metallic hub + felt pad + brass spindle)
      const discR = 46;
      const wcx = contactX + nxC * (discR - 3);
      const wcy = contactY + nyC * (discR - 3);
      ctx.save();
      ctx.translate(wcx, wcy);
      // Spindle shaft pointing up-right
      ctx.save();
      ctx.rotate(Math.PI * 0.25 + contactAngle * 0.18);
      const shaftGrad = ctx.createLinearGradient(0, -8, 0, 8);
      shaftGrad.addColorStop(0, "#e2e8f0");
      shaftGrad.addColorStop(0.5, "#94a3b8");
      shaftGrad.addColorStop(1, "#475569");
      ctx.fillStyle = shaftGrad;
      ctx.beginPath();
      ctx.roundRect(-6, -70, 12, 72, 4);
      ctx.fill();
      ctx.fillStyle = "#273043";
      ctx.beginPath();
      ctx.roundRect(-10, -82, 20, 28, 6);
      ctx.fill();
      ctx.restore();

      // Outer buffing pad
      ctx.rotate(timeMs * 0.0042);
      ctx.fillStyle = kind === "onyx" ? "#c9b08a" : "#b8c4d4";
      ctx.beginPath();
      ctx.arc(0, 0, discR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(40,30,20,0.28)";
      ctx.lineWidth = 2;
      for (let g = 0; g < 12; g++) {
        const a = (g / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (discR * 0.42), Math.sin(a) * (discR * 0.42));
        ctx.lineTo(Math.cos(a) * (discR - 3), Math.sin(a) * (discR - 3));
        ctx.stroke();
      }
      ctx.strokeStyle = "#ffb340";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, discR - 1.5, 0, Math.PI * 2);
      ctx.stroke();

      // Metal flange hub
      const hubGrad = ctx.createRadialGradient(-6, -6, 2, 0, 0, discR * 0.4);
      hubGrad.addColorStop(0, "#f8fafc");
      hubGrad.addColorStop(0.7, "#94a3b8");
      hubGrad.addColorStop(1, "#334155");
      ctx.fillStyle = hubGrad;
      ctx.beginPath();
      ctx.arc(0, 0, discR * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Jewelry sparkle glints when polish high
      if (p > 0.72) {
        const spAlpha = smoothstep(0.72, 0.96, p);
        const glints = [
          { x: cx - R * 0.36, y: cy - R * 0.38, ph: 0 },
          { x: cx + R * 0.28, y: cy - R * 0.52, ph: 1.7 },
          { x: cx - R * 0.12, y: cy + R * 0.34, ph: 3.4 },
        ];
        for (const g of glints) {
          const pulse = Math.max(0, Math.sin(timeMs * 0.0024 + g.ph)) ** 3;
          const a = spAlpha * (0.25 + 0.75 * pulse);
          const len = 7 + 8 * pulse;
          ctx.save();
          ctx.strokeStyle = `rgba(255, 255, 255, ${a})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(g.x - len, g.y);
          ctx.lineTo(g.x + len, g.y);
          ctx.moveTo(g.x, g.y - len);
          ctx.lineTo(g.x, g.y + len);
          ctx.stroke();
          ctx.restore();
        }
      }
    },
    dispose() {
      lastP = -1;
    },
  };
}

function hashWave(th: number): number {
  return Math.sin(th * 17.3) * Math.cos(th * 29.7) - Math.sin(th * 41.1);
}
