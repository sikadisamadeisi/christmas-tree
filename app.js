(() => {
  "use strict";

  const canvas = document.getElementById("scene");
  const ctx = canvas.getContext("2d", { alpha: false });

  // =========================================================================
  // 1. Themes (Champagne Gold & Emerald / Frosted Aurora / Rose Velvet)
  // =========================================================================
  const THEMES = {
    gold: {
      skyTop: "#030712",
      skyMid: "#0a152b",
      skyBot: "#121a2d",
      auroraA: "rgba(32, 168, 128, 0.14)",
      auroraB: "rgba(247, 200, 108, 0.11)",
      foliage: [
        [24, 118, 72],
        [36, 152, 92],
        [18, 92, 58],
        [68, 178, 114],
        [245, 208, 122],
      ],
      ribbonA: [255, 224, 145],
      ribbonB: [255, 246, 214],
      ornaments: [
        [235, 58, 78],   // Ruby
        [255, 210, 110], // Champagne Gold
        [255, 245, 224], // Pearl
        [64, 185, 255],  // Sapphire
        [255, 138, 76],  // Warm Amber
      ],
      starCore: [255, 250, 228],
      starHalo: [255, 206, 102],
      floorGlow: "rgba(247, 206, 120, 0.18)",
      wishColor: [255, 226, 148],
    },
    aurora: {
      skyTop: "#020814",
      skyMid: "#071c30",
      skyBot: "#0b263d",
      auroraA: "rgba(74, 240, 226, 0.18)",
      auroraB: "rgba(116, 148, 255, 0.14)",
      foliage: [
        [52, 178, 214],
        [114, 225, 255],
        [38, 132, 186],
        [186, 244, 255],
        [142, 184, 255],
      ],
      ribbonA: [176, 245, 255],
      ribbonB: [242, 252, 255],
      ornaments: [
        [136, 232, 255], // Ice Cyan
        [245, 252, 255], // Diamond White
        [152, 168, 255], // Periwinkle
        [114, 255, 222], // Aurora Mint
        [218, 178, 255], // Frost Lavender
      ],
      starCore: [242, 253, 255],
      starHalo: [110, 228, 255],
      floorGlow: "rgba(118, 226, 255, 0.2)",
      wishColor: [164, 242, 255],
    },
    rose: {
      skyTop: "#0f040b",
      skyMid: "#220a17",
      skyBot: "#311223",
      auroraA: "rgba(255, 118, 168, 0.16)",
      auroraB: "rgba(255, 198, 138, 0.12)",
      foliage: [
        [192, 68, 112],
        [238, 122, 162],
        [142, 42, 82],
        [255, 188, 206],
        [255, 214, 158],
      ],
      ribbonA: [255, 202, 176],
      ribbonB: [255, 242, 238],
      ornaments: [
        [255, 92, 138],  // Velvet Rose
        [255, 214, 164], // Rose Gold
        [255, 244, 248], // Pearl Blush
        [232, 54, 96],   // Crimson
        [255, 168, 204], // Sakura
      ],
      starCore: [255, 244, 246],
      starHalo: [255, 164, 196],
      floorGlow: "rgba(255, 152, 188, 0.19)",
      wishColor: [255, 196, 214],
    },
  };

  let currentThemeKey = "gold";
  let theme = THEMES.gold;

  // =========================================================================
  // 2. Pre-rendered Glow Sprites (Ultra-smooth bokeh at 60fps)
  // =========================================================================
  const spriteCache = new Map();

  function getGlowSprite(rgb, sharp = false) {
    const key = `${rgb[0]},${rgb[1]},${rgb[2]},${sharp ? 1 : 0}`;
    if (spriteCache.has(key)) return spriteCache.get(key);

    const size = sharp ? 64 : 96;
    const off = document.createElement("canvas");
    off.width = size;
    off.height = size;
    const octx = off.getContext("2d");
    const half = size / 2;
    const grad = octx.createRadialGradient(half, half, 0, half, half, half);

    if (sharp) {
      grad.addColorStop(0.0, "rgba(255, 255, 255, 1)");
      grad.addColorStop(0.18, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.95)`);
      grad.addColorStop(0.45, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.32)`);
      grad.addColorStop(1.0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
    } else {
      grad.addColorStop(0.0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.95)`);
      grad.addColorStop(0.28, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.45)`);
      grad.addColorStop(0.65, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.12)`);
      grad.addColorStop(1.0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
    }

    octx.fillStyle = grad;
    octx.fillRect(0, 0, size, size);
    spriteCache.set(key, off);
    return off;
  }

  // =========================================================================
  // 3. Responsive Viewport & 3D Camera State
  // =========================================================================
  let W = window.innerWidth;
  let H = window.innerHeight;
  let DPR = Math.min(window.devicePixelRatio || 1, 2);

  const camera = {
    rotY: 0,
    rotX: 0.08,
    targetRotX: 0.08,
    velY: 0.0042,
    autoSpeed: 0.0042,
    zoom: 1,
    targetZoom: 1,
    fov: 760,
    distance: 960,
  };

  let isScattered = false;
  let morphFactor = 0; // 0 = assembled tree, 1 = galaxy nebula
  let lastPointerDown = null;
  let isDragging = false;
  let lastPointer = { x: 0, y: 0 };
  let pinchDist = 0;

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    const minDim = Math.min(W, H);
    camera.fov = Math.max(540, Math.min(920, minDim * 1.05));
    camera.distance = W < 640 ? 1080 : 940;
  }

  window.addEventListener("resize", resize);
  resize();

  // =========================================================================
  // 4. Procedural 3D Tree Geometry (Foliage, Spiral Ribbons, Jewels, Base)
  // =========================================================================
  const TREE_HEIGHT = 500;
  const TREE_BOTTOM_Y = 235;
  const TREE_TOP_Y = TREE_BOTTOM_Y - TREE_HEIGHT; // -265
  const TREE_MAX_RADIUS = 205;

  const particles = [];
  const bgStars = [];
  const snowFlakes = [];
  const shootingStars = [];
  const sparkBursts = [];

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function makeScatterPos() {
    const u = Math.random();
    const v = Math.random();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const r = rand(180, 560);
    return {
      sx: r * Math.sin(phi) * Math.cos(theta),
      sy: r * Math.cos(phi) * 0.72 - 20,
      sz: r * Math.sin(phi) * Math.sin(theta),
    };
  }

  function buildSceneEntities() {
    particles.length = 0;
    const isMobile = W < 640;

    // A. Tiered Pine Foliage Particles (organic scalloped boughs + inner glow)
    const foliageCount = isMobile ? 1650 : 2700;
    const tierCount = 9;
    for (let i = 0; i < foliageCount; i++) {
      const hNorm = Math.pow(Math.random(), 0.84); // denser toward lower/mid boughs
      const y = TREE_TOP_Y + hNorm * TREE_HEIGHT;

      // Scalloped tier profile for authentic layered Christmas tree silhouette
      const tierWave = Math.sin(hNorm * tierCount * Math.PI);
      const tierFlare = 0.82 + 0.24 * Math.abs(tierWave);
      const maxR = Math.pow(hNorm, 0.92) * TREE_MAX_RADIUS * tierFlare;

      // Favor outer shell while keeping luminous core volume
      const radialBias = Math.random() < 0.74 ? Math.pow(Math.random(), 0.32) : Math.random();
      const r = maxR * radialBias;
      const angle = Math.random() * Math.PI * 2;

      const tx = Math.cos(angle) * r;
      const tz = Math.sin(angle) * r;
      const ty = y + (r / (TREE_MAX_RADIUS + 1)) * 18; // natural slight bough droop
      const scatter = makeScatterPos();

      particles.push({
        kind: "foliage",
        tx,
        ty,
        tz,
        sx: scatter.sx,
        sy: scatter.sy,
        sz: scatter.sz,
        colorIdx: Math.floor(Math.random() * 5),
        size: rand(1.6, 4.1) * (0.7 + 0.45 * (1 - hNorm * 0.3)),
        twinkleSpeed: rand(1.2, 4.2),
        twinklePhase: rand(0, Math.PI * 2),
        alphaBase: rand(0.42, 0.92),
        hNorm,
      });
    }

    // B. Dual Cascading Golden Garland Ribbons (Helical light streams)
    const ribbonPoints = isMobile ? 480 : 780;
    for (let strand = 0; strand < 2; strand++) {
      const strandOffset = strand * Math.PI;
      const turns = strand === 0 ? 6.2 : 5.4;
      for (let i = 0; i < ribbonPoints; i++) {
        const t = i / ribbonPoints;
        const y = TREE_TOP_Y + 14 + t * (TREE_HEIGHT - 20);
        const radius = (Math.pow(t, 0.94) * TREE_MAX_RADIUS * 1.03 + 6) + Math.sin(t * 24) * 3;
        const angle = t * Math.PI * 2 * turns + strandOffset;
        const jitter = rand(-4.5, 4.5);

        const tx = Math.cos(angle) * (radius + jitter);
        const tz = Math.sin(angle) * (radius + jitter);
        const ty = y + rand(-3, 3);
        const scatter = makeScatterPos();

        particles.push({
          kind: strand === 0 ? "ribbonA" : "ribbonB",
          tx,
          ty,
          tz,
          sx: scatter.sx,
          sy: scatter.sy,
          sz: scatter.sz,
          colorIdx: strand,
          size: strand === 0 ? rand(2.2, 4.6) : rand(1.6, 3.3),
          twinkleSpeed: rand(2.5, 5.5),
          twinklePhase: t * 18 + strand,
          alphaBase: strand === 0 ? 0.95 : 0.78,
          hNorm: t,
        });
      }
    }

    // C. Luxury Glass Ornaments (Metallic spheres with specular highlight + halo)
    const ornamentCount = isMobile ? 90 : 145;
    for (let i = 0; i < ornamentCount; i++) {
      const t = 0.08 + (i / ornamentCount) * 0.89;
      const goldenAngle = i * 2.399963229728653; // phyllotaxis distribution
      const tierWave = Math.abs(Math.sin(t * tierCount * Math.PI));
      const r = Math.pow(t, 0.92) * TREE_MAX_RADIUS * (0.86 + 0.19 * tierWave) * rand(0.92, 1.04);
      const y = TREE_TOP_Y + t * TREE_HEIGHT + rand(-6, 6);
      const scatter = makeScatterPos();

      particles.push({
        kind: "ornament",
        tx: Math.cos(goldenAngle) * r,
        ty: y,
        tz: Math.sin(goldenAngle) * r,
        sx: scatter.sx,
        sy: scatter.sy,
        sz: scatter.sz,
        colorIdx: i % 5,
        size: rand(5.2, 9.6),
        twinkleSpeed: rand(1.4, 3.0),
        twinklePhase: rand(0, Math.PI * 2),
        alphaBase: 1,
        hNorm: t,
      });
    }

    // D. Floating Fairy Lights & Ground Stardust Pedestal Rings
    const ringParticles = isMobile ? 220 : 380;
    for (let i = 0; i < ringParticles; i++) {
      const angle = Math.random() * Math.PI * 2;
      const ringChoice = Math.random();
      const r =
        ringChoice < 0.65
          ? rand(70, 265)
          : ringChoice < 0.88
            ? rand(265, 360)
            : rand(25, 70);
      const tx = Math.cos(angle) * r;
      const tz = Math.sin(angle) * r;
      const ty = TREE_BOTTOM_Y + 18 + rand(-4, 6);
      const scatter = makeScatterPos();

      particles.push({
        kind: "pedestal",
        tx,
        ty,
        tz,
        sx: scatter.sx,
        sy: scatter.sy,
        sz: scatter.sz,
        colorIdx: i % 2,
        size: rand(1.2, 3.2),
        twinkleSpeed: rand(1.5, 4.0),
        twinklePhase: rand(0, Math.PI * 2),
        alphaBase: rand(0.28, 0.72),
        hNorm: 1,
      });
    }

    // E. Warm Trunk Ember Core
    for (let i = 0; i < 95; i++) {
      const t = Math.random();
      const y = TREE_BOTTOM_Y - 12 + t * 44;
      const r = rand(4, 24);
      const angle = Math.random() * Math.PI * 2;
      const scatter = makeScatterPos();
      particles.push({
        kind: "trunk",
        tx: Math.cos(angle) * r,
        ty: y,
        tz: Math.sin(angle) * r,
        sx: scatter.sx,
        sy: scatter.sy,
        sz: scatter.sz,
        colorIdx: 0,
        size: rand(2.2, 4.4),
        twinkleSpeed: rand(1.0, 2.6),
        twinklePhase: rand(0, Math.PI * 2),
        alphaBase: rand(0.45, 0.8),
        hNorm: 1,
      });
    }

    // Background deep-sky stars
    bgStars.length = 0;
    const starCount = isMobile ? 110 : 190;
    for (let i = 0; i < starCount; i++) {
      bgStars.push({
        x: Math.random(),
        y: Math.random() * 0.78,
        r: rand(0.5, 1.9),
        phase: rand(0, Math.PI * 2),
        speed: rand(0.8, 2.8),
        alpha: rand(0.25, 0.85),
      });
    }

    // 3D Depth-Layered Falling Snow
    snowFlakes.length = 0;
    const snowCount = isMobile ? 85 : 150;
    for (let i = 0; i < snowCount; i++) {
      const depth = rand(0.25, 1.0);
      snowFlakes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: (1.0 + depth * 3.0),
        vy: 0.45 + depth * 1.15,
        vx: rand(-0.35, 0.35),
        swayPhase: rand(0, Math.PI * 2),
        swaySpeed: rand(0.008, 0.024),
        alpha: 0.18 + depth * 0.52,
        depth,
      });
    }
  }

  buildSceneEntities();

  // =========================================================================
  // 5. Shooting Stars & Wish Firework Bursts
  // =========================================================================
  function launchWishStar(targetX, targetY) {
    const startX = targetX !== undefined ? targetX - rand(140, 260) : rand(W * 0.08, W * 0.45);
    const startY = targetY !== undefined ? Math.max(20, targetY - rand(90, 170)) : rand(H * 0.08, H * 0.28);
    const endX = targetX !== undefined ? targetX : startX + rand(220, 420);
    const endY = targetY !== undefined ? targetY : startY + rand(80, 180);

    const dx = endX - startX;
    const dy = endY - startY;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = rand(11, 16);

    shootingStars.push({
      x: startX,
      y: startY,
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed,
      life: 0,
      maxLife: Math.min(48, Math.max(22, dist / speed)),
      trail: [],
    });

    if (audioEngine.enabled) {
      audioEngine.playChime(rand(1046, 1568), 0.14);
    }
  }

  function spawnSparkBurst(x, y, count = 28) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + rand(-0.15, 0.15);
      const spd = rand(1.2, 5.2);
      sparkBursts.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 0,
        maxLife: rand(26, 46),
        size: rand(1.6, 3.8),
        color: Math.random() < 0.5 ? theme.wishColor : theme.starCore,
      });
    }
  }

  // =========================================================================
  // 6. 3D Projection Helper
  // =========================================================================
  function project(x, y, z, cosY, sinY, cosX, sinX, centerX, centerY) {
    // Rotate around Y
    const x1 = x * cosY - z * sinY;
    const z1 = x * sinY + z * cosY;
    // Rotate around X
    const y2 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;

    const depth = camera.distance / camera.zoom + z2;
    if (depth < 60) return null;

    const scale = camera.fov / depth;
    return {
      x: centerX + x1 * scale,
      y: centerY + y2 * scale,
      scale,
      z: z2,
    };
  }

  // =========================================================================
  // 7. Drawing Routines
  // =========================================================================
  function drawSkyAndAurora(time) {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, theme.skyTop);
    grad.addColorStop(0.58, theme.skyMid);
    grad.addColorStop(1, theme.skyBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Soft northern-lights aurora ribbons in upper sky
    ctx.save();
    ctx.globalCompositeOperation = "screen";

    const wave1Y = H * 0.22 + Math.sin(time * 0.45) * 26;
    const aur1 = ctx.createRadialGradient(
      W * (0.36 + Math.sin(time * 0.2) * 0.08),
      wave1Y,
      20,
      W * 0.4,
      wave1Y,
      W * 0.55
    );
    aur1.addColorStop(0, theme.auroraA);
    aur1.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = aur1;
    ctx.fillRect(0, 0, W, H * 0.72);

    const wave2Y = H * 0.3 + Math.cos(time * 0.38) * 24;
    const aur2 = ctx.createRadialGradient(
      W * (0.66 + Math.cos(time * 0.18) * 0.08),
      wave2Y,
      20,
      W * 0.62,
      wave2Y,
      W * 0.52
    );
    aur2.addColorStop(0, theme.auroraB);
    aur2.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = aur2;
    ctx.fillRect(0, 0, W, H * 0.78);
    ctx.restore();

    // Background twinkling stars
    for (let i = 0; i < bgStars.length; i++) {
      const s = bgStars[i];
      const twinkle = 0.45 + 0.55 * Math.sin(time * s.speed + s.phase);
      ctx.fillStyle = `rgba(255, 252, 240, ${(s.alpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawFloorAura(centerX, centerY, cosY, sinY, cosX, sinX) {
    const baseProj = project(0, TREE_BOTTOM_Y + 24, 0, cosY, sinY, cosX, sinX, centerX, centerY);
    if (!baseProj) return;

    const rx = 270 * baseProj.scale;
    const ry = 66 * baseProj.scale;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.translate(baseProj.x, baseProj.y);
    ctx.scale(1, ry / Math.max(rx, 1));
    const floorGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    floorGrad.addColorStop(0, theme.floorGlow);
    floorGrad.addColorStop(0.55, "rgba(255, 240, 210, 0.04)");
    floorGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = floorGrad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawTopperStar(time, centerX, centerY, cosY, sinY, cosX, sinX) {
    const yPos = TREE_TOP_Y - 18 * (1 - morphFactor) - morphFactor * 45;
    const proj = project(0, yPos, 0, cosY, sinY, cosX, sinX, centerX, centerY);
    if (!proj) return;

    const pulse = 1 + 0.14 * Math.sin(time * 3.2);
    const scale = proj.scale * pulse * (1 - morphFactor * 0.25);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.translate(proj.x, proj.y);

    // Wide volumetric halo
    const haloSprite = getGlowSprite(theme.starHalo, false);
    const haloSize = 155 * scale;
    ctx.globalAlpha = 0.88;
    ctx.drawImage(haloSprite, -haloSize / 2, -haloSize / 2, haloSize, haloSize);

    // Rotating 4-point diamond light rays
    ctx.save();
    ctx.rotate(time * 0.35);
    const drawFlare = (len, width, alpha) => {
      const g = ctx.createLinearGradient(-len, 0, len, 0);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.5, `rgba(${theme.starCore[0]},${theme.starCore[1]},${theme.starCore[2]},${alpha})`);
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, len, width, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    drawFlare(78 * scale, 2.2 * scale, 0.9);
    ctx.rotate(Math.PI / 2);
    drawFlare(78 * scale, 2.2 * scale, 0.9);
    ctx.rotate(Math.PI / 4);
    drawFlare(46 * scale, 1.5 * scale, 0.55);
    ctx.rotate(Math.PI / 2);
    drawFlare(46 * scale, 1.5 * scale, 0.55);
    ctx.restore();

    // Crisp 5-pointed golden-crystal star silhouette
    ctx.save();
    ctx.rotate(Math.sin(time * 1.1) * 0.12);
    const outerR = 23 * scale;
    const innerR = 9.5 * scale;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    const starGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, outerR);
    starGrad.addColorStop(0, "#ffffff");
    starGrad.addColorStop(0.5, `rgb(${theme.starCore[0]}, ${theme.starCore[1]}, ${theme.starCore[2]})`);
    starGrad.addColorStop(1, `rgb(${theme.starHalo[0]}, ${theme.starHalo[1]}, ${theme.starHalo[2]})`);
    ctx.fillStyle = starGrad;
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  function drawOrnament(p, proj, alpha) {
    const rgb = theme.ornaments[p.colorIdx];
    const r = Math.max(2, p.size * proj.scale);

    // Outer luminous bloom
    const halo = getGlowSprite(rgb, false);
    const haloR = r * 4.4;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.52 * alpha;
    ctx.drawImage(halo, proj.x - haloR / 2, proj.y - haloR / 2, haloR, haloR);
    ctx.restore();

    // Metallic sphere body with 3D specular highlight
    const grad = ctx.createRadialGradient(
      proj.x - r * 0.32,
      proj.y - r * 0.34,
      r * 0.08,
      proj.x,
      proj.y,
      r
    );
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.28, `rgb(${Math.min(255, rgb[0] + 55)}, ${Math.min(255, rgb[1] + 55)}, ${Math.min(255, rgb[2] + 55)})`);
    grad.addColorStop(0.74, `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`);
    grad.addColorStop(1, `rgb(${Math.floor(rgb[0] * 0.32)}, ${Math.floor(rgb[1] * 0.32)}, ${Math.floor(rgb[2] * 0.32)})`);

    ctx.globalAlpha = Math.min(1, alpha);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSnow(time) {
    ctx.save();
    for (let i = 0; i < snowFlakes.length; i++) {
      const f = snowFlakes[i];
      f.y += f.vy;
      f.x += f.vx + Math.sin(time * 0.9 + f.swayPhase) * 0.42 * f.depth;
      f.swayPhase += f.swaySpeed;

      if (f.y > H + 12) {
        f.y = -12;
        f.x = Math.random() * W;
      }
      if (f.x < -12) f.x = W + 12;
      if (f.x > W + 12) f.x = -12;

      const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 1.9);
      grad.addColorStop(0, `rgba(255, 255, 255, ${f.alpha.toFixed(3)})`);
      grad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r * 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawShootingStarsAndBursts() {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    for (let i = shootingStars.length - 1; i >= 0; i--) {
      const s = shootingStars[i];
      s.x += s.vx;
      s.y += s.vy;
      s.life += 1;
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 18) s.trail.shift();

      for (let j = 1; j < s.trail.length; j++) {
        const p0 = s.trail[j - 1];
        const p1 = s.trail[j];
        const ratio = j / s.trail.length;
        ctx.strokeStyle = `rgba(${theme.wishColor[0]}, ${theme.wishColor[1]}, ${theme.wishColor[2]}, ${(ratio * 0.85).toFixed(3)})`;
        ctx.lineWidth = ratio * 3.4;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }

      const headSprite = getGlowSprite(theme.wishColor, true);
      ctx.drawImage(headSprite, s.x - 16, s.y - 16, 32, 32);

      if (s.life >= s.maxLife) {
        spawnSparkBurst(s.x, s.y, 26);
        shootingStars.splice(i, 1);
      }
    }

    for (let i = sparkBursts.length - 1; i >= 0; i--) {
      const b = sparkBursts[i];
      b.x += b.vx;
      b.y += b.vy;
      b.vx *= 0.96;
      b.vy = b.vy * 0.96 + 0.055;
      b.life += 1;

      const alpha = Math.max(0, 1 - b.life / b.maxLife);
      const sp = getGlowSprite(b.color, true);
      const sz = b.size * 5 * (0.4 + 0.6 * alpha);
      ctx.globalAlpha = alpha;
      ctx.drawImage(sp, b.x - sz / 2, b.y - sz / 2, sz, sz);

      if (b.life >= b.maxLife) {
        sparkBursts.splice(i, 1);
      }
    }

    ctx.restore();
  }

  // =========================================================================
  // 8. Main Animation Loop
  // =========================================================================
  const renderList = [];
  let startTime = performance.now();

  function animate(now) {
    const time = (now - startTime) * 0.001;

    // Smooth camera inertia & morph easing
    if (!isDragging) {
      camera.rotY += camera.velY;
      camera.velY += (camera.autoSpeed - camera.velY) * 0.03;
    }
    camera.rotX += (camera.targetRotX - camera.rotX) * 0.08;
    camera.zoom += (camera.targetZoom - camera.zoom) * 0.1;

    const targetMorph = isScattered ? 1 : 0;
    morphFactor += (targetMorph - morphFactor) * 0.055;

    // Occasional ambient shooting star
    if (Math.random() < 0.0035 && shootingStars.length < 2) {
      launchWishStar();
    }

    drawSkyAndAurora(time);

    const centerX = W * 0.5;
    const centerY = H * (W < 640 ? 0.54 : 0.53);
    const cosY = Math.cos(camera.rotY);
    const sinY = Math.sin(camera.rotY);
    const cosX = Math.cos(camera.rotX);
    const sinX = Math.sin(camera.rotX);

    drawFloorAura(centerX, centerY, cosY, sinY, cosX, sinX);

    // Project all 3D particles
    renderList.length = 0;
    const swirl = morphFactor * 2.2;
    const cosSwirl = Math.cos(swirl);
    const sinSwirl = Math.sin(swirl);

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      let x = p.tx + (p.sx - p.tx) * morphFactor;
      let y = p.ty + (p.sy - p.ty) * morphFactor;
      let z = p.tz + (p.sz - p.tz) * morphFactor;

      if (morphFactor > 0.002) {
        const rx = x * cosSwirl - z * sinSwirl;
        const rz = x * sinSwirl + z * cosSwirl;
        x = rx;
        z = rz;
        y += Math.sin(time * 1.4 + p.twinklePhase) * 10 * morphFactor;
      }

      const proj = project(x, y, z, cosY, sinY, cosX, sinX, centerX, centerY);
      if (!proj) continue;
      renderList.push({ p, proj });
    }

    // Painter's algorithm: back-to-front depth sort
    renderList.sort((a, b) => b.proj.z - a.proj.z);

    // Draw luminous particles + ornaments
    ctx.save();
    for (let i = 0; i < renderList.length; i++) {
      const { p, proj } = renderList[i];
      const depthFade = Math.max(0.25, Math.min(1.15, (520 - proj.z) / 680));
      const twinkle = 0.58 + 0.42 * Math.sin(time * p.twinkleSpeed + p.twinklePhase);
      const alpha = p.alphaBase * depthFade * twinkle;

      if (p.kind === "ornament") {
        drawOrnament(p, proj, alpha);
        continue;
      }

      let rgb;
      let sharp = false;
      if (p.kind === "foliage") {
        rgb = theme.foliage[p.colorIdx];
        sharp = p.colorIdx === 4;
      } else if (p.kind === "ribbonA") {
        rgb = theme.ribbonA;
        sharp = true;
      } else if (p.kind === "ribbonB") {
        rgb = theme.ribbonB;
        sharp = true;
      } else if (p.kind === "trunk") {
        rgb = [196, 128, 72];
      } else {
        rgb = p.colorIdx === 0 ? theme.ribbonA : theme.ribbonB;
      }

      const sprite = getGlowSprite(rgb, sharp);
      const drawSize = p.size * proj.scale * (sharp ? 6.2 : 5.2);
      if (drawSize < 0.8) continue;

      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(sprite, proj.x - drawSize / 2, proj.y - drawSize / 2, drawSize, drawSize);
    }
    ctx.restore();

    // Draw topper star & foreground snow & shooting stars
    drawTopperStar(time, centerX, centerY, cosY, sinY, cosX, sinX);
    drawSnow(time);
    drawShootingStarsAndBursts();

    requestAnimationFrame(animate);
  }

  requestAnimationFrame(animate);

  // =========================================================================
  // 9. Pointer / Touch Controls (Drag Rotate, Wheel/Pinch Zoom, Tap Wish)
  // =========================================================================
  canvas.addEventListener("pointerdown", (e) => {
    isDragging = true;
    lastPointer = { x: e.clientX, y: e.clientY };
    lastPointerDown = { x: e.clientX, y: e.clientY, t: performance.now() };
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!isDragging) return;
    const dx = e.clientX - lastPointer.x;
    const dy = e.clientY - lastPointer.y;
    lastPointer = { x: e.clientX, y: e.clientY };

    camera.rotY += dx * 0.0068;
    camera.velY = dx * 0.0045;
    camera.targetRotX = Math.max(-0.32, Math.min(0.45, camera.targetRotX + dy * 0.004));
  });

  function endDrag(e) {
    if (!isDragging) return;
    isDragging = false;
    if (lastPointerDown) {
      const dist = Math.hypot(e.clientX - lastPointerDown.x, e.clientY - lastPointerDown.y);
      const dt = performance.now() - lastPointerDown.t;
      if (dist < 10 && dt < 280) {
        launchWishStar(e.clientX, e.clientY);
      }
    }
  }

  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      camera.targetZoom = Math.max(0.72, Math.min(1.55, camera.targetZoom - e.deltaY * 0.0007));
    },
    { passive: false }
  );

  // Mobile pinch-to-zoom
  canvas.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length === 2) {
        pinchDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
      }
    },
    { passive: true }
  );

  canvas.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length === 2 && pinchDist > 0) {
        const nextDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        camera.targetZoom = Math.max(0.72, Math.min(1.55, camera.targetZoom * (nextDist / pinchDist)));
        pinchDist = nextDist;
      }
    },
    { passive: true }
  );

  // =========================================================================
  // 10. Synthesized Celesta / Music Box Engine ("We Wish You a Merry Christmas")
  // =========================================================================
  const audioEngine = {
    ctx: null,
    enabled: false,
    timer: null,
    step: 0,
    // Notes: [frequencyHz, durationBeats]
    melody: [
      [392.0, 1], [523.25, 1], [523.25, 0.5], [587.33, 0.5], [523.25, 0.5], [493.88, 0.5],
      [440.0, 1], [440.0, 1], [440.0, 1],
      [587.33, 1], [587.33, 0.5], [659.25, 0.5], [587.33, 0.5], [523.25, 0.5],
      [493.88, 1], [392.0, 1], [392.0, 1],
      [659.25, 1], [659.25, 0.5], [698.46, 0.5], [659.25, 0.5], [587.33, 0.5],
      [523.25, 1], [440.0, 1], [392.0, 0.5], [392.0, 0.5],
      [440.0, 1], [587.33, 1], [493.88, 1], [523.25, 2],
      [0, 1],
    ],
    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume();
      }
    },
    playChime(freq, gainPeak = 0.12) {
      if (!this.ctx || !freq) return;
      const now = this.ctx.currentTime;

      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc1.type = "sine";
      osc2.type = "triangle";
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 2, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);

      const g2 = this.ctx.createGain();
      g2.gain.value = 0.22;

      osc1.connect(gain);
      osc2.connect(g2);
      g2.connect(gain);
      gain.connect(this.ctx.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 1.5);
      osc2.stop(now + 1.5);
    },
    scheduleNext() {
      if (!this.enabled) return;
      const [freq, beats] = this.melody[this.step % this.melody.length];
      if (freq > 0) this.playChime(freq, 0.11);
      this.step += 1;
      const ms = beats * 430;
      this.timer = window.setTimeout(() => this.scheduleNext(), ms);
    },
    toggle() {
      this.ensureContext();
      this.enabled = !this.enabled;
      if (this.enabled) {
        this.scheduleNext();
      } else if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      return this.enabled;
    },
  };

  // =========================================================================
  // 11. UI Wiring, Theme Switching & URL Personalization (?to=...&msg=...&theme=...)
  // =========================================================================
  const btnMorph = document.getElementById("btnMorph");
  const morphLabel = document.getElementById("morphLabel");
  const btnWish = document.getElementById("btnWish");
  const btnMusic = document.getElementById("btnMusic");
  const musicLabel = document.getElementById("musicLabel");
  const btnShare = document.getElementById("btnShare");
  const btnZen = document.getElementById("btnZen");
  const btnZenExit = document.getElementById("btnZenExit");
  const heroHeader = document.getElementById("heroHeader");
  const controlDock = document.getElementById("controlDock");
  const hintToast = document.getElementById("hintToast");

  const greetingSubtitle = document.getElementById("greetingSubtitle");
  const recipientPill = document.getElementById("recipientPill");
  const recipientText = document.getElementById("recipientText");

  const shareModal = document.getElementById("shareModal");
  const btnCloseModal = document.getElementById("btnCloseModal");
  const inputTo = document.getElementById("inputTo");
  const inputMsg = document.getElementById("inputMsg");
  const shareUrlOutput = document.getElementById("shareUrlOutput");
  const btnPreviewApply = document.getElementById("btnPreviewApply");
  const btnCopyLink = document.getElementById("btnCopyLink");
  const copyToast = document.getElementById("copyToast");

  function setTheme(key) {
    if (!THEMES[key]) return;
    currentThemeKey = key;
    theme = THEMES[key];
    document.body.setAttribute("data-theme", key);
    document.querySelectorAll(".theme-dot").forEach((dot) => {
      dot.classList.toggle("active", dot.dataset.themePick === key);
    });
    updateShareUrlPreview();
  }

  function applyGreeting(toValue, msgValue) {
    const cleanTo = (toValue || "").trim();
    const cleanMsg = (msgValue || "").trim();

    if (cleanTo) {
      recipientText.textContent = `To: ${cleanTo}`;
      recipientPill.classList.remove("hidden");
    } else {
      recipientPill.classList.add("hidden");
    }

    greetingSubtitle.textContent = cleanMsg || "愿星光与暖意落满你的整个冬夜";
  }

  function buildShareUrl() {
    const url = new URL(window.location.href);
    url.search = "";
    const toVal = inputTo.value.trim();
    const msgVal = inputMsg.value.trim();
    if (toVal) url.searchParams.set("to", toVal);
    if (msgVal) url.searchParams.set("msg", msgVal);
    if (currentThemeKey !== "gold") url.searchParams.set("theme", currentThemeKey);
    return url.toString();
  }

  function updateShareUrlPreview() {
    shareUrlOutput.textContent = buildShareUrl();
  }

  // Read initial query parameters
  const params = new URLSearchParams(window.location.search);
  const initialTheme = params.get("theme");
  const initialTo = params.get("to") || "";
  const initialMsg = params.get("msg") || "";

  if (initialTheme && THEMES[initialTheme]) {
    setTheme(initialTheme);
  }
  inputTo.value = initialTo;
  inputMsg.value = initialMsg;
  applyGreeting(initialTo, initialMsg);
  updateShareUrlPreview();

  // Dock button events
  btnMorph.addEventListener("click", () => {
    isScattered = !isScattered;
    btnMorph.classList.toggle("active", !isScattered);
    morphLabel.textContent = isScattered ? "汇聚圣诞树" : "星海绽放";
    spawnSparkBurst(W * 0.5, H * 0.48, 36);
  });

  btnWish.addEventListener("click", () => {
    launchWishStar(rand(W * 0.25, W * 0.78), rand(H * 0.18, H * 0.42));
  });

  document.querySelectorAll(".theme-dot").forEach((dot) => {
    dot.addEventListener("click", () => setTheme(dot.dataset.themePick));
  });

  btnMusic.addEventListener("click", () => {
    const on = audioEngine.toggle();
    btnMusic.classList.toggle("active", on);
    musicLabel.textContent = on ? "旋律中" : "八音盒";
  });

  btnShare.addEventListener("click", () => {
    updateShareUrlPreview();
    shareModal.classList.remove("hidden");
  });

  btnCloseModal.addEventListener("click", () => shareModal.classList.add("hidden"));
  shareModal.addEventListener("click", (e) => {
    if (e.target === shareModal) shareModal.classList.add("hidden");
  });

  inputTo.addEventListener("input", updateShareUrlPreview);
  inputMsg.addEventListener("input", updateShareUrlPreview);

  btnPreviewApply.addEventListener("click", () => {
    applyGreeting(inputTo.value, inputMsg.value);
    const nextUrl = buildShareUrl();
    window.history.replaceState({}, "", nextUrl);
    shareModal.classList.add("hidden");
    launchWishStar(W * 0.5, H * 0.28);
  });

  btnCopyLink.addEventListener("click", async () => {
    applyGreeting(inputTo.value, inputMsg.value);
    const shareUrl = buildShareUrl();
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = shareUrl;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    shareModal.classList.add("hidden");
    copyToast.classList.remove("hidden");
    window.setTimeout(() => copyToast.classList.add("hidden"), 2600);
  });

  btnZen.addEventListener("click", () => {
    heroHeader.classList.add("zen-hidden");
    controlDock.classList.add("zen-hidden");
    hintToast.classList.add("fade-out");
    btnZenExit.classList.remove("hidden");
  });

  btnZenExit.addEventListener("click", () => {
    heroHeader.classList.remove("zen-hidden");
    controlDock.classList.remove("zen-hidden");
    btnZenExit.classList.add("hidden");
  });

  // Auto-fade hint toast after 6.5s
  window.setTimeout(() => {
    hintToast.classList.add("fade-out");
  }, 6500);
})();
