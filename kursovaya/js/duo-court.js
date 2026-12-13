"use strict";

(() => {
  const { C } = Volley.duoModel;
  const poses = {
    ready: ["ready", 105],
    run1: ["run_1", 106],
    run2: ["run_2", 112],
    run3: ["run_3", 106],
    jump: ["run_2", 112],
    charge: ["jump_prepare", 109],
    hit: ["spike", 112],
    strongHit: ["spike", 121],
    receive: ["receive", 91],
    land: ["receive", 93],
    celebrate: ["celebrate", 114],
    lost: ["receive", 87],
  };

  function load(src) {
    const image = new Image();
    image.src = src;
    return image;
  }

  let background;
  let ball;
  const sprites = {};

  function prepare() {
    if (background) return;
    background = load("images/location_duo.png");
    ball = load("images/ball.png");
    for (const color of ["red", "blue"]) {
      sprites[color] = {};
      for (const [name] of Object.values(poses)) {
        sprites[color][name] ??= load(`images/${color}/${color}_${name}.png`);
      }
    }
  }

  function pose(p) {
    if (p.resultPose) return p.resultPose;
    if (p.hitTime > 0) return p.hitPower >= 0.73 ? "strongHit" : "hit";
    if (p.charge !== null) return "charge";
    if (p.y < C.floor) return "jump";
    if (p.receiving) return "receive";
    if (p.landing > 0) return "land";
    return p.moving ? `run${1 + Math.floor(p.runDistance / 28) % 3}` : "ready";
  }

  function athlete(ctx, p) {
    const [name, height] = poses[pose(p)];
    const drawY = p.y - 15;
    const image = sprites[p.color][name];
    if (image.naturalWidth) {
      const width = height * image.naturalWidth / image.naturalHeight;
      ctx.save();
      ctx.translate(p.x, drawY);
      ctx.scale(p.facing, 1);
      ctx.drawImage(image, -width / 2, -height, width, height);
      ctx.restore();
    }

    if (p.charge === null) return;
    const x = p.x - 31;
    const y = drawY - height - 19;
    ctx.fillStyle = "#101b32";
    ctx.fillRect(x, y, 62, 10);
    ctx.fillStyle = p.charge < 0.42 ? "#51e4a4" : p.charge < 0.73 ? "#ffda66" : "#ff6d79";
    ctx.fillRect(x + 2, y + 2, 58 * p.charge, 6);
  }

  function frame(ctx, players, b) {
    ctx.fillStyle = "#213954";
    ctx.fillRect(0, 0, C.width, C.height);
    if (background.naturalWidth) ctx.drawImage(background, 0, 0, C.width, C.height);

    const { x, top, halfWidth } = C.net;
    ctx.fillStyle = "#526483";
    ctx.fillRect(x - halfWidth, top, halfWidth * 2, C.floor - top);
    ctx.fillStyle = "#fff1bd";
    ctx.fillRect(x - halfWidth, top, halfWidth * 2, 4);

    for (const p of players) athlete(ctx, p);

    if (!b) return;
    const r = C.ball.radius * Volley.config.ballRenderScale;
    ctx.fillStyle = "#ffd15a";
    ctx.beginPath();
    ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
    ctx.fill();
    if (ball.naturalWidth) ctx.drawImage(ball, 373, 116, 764, 789, b.x - r, b.y - r, r * 2, r * 2);
  }

  Volley.duoCourt = { prepare, frame };
})();
