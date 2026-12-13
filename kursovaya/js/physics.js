"use strict";

(() => {
  const { config, clamp } = Volley;
  const { gravity, ballRadius: radius, basket, court, player, blocker } = config;
  const serveTypes = [
    { name: "Обычная подача", target: [140, 361], duration: [1.43, 1.65], height: [228, 281], start: [785, 900] },
    { name: "Высокая подача", target: [110, 388], duration: [1.68, 1.84], height: [238, 290], start: [800, 940] },
    { name: "Силовая подача", target: [202, 360], duration: [1.14, 1.28], height: [147, 177], start: [850, 965] },
    { name: "Короткая подача", target: [367, 418], duration: [1.53, 1.65], height: [184, 231], start: [599, 670] },
    { name: "Дальняя подача", target: [51, 112], duration: [1.39, 1.57], height: [221, 280], start: [813, 940] },
  ];
  const random = (min, max) => min + Math.random() * (max - min);

  function serveOrder(count) {
    const order = [...serveTypes];
    while (order.length < count) order.push(serveTypes[Math.floor(random(0, serveTypes.length))]);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random(0, i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }

  function body(x, y, vx = 0, vy = 0) {
    return { x, y, vx, vy, spin: 0, received: false, attacking: false, blocks: 0, passive: false };
  }

  function step(ball, dt) {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt + gravity * dt * dt / 2;
    ball.vy += gravity * dt;
    ball.spin += ball.vx * dt / 48;
  }

  function newHoop(previous) {
    let x = random(485, 825);
    if (previous && Math.abs(x - previous.x) < 30) x += x < 655 ? 40 : -40;
    const center = 29 + (x - 485) * 47 / 340;
    return { x, low: center - basket.green / 2, high: center + basket.green / 2 };
  }

  function basketShot(hoop, power) {
    const { launch, rimY } = basket;
    const hit = power >= hoop.low && power <= hoop.high;
    const offset = hit
      ? -8 + 16 * (power - hoop.low) / (hoop.high - hoop.low)
      : power < hoop.low ? -40 - 85 * (hoop.low - power) / hoop.low
        : 48 + 55 * (power - hoop.high) / (100 - hoop.high);
    const time = 1.32 + (hoop.x - 485) * 0.0015;
    const vx = (hoop.x + offset - launch.x) / time;
    const vy = (rimY - launch.y) / time - gravity * time / 2;
    const label = hit ? "Попадание" : power < hoop.low ? "Недолёт" : "Перелёт";
    return { ball: body(launch.x, launch.y, vx, vy), label };
  }

  function serve(type, athlete, pace) {
    const time = random(...type.duration);
    const x = random(...type.start);
    const y = random(...type.height);
    const yAtContact = court.floor - 87;
    const vy = (court.floor - radius - y) / time - gravity * time / 2;
    const descendingAt = height => (-vy + Math.sqrt(vy ** 2 + 2 * gravity * (height - y))) / gravity;
    const contactTime = descendingAt(yAtContact);
    const fraction = contactTime / time;
    const lead = (athlete.vx || 0) * 0.12;
    const projected = clamp(athlete.x + lead, player.min, player.max);
    const travel = pace * Math.max(0, contactTime - 0.22);
    const netClearTime = descendingAt(court.netTop - radius - 3);
    const netClearX = court.net - court.netHalf - radius;
    const farthestLanding = x + (netClearX - x) * time / netClearTime;
    const min = Math.max(type.target[0], (projected - travel - x * (1 - fraction)) / fraction);
    const max = Math.min(type.target[1], farthestLanding, (projected + travel - x * (1 - fraction)) / fraction);
    const target = min < max ? random(min, max) : max;
    return body(x, y, (target - x) / time, vy);
  }

  function reachable(ball, athlete, zone) {
    const x = athlete.x + zone.forward;
    const y = court.floor - athlete.lift - zone.height;
    return Math.hypot(ball.x - x, ball.y - y) < zone.radius + radius;
  }

  function touchesAthlete(ball, athlete) {
    const foot = court.floor - athlete.lift;
    return overlaps(ball, athlete.x - 20, foot - 105, athlete.x + 20, foot - 12);
  }

  function canReceive(ball, athlete, bodyContact) {
    return ball && !ball.attacking && ball.vy > 0
      && ball.x < court.net - court.netHalf
      && (bodyContact || reachable(ball, athlete, config.contactZones.receive));
  }

  function receive(ball, athlete, bodyContact = false) {
    if (!canReceive(ball, athlete, bodyContact)) return false;
    ball.received = true;
    ball.passive = true;
    ball.vx = 0;
    ball.vy = -config.matchControls.receiveLift;
    return true;
  }

  function attackVelocity(ballY, attackX, strength, lift) {
    const jumpBoost = lift * 0.38;
    const nearNet = clamp((attackX - 250) * 0.76, 0, 160);
    const vy = -(163 + strength * 365 + nearNet + jumpBoost);
    const fall = (-vy + Math.sqrt(vy ** 2 + 2 * gravity * (court.floor - radius - ballY))) / gravity;
    const vx = (115 - nearNet * 0.42 + strength * 785 + jumpBoost * 1.9) / fall;
    return { vx, vy };
  }

  function attack(ball, athlete, power) {
    if (!ball || ball.attacking || ball.x >= court.net - court.netHalf
      || !reachable(ball, athlete, config.contactZones.hit)) return false;
    const { vx, vy } = attackVelocity(ball.y, ball.x, power / 100, athlete.lift);
    ball.vx = vx;
    ball.vy = vy;
    ball.attacking = true;
    ball.passive = false;
    return true;
  }

  function overlaps(ball, left, top, right, bottom) {
    const dx = ball.x - clamp(ball.x, left, right);
    const dy = ball.y - clamp(ball.y, top, bottom);
    return dx ** 2 + dy ** 2 <= radius ** 2;
  }

  function blockerStep(opponent, dt) {
    opponent.wait -= dt;
    if (opponent.phase === "ground") {
      if (opponent.wait > 0) return;
      opponent.velocity = blocker.jump;
      opponent.phase = "rising";
    }
    opponent.lift += opponent.velocity * dt;
    opponent.velocity -= blocker.gravity * dt;
    if (opponent.lift <= 0) {
      opponent.lift = 0;
      opponent.phase = "ground";
      opponent.wait = random(blocker.waitMin, blocker.waitMax);
      return;
    }
    const handsAboveNet = blockZone(opponent).top <= court.netTop - radius;
    opponent.phase = handsAboveNet && opponent.velocity >= -145 ? "block"
      : opponent.velocity > 0 ? "rising" : "landing";
  }

  function blockZone(opponent) {
    const { reach, x } = blocker;
    const top = court.floor - opponent.lift - reach.height;
    return { left: x + reach.left, top, right: x + reach.right, bottom: top + reach.depth };
  }

  function courtStep(ball, athlete, opponent, dt, receiveOnBodyContact) {
    const beforeX = ball.x;
    const beforeY = ball.y;
    step(ball, dt);
    if (opponent && ball.attacking && ball.vx > 0) {
      const zone = blockZone(opponent);
      if (opponent.phase === "block" && overlaps(ball, zone.left, zone.top, zone.right, zone.bottom)) {
        ball.blocks++;
        ball.attacking = false;
        ball.passive = false;
        ball.x = court.net - court.netHalf - radius - 1;
        ball.vx = -Math.max(145, ball.vx * 0.57);
        ball.vy = Math.min(-110, ball.vy * 0.4 - 155);
        return "block";
      }
      const foot = court.floor - opponent.lift;
      if (overlaps(ball, blocker.x - 15, foot - 108, blocker.x + 15, foot)) {
        ball.x = blocker.x - 15 - radius - 1;
        ball.vx = -ball.vx * 0.25;
        ball.vy -= 65;
        ball.attacking = false;
        ball.passive = false;
      }
    }

    if (overlaps(ball, court.net - court.netHalf, court.netTop, court.net + court.netHalf, court.floor)) {
      if (beforeY + radius <= court.netTop && ball.vy > 0) {
        ball.y = court.netTop - radius - 0.1;
        ball.vy *= -0.32;
        ball.vx *= 0.67;
      } else {
        const side = Math.sign(beforeX - court.net) || -1;
        ball.x = court.net + side * (court.netHalf + radius + 0.1);
        ball.vx = side * Math.abs(ball.vx) * 0.42;
        if (side < 0 && ball.attacking) ball.attacking = false;
      }
    }

    if (!ball.attacking && touchesAthlete(ball, athlete)) {
      if (receiveOnBodyContact && ball.y < court.floor - radius && receive(ball, athlete, true)) {
        return "receive";
      }
      if (!ball.passive) {
        ball.passive = true;
        ball.vx = -clamp(Math.abs(ball.vx) * 0.17, 25, 82);
        ball.vy = -clamp(Math.abs(ball.vy) * 0.25, 95, 160);
      }
    }

    if (ball.x < court.left - radius || ball.x > court.right + radius) return "out";
    if (ball.y >= court.floor - radius) {
      const ratio = clamp((court.floor - radius - beforeY) / (ball.y - beforeY), 0, 1);
      ball.x = beforeX + (ball.x - beforeX) * ratio;
      ball.y = court.floor - radius;
      return ball.attacking && ball.x > court.net + court.netHalf && ball.x <= court.right ? "hit" : "floor";
    }
    return null;
  }

  Volley.physics = { step, newHoop, basketShot, serveOrder, serve, receive, attack, attackVelocity,
    blockerStep, blockZone, courtStep };
})();
