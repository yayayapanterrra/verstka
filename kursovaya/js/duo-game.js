"use strict";

(() => {
  const model = Volley.duoModel;
  const { C } = model;
  const court = Volley.duoCourt;
  const gameKeys = new Set(model.controls.flatMap(keys => Object.values(keys)));

  class DuoGame {
    constructor(root) {
      this.canvas = root.querySelector("canvas");
      this.ctx = this.canvas.getContext("2d");
      this.button = root.querySelector("[data-duo-start]");
      this.pauseButton = root.querySelector("[data-duo-pause]");
      this.status = root.querySelector("[data-duo-status]");
      this.overlay = root.querySelector("[data-duo-overlay]");
      this.callout = root.querySelector("[data-duo-callout]");
      this.detail = root.querySelector("[data-duo-detail]");
      this.score = root.querySelectorAll("[data-duo-score]");
      this.nameFields = root.querySelector("[data-duo-name-fields]");
      this.nameInputs = [...root.querySelectorAll("[data-duo-name-input]")];
      this.nameLabels = root.querySelectorAll("[data-duo-name]");
      this.held = new Set();
      this.listeners = new AbortController();
      this.players = [model.player(0), model.player(1)];
      this.ball = null;
      this.playing = false;
      this.paused = false;
      this.previous = performance.now();
      this.accumulator = 0;
      court.prepare();

      const options = { signal: this.listeners.signal };
      this.button.addEventListener("click", () => this.start(), options);
      this.pauseButton.addEventListener("click", () => this.togglePause(), options);
      window.addEventListener("keydown", event => this.keyDown(event), options);
      window.addEventListener("keyup", event => this.keyUp(event), options);
      window.addEventListener("blur", () => this.clearInput(), options);
      this.raf = requestAnimationFrame(this.tick);
    }

    start() {
      const defaultNames = ["Красный", "Синий"];
      this.names = this.nameInputs.map((input, side) => 
        input.value.trim() || defaultNames[side]);

      for (const label of this.nameLabels) {
        label.textContent = this.names[Number(label.dataset.duoName)];
      }

      this.nameFields.hidden = true;

      this.points = [0, 0];
      this.playing = true;
      this.paused = false;
      this.accumulator = 0;
      this.previous = performance.now();
      this.held.clear();
      for (const score of this.score) score.textContent = "0";
      this.button.textContent = "Начать заново";
      this.pauseButton.hidden = false;
      this.pauseButton.textContent = "Пауза";
      this.serve(0);
      this.canvas.focus({ preventScroll: true });
    }

    clearInput() {
      this.held.clear();
      for (const p of this.players) {
        p.charge = null;
        p.receiving = false;
      }
    }

    togglePause() {
      if (!this.playing) return;
      this.paused = !this.paused;
      if (this.paused) {
        this.clearInput();
        this.pauseView = {
          status: this.status.textContent,
          title: this.callout.textContent,
          detail: this.detail.textContent,
        };
        this.pauseButton.textContent = "Продолжить";
        this.status.textContent = "Матч на паузе";
        this.showCallout("Пауза", "Нажмите «Продолжить» или Esc");
        this.pauseButton.focus({ preventScroll: true });
        return;
      }

      this.previous = performance.now();
      this.pauseButton.textContent = "Пауза";
      this.status.textContent = this.pauseView.status;
      this.showCallout(this.pauseView.title, this.pauseView.detail);
      this.canvas.focus({ preventScroll: true });
    }

    serve(side) {
      const previousPlayers = this.players;
      this.players = [model.player(0), model.player(1)];
      for (const p of this.players) {
        p.receiveUsed = this.held.has(p.keys.receive) && previousPlayers[p.side].receiveUsed;
      }
      this.server = side;
      this.pointWait = 0;
      this.ball = null;
      this.serveWait = C.serveDelay;
      const message = side === 0 ? `Подаёт ${this.names[side]}` : `Подаёт ${this.names[side]}`;
      this.status.textContent = message;
      this.showCallout(String(Math.ceil(this.serveWait)), message);
    }

    showCallout(title, detail = "") {
      this.overlay.hidden = !title;
      if (this.callout.textContent !== title) this.callout.textContent = title;
      if (this.detail.textContent !== detail) this.detail.textContent = detail;
    }

    keyDown(event) {
      if (!this.playing || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.code === "Escape") {
        event.preventDefault();
        if (!event.repeat) this.togglePause();
        return;
      }
      if (!gameKeys.has(event.code) || event.target.closest?.("button, a")) return;
      event.preventDefault();
      if (this.paused) return;
      if (event.repeat || this.held.has(event.code)) return;
      this.held.add(event.code);
      const receiver = this.players.find(player => player.keys.receive === event.code);
      if (receiver) receiver.receiveUsed = false;
      if (!this.ball) return;
      for (const p of this.players) {
        if (event.code === p.keys.jump && p.y === C.floor) p.vy = -C.player.jumpSpeed;
        if (event.code === p.keys.hit && p.hitTime === 0) {
          p.charge = 0;
        }
      }
    }

    keyUp(event) {
      if (!this.held.delete(event.code)) return;
      const p = this.players.find(player => player.keys.hit === event.code);
      if (!p || p.charge === null) return;
      p.hitPower = p.charge;
      p.charge = null;
      p.hitTime = C.hit.time;
      p.hitUsed = false;
    }

    onContact = (p, action) => {
      const message = action === "receive" ? "Приём!" : p.hitPower >= 0.73 ? "Сильный удар!" : "Удар!";
      const side = this.names[p.side];
      this.status.textContent = `${side} · ${message}`;
    };

    update(dt) {
      if (this.pointWait > 0) {
        this.pointWait -= dt;
        if (this.pointWait <= 0) this.serve(this.server);
        return;
      }

      if (!this.ball) {
        this.serveWait -= dt;
        if (this.serveWait > 0) {
          this.showCallout(String(Math.ceil(this.serveWait)), this.status.textContent);
          return;
        }
        this.ball = model.newBall(this.players[this.server]);
        this.showCallout("");
        this.status.textContent = "Подача · мяч падает сверху";
      }

      for (const p of this.players) model.move(p, this.held, dt);
      const point = model.step(this.ball, this.players, dt, this.onContact);
      if (point) this.awardPoint(point);
    }

    awardPoint({ winner, out }) {
      this.score[winner].textContent = ++this.points[winner];
      this.ball = null;
      this.players[winner].resultPose = "celebrate";
      this.players[1 - winner].resultPose = "lost";
      this.clearInput();
      const name = this.names[winner];
      const result = out ? "АУТ!" : "ОЧКО!";
      if (this.points[winner] < C.pointsToWin) {
        this.server = winner;
        this.pointWait = C.pointDelay;
        this.status.textContent = `${result} ${name} получает очко`;
        this.showCallout(result, `${name} получает очко`);
        return;
      }
      this.playing = false;
      this.nameFields.hidden = false;
      this.pauseButton.hidden = true;
      this.status.textContent = `${name} победил · ${this.points.join(" : ")}`;
      this.showCallout(`${name} победил`, `Итоговый счёт ${this.points.join(" : ")}`);
      this.button.textContent = "Играть снова";
      this.button.focus({ preventScroll: true });
    }

    tick = now => {
      if (!this.paused) {
        this.accumulator += Math.min(0.1, (now - this.previous) / 1000);
        this.previous = now;
        while (this.playing && this.accumulator >= C.step) {
          this.accumulator -= C.step;
          this.update(C.step);
        }
        if (!this.playing) this.accumulator = 0;
      }
      court.frame(this.ctx, this.players, this.ball);
      this.raf = requestAnimationFrame(this.tick);
    };

    dispose() {
      this.listeners.abort();
      cancelAnimationFrame(this.raf);
    }
  }

  Volley.DuoGame = DuoGame;
})();
