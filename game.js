const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const overlay = document.getElementById("startOverlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayScore = document.getElementById("overlayScore");
const startButton = document.getElementById("startButton");
const usScoreEl = document.getElementById("usScore");
const israelScoreEl = document.getElementById("israelScore");

const assetPaths = {
  player: "./assets/player.png",
  obstacleUs: "./assets/obstacle-us-cut.png",
  obstacleMixed: "./assets/obstacle-mixed.png",
  background: "./assets/arena-bg.png",
};

const images = {};
const state = {
  mode: "title",
  ready: false,
  width: 0,
  height: 0,
  dpr: 1,
  groundY: 0,
  time: 0,
  elapsed: 0,
  speed: 380,
  nextObstacle: 0,
  nextCollectible: 0,
  obstacleGap: 0,
  collectibleGap: 0,
  obstacles: [],
  collectibles: [],
  usScore: 0,
  israelScore: 0,
  death: {
    timer: 0,
    duration: 1.45,
    startX: 0,
    startY: 0,
  },
  player: {
    x: 92,
    y: 0,
    w: 150,
    h: 145,
    vy: 0,
    onGround: true,
  },
};

const masks = {};

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function createMask(img) {
  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = img.naturalWidth || img.width;
  maskCanvas.height = img.naturalHeight || img.height;
  const maskCtx = maskCanvas.getContext("2d", { willReadFrequently: true });
  maskCtx.drawImage(img, 0, 0);
  return {
    width: maskCanvas.width,
    height: maskCanvas.height,
    data: maskCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height).data,
  };
}

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function syncScores() {
  usScoreEl.textContent = String(state.usScore);
  israelScoreEl.textContent = String(state.israelScore);
}

function showTitleScreen({ reset = false } = {}) {
  state.mode = "title";
  state.death.timer = 0;
  state.obstacles = [];
  state.collectibles = [];
  if (reset && state.ready) resetRound();
  overlayTitle.textContent = "마주의 성조기 훔치기";
  overlayScore.hidden = true;
  overlayScore.textContent = "";
  startButton.textContent = "클릭하여 시작하기";
  overlay.classList.remove("hidden", "game-over");
}

function resize() {
  state.dpr = Math.min(window.devicePixelRatio || 1, 2);
  state.width = Math.max(360, window.innerWidth);
  state.height = Math.max(360, window.innerHeight);
  canvas.width = Math.floor(state.width * state.dpr);
  canvas.height = Math.floor(state.height * state.dpr);
  canvas.style.width = `${state.width}px`;
  canvas.style.height = `${state.height}px`;
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

  state.groundY = Math.round(state.height * 0.78);
  const playerH = Math.max(120, Math.min(188, state.height * 0.31));
  state.player.h = playerH;
  state.player.w = playerH * 1.03;
  state.player.x = Math.max(48, Math.min(110, state.width * 0.12));
  if (state.player.onGround) {
    state.player.y = state.groundY - state.player.h;
  }
}

function resetRound() {
  state.elapsed = 0;
  state.speed = 380;
  state.obstacles = [];
  state.collectibles = [];
  state.nextObstacle = 0.95;
  state.nextCollectible = 1.2;
  state.obstacleGap = 0;
  state.collectibleGap = 0;
  state.usScore = 0;
  state.israelScore = 0;
  state.death.timer = 0;
  state.player.vy = 0;
  state.player.onGround = true;
  state.player.y = state.groundY - state.player.h;
  syncScores();
}

function startGame() {
  if (!state.ready) return;
  resetRound();
  state.mode = "running";
  overlayTitle.textContent = "마주의 성조기 훔치기";
  overlayScore.hidden = true;
  overlayScore.textContent = "";
  startButton.textContent = "클릭하여 시작하기";
  overlay.classList.remove("game-over");
  overlay.classList.add("hidden");
}

function returnToTitle() {
  showTitleScreen({ reset: true });
}

