/* ==========================================================================
   Dillon & Leia — 35mm Cinema Graphics & Interaction Engine
   ========================================================================== */
(function () {
  'use strict';

  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var ramp = function (a, b, x) {
    var t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  var $ = function (id) { return document.getElementById(id); };
  var reduce = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function observeVisible(el, cb) {
    if (!el) return;
    if ('IntersectionObserver' in window) {
      var vis = false;
      new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          var next = entry.isIntersecting;
          if (next !== vis) { vis = next; cb(vis); }
        });
      }, { rootMargin: '120px 0px' }).observe(el);
    } else {
      cb(true);
    }
  }

  /* ========================================================================
     1. Procedural Ambient Cinema Score & Tactile SFX (Opt-In Web Audio API)
     ======================================================================== */
  var audio = (function () {
    var ctx = null, master = null, padNodes = [], enabled = false;
    var btn = $('audioToggle');

    function ensureCtx() {
      if (ctx) return true;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.0001;
      master.connect(ctx.destination);
      return true;
    }

    function startPad() {
      if (!ensureCtx()) return;
      if (ctx.state === 'suspended') ctx.resume();
      if (!padNodes.length) {
        var filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 540;
        filter.Q.value = 0.7;

        var lfo = ctx.createOscillator();
        var lfoGain = ctx.createGain();
        lfo.frequency.value = 0.09;
        lfoGain.gain.value = 210;
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        lfo.start();

        var padBus = ctx.createGain();
        padBus.gain.value = 0.085;
        filter.connect(padBus);
        padBus.connect(master);

        // Warm Dmaj9 cinema string/pad voices (D2, A2, F#3, C#4, E4)
        var freqs = [73.42, 110.0, 185.0, 277.18, 329.63];
        freqs.forEach(function (f, idx) {
          var osc = ctx.createOscillator();
          var g = ctx.createGain();
          osc.type = idx < 2 ? 'triangle' : 'sine';
          osc.frequency.value = f;
          osc.detune.value = (idx % 2 === 0 ? 1 : -1) * (3 + idx * 1.4);
          g.gain.value = idx < 2 ? 0.24 : 0.14;
          osc.connect(g);
          g.connect(filter);
          osc.start();
          padNodes.push(osc);
        });
        padNodes.push(lfo);
      }
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0.85, ctx.currentTime, 0.9);
      enabled = true;
      if (btn) btn.setAttribute('aria-pressed', 'true');
    }

    function stopPad() {
      if (ctx && master) {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.45);
      }
      enabled = false;
      if (btn) btn.setAttribute('aria-pressed', 'false');
    }

    function toggle() {
      if (enabled) stopPad(); else startPad();
    }

    function playChime(freq, dur) {
      if (!enabled || !ctx) return;
      var t = ctx.currentTime;
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq || 587.33, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.06, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 1.2));
      osc.connect(g); g.connect(master);
      osc.start(t); osc.stop(t + (dur || 1.25));
    }

    function playTick() {
      if (!enabled || !ctx) return;
      var t = ctx.currentTime;
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920, t);
      osc.frequency.exponentialRampToValueAtTime(220, t + 0.045);
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      osc.connect(g); g.connect(master);
      osc.start(t); osc.stop(t + 0.06);
    }

    function playRip() {
      if (!enabled || !ctx) return;
      var len = Math.floor(ctx.sampleRate * 0.34);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) {
        var env = Math.sin((i / len) * Math.PI);
        data[i] = (Math.random() * 2 - 1) * env * 0.4;
      }
      var src = ctx.createBufferSource();
      src.buffer = buf;
      var bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600, ctx.currentTime);
      bp.frequency.exponentialRampToValueAtTime(3400, ctx.currentTime + 0.32);
      bp.Q.value = 1.6;
      var g = ctx.createGain();
      g.gain.value = 0.25;
      src.connect(bp); bp.connect(g); g.connect(master);
      src.start();
      setTimeout(function () { playChime(587.33, 1.5); }, 110);
      setTimeout(function () { playChime(880.0, 1.8); }, 220);
    }

    if (btn) btn.addEventListener('click', toggle);
    return {
      toggle: toggle,
      pauseForTheater: function () { if (enabled && ctx && master) master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.3); },
      resumeFromTheater: function () { if (enabled && ctx && master) master.gain.setTargetAtTime(0.85, ctx.currentTime, 0.8); },
      chime: playChime,
      tick: playTick,
      rip: playRip
    };
  })();

  /* ========================================================================
     2. 35mm SMPTE Universal Projector Leader (Canvas 2D Engine)
     ======================================================================== */
  var ov = $('leaderOv');
  var leaderCanvas = $('leaderCanvas');
  var leaderRaf = 0, leaderTimer = 0;

  function endLeader() {
    if (!ov || ov.hidden) return;
    clearTimeout(leaderTimer);
    cancelAnimationFrame(leaderRaf);
    try { sessionStorage.setItem('dl-leader', '1'); } catch (e) {}
    ov.classList.add('flash');
    setTimeout(function () {
      ov.classList.add('out');
      document.documentElement.classList.remove('leading');
    }, 240);
    setTimeout(function () {
      ov.hidden = true;
      ov.classList.remove('flash', 'out');
    }, 1020);
  }

  function runLeader() {
    if (!ov || !leaderCanvas) return;
    ov.hidden = false;
    ov.classList.remove('flash', 'out');
    document.documentElement.classList.add('leading');

    var lctx = leaderCanvas.getContext('2d');
    if (!lctx) { endLeader(); return; }

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    function resize() {
      leaderCanvas.width = Math.max(2, Math.floor(window.innerWidth * dpr));
      leaderCanvas.height = Math.max(2, Math.floor(window.innerHeight * dpr));
      lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();

    var stepMs = 880;
    var totalSteps = 3;
    var startTime = 0;
    var lastCount = -1;
    var scratches = [
      { x: 0.21, v: 0.0004, a: 0.28 },
      { x: 0.74, v: -0.0003, a: 0.22 },
      { x: 0.48, v: 0.0002, a: 0.14 }
    ];

    function drawFrame(now) {
      if (ov.hidden) return;
      if (!startTime) startTime = now;
      var elapsed = Math.max(0, now - startTime);
      var stepIdx = Math.floor(elapsed / stepMs);
      var count = totalSteps - stepIdx;
      if (count <= 0) { endLeader(); return; }

      if (count !== lastCount) {
        lastCount = count;
        audio.tick();
      }

      var localT = (elapsed % stepMs) / stepMs;
      var w = window.innerWidth, h = window.innerHeight;
      var cx = w * 0.5, cy = h * 0.5;
      var r = Math.min(w, h) * 0.34;
      r = Math.min(r, 255);

      // Subtle projector gate weave + lamp flicker
      var jx = (Math.random() - 0.5) * 1.4;
      var jy = (Math.random() - 0.5) * 1.4;
      var flicker = 0.93 + Math.random() * 0.07;

      // Warm sepia/olive projector-bulb vignette (brightest at center, smooth velvet falloff)
      var bgGrad = lctx.createRadialGradient(cx + jx, cy + jy, r * 0.08, cx, cy, Math.max(w, h) * 0.66);
      var b0 = Math.round(48 * flicker), b1 = Math.round(42 * flicker), b2 = Math.round(31 * flicker);
      bgGrad.addColorStop(0, 'rgb(' + b0 + ',' + b1 + ',' + b2 + ')');
      bgGrad.addColorStop(0.45, '#1B1812');
      bgGrad.addColorStop(0.82, '#0D0C09');
      bgGrad.addColorStop(1, '#060605');
      lctx.fillStyle = bgGrad;
      lctx.fillRect(0, 0, w, h);

      lctx.save();
      lctx.translate(cx + jx, cy + jy);

      // Sweeping phosphor radar sector
      var sweepAngle = -Math.PI / 2 + localT * Math.PI * 2;
      lctx.save();
      lctx.beginPath();
      lctx.moveTo(0, 0);
      lctx.arc(0, 0, r, -Math.PI / 2, sweepAngle);
      lctx.closePath();
      lctx.fillStyle = 'rgba(235, 222, 192, ' + (0.16 * flicker).toFixed(3) + ')';
      lctx.fill();
      lctx.restore();

      // Trailing brighter edge along sweep arm
      lctx.save();
      lctx.beginPath();
      lctx.moveTo(0, 0);
      lctx.lineTo(Math.cos(sweepAngle) * r * 1.04, Math.sin(sweepAngle) * r * 1.04);
      lctx.strokeStyle = 'rgba(245, 224, 174, 0.85)';
      lctx.lineWidth = 1.6;
      lctx.stroke();
      lctx.restore();

      // Registration crosshairs extending across screen
      lctx.strokeStyle = 'rgba(235, 224, 196, ' + (0.34 * flicker).toFixed(3) + ')';
      lctx.lineWidth = 1;
      lctx.beginPath();
      lctx.moveTo(-w, 0); lctx.lineTo(w, 0);
      lctx.moveTo(0, -h); lctx.lineTo(0, h);
      lctx.stroke();

      // Outer & inner SMPTE concentric target rings
      lctx.strokeStyle = 'rgba(238, 226, 200, ' + (0.78 * flicker).toFixed(3) + ')';
      lctx.lineWidth = 1.8;
      lctx.beginPath(); lctx.arc(0, 0, r, 0, Math.PI * 2); lctx.stroke();

      lctx.strokeStyle = 'rgba(217, 184, 111, ' + (0.58 * flicker).toFixed(3) + ')';
      lctx.lineWidth = 1;
      lctx.beginPath(); lctx.arc(0, 0, r * 0.84, 0, Math.PI * 2); lctx.stroke();

      // Calibrated degree ticks
      for (var t = 0; t < 24; t++) {
        var ang = (t / 24) * Math.PI * 2;
        var major = t % 6 === 0;
        var rIn = r * (major ? 0.84 : 0.92);
        lctx.beginPath();
        lctx.moveTo(Math.cos(ang) * rIn, Math.sin(ang) * rIn);
        lctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
        lctx.strokeStyle = major ? 'rgba(217, 184, 111, 0.8)' : 'rgba(238, 226, 200, 0.35)';
        lctx.lineWidth = major ? 1.5 : 0.9;
        lctx.stroke();
      }

      // Countdown numeral
      lctx.font = '300 ' + Math.round(r * 1.18) + 'px "Cormorant Garamond", Georgia, serif';
      lctx.textAlign = 'center';
      lctx.textBaseline = 'middle';
      lctx.fillStyle = 'rgba(244, 236, 218, ' + (0.95 * flicker).toFixed(3) + ')';
      lctx.fillText(String(count), 0, r * 0.05);

      lctx.restore();

      // Organic vertical emulsion scratches
      scratches.forEach(function (sc) {
        sc.x += sc.v + (Math.random() - 0.5) * 0.0025;
        if (sc.x < 0.05 || sc.x > 0.95) sc.x = Math.random();
        lctx.fillStyle = 'rgba(238, 226, 198, ' + (sc.a * (0.5 + Math.random() * 0.6)).toFixed(3) + ')';
        lctx.fillRect(sc.x * w, 0, 1, h);
      });

      // Occasional 35mm dust specks / hairs
      var dustCount = Math.random() > 0.45 ? 5 : 2;
      for (var d = 0; d < dustCount; d++) {
        var dx = Math.random() * w;
        var dy = Math.random() * h;
        var dr = 0.7 + Math.random() * 1.9;
        lctx.fillStyle = 'rgba(244, 236, 212, ' + (0.14 + Math.random() * 0.25).toFixed(2) + ')';
        lctx.beginPath();
        lctx.arc(dx, dy, dr, 0, Math.PI * 2);
        lctx.fill();
      }

      // Live frame readout update
      var specEl = $('leaderSpec');
      if (specEl) {
        var frm = Math.min(72, Math.floor(elapsed / (1000 / 24)));
        specEl.textContent = '35MM · 24FPS · FRM ' + ('00' + frm).slice(-2);
      }

      leaderRaf = requestAnimationFrame(drawFrame);
    }

    leaderRaf = requestAnimationFrame(drawFrame);
    // Safety fallback timer in case rAF is throttled in a background tab
    leaderTimer = setTimeout(endLeader, stepMs * totalSteps + 2400);
  }

  if (ov && !ov.hidden) {
    runLeader();
  }
  if ($('skipLead')) {
    $('skipLead').addEventListener('click', endLeader);
  }

  function replayOpening() {
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (!reduce) {
      runLeader();
    }
  }
  if ($('replayTop')) $('replayTop').addEventListener('click', replayOpening);
  if ($('replayEnd')) $('replayEnd').addEventListener('click', replayOpening);

  /* ========================================================================
     3. Scene 0 — Volumetric Golden-Hour God Rays, 3D Willow Leaves & Bokeh
     ======================================================================== */
  (function initIntroCanvas() {
    var cv = $('introFx');
    var stage = document.querySelector('.intro .stage');
    if (!cv || !stage || reduce) return;
    var ctx = cv.getContext('2d');
    if (!ctx) return;

    var w = 0, h = 0, active = false, raf = 0;
    var ptr = { x: -999, y: -999, vx: 0, vy: 0, nx: 0, ny: 0 };
    var leaves = [], bokeh = [], beams = [];

    function resize() {
      var d = Math.min(window.devicePixelRatio || 1, 2);
      w = cv.clientWidth || window.innerWidth;
      h = cv.clientHeight || window.innerHeight;
      cv.width = Math.max(2, Math.floor(w * d));
      cv.height = Math.max(2, Math.floor(h * d));
      ctx.setTransform(d, 0, 0, d, 0, 0);
    }

    function makeLeaf(fromTop) {
      var z = 0.42 + Math.random() * 0.68;
      var palettes = [
        ['#E8CE8E', '#B5944E'],
        ['#D9C484', '#8B8D58'],
        ['#C2BD7E', '#6D7A4E'],
        ['#F2DEAA', '#C9A45A']
      ];
      var pal = palettes[(Math.random() * palettes.length) | 0];
      return {
        x: Math.random() * (w || 1200),
        y: fromTop ? -30 - Math.random() * (h || 800) * 0.25 : Math.random() * (h || 800),
        len: (16 + Math.random() * 22) * z,
        wd: (2.8 + Math.random() * 2.4) * z,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.024,
        tumble: Math.random() * Math.PI * 2,
        vt: 0.014 + Math.random() * 0.022,
        vx: -0.15 + Math.random() * 0.45,
        vy: (0.28 + Math.random() * 0.52) * z,
        sway: 14 + Math.random() * 28,
        ph: Math.random() * Math.PI * 2,
        z: z,
        c1: pal[0],
        c2: pal[1],
        alpha: 0.34 + z * 0.48
      };
    }

    function makeBokeh() {
      var z = 0.3 + Math.random() * 0.9;
      return {
        x: Math.random() * (w || 1200),
        y: Math.random() * (h || 800),
        r: (6 + Math.random() * 24) * z,
        vy: -(0.08 + Math.random() * 0.22) * z,
        vx: (Math.random() - 0.5) * 0.16,
        ph: Math.random() * Math.PI * 2,
        sp: 0.008 + Math.random() * 0.015,
        a: 0.06 + Math.random() * 0.14
      };
    }

    resize();
    var leafCount = w < 640 ? 22 : 40;
    var bokehCount = w < 640 ? 14 : 24;
    for (var i = 0; i < leafCount; i++) leaves.push(makeLeaf(false));
    for (var j = 0; j < bokehCount; j++) bokeh.push(makeBokeh());
    for (var b = 0; b < 6; b++) {
      beams.push({
        anchor: 0.08 + b * 0.18 + Math.random() * 0.06,
        width: 0.06 + Math.random() * 0.09,
        angle: 0.22 + (b - 2.5) * 0.045,
        phase: Math.random() * Math.PI * 2,
        speed: 0.00045 + Math.random() * 0.00035,
        alpha: 0.032 + Math.random() * 0.035
      });
    }

    stage.addEventListener('pointermove', function (e) {
      var r = cv.getBoundingClientRect();
      var nx = e.clientX - r.left, ny = e.clientY - r.top;
      if (ptr.x > -500) {
        ptr.vx = clamp(nx - ptr.x, -35, 35);
        ptr.vy = clamp(ny - ptr.y, -35, 35);
      }
      ptr.x = nx; ptr.y = ny;
      ptr.nx = (nx / Math.max(1, w) - 0.5) * 2;
      ptr.ny = (ny / Math.max(1, h) - 0.5) * 2;
    });
    stage.addEventListener('pointerleave', function () {
      ptr.x = ptr.y = -999;
      ptr.vx = ptr.vy = 0;
    });

    function draw(now) {
      if (!active) return;
      ctx.clearRect(0, 0, w, h);

      // Layer 1: Feathered Volumetric Golden-Hour Sunbeams (zero hard polygon edges)
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      var diag = Math.hypot(w, h) * 1.15;
      for (var bi = 0; bi < beams.length; bi++) {
        var bm = beams[bi];
        var sway = Math.sin(now * bm.speed + bm.phase) * 0.045;
        var ox = (bm.anchor + sway - ptr.nx * 0.025) * w;
        var bw = bm.width * w * 1.45;
        var pulse = 0.72 + 0.28 * Math.sin(now * bm.speed * 1.6 + bm.phase);
        var aPeak = bm.alpha * 1.15 * pulse;

        ctx.save();
        ctx.translate(ox, -h * 0.08);
        ctx.rotate(-(bm.angle + sway * 0.5));
        // Soft Gaussian-like horizontal feather across the beam width
        var tGrad = ctx.createLinearGradient(-bw, 0, bw, 0);
        tGrad.addColorStop(0, 'rgba(246, 224, 166, 0)');
        tGrad.addColorStop(0.28, 'rgba(217, 184, 111, ' + (aPeak * 0.36).toFixed(4) + ')');
        tGrad.addColorStop(0.5, 'rgba(248, 228, 174, ' + aPeak.toFixed(4) + ')');
        tGrad.addColorStop(0.72, 'rgba(217, 184, 111, ' + (aPeak * 0.36).toFixed(4) + ')');
        tGrad.addColorStop(1, 'rgba(246, 224, 166, 0)');
        ctx.fillStyle = tGrad;
        ctx.fillRect(-bw, 0, bw * 2, diag);
        ctx.restore();
      }
      // Soft vertical fade mask at bottom so shafts dissolve naturally into the water
      ctx.globalCompositeOperation = 'destination-out';
      var vFade = ctx.createLinearGradient(0, h * 0.48, 0, h);
      vFade.addColorStop(0, 'rgba(0,0,0,0)');
      vFade.addColorStop(1, 'rgba(0,0,0,0.85)');
      ctx.fillStyle = vFade;
      ctx.fillRect(0, h * 0.48, w, h * 0.52);
      ctx.restore();

      // Layer 2: Out-of-Focus Warm Golden Bokeh Orbs
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (var ki = 0; ki < bokeh.length; ki++) {
        var B = bokeh[ki];
        B.y += B.vy;
        B.x += B.vx + Math.sin(B.ph) * 0.14;
        B.ph += B.sp;
        if (B.y < -B.r * 2) { B.y = h + B.r * 2; B.x = Math.random() * w; }
        if (B.x < -B.r * 2) B.x = w + B.r;
        if (B.x > w + B.r * 2) B.x = -B.r;
        var shimmer = 0.55 + 0.45 * Math.sin(B.ph * 2.1);
        var gx = B.x - ptr.nx * B.r * 0.45;
        var gy = B.y - ptr.ny * B.r * 0.3;
        var bg = ctx.createRadialGradient(gx, gy, 0, gx, gy, B.r);
        bg.addColorStop(0, 'rgba(255, 240, 200, ' + (B.a * shimmer).toFixed(3) + ')');
        bg.addColorStop(0.6, 'rgba(217, 184, 111, ' + (B.a * 0.55 * shimmer).toFixed(3) + ')');
        bg.addColorStop(0.88, 'rgba(217, 184, 111, ' + (B.a * 0.25 * shimmer).toFixed(3) + ')');
        bg.addColorStop(1, 'rgba(217, 184, 111, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(gx, gy, B.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Layer 3: 3D-Tumbling Botanical Willow Leaves
      for (var li = 0; li < leaves.length; li++) {
        var L = leaves[li];
        L.y += L.vy;
        L.x += L.vx;
        L.ph += 0.013;
        L.rot += L.vr;
        L.tumble += L.vt;

        var rx = L.x + Math.sin(L.ph) * L.sway;
        var dx2 = rx - ptr.x, dy2 = L.y - ptr.y, dd = dx2 * dx2 + dy2 * dy2;
        if (dd < 22000) {
          var inv = 1 / Math.sqrt(dd + 1);
          var push = (1 - Math.sqrt(dd) / 148) * 2.2;
          L.x += (dx2 * inv * push) + ptr.vx * 0.06;
          L.y += (dy2 * inv * push * 0.5) + ptr.vy * 0.03;
          L.vr += 0.0022;
        }
        L.vr *= 0.992;

        if (L.y > h + 38 || rx < -60 || rx > w + 60) {
          leaves[li] = makeLeaf(true);
          continue;
        }

        // 3D tumble foreshortening
        var foreshorten = 0.26 + Math.abs(Math.cos(L.tumble)) * 0.74;
        ctx.save();
        ctx.translate(rx, L.y);
        ctx.rotate(L.rot + Math.sin(L.ph) * 0.42);
        ctx.scale(foreshorten, 1);
        ctx.globalAlpha = L.alpha;

        var lg = ctx.createLinearGradient(0, -L.len * 0.5, 0, L.len * 0.5);
        lg.addColorStop(0, L.c1);
        lg.addColorStop(1, L.c2);
        ctx.fillStyle = lg;

        ctx.beginPath();
        ctx.moveTo(0, -L.len * 0.52);
        ctx.bezierCurveTo(L.wd * 1.1, -L.len * 0.18, L.wd * 0.9, L.len * 0.24, 0, L.len * 0.52);
        ctx.bezierCurveTo(-L.wd * 0.9, L.len * 0.24, -L.wd * 1.1, -L.len * 0.18, 0, -L.len * 0.52);
        ctx.fill();

        // Delicate sunlit midrib vein
        ctx.strokeStyle = 'rgba(255, 248, 224, 0.38)';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(0, -L.len * 0.44);
        ctx.lineTo(0, L.len * 0.44);
        ctx.stroke();

        ctx.restore();
      }

      ptr.vx *= 0.88;
      ptr.vy *= 0.88;
      raf = requestAnimationFrame(draw);
    }

    observeVisible(cv, function (vis) {
      active = vis;
      if (vis) { resize(); raf = requestAnimationFrame(draw); }
      else { cancelAnimationFrame(raf); }
    });
    window.addEventListener('resize', resize);
  })();

  /* ========================================================================
     4. Scene 1 — Proposal Video Scrubber & Real-Time Ambilight Theater Modal
     ======================================================================== */
  var v = $('qVideo'), vDur = 0, vTarget = 0, vCur = 0, vActive = false, primed = false;
  var qReadout = $('qReadout');
  var beatDots = Array.prototype.slice.call(document.querySelectorAll('#beatMarkers span'));

  function readDur() { if (v && isFinite(v.duration) && v.duration > 0) vDur = v.duration; }
  if (v) {
    ['loadedmetadata', 'durationchange', 'loadeddata', 'canplay'].forEach(function (ev) {
      v.addEventListener(ev, readDur);
    });
    readDur();
    if (v.readyState === 0) v.load();
  }

  function prime() {
    if (primed || !v) return;
    primed = true;
    var pr = v.play();
    if (pr && pr.then) pr.then(function () { v.pause(); }).catch(function () {});
    else v.pause();
  }
  ['touchstart', 'pointerdown', 'wheel', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, prime, { once: true, passive: true });
  });

  function scrubLoop() {
    if (!vActive) return;
    vCur += (vTarget - vCur) * 0.2;
    if (vDur && !v.seeking && Math.abs(v.currentTime - vCur) > 0.02) {
      try { v.currentTime = vCur; } catch (e) {}
    }
    requestAnimationFrame(scrubLoop);
  }
  if (v) {
    observeVisible(v, function (vis) {
      var was = vActive;
      vActive = vis;
      if (vActive) { prime(); if (!was) requestAnimationFrame(scrubLoop); }
    });
  }

  // Theater modal with real-time Ambilight color halo canvas
  var theater = $('theater'), tv = $('theaterVideo'), glowCv = $('theaterGlow');
  var glowCtx = glowCv && glowCv.getContext ? glowCv.getContext('2d') : null;
  var glowTimer = 0;

  function sampleAmbilight() {
    if (!glowCtx || !tv || theater.hidden) return;
    if (tv.readyState >= 2 && !tv.paused) {
      try {
        glowCtx.drawImage(tv, 0, 0, glowCv.width, glowCv.height);
      } catch (e) {}
    }
    glowTimer = setTimeout(sampleAmbilight, 80);
  }

  function openTheater() {
    if (!theater || !tv) return;
    theater.hidden = false;
    audio.pauseForTheater();
    try { tv.currentTime = 0; } catch (e) {}
    var pr = tv.play();
    if (pr && pr.catch) pr.catch(function () {});
    if (glowCv) { glowCv.width = 48; glowCv.height = 28; sampleAmbilight(); }
    $('theaterX').focus();
  }

  function closeTheater() {
    if (!theater || !tv) return;
    clearTimeout(glowTimer);
    tv.pause();
    theater.hidden = true;
    audio.resumeFromTheater();
    $('soundBtn').focus();
  }

  if ($('soundBtn')) $('soundBtn').addEventListener('click', openTheater);
  if ($('theaterX')) $('theaterX').addEventListener('click', closeTheater);
  if (theater) theater.addEventListener('click', function (e) { if (e.target === theater) closeTheater(); });

  /* ========================================================================
     5. Scene 2 — "Yes." Precision-Locked Diamond Prismatic Caustics Engine
     ======================================================================== */
  var yesProgress = 0;
  (function initDiamondFx() {
    var cv = $('diamondFx');
    var stage = document.querySelector('.yes .stage');
    if (!cv || !stage || reduce) return;
    var ctx = cv.getContext('2d');
    if (!ctx) return;

    var w = 0, h = 0, active = false, raf = 0;
    var ptr = { nx: 0, ny: 0 };
    // Exact measured center of the round diamond in assets/media/yes-ring.jpg (800x1200)
    var IMG_W = 800, IMG_H = 1200, DIA_X = 0.5252, DIA_Y = 0.4742;
    var OBJ_POS_X = 0.50, OBJ_POS_Y = 0.45;

    var sparkles = [];
    for (var i = 0; i < 22; i++) {
      var ang = Math.random() * Math.PI * 2;
      sparkles.push({
        ang: ang,
        dist: 12 + Math.random() * 145,
        r: 1.2 + Math.random() * 3.4,
        ph: Math.random() * Math.PI * 2,
        sp: 0.018 + Math.random() * 0.032,
        warmth: Math.random()
      });
    }

    function resize() {
      var d = Math.min(window.devicePixelRatio || 1, 2);
      w = cv.clientWidth || window.innerWidth;
      h = cv.clientHeight || window.innerHeight;
      cv.width = Math.max(2, Math.floor(w * d));
      cv.height = Math.max(2, Math.floor(h * d));
      ctx.setTransform(d, 0, 0, d, 0, 0);
    }

    stage.addEventListener('pointermove', function (e) {
      var r = cv.getBoundingClientRect();
      ptr.nx = ((e.clientX - r.left) / Math.max(1, w) - 0.5) * 2;
      ptr.ny = ((e.clientY - r.top) / Math.max(1, h) - 0.5) * 2;
    });

    function diamondScreenPos(scaleVal) {
      // Exact math for object-fit: cover + object-position: 50% 45% + transform: scale(scaleVal)
      var imgAsp = IMG_W / IMG_H;
      var boxAsp = w / Math.max(1, h);
      var drawW, drawH;
      if (boxAsp > imgAsp) {
        drawW = w;
        drawH = w / imgAsp;
      } else {
        drawH = h;
        drawW = h * imgAsp;
      }
      var offX = (w - drawW) * OBJ_POS_X;
      var offY = (h - drawH) * OBJ_POS_Y;
      var baseX = offX + DIA_X * drawW;
      var baseY = offY + DIA_Y * drawH;
      // Apply CSS scale around center (50%, 50%)
      return {
        x: w * 0.5 + (baseX - w * 0.5) * scaleVal,
        y: h * 0.5 + (baseY - h * 0.5) * scaleVal
      };
    }

    function drawStar(x, y, armLen, width, rot, alpha, tint) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;
      var g = ctx.createLinearGradient(-armLen, 0, armLen, 0);
      g.addColorStop(0, 'rgba(255, 248, 226, 0)');
      g.addColorStop(0.35, tint || 'rgba(243, 220, 158, 0.55)');
      g.addColorStop(0.5, 'rgba(255, 253, 245, 0.98)');
      g.addColorStop(0.65, tint || 'rgba(243, 220, 158, 0.55)');
      g.addColorStop(1, 'rgba(255, 248, 226, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-armLen, 0);
      ctx.quadraticCurveTo(0, -width, armLen, 0);
      ctx.quadraticCurveTo(0, width, -armLen, 0);
      ctx.fill();
      ctx.restore();
    }

    function draw(now) {
      if (!active) return;
      ctx.clearRect(0, 0, w, h);

      var scaleVal = 1.32 - 0.32 * ramp(0, 1, yesProgress);
      var pt = diamondScreenPos(scaleVal);
      var intensity = 0.5 + 0.5 * Math.sin(now * 0.0022 + yesProgress * 5.2 + ptr.nx * 1.4);
      var energy = (0.45 + 0.55 * ramp(0.05, 0.72, yesProgress)) * (0.7 + 0.3 * intensity);

      // Soft warm champagne optical halo right on the diamond
      var haloR = Math.min(w, h) * 0.22;
      var halo = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, haloR);
      halo.addColorStop(0, 'rgba(255, 252, 240, ' + (0.42 * energy).toFixed(3) + ')');
      halo.addColorStop(0.22, 'rgba(243, 220, 158, ' + (0.22 * energy).toFixed(3) + ')');
      halo.addColorStop(0.55, 'rgba(217, 184, 111, ' + (0.07 * energy).toFixed(3) + ')');
      halo.addColorStop(1, 'rgba(217, 184, 111, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Subtle 6-point Cartier-style optical star glint rotating gracefully with scroll & pointer
      var baseRot = yesProgress * 0.95 + ptr.nx * 0.32 + Math.sin(now * 0.0007) * 0.14;
      var maxArm = Math.min(w, h) * (0.14 + 0.06 * intensity);
      drawStar(pt.x, pt.y, maxArm * 1.35, 2.2, baseRot, 0.85 * energy, 'rgba(255, 240, 200, 0.58)');
      drawStar(pt.x, pt.y, maxArm * 0.85, 1.8, baseRot + Math.PI / 3, 0.65 * energy, 'rgba(220, 236, 255, 0.42)');
      drawStar(pt.x, pt.y, maxArm * 0.85, 1.8, baseRot - Math.PI / 3, 0.65 * energy, 'rgba(255, 220, 186, 0.45)');

      // Delicate horizontal anamorphic glint across the pavé band
      drawStar(pt.x, pt.y, Math.min(w, h) * 0.28, 1.4, -0.14, 0.48 * energy, 'rgba(243, 220, 158, 0.45)');

      // Tiny shimmering champagne caustic motes orbiting gently around the ring
      for (var i = 0; i < sparkles.length; i++) {
        var S = sparkles[i];
        var tw = Math.pow(0.5 + 0.5 * Math.sin(now * 0.003 * (1 + S.sp * 18) + S.ph + yesProgress * 6), 3);
        if (tw < 0.08) continue;
        var sx = pt.x + Math.cos(S.ang + yesProgress * 0.3) * S.dist - ptr.nx * S.r * 2.5;
        var sy = pt.y + Math.sin(S.ang + yesProgress * 0.3) * S.dist - ptr.ny * S.r * 2.5;
        var col = S.warmth > 0.3 ? 'rgba(248, 228, 178,' : 'rgba(232, 242, 255,';
        var mg = ctx.createRadialGradient(sx, sy, 0, sx, sy, S.r * 3.2);
        mg.addColorStop(0, col + (0.85 * tw * energy).toFixed(3) + ')');
        mg.addColorStop(0.5, col + (0.28 * tw * energy).toFixed(3) + ')');
        mg.addColorStop(1, col + '0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(sx, sy, S.r * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(draw);
    }

    observeVisible(cv, function (vis) {
      active = vis;
      if (vis) { resize(); raf = requestAnimationFrame(draw); }
      else { cancelAnimationFrame(raf); }
    });
    window.addEventListener('resize', resize);
  })();

  /* ========================================================================
     6. Scene 3 — Upgraded Feature-Film WebGL 35mm Optical & Film-Burn Engine
     ======================================================================== */
  var montage = $('montage');
  var slides = Array.prototype.slice.call(document.querySelectorAll('.slide'));
  var caps = Array.prototype.slice.call(document.querySelectorAll('.montage .sub'));
  var ticker = $('ticker');
  var framePips = Array.prototype.slice.call(document.querySelectorAll('#framePips button'));

  // Populate fallback blur backgrounds without duplicating image paths
  slides.forEach(function (s) {
    var bg = s.querySelector('.bg'), fg = s.querySelector('.fg');
    if (bg && fg) bg.src = fg.getAttribute('src');
  });

  // Clickable film pips jump smoothly to each montage photo
  framePips.forEach(function (pip, idx) {
    pip.addEventListener('click', function () {
      if (!montage) return;
      var rect = montage.getBoundingClientRect();
      var topY = window.scrollY + rect.top;
      var span = montage.offsetHeight - window.innerHeight;
      var targetP = (idx + 0.28) / slides.length;
      window.scrollTo({ top: topY + span * targetP, behavior: reduce ? 'auto' : 'smooth' });
      audio.chime(440 + idx * 55, 0.8);
    });
  });

  var GL = null;
  (function initGL() {
    var cv = $('burn'), gl = null;
    if (!cv || !montage) return;
    try {
      gl = cv.getContext('webgl', { antialias: false, premultipliedAlpha: false }) ||
           cv.getContext('experimental-webgl');
    } catch (e) {}
    if (!gl) return;

    var vs = 'attribute vec2 p;varying vec2 vUv;void main(){vUv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
    var fs = [
      'precision highp float;',
      'varying vec2 vUv;',
      'uniform sampler2D uA, uB;',
      'uniform float uT, uZA, uZB, uAsp, uTime;',
      'uniform vec4 uFA, uFB;',
      'uniform vec2 uTilt;',
      '',
      'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}',
      'float noise(vec2 p){',
      '  vec2 i=floor(p), f=fract(p);',
      '  vec2 u=f*f*(3.-2.*f);',
      '  return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),',
      '             mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x),u.y);',
      '}',
      'float fbm(vec2 p){',
      '  float v=0., a=.5;',
      '  mat2 rot=mat2(.8,-.6,.6,.8);',
      '  for(int i=0;i<5;i++){v+=a*noise(p);p=rot*p*2.04;a*=.5;}',
      '  return v;',
      '}',
      'vec2 fit(vec2 uv, vec4 f, float z, vec2 pan){',
      '  vec2 c=(uv-.5)/z+.5+pan;',
      '  return clamp(c*f.xy+f.zw, vec2(.001), vec2(.999));',
      '}',
      'vec3 sampleChromatic(sampler2D tex, vec2 uv, vec4 f, float z, vec2 pan, float ca){',
      '  vec2 base=fit(uv,f,z,pan);',
      '  vec2 dir=(uv-.5)*ca;',
      '  float r=texture2D(tex, clamp(base+dir, vec2(.001), vec2(.999))).r;',
      '  float g=texture2D(tex, base).g;',
      '  float b=texture2D(tex, clamp(base-dir, vec2(.001), vec2(.999))).b;',
      '  return vec3(r,g,b);',
      '}',
      'void main(){',
      '  vec2 uv=vUv;',
      '  float n=fbm(vec2(uv.x*uAsp,uv.y)*2.35+vec2(7.3,3.1));',
      '  float nFine=noise(vec2(uv.x*uAsp,uv.y)*11.5+vec2(0.,-uTime*.35));',
      '  float field=n*.74+(1.-uv.y)*.14+uv.x*.12;',
      '  float th=mix(-.14,1.14,uT);',
      '  float d=field-th;',
      '  float live=smoothstep(0.,.025,uT)*(1.-smoothstep(.975,1.,uT));',
      '  float near=1.-smoothstep(0.,.115,abs(d));',
      '  vec2 disp=vec2(n-.5,nFine-.5)*.052*near*live;',
      '  vec2 tiltPan=uTilt*vec2(.016,.012);',
      '  float ca=(.0022 + .018*near*live);',
      '  vec3 a=sampleChromatic(uA, uv+disp, uFA, uZA, tiltPan, ca);',
      '  vec3 b=sampleChromatic(uB, uv-disp*.65, uFB, uZB, -tiltPan*.5, ca);',
      '  float mA=smoothstep(0.,.014,d);',
      '  vec3 col=mix(b,a,mA);',
      '',
      '  // Apply Kodak 2383 cinema film S-curve & warm golden-hour balance BEFORE HDR burn glow',
      '  col=clamp(col,0.,1.);',
      '  col=mix(col, col*col*(3.-2.*col), .18);',
      '  col*=vec3(1.025,1.005,.97);',
      '',
      '  // Authentic 35mm golden-hour halation on bright sunlit willow highlights',
      '  float lum=dot(col, vec3(.299,.587,.114));',
      '  float hi=smoothstep(.68,1.,lum);',
      '  col+=vec3(.16,.10,.03)*hi*.26;',
      '',
      '  // Scorched celluloid blister along outgoing edge',
      '  float scorch=smoothstep(0.,.02,d)*(1.-smoothstep(.02,.09,d))*live;',
      '  col=mix(col, col*vec3(.22,.13,.07), scorch*.92);',
      '',
      '  // Warm optical vignette',
      '  vec2 vc=(uv-.5)*vec2(1.15,1.08);',
      '  float vig=1.-dot(vc,vc)*.42;',
      '  col*=clamp(vig,.62,1.);',
      '',
      '  // Molten amber-gold film-burn glow, Kodak light leak & white-hot thermal core',
      '  float glow=exp(-abs(d)*34.)*live;',
      '  float core=exp(-abs(d)*140.)*live;',
      '  float leak=exp(-abs(d+.065)*11.)*live*(.68+.32*sin(uTime*1.8+uv.y*3.5));',
      '  vec3 fire=vec3(1.,.50,.14)*glow*1.15 + vec3(1.,.93,.76)*core*1.1 + vec3(.95,.46,.14)*leak*.36;',
      '',
      '  // Soft circular drifting bokeh embers rising along the burn frontier',
      '  vec2 eGrid=vec2(uv.x*uAsp, uv.y - uTime*.055)*68.;',
      '  vec2 cell=floor(eGrid);',
      '  vec2 local=fract(eGrid)-.5;',
      '  float rnd=hash(cell);',
      '  vec2 jitter=vec2(hash(cell+17.3)-.5, hash(cell+41.7)-.5)*.45;',
      '  float rad=length(local-jitter);',
      '  float orb=smoothstep(.26,.02,rad)*step(.92,rnd);',
      '  float emberMask=exp(-abs(d+.02)*16.)*live;',
      '  fire+=vec3(1.,.78,.34)*orb*emberMask*1.65;',
      '',
      '  // Warm exponential filmic highlight rolloff (prevents clipping/color shifts)',
      '  col=col + fire;',
      '  vec3 mapped=1.-exp(-col*1.35);',
      '  col=mix(col, mapped, smoothstep(.72,1.35,max(col.r,max(col.g,col.b))));',
      '',
      '  // Micro organic 35mm film grain',
      '  float gr=(hash(uv*vec2(920.,540.)+fract(uTime*12.))-.5)*.02;',
      '  col+=gr;',
      '  gl_FragColor=vec4(clamp(col,0.,1.),1.);',
      '}'
    ].join('\n');

    function sh(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }

    var prog;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    } catch (e) { return; }

    gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    var U = {};
    ['uA', 'uB', 'uT', 'uZA', 'uZB', 'uAsp', 'uFA', 'uFB', 'uTime', 'uTilt'].forEach(function (k) {
      U[k] = gl.getUniformLocation(prog, k);
    });
    gl.uniform1i(U.uA, 0);
    gl.uniform1i(U.uB, 1);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

    var sets = { wide: null, tall: null }, mode = null;
    var state = { f: 0, tx: 0, ty: 0, cx: 0, cy: 0, active: false, raf: 0 };
    var stageEl = cv.parentNode;

    stageEl.addEventListener('pointermove', function (e) {
      var r = stageEl.getBoundingClientRect();
      state.tx = clamp(((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2, -1, 1);
      state.ty = clamp(((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2, -1, 1);
    });
    stageEl.addEventListener('pointerleave', function () { state.tx = 0; state.ty = 0; });

    function texFrom(img) {
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      return { tex: t, w: img.naturalWidth, h: img.naturalHeight };
    }

    function loadSet(whichMode, done) {
      var srcs = slides.map(function (s) {
        var fg = s.querySelector('.fg');
        return whichMode === 'wide' ? fg.getAttribute('data-wide') : fg.getAttribute('src');
      });
      var out = new Array(srcs.length), left = srcs.length;
      srcs.forEach(function (src, i) {
        var im = new Image();
        im.onload = function () {
          out[i] = texFrom(im);
          out[i].fx = parseFloat(slides[i].querySelector('.fg').getAttribute('data-fx') || '.5');
          if (--left === 0) { sets[whichMode] = out; done(); }
        };
        im.onerror = function () { if (--left === 0) done(); };
        im.src = src;
      });
    }

    function which() { return stageEl.clientWidth >= stageEl.clientHeight ? 'wide' : 'tall'; }

    function fitVec(t, fx) {
      var ca = cv.width / Math.max(1, cv.height), ta = t.w / Math.max(1, t.h);
      if (ta > ca) {
        var sx = ca / ta;
        return [sx, 1, (1 - sx) * (which() === 'wide' ? 0.5 : fx), 0];
      }
      var sy = ta / ca;
      return [1, sy, 0, (1 - sy) * 0.55];
    }

    function size() {
      var d = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.max(2, Math.round(stageEl.clientWidth * d));
      cv.height = Math.max(2, Math.round(stageEl.clientHeight * d));
      gl.viewport(0, 0, cv.width, cv.height);
    }

    function draw(now) {
      var set = sets[mode];
      if (!set || set.length !== slides.length || set.some(function (x) { return !x; })) return;
      state.cx = lerp(state.cx, state.tx, 0.06);
      state.cy = lerp(state.cy, state.ty, 0.06);

      var n = set.length, f = clamp(state.f, 0, n - 0.0001), i = Math.floor(f), local = f - i;
      var t = i < n - 1 ? ramp(0.60, 1, local) : 0;
      var A = set[i], B = set[Math.min(i + 1, n - 1)];

      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.tex);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B.tex);
      gl.uniform1f(U.uT, t);
      gl.uniform1f(U.uAsp, cv.width / Math.max(1, cv.height));
      gl.uniform1f(U.uZA, 1.11 - 0.09 * local);
      gl.uniform1f(U.uZB, 1.11);
      gl.uniform1f(U.uTime, (now || performance.now()) * 0.001);
      gl.uniform2f(U.uTilt, state.cx, state.cy);
      gl.uniform4fv(U.uFA, fitVec(A, A.fx));
      gl.uniform4fv(U.uFB, fitVec(B, B.fx));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function tickGL(now) {
      if (!state.active) return;
      draw(now);
      state.raf = requestAnimationFrame(tickGL);
    }

    function ensure() {
      size();
      var m = which();
      if (m !== mode) {
        mode = m;
        if (!sets[m]) {
          loadSet(m, function () {
            if (sets[m]) { montage.classList.add('gl'); draw(performance.now()); }
          });
          return;
        }
      }
      if (sets[mode]) montage.classList.add('gl');
      draw(performance.now());
    }

    observeVisible(montage, function (vis) {
      state.active = vis;
      if (vis && !reduce) { state.raf = requestAnimationFrame(tickGL); }
      else { cancelAnimationFrame(state.raf); if (vis) draw(performance.now()); }
    });

    window.addEventListener('resize', ensure);
    GL = { set: function (f) { state.f = f; if (!state.active || reduce) draw(performance.now()); }, init: ensure };
    ensure();
  })();

  /* ========================================================================
     7. Scene 4 — Premiere Dust Beam, Brass Chronometer, 3D Foil Ticket & Burst
     ======================================================================== */
  // Subtle floating dust motes in the premiere spotlight
  (function initPremiereDust() {
    var cv = $('premFx');
    if (!cv || reduce) return;
    var ctx = cv.getContext('2d');
    if (!ctx) return;

    var w = 0, h = 0, active = false, raf = 0, motes = [];
    function resize() {
      var d = Math.min(window.devicePixelRatio || 1, 2);
      w = cv.clientWidth || window.innerWidth;
      h = cv.clientHeight || 600;
      cv.width = Math.max(2, Math.floor(w * d));
      cv.height = Math.max(2, Math.floor(h * d));
      ctx.setTransform(d, 0, 0, d, 0, 0);
    }
    resize();
    for (var i = 0; i < 34; i++) {
      motes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.9 + Math.random() * 2.2,
        vx: (Math.random() - 0.5) * 0.16,
        vy: -0.1 - Math.random() * 0.24,
        ph: Math.random() * Math.PI * 2,
        a: 0.14 + Math.random() * 0.34
      });
    }
    function draw(now) {
      if (!active) return;
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < motes.length; i++) {
        var M = motes[i];
        M.x += M.vx + Math.sin(now * 0.0005 + M.ph) * 0.12;
        M.y += M.vy;
        if (M.y < -12) { M.y = h + 12; M.x = Math.random() * w; }
        var tw = 0.5 + 0.5 * Math.sin(now * 0.0018 + M.ph);
        ctx.fillStyle = 'rgba(243, 220, 158, ' + (M.a * tw).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(M.x, M.y, M.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    }
    observeVisible(cv, function (vis) {
      active = vis;
      if (vis) { resize(); raf = requestAnimationFrame(draw); }
      else { cancelAnimationFrame(raf); }
    });
    window.addEventListener('resize', resize);
  })();

  // Build calibrated 60-tick brass chronometer ring SVG
  (function buildDialTicks() {
    var g = $('dialTicks');
    if (!g) return;
    var ns = 'http://www.w3.org/2000/svg';
    for (var i = 0; i < 60; i++) {
      var ang = (i / 60) * Math.PI * 2 - Math.PI / 2;
      var major = i % 5 === 0;
      var r1 = major ? 69 : 73;
      var r2 = 78;
      var line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', (82 + Math.cos(ang) * r1).toFixed(2));
      line.setAttribute('y1', (82 + Math.sin(ang) * r1).toFixed(2));
      line.setAttribute('x2', (82 + Math.cos(ang) * r2).toFixed(2));
      line.setAttribute('y2', (82 + Math.sin(ang) * r2).toFixed(2));
      line.setAttribute('stroke', major ? 'rgba(217,184,111,0.72)' : 'rgba(244,239,227,0.22)');
      line.setAttribute('stroke-width', major ? '1.3' : '0.8');
      g.appendChild(line);
    }
  })();

  // Countdown + Google Calendar + Native .ics Calendar Download + Copy Date
  var targetDate = new Date(2027, 9, 2, 0, 0, 0).getTime();
  var cd = { d: $('cd-d'), h: $('cd-h'), m: $('cd-m'), s: $('cd-s') };
  function pad2(x) { return x < 10 ? '0' + x : String(x); }
  function tickClock() {
    var t = Math.max(0, targetDate - Date.now());
    if (cd.d) cd.d.textContent = Math.floor(t / 864e5);
    if (cd.h) cd.h.textContent = pad2(Math.floor(t % 864e5 / 36e5));
    if (cd.m) cd.m.textContent = pad2(Math.floor(t % 36e5 / 6e4));
    if (cd.s) cd.s.textContent = pad2(Math.floor(t % 6e4 / 1e3));
  }
  tickClock();
  setInterval(tickClock, 1000);

  if ($('copy-date')) {
    $('copy-date').addEventListener('click', function () {
      var text = "Dillon & Leia's wedding: Saturday, October 2, 2027", c = $('copied');
      function done(m) { c.textContent = m; setTimeout(function () { c.textContent = ''; }, 2800); }
      audio.chime(659.25, 0.7);
      try {
        navigator.clipboard.writeText(text).then(function () { done('Copied to clipboard'); }, function () { done(text); });
      } catch (e) { done(text); }
    });
  }

  if ($('icsBtn')) {
    $('icsBtn').addEventListener('click', function () {
      var ics = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Dillon & Leia//Premiere 2027//EN',
        'BEGIN:VEVENT',
        'UID:dillon-leia-20271002@dillonmay.com',
        'DTSTAMP:20261202T000000Z',
        'DTSTART;VALUE=DATE:20271002',
        'DTEND;VALUE=DATE:20271003',
        'SUMMARY:Dillon & Leia — Wedding Premiere',
        'DESCRIPTION:Save the date for Dillon and Leia\'s wedding. Formal invitation to follow.',
        'END:VEVENT',
        'END:VCALENDAR'
      ].join('\r\n');
      var blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'Dillon-and-Leia-October-2-2027.ics';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      audio.chime(783.99, 0.9);
    });
  }

  // Golden champagne spark & petal celebration burst when tearing the stub
  var burstCelebration = (function () {
    var cv = $('confettiFx');
    if (!cv || reduce) return function () {};
    var ctx = cv.getContext('2d');
    if (!ctx) return function () {};
    var parts = [], raf = 0;

    function launch(originX, originY) {
      var d = Math.min(window.devicePixelRatio || 1, 2);
      var w = cv.clientWidth || window.innerWidth;
      var h = cv.clientHeight || 600;
      cv.width = Math.max(2, Math.floor(w * d));
      cv.height = Math.max(2, Math.floor(h * d));
      ctx.setTransform(d, 0, 0, d, 0, 0);

      var colors = ['#F3DC9E', '#D9B86F', '#FFF6DA', '#C8A456', '#C2BD7E'];
      for (var i = 0; i < 64; i++) {
        var ang = -Math.PI * 0.5 + (Math.random() - 0.5) * Math.PI * 1.45;
        var spd = 2.6 + Math.random() * 6.8;
        parts.push({
          x: originX + (Math.random() - 0.5) * 140,
          y: originY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.5,
          r: 2 + Math.random() * 4.5,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.16,
          life: 1,
          decay: 0.008 + Math.random() * 0.011,
          petal: Math.random() > 0.42,
          c: colors[(Math.random() * colors.length) | 0]
        });
      }
      if (!raf) raf = requestAnimationFrame(step);
    }

    function step() {
      var w = cv.clientWidth || window.innerWidth;
      var h = cv.clientHeight || 600;
      ctx.clearRect(0, 0, w, h);
      for (var i = parts.length - 1; i >= 0; i--) {
        var P = parts[i];
        P.x += P.vx;
        P.y += P.vy;
        P.vy += 0.11;
        P.vx *= 0.985;
        P.rot += P.vr;
        P.life -= P.decay;
        if (P.life <= 0) { parts.splice(i, 1); continue; }
        ctx.save();
        ctx.translate(P.x, P.y);
        ctx.rotate(P.rot);
        ctx.globalAlpha = Math.max(0, P.life);
        ctx.fillStyle = P.c;
        if (P.petal) {
          ctx.beginPath();
          ctx.ellipse(0, 0, P.r * 1.6, P.r * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, P.r * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      if (parts.length) raf = requestAnimationFrame(step);
      else raf = 0;
    }

    return launch;
  })();

  // 3D Foil Ticket interaction + Tear-off Stub
  var wrap = $('tWrap'), ticket = $('ticket'), stub = $('stub'), guestInput = $('guestName');
  var torn = $('tornMsg'), tHint = $('tHint'), seatNum = $('ticketNo');

  function updateSeatCode() {
    if (!seatNum || !guestInput) return;
    var val = guestInput.value.trim();
    if (!val) { seatNum.textContent = 'NO. 100227'; return; }
    var hash = 0;
    for (var i = 0; i < val.length; i++) hash = ((hash << 5) - hash) + val.charCodeAt(i);
    var seat = ('0' + ((Math.abs(hash) % 24) + 1)).slice(-2);
    seatNum.textContent = 'ROW A · SEAT ' + seat;
  }

  try {
    var saved = localStorage.getItem('dl-guest');
    if (saved && guestInput) { guestInput.value = saved; updateSeatCode(); }
  } catch (e) {}

  function greet() {
    var vName = guestInput ? guestInput.value.trim() : '';
    $('tornText').textContent = (vName ? 'Thank you, ' + vName + '. ' : '') + 'Date saved. See you at the premiere.';
  }

  if (guestInput) {
    guestInput.addEventListener('input', function () {
      updateSeatCode();
      try { localStorage.setItem('dl-guest', guestInput.value); } catch (e) {}
    });
  }

  var dragging = false, sy = 0, dy = 0;
  if (wrap && ticket && !reduce) {
    wrap.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch' && dragging) return;
      var r = ticket.getBoundingClientRect();
      var x = clamp((e.clientX - r.left) / r.width, 0, 1);
      var y = clamp((e.clientY - r.top) / r.height, 0, 1);
      ticket.classList.add('live');
      ticket.style.transform = 'rotateX(' + ((0.5 - y) * 16).toFixed(2) + 'deg) rotateY(' + ((x - 0.5) * 22).toFixed(2) + 'deg)';
      ticket.style.setProperty('--fx', (x * 100).toFixed(1) + '%');
      ticket.style.setProperty('--fy', (y * 100).toFixed(1) + '%');
    });
    wrap.addEventListener('pointerleave', function () {
      ticket.classList.remove('live');
      ticket.style.transform = '';
    });
  }

  function tearStub() {
    if (!stub || stub.classList.contains('fall')) return;
    greet();
    audio.rip();
    var premSec = $('premiere');
    if (premSec && ticket) {
      var pr = premSec.getBoundingClientRect();
      var tr = ticket.getBoundingClientRect();
      burstCelebration(tr.left - pr.left + tr.width * 0.5, tr.bottom - pr.top - 90);
    }
    stub.classList.add('fall');
    if (tHint) tHint.hidden = true;
    setTimeout(function () {
      stub.style.visibility = 'hidden';
      if (torn) torn.hidden = false;
    }, 640);
  }

  if (stub) {
    stub.addEventListener('pointerdown', function (e) {
      if (stub.classList.contains('fall')) return;
      dragging = true; sy = e.clientY; dy = 0;
      stub.setPointerCapture(e.pointerId);
      stub.style.transition = 'none';
    });
    stub.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      dy = Math.max(0, e.clientY - sy);
      stub.style.transform = 'translateY(' + (dy * 0.62) + 'px) rotate(' + (dy * 0.065) + 'deg)';
    });
    var releaseStub = function () {
      if (!dragging) return;
      dragging = false;
      stub.style.transition = 'transform .35s cubic-bezier(.2,.7,.2,1)';
      if (dy > 66) { stub.style.transform = ''; stub.style.transition = ''; tearStub(); }
      else { stub.style.transform = ''; }
    };
    stub.addEventListener('pointerup', releaseStub);
    stub.addEventListener('pointercancel', releaseStub);
    stub.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tearStub(); }
    });
  }

  if ($('reattach')) {
    $('reattach').addEventListener('click', function () {
      if (torn) torn.hidden = true;
      if (tHint) tHint.hidden = false;
      stub.classList.remove('fall');
      stub.style.visibility = '';
      stub.focus();
    });
  }

  /* ========================================================================
     8. Scene 5 — Auditorium Overhead Projector Light Cone & Drifting Dust
     ======================================================================== */
  (function initCreditsFx() {
    var cv = $('creditsFx');
    if (!cv || reduce) return;
    var ctx = cv.getContext('2d');
    if (!ctx) return;

    var w = 0, h = 0, active = false, raf = 0, dust = [];
    function resize() {
      var d = Math.min(window.devicePixelRatio || 1, 2);
      w = cv.clientWidth || window.innerWidth;
      h = cv.clientHeight || window.innerHeight;
      cv.width = Math.max(2, Math.floor(w * d));
      cv.height = Math.max(2, Math.floor(h * d));
      ctx.setTransform(d, 0, 0, d, 0, 0);
    }
    resize();
    for (var i = 0; i < 55; i++) {
      dust.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.7 + Math.random() * 1.9,
        vx: (Math.random() - 0.5) * 0.18,
        vy: -0.08 - Math.random() * 0.25,
        ph: Math.random() * Math.PI * 2
      });
    }

    function draw(now) {
      if (!active) return;
      ctx.clearRect(0, 0, w, h);

      // Feathered multi-sheath overhead cinema projector beam (no hard polygon edges)
      var cx = w * 0.5;
      var sway = Math.sin(now * 0.00045) * w * 0.014;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      var layers = [
        { topW: 0.03, botW: 0.20, a: 0.055 },
        { topW: 0.06, botW: 0.34, a: 0.042 },
        { topW: 0.11, botW: 0.52, a: 0.028 },
        { topW: 0.18, botW: 0.70, a: 0.016 }
      ];
      for (var li = 0; li < layers.length; li++) {
        var L = layers[li];
        var cone = ctx.createLinearGradient(cx, 0, cx, h);
        cone.addColorStop(0, 'rgba(246, 224, 166, ' + L.a.toFixed(4) + ')');
        cone.addColorStop(0.42, 'rgba(217, 184, 111, ' + (L.a * 0.45).toFixed(4) + ')');
        cone.addColorStop(1, 'rgba(217, 184, 111, 0)');
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(cx - w * L.topW, -10);
        ctx.lineTo(cx + w * L.topW, -10);
        ctx.lineTo(cx + w * L.botW + sway, h + 10);
        ctx.lineTo(cx - w * L.botW + sway, h + 10);
        ctx.closePath();
        ctx.fill();
      }
      // Warm projector lens bloom at top center
      var lens = ctx.createRadialGradient(cx, -10, 0, cx, 0, w * 0.36);
      lens.addColorStop(0, 'rgba(255, 240, 198, 0.14)');
      lens.addColorStop(0.45, 'rgba(217, 184, 111, 0.05)');
      lens.addColorStop(1, 'rgba(217, 184, 111, 0)');
      ctx.fillStyle = lens;
      ctx.fillRect(0, 0, w, h * 0.65);
      ctx.restore();

      // Dust specks illuminated brighter when passing inside the projector cone
      for (var i = 0; i < dust.length; i++) {
        var D = dust[i];
        D.x += D.vx + Math.sin(now * 0.0007 + D.ph) * 0.15;
        D.y += D.vy;
        if (D.y < -10) { D.y = h + 10; D.x = Math.random() * w; }
        var halfBeam = w * (0.06 + (D.y / Math.max(1, h)) * 0.36);
        var distFromCenter = Math.abs(D.x - (cx + sway * (D.y / Math.max(1, h))));
        var inBeam = clamp(1 - distFromCenter / Math.max(40, halfBeam), 0, 1);
        var twinkle = 0.5 + 0.5 * Math.sin(now * 0.002 + D.ph);
        var a = (0.04 + inBeam * 0.38) * twinkle;
        ctx.fillStyle = 'rgba(248, 232, 186, ' + a.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(D.x, D.y, D.r * (0.8 + inBeam * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    }

    observeVisible(cv, function (vis) {
      active = vis;
      if (vis) { resize(); raf = requestAnimationFrame(draw); }
      else { cancelAnimationFrame(raf); }
    });
    window.addEventListener('resize', resize);
  })();

  /* ========================================================================
     9. Scene 6 — 35mm Kodak Filmstrip (Drag-to-Scroll) & Ambient Lightbox
     ======================================================================== */
  var strip = $('strip');
  if (strip) {
    var nudge = function (dir) {
      strip.scrollBy({ left: dir * strip.clientWidth * 0.72, behavior: reduce ? 'auto' : 'smooth' });
    };
    if ($('stripPrev')) $('stripPrev').addEventListener('click', function () { nudge(-1); });
    if ($('stripNext')) $('stripNext').addEventListener('click', function () { nudge(1); });

    // Smooth mouse drag-to-scroll for desktop filmstrip browsing
    var isDown = false, startX = 0, startScroll = 0, moved = 0;
    strip.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse') return;
      isDown = true; moved = 0;
      startX = e.clientX;
      startScroll = strip.scrollLeft;
      strip.classList.add('dragging');
    });
    window.addEventListener('pointermove', function (e) {
      if (!isDown) return;
      var dx = e.clientX - startX;
      moved = Math.max(moved, Math.abs(dx));
      strip.scrollLeft = startScroll - dx;
    });
    window.addEventListener('pointerup', function () {
      if (!isDown) return;
      isDown = false;
      strip.classList.remove('dragging');
    });

    var btns = Array.prototype.slice.call(strip.querySelectorAll('button'));
    var lb = $('lb'), lbImg = $('lb-img'), lbAmb = $('lb-amb'), lbCap = $('lb-cap');
    var lbNum = $('lb-n'), lbThumbs = $('lb-thumbs');
    var cur = 0, opener = null;

    // Build thumbnail scrubber rail inside the darkroom lightbox
    var thumbBtns = [];
    if (lbThumbs) {
      btns.forEach(function (b, i) {
        var sImg = b.querySelector('img');
        var tb = document.createElement('button');
        tb.type = 'button';
        tb.setAttribute('aria-label', 'Jump to photo ' + (i + 1));
        var ti = document.createElement('img');
        ti.src = sImg.getAttribute('src');
        ti.alt = '';
        tb.appendChild(ti);
        tb.addEventListener('click', function () { showLb(i); });
        lbThumbs.appendChild(tb);
        thumbBtns.push(tb);
      });
    }

    function drawLbAmbient(im) {
      if (!lbAmb || !lbAmb.getContext) return;
      var actx = lbAmb.getContext('2d');
      if (!actx) return;
      lbAmb.width = 48;
      lbAmb.height = 32;
      try { actx.drawImage(im, 0, 0, 48, 32); } catch (e) {}
    }

    function showLb(i) {
      cur = (i + btns.length) % btns.length;
      var sImg = btns[cur].querySelector('img');
      var src = sImg.getAttribute('src');
      var alt = sImg.getAttribute('alt') || '';
      var code = btns[cur].getAttribute('data-frame') || ('FRAME ' + pad2(cur + 1));
      lbImg.src = src;
      lbImg.alt = alt;
      if (sImg.complete && sImg.naturalWidth > 0) drawLbAmbient(sImg);
      else lbImg.onload = function () { drawLbAmbient(lbImg); };
      if (lbCap) lbCap.textContent = alt;
      if (lbNum) lbNum.textContent = code + ' · ' + pad2(cur + 1) + ' / ' + pad2(btns.length);
      thumbBtns.forEach(function (tb, idx) { tb.classList.toggle('active', idx === cur); });
    }

    function openLb(i, from) {
      opener = from;
      showLb(i);
      lb.hidden = false;
      $('lb-x').focus();
    }

    function closeLb() {
      lb.hidden = true;
      lbImg.removeAttribute('src');
      if (lbAmb && lbAmb.getContext) {
        var actx = lbAmb.getContext('2d');
        if (actx) actx.clearRect(0, 0, lbAmb.width, lbAmb.height);
      }
      if (opener) opener.focus();
    }

    btns.forEach(function (b, i) {
      b.addEventListener('click', function (e) {
        if (moved > 8) { e.preventDefault(); moved = 0; return; }
        openLb(i, b);
      });
    });

    if ($('lb-x')) $('lb-x').addEventListener('click', closeLb);
    if ($('lb-prev')) $('lb-prev').addEventListener('click', function () { showLb(cur - 1); });
    if ($('lb-next')) $('lb-next').addEventListener('click', function () { showLb(cur + 1); });
    if (lb) {
      lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });
      var tx = null;
      lb.addEventListener('touchstart', function (e) { tx = e.touches[0].clientX; }, { passive: true });
      lb.addEventListener('touchend', function (e) {
        if (tx === null) return;
        var d = e.changedTouches[0].clientX - tx;
        if (Math.abs(d) > 40) showLb(cur + (d < 0 ? 1 : -1));
        tx = null;
      });
    }

    document.addEventListener('keydown', function (e) {
      if (theater && !theater.hidden && e.key === 'Escape') { closeTheater(); return; }
      if (!lb || lb.hidden) return;
      if (e.key === 'Escape') closeLb();
      else if (e.key === 'ArrowLeft') showLb(cur - 1);
      else if (e.key === 'ArrowRight') showLb(cur + 1);
    });
  }

  /* ========================================================================
     10. Scene 7 — Closing Curtain Golden Dusk Motes & Water Shimmer
     ======================================================================== */
  (function initClosingFx() {
    var cv = $('closingFx');
    if (!cv || reduce) return;
    var ctx = cv.getContext('2d');
    if (!ctx) return;

    var w = 0, h = 0, active = false, raf = 0, fireflies = [];
    function resize() {
      var d = Math.min(window.devicePixelRatio || 1, 2);
      w = cv.clientWidth || window.innerWidth;
      h = cv.clientHeight || window.innerHeight;
      cv.width = Math.max(2, Math.floor(w * d));
      cv.height = Math.max(2, Math.floor(h * d));
      ctx.setTransform(d, 0, 0, d, 0, 0);
    }
    resize();
    for (var i = 0; i < 42; i++) {
      fireflies.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1.5 + Math.random() * 4.5,
        vy: -0.14 - Math.random() * 0.32,
        sway: 0.4 + Math.random() * 0.9,
        ph: Math.random() * Math.PI * 2,
        sp: 0.001 + Math.random() * 0.0018
      });
    }

    function draw(now) {
      if (!active) return;
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (var i = 0; i < fireflies.length; i++) {
        var F = fireflies[i];
        F.y += F.vy;
        F.x += Math.sin(now * F.sp + F.ph) * 0.28 * F.sway;
        if (F.y < -20) { F.y = h + 20; F.x = Math.random() * w; }
        var glow = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(now * F.sp * 1.9 + F.ph), 2);
        var g = ctx.createRadialGradient(F.x, F.y, 0, F.x, F.y, F.r * 3.4);
        g.addColorStop(0, 'rgba(255, 244, 206, ' + (0.58 * glow).toFixed(3) + ')');
        g.addColorStop(0.45, 'rgba(217, 184, 111, ' + (0.24 * glow).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(217, 184, 111, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(F.x, F.y, F.r * 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      raf = requestAnimationFrame(draw);
    }

    observeVisible(cv, function (vis) {
      active = vis;
      if (vis) { resize(); raf = requestAnimationFrame(draw); }
      else { cancelAnimationFrame(raf); }
    });
    window.addEventListener('resize', resize);
  })();

  /* ========================================================================
     11. Master Scroll Choreography, Live SMPTE Timecode & Chapter Rail
     ======================================================================== */
  var scenes = Array.prototype.slice.call(document.querySelectorAll('.scene'));
  var chapters = Array.prototype.slice.call(document.querySelectorAll('[data-chapter]'));
  var railBtns = Array.prototype.slice.call(document.querySelectorAll('#chapterRail button'));
  var actPill = $('actPill'), timecodeEl = $('timecode'), reel = $('reel');

  var intro = {
    media: $('introMedia'),
    title: $('introTitle'),
    tag: $('tag'),
    cue: $('cue'),
    billing: $('billing')
  };
  var yes = { media: $('yesMedia'), word: $('yesWord'), sub: $('yesSub') };
  var roll = $('roll'), scrubFill = $('scrubFill');

  railBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var targetId = btn.getAttribute('data-jump');
      var el = targetId ? $(targetId) : null;
      if (!el) return;
      var offset = 0;
      // For pinned scenes, scroll slightly in so the scene reveals naturally
      if (el.classList.contains('scene') && targetId !== 'top') {
        offset = window.innerHeight * 0.22;
      }
      window.scrollTo({ top: el.offsetTop + offset, behavior: reduce ? 'auto' : 'smooth' });
      audio.chime(523.25, 0.7);
    });
  });

  function progress(el) {
    var r = el.getBoundingClientRect();
    var span = r.height - window.innerHeight;
    return span > 0 ? clamp(-r.top / span, 0, 1) : 0;
  }

  function renderSubtitles(scene, p) {
    var list = scene.querySelectorAll('.sub[data-at]');
    for (var i = 0; i < list.length; i++) {
      var at = list[i].getAttribute('data-at').split(',').map(Number);
      var o = ramp(at[0], at[0] + 0.06, p) * (1 - ramp(at[1] - 0.06, at[1], p));
      list[i].style.opacity = o;
      list[i].style.transform = 'translateY(' + (14 - 14 * o).toFixed(2) + 'px)';
    }
  }

  function formatTimecode(ratio) {
    // 2:45 feature trailer duration in 24fps SMPTE format
    var totalFrames = Math.round(clamp(ratio, 0, 1) * 165 * 24);
    var frm = totalFrames % 24;
    var secs = Math.floor(totalFrames / 24);
    var s = secs % 60;
    var m = Math.floor(secs / 60);
    return '00:' + pad2(m) + ':' + pad2(s) + ':' + pad2(frm);
  }

  function render() {
    var maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    var globalRatio = maxScroll > 0 ? clamp(window.scrollY / maxScroll, 0, 1) : 0;
    if (reel) reel.style.transform = 'scaleX(' + globalRatio + ')';
    if (timecodeEl) timecodeEl.textContent = formatTimecode(globalRatio);

    // Update active chapter in top HUD pill & right-edge chapter rail
    var activeId = chapters.length ? chapters[0].id : '';
    var activeName = chapters.length ? chapters[0].getAttribute('data-chapter') : '';
    var probe = window.innerHeight * 0.42;
    for (var ci = 0; ci < chapters.length; ci++) {
      var cr = chapters[ci].getBoundingClientRect();
      if (cr.top <= probe) {
        activeId = chapters[ci].id;
        activeName = chapters[ci].getAttribute('data-chapter');
      }
    }
    if (actPill && activeName) actPill.textContent = activeName;
    railBtns.forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-jump') === activeId);
    });

    scenes.forEach(function (s) {
      var p = progress(s);
      var kind = s.getAttribute('data-kind');

      if (kind === 'intro') {
        var e = ramp(0.03, 0.52, p);
        var exit = ramp(0.76, 1.0, p);
        intro.media.style.opacity = e;
        intro.media.style.transform = 'scale(' + (1.16 - 0.16 * e).toFixed(4) + ')';
        intro.tag.style.opacity = ramp(0.36, 0.66, p) * (1 - exit);
        intro.cue.style.opacity = 1 - ramp(0, 0.08, p);
        if (intro.billing) intro.billing.style.opacity = (1 - ramp(0.14, 0.36, p)) * 0.55;
        if (intro.title) {
          intro.title.style.transform = 'translateY(' + (-exit * 38).toFixed(1) + 'px) scale(' + (1 + exit * 0.04).toFixed(4) + ')';
          intro.title.style.opacity = (1 - exit * 0.85).toFixed(3);
        }
      } else if (kind === 'question') {
        var q = clamp((p - 0.03) / 0.9, 0, 1);
        var dur = vDur || 4.4;
        vTarget = q * dur * 0.999;
        if (scrubFill) scrubFill.style.transform = 'scaleX(' + q + ')';
        if (qReadout) {
          var totalF = Math.round(dur * 24);
          var curF = Math.round(q * totalF);
          qReadout.textContent = '24FPS · FRM ' + ('000' + curF).slice(-3) + ' / ' + ('000' + totalF).slice(-3);
        }
        var beatThresholds = [0.05, 0.28, 0.52, 0.76];
        beatDots.forEach(function (dot, di) {
          dot.classList.toggle('lit', p >= beatThresholds[di]);
        });
        renderSubtitles(s, p);
      } else if (kind === 'yes') {
        yesProgress = p;
        var scale = 1.32 - 0.32 * ramp(0, 1, p);
        var focusBlur = (1 - ramp(0, 0.32, p)) * 4.5;
        yes.media.style.transform = 'scale(' + scale.toFixed(4) + ')';
        yes.media.style.filter = focusBlur > 0.08 ? 'blur(' + focusBlur.toFixed(2) + 'px)' : 'none';
        var w = ramp(0.16, 0.5, p);
        yes.word.style.opacity = w;
        yes.word.style.letterSpacing = (0.24 - 0.24 * w).toFixed(4) + 'em';
        var subO = ramp(0.44, 0.72, p);
        yes.sub.style.opacity = subO;
        yes.sub.style.transform = 'translateY(' + (10 - 10 * subO).toFixed(1) + 'px)';
      } else if (kind === 'montage') {
        var n = slides.length;
        var f = p * n;
        var idx = Math.min(n - 1, Math.floor(f));
        if (GL) GL.set(f);
        var fade = 0.35;
        slides.forEach(function (sl, i) {
          var o = clamp((f - i + fade) / fade, 0, 1) * clamp((i + 1 - f + fade) / fade, 0, 1);
          if (i === 0) o = clamp((i + 1 - f + fade) / fade, 0, 1);
          if (i === n - 1) o = clamp((f - i + fade) / fade, 0, 1);
          sl.style.opacity = o;
          var fg = sl.querySelector('.fg');
          if (fg) fg.style.transform = 'scale(' + (1.1 - 0.1 * clamp((f - i + fade) / (1 + 2 * fade), 0, 1)) + ')';
          var local = f - i;
          var c = (local > -0.05 && local < 0.62) ? ramp(-0.05, 0.1, local) * (1 - ramp(0.5, 0.62, local)) : 0;
          if (i === n - 1 && local >= 0.5) c = ramp(-0.05, 0.1, local);
          if (caps[i]) {
            caps[i].style.opacity = c;
            caps[i].style.transform = 'translateY(' + (14 - 14 * c).toFixed(2) + 'px)';
          }
        });
        if (ticker) ticker.textContent = pad2(idx + 1) + ' / ' + pad2(n);
        framePips.forEach(function (pip, pi) { pip.classList.toggle('active', pi === idx); });
      } else if (kind === 'credits') {
        var vh = s.querySelector('.stage').clientHeight;
        var rh = roll.offsetHeight;
        roll.style.transform = 'translateY(' + (vh - p * (vh + rh * 0.92)).toFixed(1) + 'px)';
      }
    });
  }

  var ticking = false;
  function onScroll() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(function () { ticking = false; render(); });
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  render();
})();
