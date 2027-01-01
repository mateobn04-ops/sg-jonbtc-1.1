import * as THREE from 'three';

function setupTex(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, anisotropy = 4): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextures {
  woodPlank: THREE.CanvasTexture;
  checker: THREE.CanvasTexture;
  hazardStripe: THREE.CanvasTexture;
  trackArrow: THREE.CanvasTexture;
  waterSlide: THREE.CanvasTexture;
  lava: THREE.CanvasTexture;
  ice: THREE.CanvasTexture;
  cityWindow: THREE.CanvasTexture;
  chickenBadge: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  sushiMat: THREE.CanvasTexture;
  toxicGrid: THREE.CanvasTexture;
  crackedBlock: THREE.CanvasTexture;
  blockDashGrid: THREE.CanvasTexture;
  goldCubeWall: THREE.CanvasTexture;
  laserSteelFloor: THREE.CanvasTexture;
  laserHazardRing: THREE.CanvasTexture;
  lavaHexTop: THREE.CanvasTexture;
  candyStripe: THREE.CanvasTexture;
  diceFace: THREE.CanvasTexture;
  blockDashNeonGrid: THREE.CanvasTexture;
  blueCubeWall: THREE.CanvasTexture;
  limeCubeWall: THREE.CanvasTexture;
  blueCrackedBlock: THREE.CanvasTexture;
  synthwaveSkyline: THREE.CanvasTexture;
  arenaRingsSky: THREE.CanvasTexture;
  waterCaustics: THREE.CanvasTexture;
  slideLogoBadge: THREE.CanvasTexture;
  yellowPadSpots: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Warm wooden rooftop planks (for lobby stage matching image_c6659bfe.png)
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 512;
  woodCanvas.height = 512;
  const wctx = woodCanvas.getContext('2d')!;
  wctx.fillStyle = '#c58b60';
  wctx.fillRect(0, 0, 512, 512);
  const plankH = 64;
  for (let i = 0; i < 8; i++) {
    const shade = (i % 3 === 0 ? 12 : i % 3 === 1 ? -10 : 4);
    wctx.fillStyle = `rgb(${205 + shade}, ${147 + shade}, ${106 + shade})`;
    wctx.fillRect(0, i * plankH + 2, 512, plankH - 4);
    // Subtle wood grain
    wctx.strokeStyle = 'rgba(110,60,30,0.14)';
    wctx.lineWidth = 2;
    for (let g = 0; g < 6; g++) {
      wctx.beginPath();
      const gy = i * plankH + 10 + g * 8;
      wctx.moveTo(0, gy);
      wctx.bezierCurveTo(160, gy + ((g % 2) * 4 - 2), 340, gy - ((g % 2) * 4 - 2), 512, gy);
      wctx.stroke();
    }
    // Seam line
    wctx.fillStyle = '#7c4c2c';
    wctx.fillRect(0, i * plankH, 512, 3);
    // Vertical plank joints
    const offset = (i % 2) * 180 + 120;
    wctx.fillRect(offset, i * plankH, 3, plankH);
    // Nails
    wctx.fillStyle = '#5d371e';
    wctx.beginPath();
    wctx.arc(offset + 12, i * plankH + 16, 3, 0, Math.PI * 2);
    wctx.arc(offset + 12, i * plankH + plankH - 16, 3, 0, Math.PI * 2);
    wctx.fill();
  }
  const woodPlank = setupTex(woodCanvas, 3, 2, aniso);

  // 2. Finish checkered line
  const checkCanvas = document.createElement('canvas');
  checkCanvas.width = 256;
  checkCanvas.height = 256;
  const cctx = checkCanvas.getContext('2d')!;
  const size = 32;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      cctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#111827';
      cctx.fillRect(x * size, y * size, size, size);
    }
  }
  const checker = setupTex(checkCanvas, 3, 1, aniso);

  // 3. Hazard stripes (for sweepers & bumpers)
  const hazCanvas = document.createElement('canvas');
  hazCanvas.width = 256;
  hazCanvas.height = 64;
  const hctx = hazCanvas.getContext('2d')!;
  hctx.fillStyle = '#facc15';
  hctx.fillRect(0, 0, 256, 64);
  hctx.fillStyle = '#ef4444';
  for (let x = -64; x < 320; x += 48) {
    hctx.beginPath();
    hctx.moveTo(x, 0);
    hctx.lineTo(x + 24, 0);
    hctx.lineTo(x - 16, 64);
    hctx.lineTo(x - 40, 64);
    hctx.closePath();
    hctx.fill();
  }
  const hazardStripe = setupTex(hazCanvas, 2, 1, aniso);

  // 4. Boost arrow track pad
  const arrCanvas = document.createElement('canvas');
  arrCanvas.width = 256;
  arrCanvas.height = 256;
  const actx = arrCanvas.getContext('2d')!;
  actx.fillStyle = '#0ea5e9';
  actx.fillRect(0, 0, 256, 256);
  actx.strokeStyle = '#fef08a';
  actx.lineWidth = 22;
  actx.lineCap = 'round';
  actx.lineJoin = 'round';
  for (let y = 50; y <= 210; y += 80) {
    actx.beginPath();
    actx.moveTo(48, y + 36);
    actx.lineTo(128, y - 20);
    actx.lineTo(208, y + 36);
    actx.stroke();
  }
  const trackArrow = setupTex(arrCanvas, 1, 2, aniso);

  // 5. Aqua water slide stripes
  const wsCanvas = document.createElement('canvas');
  wsCanvas.width = 256;
  wsCanvas.height = 256;
  const wsctx = wsCanvas.getContext('2d')!;
  const grad = wsctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#0284c7');
  grad.addColorStop(0.25, '#22d3ee');
  grad.addColorStop(0.5, '#06b6d4');
  grad.addColorStop(0.75, '#67e8f9');
  grad.addColorStop(1, '#0284c7');
  wsctx.fillStyle = grad;
  wsctx.fillRect(0, 0, 256, 256);
  wsctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let y = 0; y < 256; y += 64) {
    wsctx.fillRect(0, y, 256, 14);
  }
  const waterSlide = setupTex(wsCanvas, 1, 10, aniso);

  // 6. Glowing Lava
  const lvCanvas = document.createElement('canvas');
  lvCanvas.width = 256;
  lvCanvas.height = 256;
  const lctx = lvCanvas.getContext('2d')!;
  lctx.fillStyle = '#dc2626';
  lctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 42; i++) {
    const x = (i * 73) % 256;
    const y = (i * 139) % 256;
    const r = 16 + (i % 5) * 8;
    const lg = lctx.createRadialGradient(x, y, 2, x, y, r);
    lg.addColorStop(0, '#fef08a');
    lg.addColorStop(0.5, '#f97316');
    lg.addColorStop(1, 'rgba(185,28,28,0)');
    lctx.fillStyle = lg;
    lctx.beginPath();
    lctx.arc(x, y, r, 0, Math.PI * 2);
    lctx.fill();
  }
  const lava = setupTex(lvCanvas, 6, 6, aniso);

  // 7. Ice sheen
  const icCanvas = document.createElement('canvas');
  icCanvas.width = 256;
  icCanvas.height = 256;
  const ictx = icCanvas.getContext('2d')!;
  ictx.fillStyle = '#bae6fd';
  ictx.fillRect(0, 0, 256, 256);
  ictx.fillStyle = 'rgba(255,255,255,0.45)';
  ictx.beginPath();
  ictx.moveTo(0, 80);
  ictx.lineTo(140, 0);
  ictx.lineTo(190, 0);
  ictx.lineTo(0, 130);
  ictx.closePath();
  ictx.fill();
  ictx.strokeStyle = 'rgba(125,211,252,0.7)';
  ictx.lineWidth = 4;
  ictx.strokeRect(4, 4, 248, 248);
  const ice = setupTex(icCanvas, 3, 6, aniso);

  // 8. City building facade windows for lobby backdrop
  const cwCanvas = document.createElement('canvas');
  cwCanvas.width = 256;
  cwCanvas.height = 512;
  const cwctx = cwCanvas.getContext('2d')!;
  cwctx.fillStyle = '#b77f85';
  cwctx.fillRect(0, 0, 256, 512);
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 4; col++) {
      cwctx.fillStyle = (row + col) % 3 === 0 ? '#ffd7a8' : '#7a638c';
      cwctx.fillRect(18 + col * 58, 20 + row * 48, 36, 30);
      cwctx.fillStyle = 'rgba(255,255,255,0.22)';
      cwctx.fillRect(18 + col * 58, 20 + row * 48, 12, 30);
    }
  }
  const cityWindow = setupTex(cwCanvas, 1, 1, aniso);

  // 9. JonBTC Cap Chicken Badge (exact match to image_55add116.png)
  const chCanvas = document.createElement('canvas');
  chCanvas.width = 128;
  chCanvas.height = 128;
  const chctx = chCanvas.getContext('2d')!;
  chctx.fillStyle = '#f8fafc';
  chctx.fillRect(0, 0, 128, 128);
  // Subtle crisp edge matching trucker cap white front patch
  chctx.strokeStyle = '#e5e7eb';
  chctx.lineWidth = 4;
  chctx.strokeRect(2, 2, 124, 124);
  // Clean white rounded chicken head peeking from bottom of patch
  chctx.fillStyle = '#f1f5f9';
  chctx.strokeStyle = '#1f2937';
  chctx.lineWidth = 3.5;
  chctx.beginPath();
  chctx.ellipse(68, 108, 28, 30, -0.08, Math.PI * 0.95, Math.PI * 2.05);
  chctx.closePath();
  chctx.fill();
  chctx.stroke();
  // Iconic bold crimson rooster comb sweeping up-left like image_55add116.png
  chctx.fillStyle = '#dc2626';
  chctx.strokeStyle = '#111827';
  chctx.lineWidth = 3.5;
  chctx.lineJoin = 'round';
  chctx.beginPath();
  chctx.moveTo(46, 94);
  chctx.quadraticCurveTo(22, 72, 34, 48);
  chctx.quadraticCurveTo(44, 34, 52, 46);
  chctx.quadraticCurveTo(42, 18, 32, 10);
  chctx.quadraticCurveTo(60, 12, 74, 34);
  chctx.quadraticCurveTo(86, 48, 80, 68);
  chctx.quadraticCurveTo(72, 82, 56, 86);
  chctx.closePath();
  chctx.fill();
  chctx.stroke();
  // Subtle red lower crest shade
  chctx.fillStyle = '#b91c1c';
  chctx.beginPath();
  chctx.moveTo(44, 92);
  chctx.quadraticCurveTo(40, 74, 58, 66);
  chctx.quadraticCurveTo(68, 68, 56, 86);
  chctx.closePath();
  chctx.fill();
  // Small curved beak feather highlight on bottom-right
  chctx.fillStyle = '#cbd5e1';
  chctx.beginPath();
  chctx.arc(76, 108, 10, 0, Math.PI * 2);
  chctx.fill();
  const chickenBadge = setupTex(chCanvas, 1, 1, aniso);

  // 10. Soft radial contact shadow
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const sctx = shCanvas.getContext('2d')!;
  const sg = sctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  sg.addColorStop(0, 'rgba(10,18,45,0.52)');
  sg.addColorStop(0.6, 'rgba(10,18,45,0.22)');
  sg.addColorStop(1, 'rgba(10,18,45,0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 128, 128);
  const contactShadow = setupTex(shCanvas, 1, 1, aniso);
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  // 11. Sushi bamboo mat / salmon slide
  const suCanvas = document.createElement('canvas');
  suCanvas.width = 256;
  suCanvas.height = 256;
  const suctx = suCanvas.getContext('2d')!;
  suctx.fillStyle = '#f97316';
  suctx.fillRect(0, 0, 256, 256);
  suctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 8; i++) {
    suctx.fillRect(0, i * 32, 256, 8);
  }
  const sushiMat = setupTex(suCanvas, 1, 8, aniso);

  // 12. Infected / BlockDash neon grid
  const txCanvas = document.createElement('canvas');
  txCanvas.width = 256;
  txCanvas.height = 256;
  const txctx = txCanvas.getContext('2d')!;
  txctx.fillStyle = '#1e1b4b';
  txctx.fillRect(0, 0, 256, 256);
  txctx.strokeStyle = '#a855f7';
  txctx.lineWidth = 6;
  txctx.strokeRect(3, 3, 250, 250);
  txctx.strokeStyle = 'rgba(56,189,248,0.45)';
  txctx.lineWidth = 3;
  txctx.beginPath();
  txctx.moveTo(128, 0);
  txctx.lineTo(128, 256);
  txctx.moveTo(0, 128);
  txctx.lineTo(256, 128);
  txctx.stroke();
  const toxicGrid = setupTex(txCanvas, 8, 8, aniso);

  // 13. Cracked breakable block texture for Block Dash waves
  const crCanvas = document.createElement('canvas');
  crCanvas.width = 256;
  crCanvas.height = 256;
  const crctx = crCanvas.getContext('2d')!;
  crctx.fillStyle = '#e9d5ff';
  crctx.fillRect(0, 0, 256, 256);
  // Subtle crystal facets
  crctx.fillStyle = 'rgba(255,255,255,0.22)';
  crctx.beginPath();
  crctx.moveTo(0, 0);
  crctx.lineTo(135, 0);
  crctx.lineTo(75, 118);
  crctx.lineTo(0, 88);
  crctx.closePath();
  crctx.fill();
  crctx.fillStyle = 'rgba(88,28,135,0.18)';
  crctx.beginPath();
  crctx.moveTo(256, 256);
  crctx.lineTo(120, 256);
  crctx.lineTo(180, 130);
  crctx.lineTo(256, 155);
  crctx.closePath();
  crctx.fill();
  // Crisp outer neon border
  crctx.strokeStyle = 'rgba(255,255,255,0.65)';
  crctx.lineWidth = 8;
  crctx.strokeRect(4, 4, 248, 248);
  // Jagged fracture lines
  const crackPaths: [number, number][][] = [
    [[24, 18], [76, 64], [116, 54], [154, 116], [220, 148]],
    [[116, 54], [142, 18]],
    [[154, 116], [122, 178], [78, 232]],
    [[122, 178], [186, 224], [234, 238]],
    [[76, 64], [42, 128], [18, 176]],
    [[42, 128], [98, 148]],
  ];
  crctx.lineCap = 'round';
  crctx.lineJoin = 'round';
  crctx.strokeStyle = 'rgba(46,16,101,0.85)';
  crctx.lineWidth = 7;
  for (const path of crackPaths) {
    crctx.beginPath();
    crctx.moveTo(path[0][0], path[0][1]);
    for (let i = 1; i < path.length; i++) {
      crctx.lineTo(path[i][0], path[i][1]);
    }
    crctx.stroke();
  }
  crctx.strokeStyle = 'rgba(255,255,255,0.55)';
  crctx.lineWidth = 2;
  for (const path of crackPaths) {
    crctx.beginPath();
    crctx.moveTo(path[0][0] + 2, path[0][1] + 2);
    for (let i = 1; i < path.length; i++) {
      crctx.lineTo(path[i][0] + 2, path[i][1] + 2);
    }
    crctx.stroke();
  }
  const crackedBlock = setupTex(crCanvas, 1, 1, aniso);

  // 14. Block Dash crisp neon navy grid (matching image_ddf640fd.png)
  const bdCanvas = document.createElement('canvas');
  bdCanvas.width = 256;
  bdCanvas.height = 256;
  const bdctx = bdCanvas.getContext('2d')!;
  bdctx.fillStyle = '#0f1642';
  bdctx.fillRect(0, 0, 256, 256);
  bdctx.fillStyle = '#172159';
  bdctx.fillRect(10, 10, 236, 236);
  bdctx.strokeStyle = '#6366f1';
  bdctx.lineWidth = 10;
  bdctx.strokeRect(4, 4, 248, 248);
  bdctx.strokeStyle = '#a855f7';
  bdctx.lineWidth = 4;
  bdctx.strokeRect(6, 6, 244, 244);
  const blockDashGrid = setupTex(bdCanvas, 10, 12, aniso);

  // 15. Golden-yellow tiled Block Dash wall cube grid (matching image_ddf640fd.png)
  const gwCanvas = document.createElement('canvas');
  gwCanvas.width = 256;
  gwCanvas.height = 256;
  const gwctx = gwCanvas.getContext('2d')!;
  gwctx.fillStyle = '#f59e0b';
  gwctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const gx = col * 128;
      const gy = row * 128;
      gwctx.fillStyle = '#facc15';
      gwctx.fillRect(gx + 6, gy + 6, 116, 116);
      gwctx.fillStyle = '#fef08a';
      gwctx.fillRect(gx + 10, gy + 10, 108, 18);
      gwctx.strokeStyle = '#b45309';
      gwctx.lineWidth = 6;
      gwctx.strokeRect(gx + 3, gy + 3, 122, 122);
    }
  }
  const goldCubeWall = setupTex(gwCanvas, 2, 1, aniso);

  // 16. Laser Tracer bolted light-steel plate grid (matching image_b69e4732.png)
  const lsCanvas = document.createElement('canvas');
  lsCanvas.width = 256;
  lsCanvas.height = 256;
  const lsctx = lsCanvas.getContext('2d')!;
  lsctx.fillStyle = '#94a3b8';
  lsctx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const px = c * 128;
      const py = r * 128;
      lsctx.fillStyle = (r + c) % 2 === 0 ? '#cbd5e1' : '#b8c4d4';
      lsctx.fillRect(px + 4, py + 4, 120, 120);
      lsctx.strokeStyle = '#64748b';
      lsctx.lineWidth = 4;
      lsctx.strokeRect(px + 2, py + 2, 124, 124);
      lsctx.fillStyle = '#475569';
      for (const [bx, by] of [[14, 14], [114, 14], [14, 114], [114, 114]]) {
        lsctx.beginPath();
        lsctx.arc(px + bx, py + by, 4, 0, Math.PI * 2);
        lsctx.fill();
      }
    }
  }
  const laserSteelFloor = setupTex(lsCanvas, 6, 6, aniso);

  // 17. Laser Tracer yellow-black hazard ring stripes
  const lhCanvas = document.createElement('canvas');
  lhCanvas.width = 256;
  lhCanvas.height = 64;
  const lhctx = lhCanvas.getContext('2d')!;
  lhctx.fillStyle = '#facc15';
  lhctx.fillRect(0, 0, 256, 64);
  lhctx.fillStyle = '#1e293b';
  for (let x = -64; x < 320; x += 48) {
    lhctx.beginPath();
    lhctx.moveTo(x, 0);
    lhctx.lineTo(x + 24, 0);
    lhctx.lineTo(x - 16, 64);
    lhctx.lineTo(x - 40, 64);
    lhctx.closePath();
    lhctx.fill();
  }
  const laserHazardRing = setupTex(lhCanvas, 12, 1, aniso);

  // 18. Lava Land dark blue basalt with glowing orange magma cracks (matching _FEC577D2...png)
  const lhxCanvas = document.createElement('canvas');
  lhxCanvas.width = 256;
  lhxCanvas.height = 256;
  const lhx = lhxCanvas.getContext('2d')!;
  lhx.fillStyle = '#3b4a8c';
  lhx.fillRect(0, 0, 256, 256);
  lhx.fillStyle = '#2d3a73';
  lhx.fillRect(16, 16, 224, 224);
  const magmaVeins: [number, number][][] = [
    [[128, 8], [128, 68], [72, 118], [18, 128]],
    [[128, 68], [186, 112], [244, 126]],
    [[72, 118], [88, 186], [54, 244]],
    [[186, 112], [166, 184], [206, 244]],
    [[88, 186], [166, 184]],
  ];
  lhx.lineCap = 'round';
  lhx.lineJoin = 'round';
  lhx.strokeStyle = '#ea580c';
  lhx.lineWidth = 10;
  for (const vein of magmaVeins) {
    lhx.beginPath();
    lhx.moveTo(vein[0][0], vein[0][1]);
    for (let i = 1; i < vein.length; i++) lhx.lineTo(vein[i][0], vein[i][1]);
    lhx.stroke();
  }
  lhx.strokeStyle = '#fde047';
  lhx.lineWidth = 3.5;
  for (const vein of magmaVeins) {
    lhx.beginPath();
    lhx.moveTo(vein[0][0], vein[0][1]);
    for (let i = 1; i < vein.length; i++) lhx.lineTo(vein[i][0], vein[i][1]);
    lhx.stroke();
  }
  const lavaHexTop = setupTex(lhxCanvas, 1, 1, aniso);

  // 19. Pink & white candy stripe for Humble Stumble & Icy Heights hammers
  const csCanvas = document.createElement('canvas');
  csCanvas.width = 256;
  csCanvas.height = 64;
  const csctx = csCanvas.getContext('2d')!;
  csctx.fillStyle = '#ffffff';
  csctx.fillRect(0, 0, 256, 64);
  csctx.fillStyle = '#ec4899';
  for (let x = -64; x < 320; x += 48) {
    csctx.beginPath();
    csctx.moveTo(x, 0);
    csctx.lineTo(x + 24, 0);
    csctx.lineTo(x - 16, 64);
    csctx.lineTo(x - 40, 64);
    csctx.closePath();
    csctx.fill();
  }
  const candyStripe = setupTex(csCanvas, 3, 1, aniso);

  // 20. Crisp white die face with black/red pips for thrown miniature 1cm die
  const dCanvas = document.createElement('canvas');
  dCanvas.width = 128;
  dCanvas.height = 128;
  const dctx = dCanvas.getContext('2d')!;
  dctx.fillStyle = '#ffffff';
  dctx.fillRect(0, 0, 128, 128);
  dctx.strokeStyle = '#0f172a';
  dctx.lineWidth = 8;
  dctx.strokeRect(4, 4, 120, 120);
  const pips: [number, number, string][] = [
    [34, 34, '#0f172a'],
    [94, 34, '#0f172a'],
    [64, 64, '#ef4444'],
    [34, 94, '#0f172a'],
    [94, 94, '#0f172a'],
  ];
  for (const [px, py, col] of pips) {
    dctx.fillStyle = col;
    dctx.beginPath();
    dctx.arc(px, py, 11, 0, Math.PI * 2);
    dctx.fill();
  }
  const diceFace = setupTex(dCanvas, 1, 1, aniso);

  // 21. Block Dash deep-navy floor with electric-blue inner & hot-pink/magenta neon outer grid
  const bdnCanvas = document.createElement('canvas');
  bdnCanvas.width = 256;
  bdnCanvas.height = 256;
  const bdn = bdnCanvas.getContext('2d')!;
  bdn.fillStyle = '#090f2e';
  bdn.fillRect(0, 0, 256, 256);
  const bdnTile = bdn.createLinearGradient(0, 0, 256, 256);
  bdnTile.addColorStop(0, '#121c52');
  bdnTile.addColorStop(1, '#0b1236');
  bdn.fillStyle = bdnTile;
  bdn.fillRect(14, 14, 228, 228);
  // Subtle inner electric blue glow ring
  bdn.strokeStyle = '#2563eb';
  bdn.lineWidth = 10;
  bdn.strokeRect(11, 11, 234, 234);
  bdn.strokeStyle = '#3b82f6';
  bdn.lineWidth = 3.5;
  bdn.strokeRect(14, 14, 228, 228);
  // Hot-pink / magenta glowing outer grid line
  bdn.strokeStyle = '#ec4899';
  bdn.lineWidth = 10;
  bdn.strokeRect(3, 3, 250, 250);
  bdn.strokeStyle = '#f9a8d4';
  bdn.lineWidth = 3;
  bdn.strokeRect(2, 2, 252, 252);
  const blockDashNeonGrid = setupTex(bdnCanvas, 10, 12, aniso);

  // 22. Glossy beveled cobalt-blue 2x2 cube wall (Classic Block Dash)
  const blwCanvas = document.createElement('canvas');
  blwCanvas.width = 256;
  blwCanvas.height = 256;
  const blw = blwCanvas.getContext('2d')!;
  blw.fillStyle = '#1d4ed8';
  blw.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const gx = col * 128;
      const gy = row * 128;
      const bg = blw.createLinearGradient(gx, gy, gx, gy + 128);
      bg.addColorStop(0, '#60a5fa');
      bg.addColorStop(0.22, '#3b82f6');
      bg.addColorStop(0.82, '#2563eb');
      bg.addColorStop(1, '#1d4ed8');
      blw.fillStyle = bg;
      blw.fillRect(gx + 5, gy + 5, 118, 118);
      blw.fillStyle = 'rgba(219,234,254,0.45)';
      blw.fillRect(gx + 9, gy + 9, 110, 16);
      blw.strokeStyle = '#1e3a8a';
      blw.lineWidth = 6;
      blw.strokeRect(gx + 3, gy + 3, 122, 122);
      blw.strokeStyle = 'rgba(147,197,253,0.45)';
      blw.lineWidth = 2.5;
      blw.strokeRect(gx + 9, gy + 9, 110, 110);
    }
  }
  const blueCubeWall = setupTex(blwCanvas, 2, 1, aniso);

  // 23. Glossy beveled lime-green 2x2 cube wall (Block Dash Respawn)
  const lgwCanvas = document.createElement('canvas');
  lgwCanvas.width = 256;
  lgwCanvas.height = 256;
  const lgw = lgwCanvas.getContext('2d')!;
  lgw.fillStyle = '#4d7c0f';
  lgw.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const gx = col * 128;
      const gy = row * 128;
      const gg = lgw.createLinearGradient(gx, gy, gx, gy + 128);
      gg.addColorStop(0, '#bef264');
      gg.addColorStop(0.24, '#84cc16');
      gg.addColorStop(0.82, '#65a30d');
      gg.addColorStop(1, '#4d7c0f');
      lgw.fillStyle = gg;
      lgw.fillRect(gx + 5, gy + 5, 118, 118);
      lgw.fillStyle = 'rgba(236,252,203,0.45)';
      lgw.fillRect(gx + 9, gy + 9, 110, 16);
      lgw.strokeStyle = '#365314';
      lgw.lineWidth = 6;
      lgw.strokeRect(gx + 3, gy + 3, 122, 122);
      lgw.strokeStyle = 'rgba(217,249,157,0.45)';
      lgw.lineWidth = 2.5;
      lgw.strokeRect(gx + 9, gy + 9, 110, 110);
    }
  }
  const limeCubeWall = setupTex(lgwCanvas, 2, 1, aniso);

  // 24. Cobalt-blue cracked breakable block (Classic Block Dash)
  const bcrCanvas = document.createElement('canvas');
  bcrCanvas.width = 256;
  bcrCanvas.height = 256;
  const bcr = bcrCanvas.getContext('2d')!;
  const bcg = bcr.createLinearGradient(0, 0, 0, 256);
  bcg.addColorStop(0, '#60a5fa');
  bcg.addColorStop(0.5, '#3b82f6');
  bcg.addColorStop(1, '#1d4ed8');
  bcr.fillStyle = bcg;
  bcr.fillRect(0, 0, 256, 256);
  bcr.strokeStyle = '#1e3a8a';
  bcr.lineWidth = 8;
  bcr.strokeRect(4, 4, 248, 248);
  bcr.strokeStyle = 'rgba(191,219,254,0.5)';
  bcr.lineWidth = 3;
  bcr.beginPath();
  bcr.moveTo(128, 0);
  bcr.lineTo(128, 256);
  bcr.moveTo(0, 128);
  bcr.lineTo(256, 128);
  bcr.stroke();
  const blueCracks: [number, number][][] = [
    [[20, 24], [78, 72], [128, 56], [176, 124], [234, 152]],
    [[128, 56], [156, 16]],
    [[176, 124], [132, 190], [82, 238]],
    [[78, 72], [38, 138], [16, 194]],
    [[132, 190], [202, 224], [240, 242]],
  ];
  bcr.lineCap = 'round';
  bcr.lineJoin = 'round';
  bcr.strokeStyle = '#0b1736';
  bcr.lineWidth = 7.5;
  for (const path of blueCracks) {
    bcr.beginPath();
    bcr.moveTo(path[0][0], path[0][1]);
    for (let i = 1; i < path.length; i++) bcr.lineTo(path[i][0], path[i][1]);
    bcr.stroke();
  }
  bcr.strokeStyle = 'rgba(191,219,254,0.55)';
  bcr.lineWidth = 2;
  for (const path of blueCracks) {
    bcr.beginPath();
    bcr.moveTo(path[0][0] + 2, path[0][1] + 2);
    for (let i = 1; i < path.length; i++) bcr.lineTo(path[i][0] + 2, path[i][1] + 2);
    bcr.stroke();
  }
  const blueCrackedBlock = setupTex(bcrCanvas, 1, 1, aniso);

  // 25. Synthwave magenta city skyline backdrop (Block Dash Respawn)
  const swCanvas = document.createElement('canvas');
  swCanvas.width = 1024;
  swCanvas.height = 512;
  const sw = swCanvas.getContext('2d')!;
  const swSky = sw.createLinearGradient(0, 0, 0, 512);
  swSky.addColorStop(0, '#140529');
  swSky.addColorStop(0.28, '#3b0764');
  swSky.addColorStop(0.55, '#a21caf');
  swSky.addColorStop(0.75, '#e879f9');
  swSky.addColorStop(1, '#1e0a3c');
  sw.fillStyle = swSky;
  sw.fillRect(0, 0, 1024, 512);
  // Subtle horizontal synthwave sunset stripes
  sw.fillStyle = 'rgba(255,255,255,0.12)';
  for (let y = 70; y < 340; y += 22) {
    const h = Math.max(2, 10 - (y - 70) / 30);
    sw.fillRect(0, y, 1024, h);
  }
  sw.fillStyle = 'rgba(244,114,182,0.22)';
  for (let y = 180; y < 380; y += 16) {
    sw.fillRect(0, y, 1024, 5);
  }
  // Distant stars
  sw.fillStyle = 'rgba(255,255,255,0.65)';
  for (let i = 0; i < 65; i++) {
    const sx = (i * 173 + 29) % 1024;
    const sy = (i * 61 + 11) % 180;
    sw.beginPath();
    sw.arc(sx, sy, (i % 3 === 0 ? 2.2 : 1.3), 0, Math.PI * 2);
    sw.fill();
  }
  // Skyscraper silhouettes framing left/right & horizon
  const buildingHeights = [
    190, 260, 140, 320, 210, 170, 290, 240, 160, 340, 270, 150, 230, 310, 180, 250,
    200, 290, 160, 240, 330, 210, 175, 280,
  ];
  const bw = 1024 / buildingHeights.length;
  for (let i = 0; i < buildingHeights.length; i++) {
    const bh = buildingHeights[i];
    const bx = i * bw;
    const by = 512 - bh;
    const bGrad = sw.createLinearGradient(0, by, 0, 512);
    bGrad.addColorStop(0, '#1e0b36');
    bGrad.addColorStop(1, '#090314');
    sw.fillStyle = bGrad;
    sw.fillRect(bx, by, bw - 3, bh);
    // Magenta rim glow
    sw.fillStyle = 'rgba(232,121,249,0.5)';
    sw.fillRect(bx, by, 3, bh);
    sw.fillRect(bx, by, bw - 3, 3);
    // Pointed spire on tall towers
    if (bh > 285) {
      sw.fillStyle = '#1e0b36';
      sw.beginPath();
      sw.moveTo(bx + bw * 0.25, by);
      sw.lineTo(bx + bw * 0.5, by - 48);
      sw.lineTo(bx + bw * 0.72, by);
      sw.closePath();
      sw.fill();
    }
    // Tiny lit windows
    sw.fillStyle = 'rgba(250,204,255,0.28)';
    for (let wy = by + 18; wy < 470; wy += 22) {
      if ((i + wy) % 3 === 0) sw.fillRect(bx + 8, wy, bw - 22, 6);
    }
  }
  const synthwaveSkyline = setupTex(swCanvas, 2, 1, aniso);

  // 26. Dark starry magenta-ring arena backdrop (Classic Block Dash)
  const arCanvas = document.createElement('canvas');
  arCanvas.width = 1024;
  arCanvas.height = 512;
  const ar = arCanvas.getContext('2d')!;
  const arBg = ar.createLinearGradient(0, 0, 0, 512);
  arBg.addColorStop(0, '#0a0318');
  arBg.addColorStop(0.5, '#2b0947');
  arBg.addColorStop(1, '#0f0524');
  ar.fillStyle = arBg;
  ar.fillRect(0, 0, 1024, 512);
  // Subtle curved glowing magenta arena rib lines
  for (let i = 0; i < 10; i++) {
    const ry = 80 + i * 38;
    ar.strokeStyle = i % 2 === 0 ? 'rgba(236,72,153,0.42)' : 'rgba(192,132,252,0.25)';
    ar.lineWidth = i % 2 === 0 ? 8 : 4;
    ar.beginPath();
    ar.moveTo(0, ry + 26);
    ar.quadraticCurveTo(512, ry - 40, 1024, ry + 26);
    ar.stroke();
  }
  // Twinkling stars
  ar.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 110; i++) {
    const sx = (i * 197 + 41) % 1024;
    const sy = (i * 83 + 17) % 512;
    ar.beginPath();
    ar.arc(sx, sy, i % 4 === 0 ? 2.4 : 1.3, 0, Math.PI * 2);
    ar.fill();
  }
  const arenaRingsSky = setupTex(arCanvas, 2, 1, aniso);

  // 27. Sparkling sky-blue water with turquoise caustics (Super Slide)
  const wcCanvas = document.createElement('canvas');
  wcCanvas.width = 512;
  wcCanvas.height = 512;
  const wc = wcCanvas.getContext('2d')!;
  wc.fillStyle = '#0ea5e9';
  wc.fillRect(0, 0, 512, 512);
  wc.fillStyle = '#0284c7';
  for (let i = 0; i < 24; i++) {
    const cx = (i * 113 + 31) % 512;
    const cy = (i * 157 + 47) % 512;
    wc.beginPath();
    wc.ellipse(cx, cy, 48 + (i % 3) * 14, 24 + (i % 2) * 8, (i * 0.4) % Math.PI, 0, Math.PI * 2);
    wc.fill();
  }
  wc.strokeStyle = 'rgba(186,230,253,0.68)';
  wc.lineWidth = 8;
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 6; col++) {
      const x = col * 88 + (row % 2) * 44;
      const y = row * 88;
      wc.beginPath();
      wc.ellipse(x, y, 46, 30, 0.35, 0, Math.PI * 2);
      wc.stroke();
    }
  }
  wc.strokeStyle = 'rgba(255,255,255,0.42)';
  wc.lineWidth = 3;
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 6; col++) {
      const x = col * 88 + (row % 2) * 44;
      const y = row * 88;
      wc.beginPath();
      wc.ellipse(x, y, 46, 30, 0.35, 0, Math.PI * 2);
      wc.stroke();
    }
  }
  const waterCaustics = setupTex(wcCanvas, 12, 12, aniso);

  // 28. Round purple/pink logo emblem badge for Super Slide green pillars
  const slCanvas = document.createElement('canvas');
  slCanvas.width = 256;
  slCanvas.height = 256;
  const sl = slCanvas.getContext('2d')!;
  sl.clearRect(0, 0, 256, 256);
  const slGrad = sl.createRadialGradient(128, 96, 18, 128, 128, 122);
  slGrad.addColorStop(0, '#f472b6');
  slGrad.addColorStop(0.55, '#d946ef');
  slGrad.addColorStop(1, '#7e22ce');
  sl.fillStyle = slGrad;
  sl.beginPath();
  sl.arc(128, 128, 118, 0, Math.PI * 2);
  sl.fill();
  sl.strokeStyle = '#fef08a';
  sl.lineWidth = 10;
  sl.stroke();
  sl.textAlign = 'center';
  sl.textBaseline = 'middle';
  sl.font = '900 44px "Lilita One", "Arial Black", sans-serif';
  sl.lineWidth = 10;
  sl.strokeStyle = '#1e1b4b';
  sl.strokeText('STUMBLE', 128, 106);
  sl.fillStyle = '#ffffff';
  sl.fillText('STUMBLE', 128, 106);
  sl.font = '900 50px "Lilita One", "Arial Black", sans-serif';
  sl.strokeText('JONBTC', 128, 158);
  sl.fillStyle = '#fde047';
  sl.fillText('JONBTC', 128, 158);
  const slideLogoBadge = setupTex(slCanvas, 1, 1, aniso);
  slideLogoBadge.wrapS = THREE.ClampToEdgeWrapping;
  slideLogoBadge.wrapT = THREE.ClampToEdgeWrapping;

  // 29. Bright golden-yellow starting deck texture with soft spots (Super Slide)
  const ypCanvas = document.createElement('canvas');
  ypCanvas.width = 256;
  ypCanvas.height = 256;
  const yp = ypCanvas.getContext('2d')!;
  yp.fillStyle = '#facc15';
  yp.fillRect(0, 0, 256, 256);
  yp.fillStyle = 'rgba(234,179,8,0.42)';
  for (const [cx, cy, r] of [
    [52, 60, 26], [184, 52, 20], [116, 134, 30], [44, 198, 22], [204, 186, 28], [136, 224, 18],
  ]) {
    yp.beginPath();
    yp.arc(cx, cy, r, 0, Math.PI * 2);
    yp.fill();
  }
  const yellowPadSpots = setupTex(ypCanvas, 2, 2, aniso);

  return {
    woodPlank,
    checker,
    hazardStripe,
    trackArrow,
    waterSlide,
    lava,
    ice,
    cityWindow,
    chickenBadge,
    contactShadow,
    sushiMat,
    toxicGrid,
    crackedBlock,
    blockDashGrid,
    goldCubeWall,
    laserSteelFloor,
    laserHazardRing,
    lavaHexTop,
    candyStripe,
    diceFace,
    blockDashNeonGrid,
    blueCubeWall,
    limeCubeWall,
    blueCrackedBlock,
    synthwaveSkyline,
    arenaRingsSky,
    waterCaustics,
    slideLogoBadge,
    yellowPadSpots,
    dispose: () => {
      woodPlank.dispose();
      checker.dispose();
      hazardStripe.dispose();
      trackArrow.dispose();
      waterSlide.dispose();
      lava.dispose();
      ice.dispose();
      cityWindow.dispose();
      chickenBadge.dispose();
      contactShadow.dispose();
      sushiMat.dispose();
      toxicGrid.dispose();
      crackedBlock.dispose();
      blockDashGrid.dispose();
      goldCubeWall.dispose();
      laserSteelFloor.dispose();
      laserHazardRing.dispose();
      lavaHexTop.dispose();
      candyStripe.dispose();
      diceFace.dispose();
      blockDashNeonGrid.dispose();
      blueCubeWall.dispose();
      limeCubeWall.dispose();
      blueCrackedBlock.dispose();
      synthwaveSkyline.dispose();
      arenaRingsSky.dispose();
      waterCaustics.dispose();
      slideLogoBadge.dispose();
      yellowPadSpots.dispose();
    },
  };
}