function startDeath() {
  state.mode = "dying";
  state.death.timer = 0;
  state.death.startX = state.player.x;
  state.death.startY = state.player.y;
  state.player.vy = 0;
  state.player.onGround = false;
}

function showGameOver() {
  state.mode = "gameover";
  state.obstacles = [];
  state.collectibles = [];
  overlayTitle.textContent = "앗! 유튜버들에게 잡혀 박제당했다";
  overlayScore.textContent = `스코어  성조기 ${state.usScore}  |  이스라엘 국기 ${state.israelScore}`;
  overlayScore.hidden = false;
  startButton.textContent = "다시 시작하기";
  overlay.classList.add("game-over");
  overlay.classList.remove("hidden");
}

function jump() {
  const p = state.player;
  if (state.mode !== "running" || !p.onGround) return;
  p.vy = -950;
  p.onGround = false;
}

function handleAction(event) {
  if (event.type === "keydown" && !["Space", "ArrowUp", "KeyW"].includes(event.code)) {
    return;
  }
  event.preventDefault();
  if (state.mode === "title" || state.mode === "gameover") {
    startGame();
  } else if (state.mode === "running") {
    jump();
  }
}

function spawnObstacle() {
  const isLarge = Math.random() > 0.55;
  const img = isLarge ? images.obstacleMixed : images.obstacleUs;
  const smallH = Math.max(58, Math.min(92, state.height * 0.13));
  const largeH = Math.max(92, Math.min(138, state.height * 0.19));
  const h = isLarge ? largeH : smallH;
  const w = h * (img.width / img.height);
  state.obstacles.push({
    img,
    kind: isLarge ? "large" : "small",
    mask: isLarge ? masks.obstacleMixed : masks.obstacleUs,
    x: state.width + 40,
    y: state.groundY - h + (isLarge ? 6 : 4),
    w,
    h,
    sway: rand(0, Math.PI * 2),
  });
  state.nextObstacle = rand(1.1, 1.85);
}

function spawnCollectible() {
  const type = Math.random() > 0.5 ? "us" : "israel";
  const w = Math.max(42, Math.min(62, state.width * 0.055));
  const h = w * 0.62;
  state.collectibles.push({
    type,
    x: state.width + 30,
    y: state.groundY - rand(178, Math.min(285, state.height * 0.43)),
    w,
    h,
    bob: rand(0, Math.PI * 2),
    collected: false,
  });
  state.nextCollectible = rand(0.9, 1.55);
}

