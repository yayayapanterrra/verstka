"use strict";

(() => {
  const { config, physics } = Volley;
  const { width, height, basket, blocker, court } = config;
  const ballRadius = config.ballRadius * config.ballRenderScale;
  const pictures = {};
  const frames = {
    ready: [30, 126], receive: [42, 106], run_1: [32, 127], run_2: [31, 133],
    run_3: [32, 127], jump_prepare: [31, 126], spike: [29, 131],
  };

  function load(key, source) {
    const image = new Image();
    image.src = `images/${source}.png`;
    pictures[key] = image;
  }

  for (const key of ["single_loc", "location_duo", "basket", "ball"]) load(key, key);
  for (const color of ["blue", "red"]) {
    for (const frame of Object.keys(frames)) load(`${color}_${frame}`, `${color}/${color}_${frame}`);
  }

  function drawImage(ctx, key, ...coordinates) {
    const image = pictures[key];
    if (image.complete && image.naturalWidth) ctx.drawImage(image, ...coordinates);
  }

  function drawHoop(ctx, hoop, shake, foreground) {
    const crop = (x, y, w, h) => drawImage(ctx, "basket",
      160 + x * 760 / 300, 32 + y * 1384 / 552, w * 760 / 300, h * 1384 / 552,
      hoop.x - 26 + x / 3, basket.rimY + (y - 188) * 0.396, w / 3, h * 0.396);
    if (!foreground) {
      crop(0, 0, 300, 201);
      crop(158, 201, 142, 105);
      crop(0, 306, 300, 246);
      return;
    }
    ctx.save();
    ctx.translate(0, basket.rimY);
    ctx.transform(1, 0, shake, 1, 0, 0);
    ctx.translate(0, -basket.rimY);
    crop(0, 201, 158, 105);
    ctx.restore();
  }

  function drawShadow(ctx, x, lift, floor) {
    ctx.fillStyle = "rgba(26,29,45,.24)";
    ctx.beginPath();
    ctx.ellipse(x, floor + 1, 28 - 0.12 * lift, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(ctx, { x, lift, pose }, floor, color = "blue", facing = 1) {
    const [inset, h] = frames[pose];
    const key = `${color}_${pose}`;
    const image = pictures[key];
    drawShadow(ctx, x, lift, floor);
    if (!image.naturalHeight) return;
    ctx.save();
    ctx.translate(x, floor - lift);
    ctx.scale(facing, 1);
    drawImage(ctx, key, -inset, -h, image.naturalWidth * h / image.naturalHeight, h);
    ctx.restore();
  }

  function drawOpponent(ctx, opponent) {
    const airborne = opponent.phase === "block" || opponent.phase === "rising";
    const pose = airborne ? "jump_prepare"
      : opponent.phase === "landing" || opponent.wait < 0.18 ? "receive" : "ready";
    drawPlayer(ctx, { x: blocker.x, lift: opponent.lift, pose }, court.floor, "red", -1);
    if (opponent.phase !== "block") return;

    const { left, top, right, bottom } = physics.blockZone(opponent);
    ctx.save();
    ctx.strokeStyle = "rgba(255,177,142,.74)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(left, top, right - left, bottom - top, 7);
    ctx.stroke();
    ctx.restore();
  }

  function drawTrail(ctx, trail, ball, opacity) {
    ctx.save();
    ctx.lineCap = "round";
    for (const [index, point] of trail.entries()) {
      const next = trail[index + 1] ?? ball;
      const strength = (index + 1) / trail.length;
      ctx.beginPath();
      ctx.moveTo(point.x, point.y);
      ctx.lineTo(next.x, next.y);
      ctx.lineWidth = 3 + strength * 15;
      ctx.strokeStyle = "#2882FF";
      ctx.globalAlpha = opacity * strength ** 2 * 0.28;
      ctx.stroke();
      
      ctx.lineWidth = 1 + strength * 7;
      ctx.strokeStyle = "#B4E6FF";
      ctx.globalAlpha = opacity * strength ** 2 * 0.68;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBall(ctx, body, radius = ballRadius) {
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(body.spin || 0);
    if (pictures.ball.naturalWidth) {
      ctx.imageSmoothingQuality = "high";
      drawImage(ctx, "ball", 360.5, 116, 789, 789, -radius, -radius, radius * 2, radius * 2);
    } else {
      ctx.fillStyle = "#ffce34";
      ctx.beginPath();
      ctx.arc(0, 0, radius - 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function frame(ctx, view) {
    const { hoop, athlete, opponent, ball, shake, trail, trailOpacity } = view;
    ctx.fillStyle = hoop ? "#328cc3" : "#915e3c";
    ctx.fillRect(0, 0, width, height);
    drawImage(ctx, hoop ? "single_loc" : "location_duo", 0, 0, width, height);
    if (hoop) drawHoop(ctx, hoop, shake, false);
    if (athlete) drawPlayer(ctx, athlete, hoop ? basket.floor : court.floor);
    if (opponent) drawOpponent(ctx, opponent);
    if (trail?.length && trailOpacity > 0) drawTrail(ctx, trail, ball, trailOpacity);
    if (ball) drawBall(ctx, ball);
    if (hoop) drawHoop(ctx, hoop, shake, true);
  }

  const ready = Promise.all(Object.values(pictures).map(image => image.decode().catch(() => { })));
  Volley.court = { frame, ready, drawBall };
})();
