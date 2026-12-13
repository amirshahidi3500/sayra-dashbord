/* Generated from the SAYRA Arduino sketch: artificial horizon, sea waves and buoy */
(function () {
  'use strict';
  function init() {
    const canvas = document.getElementById('horizonCanvas');
    if (!canvas) return;

    
    const ctx = canvas.getContext('2d');

    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const SIZE = 244;
    const CX = SIZE / 2;
    const CY = SIZE / 2;
    const R  = 74;

    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    ctx.scale(dpr, dpr);

    function makeLayer() {
      const c = document.createElement('canvas');
      c.width = SIZE * dpr;
      c.height = SIZE * dpr;
      const x = c.getContext('2d');
      x.scale(dpr, dpr);
      return { c, x };
    }
    const buoyL = makeLayer(), subL = makeLayer(), waveL = makeLayer();
    const buoyCanvas = buoyL.c, bCtx = buoyL.x;
    const subCanvas  = subL.c,  sCtx = subL.x;
    const keelCanvas = waveL.c, kCtx = waveL.x;

    // ================= تم روشن (خورشید) / تیره (ماه) =================
    let themeName = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';

    const THEMES = {
      light: {
        sun: true,
        sky: [[0, '#3da5e8'], [0.5, '#8fd3fb'], [0.86, '#dff4ff'], [1, '#fff3cc']],
        sea: [[0, '#38b0ea'], [0.35, '#1281cd'], [1, '#07457f']],
        amb: 0.44, tint: [1, 1, 1], spec: 34,
        under: 'rgba(7, 74, 138, 0.52)',
        ringBg: 'rgba(255, 255, 255, 0.40)',
        tickMajor: 'rgba(10, 50, 88, 0.95)', tickMinor: 'rgba(10, 50, 88, 0.50)',
        tickZero: '#0a6fb8', label: 'rgba(10, 48, 86, 0.96)', labelZero: '#0a6fb8',
        pointer: '#0b3d6b', pointerGlow: 'rgba(255, 255, 255, 0.95)',
        ladderSky: 'rgba(14, 66, 112, 0.78)', ladderSea: 'rgba(244, 252, 255, 0.92)',
        rim: 'rgba(32, 120, 190, 0.95)', rimOuter: 'rgba(255, 255, 255, 0.9)',
        refMark: 'rgba(12, 60, 104, 0.8)',
        crestHi: '255,255,255', crestLo: '3,50,110', glint: '255,252,225',
        meniscus: 'rgba(255, 255, 255, 0.92)', meniscusLo: 'rgba(6, 70, 130, 0.35)',
        lampAir: [255, 235, 120], lampBoost: 1.0
      },
      dark: {
        sun: false,
        sky: [[0, '#020817'], [0.5, '#071d44'], [0.86, '#12356a'], [1, '#2a5a92']],
        sea: [[0, '#10467c'], [0.35, '#08325e'], [1, '#010b1c']],
        amb: 0.22, tint: [0.56, 0.68, 1.0], spec: 14,
        under: 'rgba(1, 14, 40, 0.68)',
        ringBg: 'rgba(5, 28, 52, 0.40)',
        tickMajor: 'rgba(235, 249, 255, 0.90)', tickMinor: 'rgba(180, 226, 255, 0.48)',
        tickZero: '#9be8ff', label: 'rgba(232, 247, 255, 0.92)', labelZero: '#a8eeff',
        pointer: '#ffffff', pointerGlow: 'rgba(120, 225, 255, 0.85)',
        ladderSky: 'rgba(214, 238, 255, 0.78)', ladderSea: 'rgba(220, 240, 255, 0.85)',
        rim: 'rgba(165, 232, 255, 0.86)', rimOuter: 'rgba(120, 190, 235, 0.35)',
        refMark: 'rgba(220, 246, 255, 0.65)',
        crestHi: '150,200,255', crestLo: '0,6,22', glint: '200,225,255',
        meniscus: 'rgba(190, 225, 255, 0.78)', meniscusLo: 'rgba(0, 10, 30, 0.45)',
        lampAir: [255, 245, 150], lampBoost: 1.45
      }
    };

    new MutationObserver(function () {
      themeName = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    // ================= ابزارهای ریاضی =================
    let qTarget  = [1, 0, 0, 0];
    let qCurrent = [1, 0, 0, 0];
    let yawTarget  = 0;
    let yawCurrent = 0;
    let lastTw = 1, lastTz = 0;
    let isPolling = false;

    function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

    const bubbles = Array.from({ length: 14 }, (_, i) => ({
      xSeed: Math.sin(i * 73.1) * 0.72,
      phase: (i * 0.19) % 1,
      speed: 0.24 + (i % 5) * 0.055,
      r: 1.1 + (i % 4) * 0.55
    }));

    const stars = Array.from({ length: 52 }, (_, i) => ({
      x: (hash(i * 3.1) * 2 - 1) * 96,
      u: 4 + hash(i * 5.7) * 150,
      r: 0.45 + hash(i * 9.3) * 0.95,
      tw: hash(i * 2.3) * 6.28,
      big: hash(i * 7.9) > 0.86
    }));

    const clouds = [
      { x0: 0.05, h: 22, sc: 1.00, sp: 5.5 },
      { x0: 0.46, h: 44, sc: 0.78, sp: 3.6 },
      { x0: 0.78, h: 66, sc: 0.90, sp: 4.4 }
    ];

    function wrap180(deg) {
      let a = ((deg + 180) % 360 + 360) % 360 - 180;
      if (a <= -180) a += 360;
      return a;
    }
    function lerpAngle(cur, tgt, t) { return wrap180(cur + wrap180(tgt - cur) * t); }
    function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
    function smoothstep(e0, e1, x) {
      const t = clamp((x - e0) / (e1 - e0), 0, 1);
      return t * t * (3 - 2 * t);
    }

    function toPersianNum(num, showPlus = true) {
      let rounded = Math.round(num);
      if (Object.is(rounded, -0) || rounded === 0) rounded = 0;
      const sign = rounded > 0 && showPlus ? '+' : (rounded < 0 ? '-' : '');
      const faDigits = ['۰','۱','۲','۳','۴','۵','۶','۷','۸','۹'];
      const absStr = String(Math.abs(rounded)).replace(/\d/g, d => faDigits[d]);
      return sign + absStr + '°';
    }

    // استخراج بدون گیمبال‌لاک رول و پیچ (-180..+180)
    function extractSwingTwist(q) {
      const q0 = q[0], q1 = q[1], q2 = q[2], q3 = q[3];
      const n = Math.hypot(q0, q3);
      if (n > 0.06) { lastTw = q0 / n; lastTz = q3 / n; }
      let sw = lastTw * q0 + lastTz * q3;
      let sx = lastTw * q1 + lastTz * q2;
      let sy = lastTw * q2 - lastTz * q1;
      const sLen = Math.hypot(sw, sx, sy) || 1;
      sw /= sLen; sx /= sLen; sy /= sLen;

      const sm = Math.hypot(sx, sy);
      let rollDeg = 0, pitchDeg = 0;
      if (sm > 1e-5) {
        const gammaDeg = wrap180(2 * Math.atan2(sm, sw) * 180 / Math.PI);
        rollDeg  = gammaDeg * (sx / sm);
        pitchDeg = gammaDeg * (sy / sm);
      }
      const uz = sw * sw - sx * sx - sy * sy;
      return { sw, sx, sy, rollDeg, pitchDeg, uz };
    }

    function quatFromRollPitch(rollDeg, pitchDeg) {
      const r = rollDeg * Math.PI / 180;
      const p = pitchDeg * Math.PI / 180;
      const g = Math.hypot(r, p);
      if (g < 1e-6) return [1, 0, 0, 0];
      const s = Math.sin(g / 2) / g;
      return [Math.cos(g / 2), s * r, s * p, 0];
    }

    // تبدیل نقطه سه‌بعدی بویه: چرخش 360 درجه یاو + کواترنیون تیلت
    function transformBuoyPoint(x, y, z, yawRad, qs) {
      const cyw = Math.cos(yawRad), syw = Math.sin(yawRad);
      const x0 = x * cyw + z * syw;
      const y0 = y;
      const z0 = -x * syw + z * cyw;

      const w = qs[0], qx = qs[1], qz = qs[3];
      const cx = -qz * y0;
      const cy = qz * x0 - qx * z0;
      const cz = qx * y0;
      const ccx = -qz * cy;
      const ccy = qz * cx - qx * cz;
      const ccz = qx * cy;

      const rx = x0 + 2 * (w * cx + ccx);
      const ry = y0 + 2 * (w * cy + ccy);
      const rz = z0 + 2 * (w * cz + ccz);

      const camDist = 235;
      const scale = camDist / (camDist - rz);
      return { rx, ry, rz, x: CX + rx * scale, y: CY - ry * scale, z: rz, scale };
    }

    const LIGHT_DIR = (() => {
      const lx = -0.40, ly = 0.74, lz = 0.54;
      const len = Math.hypot(lx, ly, lz);
      return [lx / len, ly / len, lz / len];
    })();

    function shadeColor(T, r, g, b, nx, ny, nz) {
      const ndotl = nx * LIGHT_DIR[0] + ny * LIGHT_DIR[1] + nz * LIGHT_DIR[2];
      const diff = T.amb + (1 - T.amb) * clamp((ndotl + 0.25) / 1.25, 0, 1);
      const spec = (ndotl > 0.65 && nz > 0.25) ? Math.pow((ndotl - 0.65) / 0.35, 2) * T.spec : 0;
      const R2 = clamp(Math.round(r * diff * T.tint[0] + spec), 0, 255);
      const G2 = clamp(Math.round(g * diff * T.tint[1] + spec), 0, 255);
      const B2 = clamp(Math.round(b * diff * T.tint[2] + spec), 0, 255);
      return `rgb(${R2},${G2},${B2})`;
    }

    // ================= رندر بویه سه‌بعدی (مبدأ مدل = خط آب) =================
    function renderBuoy3D(T, qs, yawDeg) {
      bCtx.clearRect(0, 0, SIZE, SIZE);

      const yawRad = yawDeg * Math.PI / 180;
      const P = (x, y, z) => transformBuoyPoint(x, y, z, yawRad, qs);
      const prims = [];

      function addLatheRingBand(r0, y0, r1, y1, segs, colorFn) {
        const ring0 = [], ring1 = [];
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          const ca = Math.cos(a), sa = Math.sin(a);
          ring0.push(P(r0 * ca, y0, r0 * sa));
          ring1.push(P(r1 * ca, y1, r1 * sa));
        }
        const cCenter = P(0, (y0 + y1) * 0.5, 0);
        for (let i = 0; i < segs; i++) {
          const p00 = ring0[i], p01 = ring0[i + 1];
          const p11 = ring1[i + 1], p10 = ring1[i];
          const midX = (p00.rx + p01.rx + p11.rx + p10.rx) * 0.25;
          const midY = (p00.ry + p01.ry + p11.ry + p10.ry) * 0.25;
          const midZ = (p00.rz + p01.rz + p11.rz + p10.rz) * 0.25;

          const ax = p01.rx - p00.rx, ay = p01.ry - p00.ry, az = p01.rz - p00.rz;
          const bx = p10.rx - p00.rx, by = p10.ry - p00.ry, bz = p10.rz - p00.rz;
          let nx = ay * bz - az * by;
          let ny = az * bx - ax * bz;
          let nz = ax * by - ay * bx;
          const nLen = Math.hypot(nx, ny, nz) || 1;
          nx /= nLen; ny /= nLen; nz /= nLen;
          if (nx * (midX - cCenter.rx) + ny * (midY - cCenter.ry) + nz * (midZ - cCenter.rz) < 0) {
            nx = -nx; ny = -ny; nz = -nz;
          }
          if (nz < -0.28) continue;

          const angleMid = ((i + 0.5) / segs) * Math.PI * 2;
          const rgb = colorFn(angleMid);
          prims.push({
            type: 'quad', pts: [p00, p01, p11, p10], z: midZ, keel: Math.max(y0, y1) <= -9.5,
            color: shadeColor(T, rgb[0], rgb[1], rgb[2], nx, ny, nz)
          });
        }
      }

      const segs = 28;
      addLatheRingBand(3.6, -16.8, 5.2, -14.0, 18, () => [58, 76, 94]);
      addLatheRingBand(5.2, -14.0, 3.0, -12.2, 18, () => [68, 88, 108]);
      addLatheRingBand(3.0, -12.2, 3.2, -9.5,  16, () => [78, 98, 118]);

      const bowMark = (a) => Math.sin(a) > 0.90;
      addLatheRingBand(13.6, -9.5, 20.8, -2.0, segs, (a) => bowMark(a) ? [255, 198, 66] : [220, 58, 30]);
      addLatheRingBand(20.8, -2.0, 21.4,  2.2, segs, (a) => bowMark(a) ? [255, 214, 86] : [245, 76, 40]);
      addLatheRingBand(21.4,  2.2, 20.6,  3.8, segs, () => [236, 246, 255]);
      addLatheRingBand(20.6,  3.8, 19.0,  6.0, segs, (a) => bowMark(a) ? [255, 212, 82] : [248, 86, 46]);

      const botCenter = P(0, -9.5, 0);
      const botNormalCheck = P(0, -10.5, 0);
      if (botNormalCheck.rz - botCenter.rz > -0.05) {
        const ring = [], innerRing = [];
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          ring.push(P(13.6 * Math.cos(a), -9.5, 13.6 * Math.sin(a)));
          innerRing.push(P(7.2 * Math.cos(a), -9.7, 7.2 * Math.sin(a)));
        }
        const nx = botNormalCheck.rx - botCenter.rx, ny = botNormalCheck.ry - botCenter.ry, nz = botNormalCheck.rz - botCenter.rz;
        prims.push({ type: 'poly', pts: ring, z: botCenter.rz, color: shadeColor(T, 140, 32, 16, nx, ny, nz), stroke: '#521107' });
        prims.push({ type: 'poly', pts: innerRing, z: botCenter.rz + 0.3, color: shadeColor(T, 95, 22, 12, nx, ny, nz), stroke: '#421008' });
      }

      const topCenter = P(0, 6.0, 0);
      const topNormalCheck = P(0, 7.0, 0);
      if (topNormalCheck.rz - topCenter.rz > -0.05) {
        const deckRing = [], hatchRing = [];
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          deckRing.push(P(19.0 * Math.cos(a), 6.0, 19.0 * Math.sin(a)));
          hatchRing.push(P(10.6 * Math.cos(a), 6.2, 10.6 * Math.sin(a)));
        }
        const nx = topNormalCheck.rx - topCenter.rx, ny = topNormalCheck.ry - topCenter.ry, nz = topNormalCheck.rz - topCenter.rz;
        prims.push({ type: 'poly', pts: deckRing, z: topCenter.rz, color: shadeColor(T, 255, 118, 76, nx, ny, nz), stroke: 'rgba(255,232,216,0.78)' });
        prims.push({ type: 'poly', pts: hatchRing, z: topCenter.rz + 0.2, color: shadeColor(T, 210, 74, 44, nx, ny, nz), stroke: 'rgba(90,26,14,0.45)' });
      }

      {
        const sp = [P(-6.5, 6.4, 10.2), P(6.5, 6.4, 10.2), P(5.4, 8.2, 15.2), P(-5.4, 8.2, 15.2)];
        prims.push({
          type: 'quad', pts: sp,
          z: (sp[0].rz + sp[1].rz + sp[2].rz + sp[3].rz) * 0.25 + 0.4,
          color: themeName === 'light' ? '#1b4978' : '#10304f', stroke: '#8fd5ff'
        });
      }

      const lvls = [
        { y: 6.0,  r: 8.4 }, { y: 14.8, r: 6.1 }, { y: 23.6, r: 4.1 }, { y: 32.0, r: 2.6 }
      ];
      const corners = lvls.map(l => [
        P(-l.r, l.y, -l.r), P(l.r, l.y, -l.r), P(l.r, l.y, l.r), P(-l.r, l.y, l.r)
      ]);

      const strutIn = themeName === 'light' ? '#ebf7ff' : '#9fc4e0';
      const strutIn2 = themeName === 'light' ? '#dff3ff' : '#8fb6d4';
      const strutIn3 = themeName === 'light' ? '#bfe4fa' : '#6f9bbd';

      function pushStrut(p1, p2, wOut, wIn, colOut, colIn) {
        prims.push({ type: 'line', p1, p2, wOut, wIn, colOut, colIn, z: (p1.rz + p2.rz) * 0.5 });
      }
      for (let lv = 0; lv < lvls.length - 1; lv++) {
        const A = corners[lv], B = corners[lv + 1];
        for (let i = 0; i < 4; i++) {
          const n = (i + 1) % 4;
          pushStrut(A[i], B[i], 2.3, 1.0, '#1c3347', strutIn);
          pushStrut(B[i], B[n], 1.9, 0.85, '#1c3347', strutIn2);
          pushStrut(A[i], B[n], 1.35, 0.55, '#244157', strutIn3);
        }
      }

      const r1 = P(0, 26.5, 3.3), r2 = P(0, 26.5, 7.8);
      pushStrut(r1, r2, 2.2, 1.0, '#1e3a52', '#ffe07d');

      const lBase = P(0, 33.2, 0);
      const lamp = P(0, 35.6, 0);
      prims.push({ type: 'dot', pt: lBase, r: 3.1 * lBase.scale, z: lBase.rz, color: '#2b475e' });
      prims.push({ type: 'dot', pt: lamp,  r: 2.8 * lamp.scale,  z: lamp.rz + 0.3, color: '#fff8a8' });

      prims.sort((a, b) => a.z - b.z);
      kCtx.clearRect(0, 0, SIZE, SIZE);
      sCtx.clearRect(0, 0, SIZE, SIZE);

      function paint(bCtx, list) {
      for (const pr of list) {
        if (pr.type === 'quad' || pr.type === 'poly') {
          bCtx.beginPath();
          pr.pts.forEach((pt, idx) => idx === 0 ? bCtx.moveTo(pt.x, pt.y) : bCtx.lineTo(pt.x, pt.y));
          bCtx.closePath();
          bCtx.fillStyle = pr.color;
          bCtx.fill();
          bCtx.strokeStyle = pr.stroke || pr.color;
          bCtx.lineWidth = pr.stroke ? 0.85 : 0.45;
          bCtx.stroke();
        } else if (pr.type === 'line') {
          bCtx.lineCap = 'round';
          bCtx.beginPath();
          bCtx.moveTo(pr.p1.x, pr.p1.y); bCtx.lineTo(pr.p2.x, pr.p2.y);
          bCtx.strokeStyle = pr.colOut; bCtx.lineWidth = pr.wOut; bCtx.stroke();
          bCtx.beginPath();
          bCtx.moveTo(pr.p1.x, pr.p1.y); bCtx.lineTo(pr.p2.x, pr.p2.y);
          bCtx.strokeStyle = pr.colIn; bCtx.lineWidth = pr.wIn; bCtx.stroke();
        } else if (pr.type === 'dot') {
          bCtx.beginPath();
          bCtx.arc(pr.pt.x, pr.pt.y, pr.r, 0, Math.PI * 2);
          bCtx.fillStyle = pr.color;
          bCtx.fill();
        }
      }
      }

      paint(bCtx, prims.filter(p => !p.keel));
      paint(kCtx, prims.filter(p => p.keel));
      paint(sCtx, prims);

      // نسخه زیرآب (کدرتر و آبی‌فام)
      for (const c of [kCtx, sCtx]) {
        c.globalCompositeOperation = 'source-atop';
        c.fillStyle = T.under;
        c.fillRect(0, 0, SIZE, SIZE);
        c.globalCompositeOperation = 'source-over';
      }

      return { lamp, floor: P(0, DISK_Y, 0) };
    }

    // ================= سیستم موج سه‌بعدی: آب چسبیده به زیر دایره نامرئی کف بویه =================
    let DISK_R = 30;          // شعاع فعلی دایره (هر فریم بر اساس پیچ تغییر می‌کند)
    const DISK_R_SMALL = 30;  // |پیچ| از 45 تا 90: دایره کوچک
    const DISK_R_BIG   = 44;  // |پیچ| کمتر از 45: دایره بزرگ‌تر و موج بزرگ‌تر
    const DISK_FULL_BELOW = 35, DISK_SMALL_ABOVE = 45; // بین این دو، نرم تغییر می‌کند        // شعاع دایره نامرئی (پیکسل)
    const DISK_Y = -9.5;      // ارتفاع کف بویه در مدل (برای غوطه‌وری بیشتر، 0 بگذارید)
    const SIN_E = 0.32;       // دید کمی از بالا (حدود ۱۹ درجه) تا دایره بیضی دیده شود
    const SIN_BACK = 0.0;    // آبِ پشت بویه هم‌سطح کف می‌ماند (بالا نمی‌آید)
    const Z_FAR = -84, Z_NEAR = 176;
    // خط قرمز راهنما (دایره و محور عمود): آدرس را با ‎#guide باز کنید
    const SHOW_GUIDE = location.hash === '#guide';
    let phR = 0;              // فاز موج رول (رادیان)
    let phP = 0;              // فاز موج پیچ (چرخه)

    // ارتفاع صفحه دایره (چرخیده با رول و پیچ)
    function planeH(x, z, S) { return S.sx * x + S.sz * z; }

    // موج دریای آزاد (بیرون دایره)
    function swell(x, z, S) {
      const p = S.phP * Math.PI * 6;
      return S.A * (
        0.62 * Math.sin(0.078 * x + 0.025 * z - S.phR) +
        0.38 * Math.sin(0.105 * z + 0.030 * x + p) +
        0.22 * Math.sin(0.190 * x - 0.130 * z - S.phR * 1.6 + 1.3)
      );
    }

    // ارتفاع سطح آب: داخل دایره دقیقاً چسبیده به کف؛ بیرون، موجی که به لبه می‌کوبد
    function waterH(x, z, S, out) {
      const r = Math.hypot(x, z);
      if (r <= DISK_R) { if (out) out.wave = 0; return planeH(x, z, S); }
      const k = DISK_R / r;
      const base = planeH(x * k, z * k, S) * (1 - smoothstep(DISK_R, DISK_R * 2.2, r)) *
                   (1 - smoothstep(DISK_R * 1.1, R * 0.98, Math.abs(x)));
      const open = smoothstep(DISK_R, DISK_R * 1.3, r) * (1 - smoothstep(R * 0.55, R * 0.98, Math.abs(x)));
      // برآمدگی موجی که رو به مرکز می‌آید و از سمت ورود قوی‌تر است
      const facing = 0.55 + 0.45 * ((x / r) * S.inX + (z / r) * S.inZ);
      const hit = open * (1 - smoothstep(DISK_R * 1.3, DISK_R * 1.75, r)) *
                  Math.max(0, Math.sin(0.15 * r + S.hitPh)) * S.A * 0.6 * facing * (1 - smoothstep(R * 0.55, R * 0.98, Math.abs(x)));
      const wave = swell(x, z, S) * open + hit;
      if (out) out.wave = wave;
      return base + wave;
    }

    const depthY = (z) => z * (z > 0 ? SIN_E : SIN_BACK);
    function project(x, z, h, seaY) { return [x, seaY - h + depthY(z)]; }

    // ---------- بافت‌های تکرارشونده: ریزموج و کف توری ----------
    const TN = 128, TM = TN - 1;
    const ripX = new Float32Array(TN * TN), ripY = new Float32Array(TN * TN);
    const lace = new Float32Array(TN * TN);
    (function makeTextures() {
      const waves = [];
      for (let i = 0; i < 22; i++) {
        let kx = Math.round((hash(i * 1.7) - 0.5) * 16), ky = Math.round(3 + hash(i * 4.1) * 9);
        const k = Math.hypot(kx, ky);
        waves.push([kx, ky, hash(i * 8.3) * 6.283, 1 / k]);
      }
      const P = [];
      for (let i = 0; i < 90; i++) P.push([hash(i * 12.9 + 1) * TN, hash(i * 78.2 + 2) * TN]);
      for (let v = 0; v < TN; v++) for (let u = 0; u < TN; u++) {
        const id = v * TN + u;
        for (const w of waves) {
          const c = Math.cos(6.283185 * (w[0] * u + w[1] * v) / TN + w[2]) * w[3];
          ripX[id] += c * w[0] * 0.16;
          ripY[id] += c * w[1] * 0.16;
        }
        let f1 = 1e9, f2 = 1e9;
        for (const p of P) {
          let dx = Math.abs(u - p[0]), dy = Math.abs(v - p[1]);
          dx = Math.min(dx, TN - dx); dy = Math.min(dy, TN - dy);
          const d = dx * dx + dy * dy;
          if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
        }
        // دیواره‌های بین سلول‌ها = رگه‌های کف
        lace[id] = 1 - smoothstep(0.3, 4.2, Math.sqrt(f2) - Math.sqrt(f1));
      }
    })();

    // ---------- شبکه ارتفاع ----------
    const G = 4, GX0 = -84, GZ0 = Z_FAR - 4;
    const GW = 43, GH = Math.ceil((Z_NEAR - GZ0) / G) + 3;
    const gH = new Float32Array(GW * GH), gW = new Float32Array(GW * GH);

    // ---------- بوم‌های پیکسلی دریا: کامل و «بخش جلوی بویه» ----------
    const SC = Math.min(2, dpr), BW = Math.round(R * 2 * SC);
    function pixelLayer() {
      const c = document.createElement('canvas');
      c.width = BW; c.height = BW;
      const x = c.getContext('2d');
      const img = x.createImageData(BW, BW);
      return { c, x, img, px: new Uint32Array(img.data.buffer) };
    }
    const seaL = pixelLayer(), frontL = pixelLayer();
    const topLine = new Float32Array(BW);      // لبه بالای آب در هر ستون
    const frontLine = new Float32Array(BW);    // لبه بالای آبِ جلوی بویه

    const rgbOf = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };

    function renderSea(T, S, seaY, t, yawDeg) {
      for (let j = 0; j < GH; j++) {
        const z = GZ0 + j * G;
        // موج‌های دوردست کوتاه‌تر
        const far = z < 0 ? 1 - smoothstep(0, -Z_FAR, -z) : 1;
        for (let i = 0; i < GW; i++) {
          const out = {};
          const x = GX0 + i * G;
          const h = waterH(x, z, S, out) + S.bob * smoothstep(DISK_R * 1.2, DISK_R * 2.4, Math.hypot(x, z));
          gH[j * GW + i] = h - out.wave * (1 - far);
          gW[j * GW + i] = out.wave * far / (S.A + 0.01);
        }
      }

      const c0 = rgbOf(T.sea[0][1]), c1 = rgbOf(T.sea[1][1]), c2 = rgbOf(T.sea[2][1]);
      const skyC = rgbOf(T.sky[1][1]);
      const foamC = T.sun ? [246, 253, 255] : [176, 206, 240];
      const glintC = T.sun ? [255, 244, 196] : [196, 220, 255];
      const lightX = T.sun ? 30 : -30;
      const lut = [];
      for (let i = 0; i <= 64; i++) {
        const u = i / 64, a = u < 0.4 ? c0 : c1, b = u < 0.4 ? c1 : c2;
        const k = u < 0.4 ? u / 0.4 : (u - 0.4) / 0.6;
        lut.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]);
      }
      const yaw = yawDeg * Math.PI / 180, cy = Math.cos(yaw), sy = Math.sin(yaw);
      const beat = 0.5 + 0.5 * Math.sin(S.hitPh + 0.15 * DISK_R * 1.2);
      const sA = S.sx, sB = S.sz;

      seaL.px.fill(0);
      frontL.px.fill(0);

      function shade(x, z, wave, dhx, dhz, depth) {
        // دو لایه ریزموج متحرک
        const u1 = ((x * 1.7 + z * 0.28 + t * 9 + 4096) | 0) & TM;
        const v1 = ((z * 1.7 - x * 0.25 - t * 6 + 4096) | 0) & TM;
        const u2 = ((x * 3.0 - z * 0.65 - t * 7 + 4096) | 0) & TM;
        const v2 = ((z * 2.7 + x * 0.74 + t * 11 + 4096) | 0) & TM;
        const a = v1 * TN + u1, b = v2 * TN + u2;
        const calmFar = z < 0 ? 0.35 : 1;
        const rx = (ripX[a] + 0.6 * ripX[b]) * calmFar;
        const rz = (ripY[a] + 0.6 * ripY[b]) * calmFar;
        const nx = clamp(dhx - sA, -0.3, 0.3) + rx * 0.34;      // شیب نسبت به صفحه دایره
        const nz = clamp(dhz - sB, -0.3, 0.3) + rz * 0.34;

        const base = lut[depth];
        let diff = 1 - nx * 0.22 + nz * 0.30;
        diff = diff < 0.62 ? 0.62 : diff > 1.35 ? 1.35 : diff;
        let r = base[0] * diff, g = base[1] * diff, bl = base[2] * diff;

        // بازتاب آسمان روی دامنه‌ها و نور عبوری از تاج
        let refl = -nz * 0.55 - nx * 0.15;
        refl = refl < 0 ? 0 : refl > 0.6 ? 0.6 : refl;
        r += (skyC[0] - r) * refl; g += (skyC[1] - g) * refl; bl += (skyC[2] - bl) * refl;
        if (wave > 0.3) {
          const k = Math.min((wave - 0.3) * 0.5, 0.45);
          g += (T.sun ? 210 - g : 110 - g) * k; bl += (T.sun ? 225 - bl : 160 - bl) * k;
        }

        // درخشش خورشید / ماه
        const dx = (x - lightX + nx * 26) / (13 + (z - Z_FAR) * 0.09);
        if (dx > -1.6 && dx < 1.6) {
          let sp = 1 - Math.abs(-nz - 0.30) * 3.4;
          if (sp > 0) {
            sp = 0.6 * sp * sp * Math.max(0, 1 - dx * dx * 0.4);
            r += (glintC[0] - r) * sp; g += (glintC[1] - g) * sp; bl += (glintC[2] - bl) * sp;
          }
        }

        // کف: تاج موج، کوبش روی لبه دایره و دور بدنه
        const d = Math.sqrt(x * x + z * z);
        let amt = wave > 0.82 ? Math.min((wave - 0.82) * 0.75, 0.6) : 0;
        let fu = x * 4.2 + t * 5, fv = z * 4.2 - t * 3;
        if (d > DISK_R * 0.9 && d < DISK_R * 1.55) {
          const band = 1 - Math.min(1, Math.abs(d - DISK_R * 1.12) / (DISK_R * (0.09 + 0.11 * beat)));
          if (band > 0) {
            const facing = 0.55 + 0.45 * (x * S.inX + z * S.inZ) / d;
            amt = Math.max(amt, band * facing * facing * (0.3 + 0.4 * beat + 0.4 * S.act));
            fu = (x * cy - z * sy) * 4.2; fv = (x * sy + z * cy) * 4.2;
          }
        } else if (d > 12 && d < 27) {
          const band = 1 - Math.abs(d - 19) / 8;
          if (band > 0) amt = Math.max(amt, band * (0.55 + 0.4 * S.act));
        }
        if (amt > 0.02) {
          const id = (((fv + 8192) | 0) & TM) * TN + (((fu + rz * 5 + 8192) | 0) & TM);
          let f = (lace[id] * 1.05 + amt - 1.0) * 1.8;
          f = f < 0 ? 0 : f > 0.85 ? 0.85 : f;
          r += (foamC[0] - r) * f; g += (foamC[1] - g) * f; bl += (foamC[2] - bl) * f;
        }
        r = r > 255 ? 255 : r; g = g > 255 ? 255 : g; bl = bl > 255 ? 255 : bl;
        return (bl << 16) | (g << 8) | r;
      }

      // رنگ نزدیک‌ترین آب می‌ماند و پوشش پیکسل تا کامل شدن جمع می‌شود
      function blend(px, id, color, cover) {
        const old = px[id] >>> 24, a = (cover * 255) | 0;
        if (old === 0) px[id] = (a << 24) | color;
        else if (old < a) px[id] = (a << 24) | (px[id] & 0xffffff);
      }

      // پیمایش هر ستون از نزدیک به دور (هر آبِ نزدیک‌تر، دورتر را می‌پوشاند)
      const DZ = 2;
      for (let col = 0; col < BW; col++) {
        const x = (col + 0.5) / SC - R;
        const gx = (x - GX0) / G, i = gx | 0, fx = gx - i;
        let top = BW, prevZ = Z_NEAR, first = true;
        frontLine[col] = BW;
        for (let z = Z_NEAR; z >= Z_FAR; z -= DZ) {
          const gz = (z - GZ0) / G, j = gz | 0, fz = gz - j;
          const k = j * GW + i;
          const h0 = gH[k] + (gH[k + 1] - gH[k]) * fx;
          const h1 = gH[k + GW] + (gH[k + GW + 1] - gH[k + GW]) * fx;
          const h = h0 + (h1 - h0) * fz;
          const py = (seaY - h + depthY(z) + R) * SC;
          if (py < top) {
            const w0 = gW[k] + (gW[k + 1] - gW[k]) * fx;
            const w1 = gW[k + GW] + (gW[k + GW + 1] - gW[k + GW]) * fx;
            const wave = w0 + (w1 - w0) * fz;
            const dhx = ((gH[k + 1] - gH[k]) * (1 - fz) + (gH[k + GW + 1] - gH[k + GW]) * fz) / G;
            const dhz = (h1 - h0) / G;
            let depth = ((z - Z_FAR) / (Z_NEAR - Z_FAR) * 80) | 0;
            depth = depth > 64 ? 64 : depth;
            const from = Math.min(BW - 1, Math.ceil(top) - 1);
            const lo = Math.max(0, Math.floor(py));
            const span = top - py;
            for (let row = from; row >= lo; row--) {
              let zz = z;
              if (first) zz = Z_NEAR + Math.max(0, row - py) / (SIN_E * SC);
              else if (span > 0) zz = z + (prevZ - z) * Math.max(0, Math.min(1, (row + 0.5 - py) / span));
              const cover = Math.max(0, Math.min(1, row + 1 - py));   // لبه نرم
              const color = shade(x, zz, wave, dhx, dhz, depth);
              const id = row * BW + col;
              blend(seaL.px, id, color, cover);
              if (z >= 0) blend(frontL.px, id, color, cover);
            }
            top = py;
            first = false;
          }
          prevZ = z;
          if (z >= 0) frontLine[col] = top;
        }
        topLine[col] = top;
      }
      seaL.x.putImageData(seaL.img, 0, 0);
      frontL.x.putImageData(frontL.img, 0, 0);
    }

    // لبه آب در مختصات صحنه
    function edgeAt(line, x) {
      const col = clamp(Math.round((x + R) * SC), 0, BW - 1);
      return line[col] / SC - R;
    }

    function strokeEdge(line, x0, x1, color, width) {
      ctx.beginPath();
      for (let x = x0; x <= x1; x += 1.5) {
        const y = edgeAt(line, x);
        x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }

        function drawGuide(S, seaY, up) {
      ctx.save();
      ctx.strokeStyle = '#ff3030';
      ctx.lineWidth = 1.2;
      for (const k of [1, 0.66, 0.33]) {
        ctx.beginPath();
        for (let i = 0; i <= 64; i++) {
          const a = (i / 64) * Math.PI * 2;
          const x = Math.cos(a) * DISK_R * k, z = Math.sin(a) * DISK_R * k;
          const p = project(x, z, planeH(x, z, S), seaY);
          i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
        }
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-up.rx * 35, seaY + up.ry * 35);
      ctx.lineTo(up.rx * 62, seaY - up.ry * 62);
      ctx.stroke();
      ctx.restore();
    }

    // ================= اجزای آسمان =================
    function drawSky(T, seaY, t) {
      const y0 = -R * 1.6;
      const y1 = Math.max(seaY + 6, y0 + 40);
      const sg = ctx.createLinearGradient(0, y0, 0, y1);
      T.sky.forEach(s => sg.addColorStop(s[0], s[1]));
      ctx.fillStyle = sg;
      ctx.fillRect(-R * 2.4, y0 - 40, R * 4.8, (y1 - y0) + 120);

      if (T.sun) {
        // خورشید + هاله + پرتوهای چرخان
        const sx = 30, sy = seaY - 46;
        const glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, 40);
        glow.addColorStop(0,    'rgba(255,248,205,0.95)');
        glow.addColorStop(0.22, 'rgba(255,230,140,0.55)');
        glow.addColorStop(1,    'rgba(255,214,110,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(sx, sy, 40, 0, Math.PI * 2); ctx.fill();

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(t * 0.12);
        ctx.strokeStyle = 'rgba(255,240,170,0.55)';
        ctx.lineWidth = 1.3;
        ctx.lineCap = 'round';
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          const r0 = 12.5, r1 = 17 + (i % 2) * 4 + Math.sin(t * 1.6 + i) * 1.2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
          ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
          ctx.stroke();
        }
        ctx.restore();

        const disc = ctx.createRadialGradient(sx - 2, sy - 2, 1, sx, sy, 9.5);
        disc.addColorStop(0, '#ffffff');
        disc.addColorStop(0.6, '#fff4b8');
        disc.addColorStop(1, '#ffd95a');
        ctx.fillStyle = disc;
        ctx.beginPath(); ctx.arc(sx, sy, 9.5, 0, Math.PI * 2); ctx.fill();

        // ابرهای نرم
        for (const c of clouds) {
          const cx = ((c.x0 * 300 + t * c.sp) % 300) - 150;
          const cy = seaY - c.h;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(c.sc, c.sc);
          const cg = ctx.createLinearGradient(0, -9, 0, 8);
          cg.addColorStop(0, 'rgba(255,255,255,0.96)');
          cg.addColorStop(1, 'rgba(214,234,250,0.88)');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.ellipse(0, 2, 20, 6, 0, 0, Math.PI * 2);
          ctx.ellipse(-9, -2, 10, 7.5, 0, 0, Math.PI * 2);
          ctx.ellipse(4, -5, 12, 9, 0, 0, Math.PI * 2);
          ctx.ellipse(15, 0, 8, 5.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else {
        // ستاره‌ها
        for (const s of stars) {
          const sy = seaY - s.u;
          const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.7 + s.tw));
          ctx.fillStyle = `rgba(235,245,255,${a.toFixed(3)})`;
          ctx.beginPath(); ctx.arc(s.x, sy, s.r, 0, Math.PI * 2); ctx.fill();
          if (s.big) {
            ctx.strokeStyle = `rgba(235,245,255,${(a * 0.6).toFixed(3)})`;
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(s.x - 2.6, sy); ctx.lineTo(s.x + 2.6, sy);
            ctx.moveTo(s.x, sy - 2.6); ctx.lineTo(s.x, sy + 2.6);
            ctx.stroke();
          }
        }
        // ماه هلالی + هاله
        const mx = -30, my = seaY - 48;
        const mg = ctx.createRadialGradient(mx, my, 3, mx, my, 38);
        mg.addColorStop(0, 'rgba(200,225,255,0.38)');
        mg.addColorStop(1, 'rgba(160,200,255,0)');
        ctx.fillStyle = mg;
        ctx.beginPath(); ctx.arc(mx, my, 38, 0, Math.PI * 2); ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.rect(-300, -300, 600, 600);
        ctx.arc(mx + 4.6, my - 2.4, 8.4, 0, Math.PI * 2, true);
        ctx.clip('evenodd');
        const mgr = ctx.createLinearGradient(mx - 10, my - 10, mx + 10, my + 10);
        mgr.addColorStop(0, '#ffffff');
        mgr.addColorStop(1, '#cfdcf0');
        ctx.fillStyle = mgr;
        ctx.beginPath(); ctx.arc(mx, my, 10, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    // ================= افق مصنوعی کامل =================
    function drawHorizon(q, yawDeg, t, dt) {
      const T = THEMES[themeName];
      ctx.clearRect(0, 0, SIZE, SIZE);

      const { sw, sx, sy, rollDeg, pitchDeg, uz } = extractSwingTwist(q);
      const rollRad = rollDeg * Math.PI / 180;
      const qs = [sw, -sy, 0, -sx];

      // وارونگی کامل بویه: آب تمام کادر را می‌گیرد و کف بویه به لبه بالای دایره می‌چسبد
      const capsize = smoothstep(0.18, -0.22, uz);
      const pxPerDeg = R / 90;
      const seaUp = clamp(pitchDeg, -90, 90) * pxPerDeg;
      let seaY = seaUp + (-R * 0.97 - seaUp) * capsize;

      // ---------- اندازه متغیر دایره موج بر اساس پیچ ----------
      const big = 1 - smoothstep(DISK_FULL_BELOW, DISK_SMALL_ABOVE, Math.abs(pitchDeg));
      const diskTarget = DISK_R_SMALL + (DISK_R_BIG - DISK_R_SMALL) * big;
      DISK_R += (diskTarget - DISK_R) * Math.min(1, dt * 6);   // تغییر نرم، بدون پرش

      // ---------- وضعیت موج ----------
      const rollK = Math.min(1, Math.abs(rollDeg) / 40);
      const pitchK = Math.min(1, Math.abs(pitchDeg) / 40);
      const act = Math.max(rollK, pitchK);
      const rSgn = Math.tanh(rollDeg / 5), pSgn = Math.tanh(pitchDeg / 5);
      phR += (rSgn * (0.8 + 2.6 * rollK) + 0.25 * (1 - Math.abs(rSgn))) * dt;
      phP += (pSgn * (0.05 + 0.24 * pitchK) + 0.012 * (1 - Math.abs(pSgn))) * dt;
      const calm = 1 - capsize * 0.75;
      const up = transformBuoyPoint(0, 1, 0, 0, qs);       // محور عمود بویه
      const ny = Math.max(Math.abs(up.ry), 0.2);
      const slope = (n) => clamp(-n / ny, -1.4, 1.4) * (1 - capsize);
      const inLen = Math.hypot(rSgn * rollK, pSgn * pitchK);
      const S = {
        sx: slope(up.rx), sz: slope(up.rz),
        A: (1.5 + 1.5 * act) * calm,
        // سمت ورود موج
        inX: inLen > 0.02 ? -rSgn * rollK / inLen : 0,
        inZ: inLen > 0.02 ? pSgn * pitchK / inLen : -1,
        hitPh: t * (2.2 + 3 * act),
        phR, phP, act
      };
      const bob = Math.sin(t * 0.9) * 0.9 + Math.sin(t * 1.63 + 1.2) * 0.5;
      seaY += bob;
      S.bob = bob;
      renderSea(T, S, seaY, t, yawDeg);
      const horizonY = seaY + Z_FAR * SIN_BACK;
      // وقتی کف بویه رو به بیننده است، آب جلوی بویه قرار دارد
      const behind = smoothstep(0.03, 0.3, -up.rz) * (1 - capsize);

      // ================= 1) رینگ درجه‌بندی رول (360 درجه) =================
      ctx.save();
      ctx.beginPath();
      ctx.arc(CX, CY, R + 12, 0, Math.PI * 2);
      ctx.arc(CX, CY, R, 0, Math.PI * 2, true);
      ctx.fillStyle = T.ringBg;
      ctx.fill();

      ctx.font = 'bold 8px Tahoma, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let deg = -165; deg <= 180; deg += 15) {
        const a = (deg - 90) * Math.PI / 180;
        const isMajor = (deg % 30 === 0);
        const inner = R + 2;
        const outer = R + (isMajor ? 8 : 5);
        ctx.strokeStyle = deg === 0 ? T.tickZero : (isMajor ? T.tickMajor : T.tickMinor);
        ctx.lineWidth = deg === 0 ? 1.8 : (isMajor ? 1.3 : 0.9);
        ctx.beginPath();
        ctx.moveTo(CX + Math.cos(a) * inner, CY + Math.sin(a) * inner);
        ctx.lineTo(CX + Math.cos(a) * outer, CY + Math.sin(a) * outer);
        ctx.stroke();
        if (isMajor) {
          const lr = R + 19.5;
          ctx.fillStyle = deg === 0 ? T.labelZero : T.label;
          ctx.fillText(deg + '°', CX + Math.cos(a) * lr, CY + Math.sin(a) * lr);
        }
      }
      const ptrAngle = (rollDeg - 90) * Math.PI / 180;
      ctx.save();
      ctx.translate(CX + Math.cos(ptrAngle) * (R + 1.5), CY + Math.sin(ptrAngle) * (R + 1.5));
      ctx.rotate(ptrAngle + Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -8.5); ctx.lineTo(-4.3, 1); ctx.lineTo(4.3, 1);
      ctx.closePath();
      ctx.fillStyle = T.pointer;
      ctx.shadowColor = T.pointerGlow;
      ctx.shadowBlur = 5;
      ctx.fill();
      ctx.restore();
      ctx.restore();

      // ================= 2) محتوای داخل دایره (صحنه ثابت؛ فقط بالا/پایین با پیچ) =================
      const buoyInfo = renderBuoy3D(T, qs, yawDeg);

      ctx.save();
      ctx.beginPath();
      ctx.arc(CX, CY, R, 0, Math.PI * 2);
      ctx.clip();
      ctx.translate(CX, CY);

      // آسمان + خورشید/ماه
      drawSky(T, horizonY, t);

      // دریای سه‌بعدی
      ctx.drawImage(seaL.c, -R, -R, R * 2, R * 2);
      strokeEdge(topLine, -R, R, T.meniscusLo, 0.9);

      // اتمسفر زیرآب هنگام وارونگی
      if (capsize > 0.01) {
        ctx.save();
        ctx.globalAlpha = capsize;
        const uwGrad = ctx.createLinearGradient(0, -R, 0, R);
        uwGrad.addColorStop(0,    T.sun ? 'rgba(34,152,218,0.42)' : 'rgba(20,90,160,0.38)');
        uwGrad.addColorStop(0.28, T.sun ? 'rgba(12,86,156,0.34)' : 'rgba(6,40,90,0.40)');
        uwGrad.addColorStop(1,    'rgba(3,24,58,0.72)');
        ctx.fillStyle = uwGrad;
        ctx.fillRect(-R, -R, R * 2, R * 2);
        for (let rIdx = 0; rIdx < 4; rIdx++) {
          const rxTop = -44 + rIdx * 28 + Math.sin(t * 0.9 + rIdx) * 6;
          const beam = ctx.createLinearGradient(rxTop, -R, rxTop + 16, R * 0.6);
          beam.addColorStop(0, T.sun ? 'rgba(180,245,255,0.24)' : 'rgba(150,190,255,0.14)');
          beam.addColorStop(1, 'rgba(180,245,255,0)');
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(rxTop - 6, -R); ctx.lineTo(rxTop + 8, -R);
          ctx.lineTo(rxTop + 28, R * 0.7); ctx.lineTo(rxTop + 4, R * 0.7);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // ---------- بویه: مرکز کف دقیقاً روی مرکز دایره نامرئی می‌نشیند ----------
      const offX = CX - buoyInfo.floor.x;
      const offY = seaY - (buoyInfo.floor.y - CY);

      ctx.save();
      ctx.globalAlpha = 0.9 * (1 - capsize);
      ctx.drawImage(keelCanvas, -CX + offX, -CY + offY, SIZE, SIZE);
      ctx.globalAlpha = 0.74 * capsize;
      ctx.drawImage(subCanvas, -CX + offX, -CY + offY, SIZE, SIZE);
      ctx.globalAlpha = 1 - capsize;
      ctx.drawImage(buoyCanvas, -CX + offX, -CY + offY, SIZE, SIZE);
      ctx.restore();

      // ---------- آبِ جلوی بویه: دید ما اول به آب می‌رسد و بعد به بویه ----------
      ctx.save();
      ctx.globalAlpha = (0.60 - 0.08 * behind) * (1 - capsize);
      ctx.drawImage(frontL.c, -R, -R, R * 2, R * 2);
      ctx.restore();
      if (behind > 0.01) {
        ctx.save();
        ctx.globalAlpha = behind;
        ctx.lineCap = 'round';
        strokeEdge(frontLine, -48, 48, T.meniscusLo, 3.2);
        strokeEdge(frontLine, -48, 48, T.meniscus, 1.3);
        ctx.restore();
      }

      if (SHOW_GUIDE) drawGuide(S, seaY, up);

      // ---------- نوارهای درجه پیچ: ثابت نسبت به مرکز دایره ----------
      const ladderAlpha = 1 - capsize * 0.7;
      ctx.save();
      ctx.globalAlpha = ladderAlpha;
      ctx.font = 'bold 8px Tahoma, sans-serif';
      ctx.textBaseline = 'middle';
      for (let d = -90; d <= 90; d += 15) {
        const yLine = d * pxPerDeg;
        if (Math.abs(yLine) > R - 6) continue;
        const isZero = d === 0;
        const isMajor = (d % 30 === 0);
        const xIn  = isZero ? 24 : (isMajor ? 27 : 31);
        const xOut = isZero ? 46 : (isMajor ? 41 : 38);
        const inSky = yLine < (seaY - S.bob);   // رنگ نوار طبق خط افق واقعی (سطح آب = مقدار پیچ)
        const ink = inSky ? T.ladderSky : T.ladderSea;
        ctx.strokeStyle = ink;
        ctx.fillStyle = ink;
        ctx.lineWidth = isZero ? 1.6 : (isMajor ? 1.3 : 1.0);
        ctx.beginPath();
        ctx.moveTo(-xOut, yLine); ctx.lineTo(-xIn, yLine);
        ctx.moveTo(xIn, yLine);   ctx.lineTo(xOut, yLine);
        ctx.stroke();
        if (isMajor && !isZero) {
          ctx.textAlign = 'left';
          ctx.fillText(Math.abs(d) + '°', xOut + 3, yLine);
          ctx.textAlign = 'right';
          ctx.fillText(Math.abs(d) + '°', -xOut - 3, yLine);
        }
      }
      ctx.restore();

      ctx.restore(); // پایان کلیپ و انتقال به مرکز

      // ================= 3) هاله چراغ، حباب‌ها، حاشیه =================
      ctx.save();
      ctx.beginPath();
      ctx.arc(CX, CY, R, 0, Math.PI * 2);
      ctx.clip();

      const lampX = buoyInfo.lamp.x + offX;
      const lampY = buoyInfo.lamp.y + offY;
      const lampSubmerged = (lampY - CY > edgeAt(frontLine, lampX - CX) + 2) || (capsize > 0.75);
      const pulse = 0.88 + 0.12 * Math.sin(t * 4.5);
      const haloR = (lampSubmerged ? 16 : 13.5) * buoyInfo.lamp.scale * pulse * T.lampBoost;
      const halo = ctx.createRadialGradient(lampX, lampY, 0.8, lampX, lampY, haloR);
      if (lampSubmerged) {
        halo.addColorStop(0, 'rgba(215,255,195,0.65)');
        halo.addColorStop(0.45, 'rgba(135,235,215,0.26)');
        halo.addColorStop(1, 'rgba(90,210,235,0)');
      } else {
        const la = T.lampAir;
        halo.addColorStop(0, `rgba(${la[0]},${la[1]},${la[2]},0.96)`);
        halo.addColorStop(0.42, `rgba(${la[0]},${Math.max(la[1] - 20, 0)},75,0.48)`);
        halo.addColorStop(1, 'rgba(255,220,60,0)');
      }
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(lampX, lampY, haloR, 0, Math.PI * 2);
      ctx.fill();

      if (capsize > 0.08) {
        ctx.globalAlpha = capsize * 0.82;
        for (const b of bubbles) {
          const p = (b.phase + t * b.speed) % 1;
          const bx = CX + b.xSeed * 46 + Math.sin(t * 2.5 + b.phase * 12) * 3.5;
          const by = CY + 36 - p * 102;
          ctx.beginPath();
          ctx.arc(bx, by, b.r, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(210,248,255,0.28)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(235,252,255,0.65)';
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = T.refMark;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(CX - R, CY); ctx.lineTo(CX - R + 6, CY);
      ctx.moveTo(CX + R, CY); ctx.lineTo(CX + R - 6, CY);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(CX, CY, R + 1.6, 0, Math.PI * 2);
      ctx.strokeStyle = T.rimOuter;
      ctx.lineWidth = 1.0;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(CX, CY, R, 0, Math.PI * 2);
      ctx.strokeStyle = T.rim;
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.restore();

      return { rollDeg, pitchDeg };
    }

    var hasData = false, liveUntil = 0;
    function feed(data) {
      if (typeof data.qw === 'number') {
        const n = Math.hypot(data.qw, data.qx, data.qy, data.qz) || 1;
        qTarget = [data.qw / n, data.qx / n, data.qy / n, data.qz / n];
      } else {
        qTarget = quatFromRollPitch(Number(data.roll) || 0, Number(data.pitch) || 0);
      }
      yawTarget = wrap180(Number(data.yaw) || 0);
      hasData = true;
    }
    function show(id, v) {
      const el = document.getElementById(id);
      if (el) el.textContent = hasData ? toPersianNum(v, true) : '—';
    }
    let lastTs = 0;
    function animate(ts) {
      const dt = lastTs ? Math.min((ts - lastTs) * 0.001, 0.05) : 0.016;
      lastTs = ts;
      if (!canvas.offsetParent) { requestAnimationFrame(animate); return; }
      const lerp = 0.22;

      const dot = qCurrent[0]*qTarget[0] + qCurrent[1]*qTarget[1] + qCurrent[2]*qTarget[2] + qCurrent[3]*qTarget[3];
      const sign = dot < 0 ? -1 : 1;
      for (let i = 0; i < 4; i++) qCurrent[i] += (sign * qTarget[i] - qCurrent[i]) * lerp;
      const qLen = Math.hypot(qCurrent[0], qCurrent[1], qCurrent[2], qCurrent[3]) || 1;
      for (let i = 0; i < 4; i++) qCurrent[i] /= qLen;

      yawCurrent = lerpAngle(yawCurrent, yawTarget, lerp);

      const { rollDeg, pitchDeg } = drawHorizon(qCurrent, yawCurrent, ts * 0.001, dt);

      show('valRoll', rollDeg);
      show('valPitch', pitchDeg);
      show('valYaw', yawCurrent);

      requestAnimationFrame(animate);
    }
    requestAnimationFrame(animate);
  
    window.SayraHorizon = {
      live: function (data) { liveUntil = Date.now() + 1500; feed(data); },
      set: function (roll, pitch, yaw) {
        if (Date.now() < liveUntil) return;
        if (roll == null && pitch == null && yaw == null) {
          hasData = false; qTarget = [1, 0, 0, 0]; yawTarget = 0; return;
        }
        feed({ roll: roll, pitch: pitch, yaw: yaw });
      }
    };
  }
  init();
})();