function rectsTouch(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function maskOpaque(sprite, x, y) {
  const mask = sprite.mask;
  if (!mask) return true;
  const srcX = Math.floor(((x - sprite.x) / sprite.w) * mask.width);
  const srcY = Math.floor(((y - sprite.y) / sprite.h) * mask.height);
  if (srcX < 0 || srcX >= mask.width || srcY < 0 || srcY >= mask.height) return false;
  return mask.data[(srcY * mask.width + srcX) * 4 + 3] > 40;
}

function spritesTouch(a, b) {
  const left = Math.max(a.x, b.x);
  const right = Math.min(a.x + a.w, b.x + b.w);
  const top = Math.max(a.y, b.y);
  const bottom = Math.min(a.y + a.h, b.y + b.h);
  if (right <= left || bottom <= top) return false;

  const step = Math.max(3, Math.min(6, Math.floor(Math.min(right - left, bottom - top) / 7) || 3));
  for (let y = top + step * 0.5; y < bottom; y += step) {
    for (let x = left + step * 0.5; x < right; x += step) {
      if (maskOpaque(a, x, y) && maskOpaque(b, x, y)) return true;
    }
  }

  const centerX = (left + right) * 0.5;
  const centerY = (top + bottom) * 0.5;
  return maskOpaque(a, centerX, centerY) && maskOpaque(b, centerX, centerY);
}

function playerSpriteBox() {
  const p = state.player;
  const walk = p.onGround ? Math.sin(state.time * 18) : 0;
  const bob = p.onGround ? Math.abs(walk) * 4 : 0;
  return {
    x: p.x,
    y: p.y + bob,
    w: p.w,
    h: p.h,
    mask: masks.player,
  };
}

function obstacleSpriteBox(obstacle) {
  return {
    x: obstacle.x,
    y: obstacle.y,
    w: obstacle.w,
    h: obstacle.h,
    mask: obstacle.mask,
  };
}

function playerHitBox() {
  const p = state.player;
  return {
    x: p.x + p.w * 0.34,
    y: p.y + p.h * 0.25,
    w: p.w * 0.42,
    h: p.h * 0.68,
  };
}

function obstacleHitBox(obstacle) {
  const insetX = obstacle.kind === "small" ? 0.2 : 0.18;
  return {
    x: obstacle.x + obstacle.w * insetX,
    y: obstacle.y + obstacle.h * 0.08,
    w: obstacle.w * (1 - insetX * 2),
    h: obstacle.h * 0.87,
  };
}

function collectibleHitBox(item) {
  return {
    x: item.x + item.w * 0.05,
    y: item.y + item.h * 0.08,
    w: item.w * 0.9,
    h: item.h * 0.84,
  };
}

function update(dt) {
  state.time += dt;

  if (state.mode === "dying") {
    state.death.timer += dt;
    const t = Math.min(state.death.timer / state.death.duration, 1);
    const wobbleT = Math.min(t / 0.42, 1);
    const fallT = Math.max(0, (t - 0.34) / 0.66);
    state.player.x = state.death.startX + Math.sin(state.death.timer * 34) * (1 - wobbleT) * 13;
    state.player.y =
      state.death.startY -
      Math.sin(wobbleT * Math.PI) * 44 +
      fallT * fallT * (state.height * 0.78);
    if (t >= 1) showGameOver();
    return;
  }

  if (state.mode !== "running") return;

  state.elapsed += dt;
  state.speed = Math.min(650, 370 + state.elapsed * 13);

  const p = state.player;
  p.vy += 2450 * dt;
  p.y += p.vy * dt;
  const floor = state.groundY - p.h;
  if (p.y >= floor) {
    p.y = floor;
    p.vy = 0;
    p.onGround = true;
  }

  state.obstacleGap += dt;
  state.collectibleGap += dt;
  if (state.obstacleGap >= state.nextObstacle) {
    state.obstacleGap = 0;
    spawnObstacle();
  }
  if (state.collectibleGap >= state.nextCollectible) {
    state.collectibleGap = 0;
    spawnCollectible();
  }

  for (const obstacle of state.obstacles) {
    obstacle.x -= state.speed * dt;
  }
  for (const item of state.collectibles) {
    item.x -= state.speed * dt;
  }

  state.obstacles = state.obstacles.filter((obstacle) => obstacle.x + obstacle.w > -80);
  state.collectibles = state.collectibles.filter((item) => item.x + item.w > -80 && !item.collected);

  const playerBox = playerSpriteBox();
  for (const obstacle of state.obstacles) {
    if (spritesTouch(playerBox, obstacleSpriteBox(obstacle))) {
      startDeath();
      return;
    }
  }

  const playerCollectBox = playerHitBox();
  for (const item of state.collectibles) {
    if (rectsTouch(playerCollectBox, collectibleHitBox(item))) {
      item.collected = true;
      if (item.type === "us") state.usScore += 1;
      if (item.type === "israel") state.israelScore += 1;
      syncScores();
    }
  }
}

function drawBackground() {
  ctx.fillStyle = "#cfd4d4";
  ctx.fillRect(0, 0, state.width, state.height);

  if (images.background) {
    const img = images.background;
    const scale = Math.max(state.width / img.width, state.height / img.height);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const drawX = (state.width - drawW) * 0.5;
    const drawY = (state.height - drawH) * 0.5;
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
  }

  ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
  ctx.fillRect(0, 0, state.width, state.height);

  const floorTop = state.groundY + 20;
  const concrete = ctx.createLinearGradient(0, floorTop, 0, state.height);
  concrete.addColorStop(0, "#c8c6bf");
  concrete.addColorStop(1, "#989992");
  ctx.fillStyle = concrete;
  ctx.fillRect(0, floorTop, state.width, state.height - floorTop);

  ctx.strokeStyle = "rgba(28, 30, 34, 0.5)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, floorTop);
  ctx.lineTo(state.width, floorTop);
  ctx.stroke();

  const scroll = (state.time * state.speed * 0.42) % 96;
  ctx.strokeStyle = "rgba(70, 72, 74, 0.28)";
  ctx.lineWidth = 2;
  for (let x = -scroll; x < state.width + 96; x += 96) {
    ctx.beginPath();
    ctx.moveTo(x, floorTop + 4);
    ctx.lineTo(x - 22, state.height);
    ctx.stroke();
  }
  for (let y = floorTop + 38; y < state.height; y += 46) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(state.width, y + Math.sin(y * 0.05) * 5);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
  for (let x = 14 - (scroll % 42); x < state.width; x += 42) {
    const span = Math.max(36, state.height - floorTop - 20);
    const seed = ((Math.floor(x + 4096) * 17) % span + span) % span;
    const y = floorTop + 14 + seed;
    ctx.fillRect(x, y, 3, 2);
  }

  ctx.strokeStyle = "rgba(34, 35, 38, 0.2)";
  ctx.lineWidth = 2;
  for (let x = 26 - (scroll % 130); x < state.width; x += 130) {
    const span = Math.max(42, state.height - floorTop - 36);
    const seed = ((Math.floor(x + 4096) * 9) % span + span) % span;
    const y = floorTop + 22 + seed;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 18, y + 4);
    ctx.lineTo(x + 35, y - 2);
    ctx.stroke();
  }

  ctx.strokeStyle = "#172132";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, state.groundY + 20);
  ctx.lineTo(state.width, state.groundY + 20);
  ctx.stroke();
}

