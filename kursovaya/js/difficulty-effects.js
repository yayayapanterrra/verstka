"use strict";

(() => {
  const fullTurn = Math.PI * 2;
  const levels = [
    { color: "#58e3a0", turnSeconds: 9 },
    { color: "#ffda66", turnSeconds: 3.2 },
    { color: "#ff6368", turnSeconds: 1.15 },
  ];
  const ball = new Image();
  ball.src = "images/ball.png";

  function drawSmoke(ctx, time) {
    for (let i = 0; i < 4; i++) {
      const life = (time / 1.4 + i / 4) % 1;
      const x = 4 + Math.sin(i * 2.4 + life * 3) * 7 + life * 8;
      const y = -14 - life * 31;
      const radius = 5 + life * 9;
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, `rgba(201, 210, 224, ${0.75 * (1 - life)})`);
      gradient.addColorStop(1, "rgba(151, 165, 190, 0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
  }

  function drawFire(ctx, time, scale) {
    const flicker = Math.sin(time * 21);
    const tip = -46 - flicker * 5;
    const gradient = ctx.createLinearGradient(0, tip, 0, 10);
    gradient.addColorStop(0, "#ff4252");
    gradient.addColorStop(0.55, "#ff872b");
    gradient.addColorStop(0.88, "#ffe074");
    gradient.addColorStop(1, "#fff3b4");
    ctx.save();
    ctx.fillStyle = gradient;
    ctx.shadowColor = "#ff643c";
    ctx.shadowBlur = 12 * scale;
    ctx.beginPath();
    ctx.moveTo(-16, 5);
    ctx.bezierCurveTo(-26, -9, -17, -19, -11, -29 - flicker * 4);
    ctx.quadraticCurveTo(-13, -17, -4, -19);
    ctx.bezierCurveTo(7, -26, 2, -36, 11 + flicker * 7, tip);
    ctx.bezierCurveTo(17, -34, 13, -24, 21, -19);
    ctx.quadraticCurveTo(29, -7, 15, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawBall(ctx, angle) {
    ctx.save();
    ctx.rotate(angle);
    ctx.imageSmoothingQuality = "high";
    if (ball.naturalWidth) {
      ctx.drawImage(ball, 360.5, 116, 789, 789, -18, -18, 36, 36);
    } else {
      ctx.fillStyle = "#ffda66";
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, fullTurn);
      ctx.fill();
    }
    ctx.restore();
  }

  function difficultyEffects(picker) {
    const canvas = picker.querySelector(".difficulty-effects");
    const ctx = canvas.getContext("2d");
    const size = canvas.width;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    let level = -1;
    let angle = 0;
    let time = 0;
    let previous;

    function frame(now) {
      if (!picker.isConnected) return;
      const dt = reducedMotion.matches ? 0 : Math.min((now - previous) / 1000 || 0, 0.05);
      previous = now;
      time += dt;
      angle = (angle + fullTurn * dt / levels[level].turnSeconds) % fullTurn;

      // Keep the drawing in CSS pixels while matching the screen's backing resolution.
      const pixels = Math.round(size * window.devicePixelRatio);
      if (canvas.width !== pixels) {
        canvas.width = pixels;
        canvas.height = pixels;
      }
      const scale = pixels / size;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.save();
      ctx.translate(size / 2, 60);
      if (level === 1) drawSmoke(ctx, time);
      if (level === 2) drawFire(ctx, time, scale);
      drawBall(ctx, angle);
      ctx.restore();
      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
    return next => {
      if (next === level) return;
      level = next;
      const { color } = levels[level];
      picker.style.setProperty("--difficulty-color", color);
      picker.style.setProperty("--difficulty-glow", `0 0 12px ${color}73`);
    };
  }

  Volley.difficultyEffects = difficultyEffects;
})();
