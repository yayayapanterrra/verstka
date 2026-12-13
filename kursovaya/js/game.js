"use strict";

(() => {
  const { config, physics, court, clamp } = Volley;
  const { attempts, required, levels, player, step, basket, ballRadius, chargeTime, matchControls } = config;
  const keys = new Set(["KeyA", "KeyD", "KeyW", "KeyS", "Space"]);

  class Game {
    constructor(root, levelIndex, onFinish) {
      this.level = levels[levelIndex];
      this.easy = levelIndex === 0;
      this.medium = levelIndex === 1;
      this.movement = this.medium ? matchControls : player;
      this.onFinish = onFinish;
      this.context = root.querySelector("canvas").getContext("2d");
      this.ui = Object.fromEntries([...root.querySelectorAll("[data-ui]")].map(el => [el.dataset.ui, el]));
      this.events = new AbortController();
      this.held = new Set();
      this.athlete = { x: this.easy ? basket.x : player.start, lift: 0, velocity: 0, vx: 0, pose: "ready" };
      this.score = 0;
      this.hits = 0;
      this.used = 0;
      this.accumulator = 0;
      this.power = 0;
      this.started = null;
      this.previous = performance.now();
      this.phase = "ready";
      this.at = this.previous;
      if (levelIndex === 2) this.opponent = { lift: 0, phase: "ground", wait: 0.9, velocity: 0 };
      this.serveOrder = this.easy ? [] : physics.serveOrder(attempts);
      if (this.easy) {
        this.ui.zone.style.width = `${basket.green}%`;
        this.placeHoop();
      }
      this.updateScoreboard();
      this.prepareControls();
      this.paint(this.previous);
      this.raf = requestAnimationFrame(this.tick);
    }

    prepareControls() {
      const options = { signal: this.events.signal };
      this.ui.start.addEventListener("click", this.start, options);
      this.ui.stop.addEventListener("click", () => this.finish("stopped"), options);
      window.addEventListener("keydown", event => {
        if (!keys.has(event.code) || event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.code === "Space" && event.target.closest?.("button,a,input")) return;
        event.preventDefault();
        if (event.repeat || this.held.has(event.code)) return;
        const now = performance.now();
        if (this.started !== null && now >= this.deadline) return;
        this.held.add(event.code);
        if (event.code === "KeyS") this.receiveUsed = false;
        if (event.code === "Space" && this.phase === "ready") this.start();
        if (this.phase !== "play") return;

        if (event.code === "Space" && !this.pendingHit) this.charge = now;
        if (this.easy) return;
        if (event.code === "KeyW" && this.athlete.lift === 0 && this.athlete.velocity === 0) {
          this.athlete.velocity = this.movement.jumpSpeed;
        }
      }, options);
      window.addEventListener("keyup", event => {
        if (!this.held.delete(event.code) || event.code !== "Space" || this.charge == null) return;
        event.preventDefault();
        const now = performance.now();
        const power = this.chargePower(now);
        this.charge = null;
        if (now >= this.deadline || this.phase !== "play") return;
        this.power = power;

        if (this.easy) {
          this.shot = { ...physics.basketShot(this.hoop, power), trail: [], sampleIn: 0 };
          this.phase = "swing";
          this.at = now + 90;
        } else if (this.medium) {
          this.pendingHit = { power, remaining: matchControls.hitWindow };
          this.swingUntil = now + matchControls.hitWindow * 1000;
        } else if (physics.attack(this.ball, this.athlete, power)) {
          this.swingUntil = now + 260;
        } else {
          this.swingUntil = now + 180;
          this.notify("Мяч вне зоны удара");
        }
      }, options);
      window.addEventListener("blur", () => {
        this.held.clear();
        this.pendingHit = null;
        this.charge = null;
        this.power = 0;
      }, options);
    }

    markReceived() {
      this.receiveUsed = true;
      this.notify("Приём! Теперь атакуйте пробелом.");
    }

    chargePower(now) {
      return clamp((now - this.charge) / (chargeTime * 10), 0, 100);
    }

    start = () => {
      if (this.phase !== "ready") return;
      this.started = performance.now();
      this.previous = this.started;
      this.deadline = this.started + this.level.time * 1000;
      this.ui.start.hidden = true;
      this.ui.stop.hidden = false;
      if (document.activeElement === this.ui.start) this.ui.start.blur();
      this.beginAttempt();
    };

    placeHoop() {
      this.hoop = physics.newHoop(this.hoop);
      this.ui.zone.style.left = `${this.hoop.low}%`;
    }

    beginAttempt() {
      this.phase = "play";
      this.power = 0;
      this.charge = null;
      this.swingUntil = 0;
      this.pendingHit = null;
      this.ui.message.hidden = true;
      this.ui.notice.textContent = "";
      if (this.easy) {
        this.ball = { ...basket.launch, spin: 0 };
        this.shot = null;
      } else {
        const type = this.serveOrder[this.used];
        this.ball = physics.serve(type, this.athlete, this.movement.speed);
        this.ui.serve.textContent = type.name;
      }
    }

    notify(text) {
      this.ui.notice.textContent = text;
    }

    resolve(hit, label, now) {
      this.used++;
      this.hits += Number(hit);
      let earned = hit ? this.level.hit : this.level.miss;
      if (hit && !this.ball.received) earned += this.level.direct;
      if (hit && this.ball.blocks > 0) earned += 50;
      this.score += earned;
      this.updateScoreboard();
      this.phase = "pause";
      this.at = now + 650;
      this.charge = null;
      this.ui.message.hidden = false;
      this.ui.message.dataset.tone = hit ? "good" : "bad";
      this.ui.message.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180 });
      this.ui.messageTitle.textContent = label;
      const bonus = hit && this.ball.blocks > 0 ? " · +50 за повторную атаку" : "";
      const direct = hit && this.level.direct && !this.ball.received ? " · +25 без приёма" : "";
      this.ui.messageDetail.textContent = `${earned >= 0 ? "+" : "−"}${Math.abs(earned)} очков${direct}${bonus}`;
      this.ui.last.textContent = label;
    }

    moveAthlete(dt) {
      const athlete = this.athlete;
      const direction = Number(this.held.has("KeyD")) - Number(this.held.has("KeyA"));
      const receiving = this.held.has("KeyS") && athlete.lift === 0;
      const { speed, playerGravity } = this.movement;
      const moveSpeed = receiving ? matchControls.speed * matchControls.receiveSpeed : speed;
      const x = clamp(athlete.x + direction * moveSpeed * dt, player.min, player.max);
      athlete.vx = (x - athlete.x) / dt;
      athlete.x = x;
      if (athlete.lift === 0 && athlete.velocity === 0) return;
      athlete.lift += athlete.velocity * dt - playerGravity * dt ** 2 / 2;
      athlete.velocity -= playerGravity * dt;
      if (athlete.lift <= 0) {
        athlete.lift = 0;
        athlete.velocity = 0;
      }
    }

    advanceBasket(dt, now) {
      if (this.phase !== "flight") {
        if (this.charge != null || this.phase === "swing") {
          const power = this.charge == null ? this.power : this.chargePower(now);
          this.ball.spin += (3 + 15 * power / 100) * dt;
        }
        return;
      }

      const { trail } = this.shot;
      const ball = this.ball;
      this.shot.sampleIn -= dt;
      if (this.shot.sampleIn <= 0) {
        this.shot.sampleIn += 1 / 60;
        trail.push({ x: ball.x, y: ball.y });
        if (trail.length > 15) trail.shift();
      }
      const lastY = ball.y;
      const lastX = ball.x;
      physics.step(ball, dt);
      if (lastY < basket.rimY && ball.y >= basket.rimY && ball.vy > 0) {
        const ratio = (basket.rimY - lastY) / (ball.y - lastY);
        const crossing = lastX + (ball.x - lastX) * ratio;
        if (Math.abs(crossing - this.hoop.x) <= 14) {
          ball.scored = true;
          ball.vx *= 0.12;
          ball.vy *= 0.72;
          this.netAt = now;
        }
      }
      if (ball.y >= basket.floor - ballRadius) {
        ball.y = basket.floor - ballRadius;
        this.resolve(Boolean(ball.scored), this.shot.label, now);
      }
    }

    advanceRally(dt, now) {
      const athlete = this.athlete;
      const ball = this.ball;
      let hit = false;
      if (this.pendingHit) {
        hit = physics.attack(ball, athlete, this.pendingHit.power);
        this.pendingHit.remaining -= dt;
        if (hit || this.pendingHit.remaining <= 0) this.pendingHit = null;
      }

      const receiving = !hit && !this.receiveUsed && athlete.lift === 0 && this.held.has("KeyS");
      if (receiving && physics.receive(ball, athlete)) this.markReceived();
      const receiveOnBodyContact = Boolean(this.opponent) && receiving && !this.receiveUsed;
      const result = physics.courtStep(ball, athlete, this.opponent, dt, receiveOnBodyContact);

      if (result === "receive") {
        this.markReceived();
      } else if (result === "block") {
        this.score -= 20;
        this.updateScoreboard();
        this.notify("Блок −20. Спасите мяч и атакуйте снова.");
      } else if (result) {
        const label = { hit: "Успешный переброс", out: "Мяч за площадкой", floor: "Мяч упал" }[result];
        this.resolve(result === "hit", label, now);
      }
    }

    advance(dt, now) {
      if (this.easy) {
        this.advanceBasket(dt, now);
        return;
      }
      if (this.opponent) physics.blockerStep(this.opponent, dt);
      this.moveAthlete(dt);
      if (this.phase === "play") this.advanceRally(dt, now);
    }

    updateScoreboard() {
      this.ui.score.textContent = this.score;
      this.ui.hits.textContent = `${this.hits} / ${required}`;
      this.ui.attempts.textContent = attempts - this.used;
    }

    paint(now) {
      const athlete = this.athlete;
      const receiving = !this.easy && this.phase === "play" && this.held.has("KeyS") && athlete.lift === 0;
      athlete.pose = now < this.swingUntil ? "spike" : receiving ? "receive"
        : this.charge != null || this.phase === "swing" ? "jump_prepare" : athlete.lift > 0 ? "run_2"
          : athlete.vx ? `run_${1 + Math.floor(now / 83) % 3}` : "ready";
      const seconds = this.started === null ? this.level.time : Math.max(0, Math.ceil((this.deadline - now) / 1000));
      if (seconds !== this.displayedSeconds) {
        this.displayedSeconds = seconds;
        this.ui.time.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
        this.ui.time.dataset.warning = String(seconds <= 10);
      }
      const power = this.charge == null ? this.power : this.chargePower(now);
      if (power !== this.displayedPower) {
        this.displayedPower = power;
        this.ui.powerFill.style.width = `${power}%`;
      }
      const percent = Math.round(power);
      if (percent !== this.displayedPercent) {
        this.displayedPercent = percent;
        this.ui.powerValue.textContent = `${percent}%`;
        this.ui.meter.setAttribute("aria-valuenow", percent);
      }

      const age = (now - (this.netAt ?? -10000)) / 1000;
      const trailOpacity = this.phase === "pause" ? clamp((this.at - now - 470) / 180, 0, 1) : 1;
      court.frame(this.context, {
        trail: this.shot?.trail, trailOpacity,
        hoop: this.hoop, athlete, opponent: this.opponent, ball: this.ball,
        shake: 0.38 * Math.sin(age * 27) * Math.exp(-age * 5),
      });
    }

    tick = now => {
      if (this.phase !== "ready") {
        if (this.phase === "pause" && this.used === attempts && (now >= this.at || now >= this.deadline)) {
          this.finish("attempts");
          return;
        }
        if (now >= this.deadline) {
          this.finish("time");
          return;
        }
        if (this.phase === "pause" && now >= this.at) {
          if (this.easy) this.placeHoop();
          this.beginAttempt();
        }
        if (this.phase === "swing" && now >= this.at) {
          this.shot.ball.spin = this.ball.spin;
          this.ball = this.shot.ball;
          this.phase = "flight";
          this.swingUntil = now + 230;
        }
        this.accumulator += clamp((now - this.previous) / 1000, 0, 0.15);
        while (this.accumulator >= step) {
          this.accumulator -= step;
          this.advance(step, now);
        }
      }
      this.previous = now;
      this.paint(now);
      this.raf = requestAnimationFrame(this.tick);
    };

    finish(reason) {
      if (this.phase === "done" || this.started === null) return;
      this.phase = "done";
      this.dispose();
      this.onFinish({
        score: this.score, hits: this.hits, misses: this.used - this.hits, attempts: this.used,
        passed: this.hits >= required, reason,
      });
    }

    dispose() {
      this.events.abort();
      cancelAnimationFrame(this.raf);
    }
  }

  Volley.Game = Game;
})();