function drawPlayer() {
  const p = state.player;
  const walk = p.onGround ? Math.sin(state.time * 18) : 0;
  const bob = p.onGround ? Math.abs(walk) * 4 : 0;
  const roughLean = p.onGround ? walk * 0.045 : -0.08;
  const dying = state.mode === "dying";
  const deathT = dying ? Math.min(state.death.timer / state.death.duration, 1) : 0;
  const deathWobble = dying ? Math.sin(state.death.timer * 28) * (1 - Math.min(deathT / 0.55, 1)) : 0;
  const deathScale = dying ? 1.22 + deathWobble * 0.12 : 1;
  const deathRotate = dying ? deathWobble * 0.75 + deathT * 0.95 : roughLean;

  ctx.save();
  ctx.globalAlpha = dying ? Math.max(0, 0.24 * (1 - deathT * 0.8)) : 0.24;
  ctx.fillStyle = "#172132";
  ctx.beginPath();
  ctx.ellipse(p.x + p.w * 0.53, state.groundY + 21, p.w * 0.32, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(p.x + p.w * 0.5, p.y + p.h * 0.55 + bob);
  ctx.rotate(deathRotate);
  ctx.scale(deathScale * (1 + walk * 0.018), deathScale * (1 - walk * 0.014));
  ctx.drawImage(images.player, -p.w * 0.5, -p.h * 0.55, p.w, p.h);
  ctx.restore();
}

function drawObstacle(obstacle) {
  const sway = Math.sin(state.time * 6 + obstacle.sway) * 0.025;
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = "#172132";
  ctx.beginPath();
  ctx.ellipse(
    obstacle.x + obstacle.w * 0.5,
    state.groundY + 22,
    obstacle.w * 0.38,
    6,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(obstacle.x + obstacle.w * 0.5, obstacle.y + obstacle.h * 0.55);
  ctx.rotate(sway);
  ctx.drawImage(obstacle.img, -obstacle.w * 0.5, -obstacle.h * 0.55, obstacle.w, obstacle.h);
  ctx.restore();
}

function drawUsFlag(x, y, w, h) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  const stripeH = h / 7;
  ctx.fillStyle = "#db2132";
  for (let i = 0; i < 7; i += 2) {
    ctx.fillRect(0, i * stripeH, w, stripeH);
  }
  ctx.fillStyle = "#244889";
  ctx.fillRect(0, 0, w * 0.44, h * 0.55);
  ctx.fillStyle = "#ffffff";
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      ctx.beginPath();
      ctx.arc(w * 0.08 + col * w * 0.075, h * 0.09 + row * h * 0.105, Math.max(1, w * 0.015), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawIsraelFlag(x, y, w, h) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#1765d4";
  ctx.fillRect(0, h * 0.12, w, h * 0.13);
  ctx.fillRect(0, h * 0.75, w, h * 0.13);
  ctx.strokeStyle = "#1765d4";
  ctx.lineWidth = Math.max(2, w * 0.045);
  ctx.lineJoin = "round";
  const cx = w * 0.5;
  const cy = h * 0.5;
  const r = h * 0.19;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx - r * 0.95, cy + r * 0.55);
  ctx.lineTo(cx + r * 0.95, cy + r * 0.55);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy + r);
  ctx.lineTo(cx - r * 0.95, cy - r * 0.55);
  ctx.lineTo(cx + r * 0.95, cy - r * 0.55);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawCollectible(item) {
  const bob = Math.sin(state.time * 8 + item.bob) * 6;
  const angle = Math.sin(state.time * 5 + item.bob) * 0.08;
  ctx.save();
  ctx.translate(item.x + item.w * 0.5, item.y + item.h * 0.5 + bob);
  ctx.rotate(angle);
  ctx.fillStyle = "rgba(23, 31, 49, 0.18)";
  ctx.fillRect(-item.w * 0.46 + 3, -item.h * 0.45 + 4, item.w * 0.92, item.h * 0.9);
  ctx.strokeStyle = "#172132";
  ctx.lineWidth = 2;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-item.w * 0.5, -item.h * 0.5, item.w, item.h);
  if (item.type === "us") {
    drawUsFlag(-item.w * 0.5, -item.h * 0.5, item.w, item.h);
  } else {
    drawIsraelFlag(-item.w * 0.5, -item.h * 0.5, item.w, item.h);
  }
  ctx.strokeRect(-item.w * 0.5, -item.h * 0.5, item.w, item.h);
  ctx.restore();
}

