"use strict";

window.Volley = {
  config: {
    width: 1000,
    height: 600,
    ballRadius: 12,
    ballRenderScale: 1.17,
    gravity: 495,
    step: 1 / 240,
    chargeTime: 1,
    matchControls: {
      speed: 270, jumpSpeed: 480, playerGravity: 930,
      hitWindow: 0.16, receiveLift: 400, receiveSpeed: 0.56,
    },
    contactZones: {
      hit: { forward: 18, height: 76, radius: 50 },
      receive: { forward: 23, height: 39, radius: 34 },
    },
    attempts: 10,
    required: 7,
    player: { min: 48, max: 458, start: 248, speed: 335, jumpSpeed: 390, playerGravity: 920 },
    court: { floor: 455, net: 499, netTop: 264, netHalf: 7, left: 18, right: 982 },
    basket: { x: 190, floor: 491, launch: { x: 227, y: 365 }, rimY: 346, green: 15 },
    blocker: {
      x: 570, jump: 580, gravity: 770, waitMin: 0.75, waitMax: 1.65,
      reach: { left: -58, right: -24, height: 106, depth: 24 },
    },
    levels: [
      { name: "Тренировка силы удара", time: 60, hit: 100, miss: -25, direct: 0 },
      { name: "Приём и атака", time: 120, hit: 150, miss: -40, direct: 25 },
      { name: "Атака против блока", time: 120, hit: 200, miss: -50, direct: 25 },
    ],
  },
  clamp: (value, min, max) => Math.min(max, Math.max(min, value)),
};
