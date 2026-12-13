"use strict";

(() => {
  const { clamp, config } = Volley;
  const { matchControls } = config;
  const C = {
    width: 1000, height: 563,
    floor: 455, left: 18, right: 982,
    net: { x: 500, top: 259, halfWidth: 9, bounce: 0.5 },
    player: { margin: 22, speed: matchControls.speed, jumpSpeed: matchControls.jumpSpeed, gravity: matchControls.playerGravity },
    ball: { radius: 12, gravity: 495, serveOffset: 45 },
    hit: {
      ...Volley.config.contactZones.hit, time: matchControls.hitWindow, chargeTime: Volley.config.chargeTime,
      minVx: 245, maxVx: 350, minLift: 330, maxLift: 390, airBonus: 0.12,
    },
    receive: { ...Volley.config.contactZones.receive, lift: matchControls.receiveLift, speed: matchControls.receiveSpeed },
    serveDelay: 2,
    pointDelay: 0.9,
    pointsToWin: 5,
    step: 1 / 240,
  };
  const controls = [
    { left: "KeyA", right: "KeyD", jump: "KeyW", hit: "Space", receive: "KeyS" },
    { left: "ArrowLeft", right: "ArrowRight", jump: "ArrowUp", hit: "Enter", receive: "ArrowDown" },
  ];

  function player(side) {
    return {
      side, direction: side === 0 ? 1 : -1, facing: side === 0 ? 1 : -1,
      x: side === 0 ? 270 : 730, y: C.floor, vy: 0, hitTime: 0,
      moving: false, runDistance: 0, landing: 0, resultPose: null,
      receiving: false, receiveUsed: false,
      charge: null, hitPower: 0, hitUsed: false, keys: controls[side], color: side === 0 ? "red" : "blue",
    };
  }

  function newBall(server) {
    return {
      x: server.x + C.ball.serveOffset * server.direction, y: -C.ball.radius,
      vx: 0, vy: 0, last: server.side,
    };
  }

  function move(p, held, dt) {
    const horizontal = Number(held.has(p.keys.right)) - Number(held.has(p.keys.left));
    const { margin, speed, gravity } = C.player;
    const receiveHeld = held.has(p.keys.receive);
    const min = p.side === 0 ? C.left + margin : C.net.x + C.net.halfWidth + margin;
    const max = p.side === 0 ? C.net.x - C.net.halfWidth - margin : C.right - margin;
    const moveSpeed = receiveHeld && p.y === C.floor ? speed * C.receive.speed : speed;
    const x = clamp(p.x + horizontal * moveSpeed * dt, min, max);
    if (horizontal) p.facing = horizontal;
    p.moving = x !== p.x;
    p.runDistance = p.moving ? p.runDistance + Math.abs(x - p.x) : 0;
    p.x = x;
    const wasAirborne = p.y < C.floor;
    p.y = Math.min(C.floor, p.y + p.vy * dt + gravity * dt * dt / 2);
    p.vy = p.y === C.floor ? 0 : p.vy + gravity * dt;
    p.receiving = receiveHeld && p.y === C.floor;
    p.landing = wasAirborne && p.y === C.floor ? 0.13 : Math.max(0, p.landing - dt);
    if (p.charge !== null) p.charge = Math.min(1, p.charge + dt / C.hit.chargeTime);
  }

  function touches(p, b, { forward, height, radius }) {
    const x = p.x + p.direction * forward;
    const y = p.y - height;
    const acrossNet = (b.x < C.net.x) !== (p.side === 0);
    return (!acrossNet || b.y + C.ball.radius < C.net.top) &&
      Math.hypot(b.x - x, b.y - y) < radius + C.ball.radius;
  }

  function hitBall(p, b) {
    const strength = p.hitPower;
    const jumpBoost = (C.floor - p.y) * 0.38;
    const attackX = p.side === 0 ? b.x : 2 * C.net.x - b.x;
    const nearNet = clamp((attackX - 250) * 0.76, 0, 160);

    b.vy = -(163 + strength * 365 + nearNet + jumpBoost);

    const gravity = C.ball.gravity;
    const fall = (
      -b.vy + Math.sqrt(b.vy ** 2 + 2 * gravity * (C.floor - C.ball.radius - b.y))
    ) / gravity;

    b.vx = p.direction
      * (115 - nearNet * 0.42 + strength * 785 + jumpBoost * 1.9)
      / fall;

    b.last = p.side;
    p.hitUsed = true;

  }

  function bounceOffNet(b, previousX, previousY) {
    const { x, top, halfWidth, bounce } = C.net;
    const radius = C.ball.radius;
    const left = x - halfWidth - radius;
    const right = x + halfWidth + radius;
    const ceiling = top - radius;
    if (b.x <= left || b.x >= right || b.y <= ceiling) return;
    if (previousY <= ceiling) {
      b.y = ceiling;
      b.vy = -Math.abs(b.vy) * bounce;
    } else {
      const onLeft = previousX < x;
      b.x = onLeft ? left : right;
      b.vx = Math.abs(b.vx) * bounce * (onLeft ? -1 : 1);
    }
  }

  function step(b, players, dt, onContact) {
    const previousX = b.x;
    const previousY = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt + C.ball.gravity * dt * dt / 2;
    b.vy += C.ball.gravity * dt;
    if (b.x < C.left || b.x > C.right) return { winner: 1 - b.last, out: true };
    if (b.y + C.ball.radius >= C.floor) return { winner: b.x < C.net.x ? 1 : 0, out: false };
    bounceOffNet(b, previousX, previousY);
    for (const p of players) {
      if (p.hitTime > 0 && !p.hitUsed && touches(p, b, C.hit)) {
        hitBall(p, b);
        onContact(p, "hit");
      } else if (p.receiving && !p.receiveUsed && b.vy > 0 && touches(p, b, C.receive)) {
        b.vx = 0;
        b.vy = -C.receive.lift;
        b.last = p.side;
        p.receiveUsed = true;
        onContact(p, "receive");
      }
      p.hitTime = Math.max(0, p.hitTime - dt);
    }
    return null;
  }

  Volley.duoModel = { C, controls, player, newBall, move, step };
})();