function drawTitleScene() {
  const previewW = Math.max(138, Math.min(260, state.width * 0.22));
  const previewH = previewW / 1.03;
  const x = Math.max(28, state.width * 0.12);
  const y = state.groundY - previewH + Math.sin(state.time * 4) * 4;
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.drawImage(images.player, x, y, previewW, previewH);
  ctx.restore();
}

function draw() {
  drawBackground();
  for (const item of state.collectibles) drawCollectible(item);
  for (const obstacle of state.obstacles) drawObstacle(obstacle);
  if (state.ready) {
    if (state.mode === "title") {
      drawTitleScene();
    } else {
      drawPlayer();
    }
  }
}

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min((now - lastFrame) / 1000, 0.033);
  lastFrame = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener("resize", resize);
window.addEventListener("pointerdown", handleAction, { passive: false });
window.addEventListener("keydown", handleAction);
window.addEventListener("pageshow", (event) => {
  if (event.persisted && state.mode === "gameover") {
    showTitleScreen({ reset: true });
  }
});

showTitleScreen();
resize();
Promise.all(Object.entries(assetPaths).map(([key, src]) => loadImage(src).then((img) => [key, img])))
  .then((loaded) => {
    for (const [key, img] of loaded) images[key] = img;
    masks.player = createMask(images.player);
    masks.obstacleUs = createMask(images.obstacleUs);
    masks.obstacleMixed = createMask(images.obstacleMixed);
    state.ready = true;
    resetRound();
  })
  .catch(() => {
    startButton.textContent = "이미지 로딩 실패";
  })
  .finally(() => {
    requestAnimationFrame(frame);
  });
