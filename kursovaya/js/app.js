"use strict";

(() => {
  const { config } = Volley;
  const { levels, attempts, required } = config;
  const root = document.querySelector("#app");
  const file = location.protocol === "file:";
  const routes = { home: "index.htm", game: "pages/game.html", results: "pages/results.html", duo: "pages/duo.html" };
  const initialPage = document.documentElement.dataset.page;
  if (file && initialPage !== "home") {
    location.replace(new URL(`${routes.home}#${initialPage}${location.search}`, document.baseURI));
    return;
  }
  const keys = { name: "volleyball.player", records: "volleyball.records", campaigns: "volleyball.campaigns" };
  const memory = new Map();
  const reasons = { time: "Время вышло", attempts: "Все мячи сыграны", stopped: "Уровень завершён досрочно" };
  let game;
  let difficultyEffects;

  function read(key, fallback) {
    if (memory.has(key)) return memory.get(key);
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  }

  function write(key, value) {
    memory.set(key, value);
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch {}
  }

  function address(route, level) {
    const path = file ? `#${route}` : routes[route];
    return level == null ? path : `${path}?level=${level + 1}`;
  }
  function go(route, level) { location.href = address(route, level); }
  function link(label, route, className = "button secondary", level) {
    return `<a class="${className}" href="${address(route, level)}">${label}</a>`;
  }

  function campaignFor(name) {
    const campaigns = read(keys.campaigns, {});
    return Object.hasOwn(campaigns, name) ? campaigns[name] : null;
  }

  function saveCampaign(name, campaign) {
    write(keys.campaigns, { ...read(keys.campaigns, {}), [name]: campaign });
  }

  function newCampaign() {
    return { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, levels: [] };
  }

  function nextLevel(campaign) {
    const unfinished = levels.findIndex((_, index) => !campaign?.levels[index]?.passed);
    return unfinished < 0 ? 0 : unfinished;
  }

  function setupDifficultyPicker(picker) {
    const track = picker.querySelector(".difficulty-track");
    const ball = picker.querySelector(".difficulty-ball");
    const choices = [...picker.querySelectorAll('input[name="difficulty"]')];
    const last = choices.length - 1;
    difficultyEffects = Volley.difficultyEffects(picker);
    let pointer;

    function display(progress, level) {
      ball.style.setProperty("--ball-position", `${progress * 100}%`);
      difficultyEffects.setLevel(level);
    }

    function syncSelection() {
      const level = choices.findIndex(choice => choice.checked);
      display(level / last, level);
    }

    function position(event) {
      const { left, width } = track.getBoundingClientRect();
      return Volley.clamp((event.clientX - left) / width, 0, 1);
    }

    picker.addEventListener("change", syncSelection);
    syncSelection();

    ball.addEventListener("pointerdown", event => {
      if (pointer != null || event.button !== 0) return;
      pointer = event.pointerId;
      ball.setPointerCapture(pointer);
      ball.classList.add("is-dragging");
    });

    ball.addEventListener("pointermove", event => {
      if (event.pointerId !== pointer) return;
      const progress = position(event);
      display(progress, Math.round(progress * last));
    });

    function endDrag(event) {
      if (event.pointerId !== pointer) return;
      const { left, right, top, bottom } = track.parentElement.getBoundingClientRect();
      const withinScale = event.clientX >= left && event.clientX <= right
        && event.clientY >= top && event.clientY <= bottom;
      if (event.type === "pointerup" && withinScale) {
        choices[Math.round(position(event) * last)].checked = true;
      }
      pointer = null;
      ball.classList.remove("is-dragging");
      syncSelection();
    }

    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      ball.addEventListener(type, endDrag);
    }
  }

  function home() {
    const difficultyLabels = ["Лёгкий", "Средний", "Сложный"];
    root.innerHTML = `
      <section class="hero">
        <div class="hero-content">
          <p class="kicker"><span></span> ОДИНОЧНЫЙ РЕЖИМ</p>
          <h1>ВОЛЕЙБОЛ<span>.</span></h1>
          <p class="lede">От тренировки броска в корзину до атаки против блока. На каждом уровне нужно 7 успешных попыток из 10.</p>
          <form id="join">
            <label for="player">Имя игрока</label>
            <input id="player" name="player" type="text" required maxlength="24" autocomplete="nickname" placeholder="Введите имя">
            <fieldset class="difficulty-choice" aria-describedby="difficulty-hint">
              <legend>Сложность</legend>
              <p class="difficulty-hint" id="difficulty-hint">Перетащите мяч на нужную отметку</p>
              <div class="difficulty-scale">
                <div class="difficulty-track">
                  ${difficultyLabels.map((label, index) => `
                    <label class="difficulty-stop" style="--stop: ${index * 50}%">
                      <input type="radio" name="difficulty" value="${index}" ${index === 0 ? "checked" : ""}>
                      <span class="difficulty-dot"></span>
                      <span class="difficulty-name">${label}</span>
                    </label>`).join("")}
                  <span class="difficulty-ball" aria-hidden="true"><canvas class="difficulty-effects" width="82" height="82"></canvas></span>
                </div>
              </div>
            </fieldset>
            <div class="buttons">
              <button class="button primary" type="submit">К игре</button>
              ${link("Игра на двоих", "duo")}
              ${link("Рейтинг", "results")}
            </div>
          </form>
        </div>
        <figure class="hero-court">
          <canvas width="${config.width}" height="${config.height}" aria-label="Волейболист на площадке с корзиной" role="img"></canvas>
        </figure>
      </section>
      <section class="guide" aria-label="Уровни">
        <div><kbd>ПРОБЕЛ</kbd><h2>${levels[0].name}</h2><p>Зажмите пробел, чтобы набрать силу. Отпустите в зелёной зоне, чтобы попасть в корзину.</p></div>
        <div><kbd>A / D · W · S</kbd><h2>${levels[1].name}</h2><p>Двигайтесь, прыгайте и принимайте подачи. Пробелом перебросьте мяч через сетку.</p></div>
        <div><kbd>БЛОК</kbd><h2>${levels[2].name}</h2><p>Атакуйте выше рук соперника или выберите момент между прыжками. После блока мяч можно спасти.</p></div>
      </section>`;
    const input = root.querySelector("#player");
    input.value = read(keys.name, "");
    setupDifficultyPicker(root.querySelector(".difficulty-choice"));
    input.addEventListener("input", () => input.setCustomValidity(""));
    root.querySelector("form").addEventListener("submit", event => {
      event.preventDefault();
      const name = input.value.trim();
      if (!name) {
        input.setCustomValidity("Введите имя игрока.");
        input.reportValidity();
        return;
      }
      write(keys.name, name);
      go("game", Number(new FormData(event.currentTarget).get("difficulty")));
    });
    const ctx = root.querySelector(".hero-court canvas").getContext("2d");
    const paint = () => Volley.court.frame(ctx, {
      hoop: { x: 765 }, athlete: { x: config.basket.x, lift: 0, pose: "ready" },
      ball: config.basket.launch, shake: 0,
    });
    paint();
    Volley.court.ready.then(paint);
  }

  function storeResult(name, campaign, index, levelResult) {
    campaign.levels[index] = levelResult;
    campaign.lastLevel = index;
    saveCampaign(name, campaign);
    const played = campaign.levels.filter(Boolean);
    const hits = played.reduce((total, level) => total + level.hits, 0);
    const used = played.reduce((total, level) => total + level.attempts, 0);
    const record = {
      id: campaign.id, name, level: played.length, score: played.reduce((sum, level) => sum + level.score, 0),
      accuracy: used ? Math.round(hits * 100 / used) : 0, date: new Date().toISOString(),
    };
    write(keys.records, [...read(keys.records, []).filter(row => row.id !== campaign.id), record]);
    go("results");
  }

  function play(search) {
    const name = read(keys.name, "");
    if (!name) {
      location.replace(address("home"));
      return;
    }
    const campaign = campaignFor(name) || newCampaign();
    const choice = new URLSearchParams(search).get("level");
    const index = /^[1-3]$/.test(choice ?? "") ? Number(choice) - 1 : nextLevel(campaign);
    const easy = index === 0;
    root.innerHTML = `
      <div class="page-title">
        <div><p class="kicker">УРОВЕНЬ ${index + 1} ИЗ ${levels.length}</p><h1>${levels[index].name}</h1></div>
        <div class="player-chip"><strong id="player-name"></strong></div>
      </div>
      <section class="scorebar" aria-label="Счёт уровня">
        <div><span>ОЧКИ</span><strong data-ui="score"></strong></div>
        <div><span>ВРЕМЯ</span><strong data-ui="time"></strong></div>
        <div><span>${easy ? "ПОПАДАНИЯ" : "ПЕРЕБРОСЫ"}</span><strong data-ui="hits"></strong></div>
        <div><span>ОСТАЛОСЬ МЯЧЕЙ</span><strong data-ui="attempts"></strong></div>
      </section>
      <section class="match" aria-label="Игровое поле">
        <div class="power-panel">
          <div class="power-label"><strong id="meter-label">Сила удара</strong><output data-ui="powerValue">0%</output></div>
          <div class="power-track" data-ui="meter" role="meter" aria-labelledby="meter-label" aria-valuemin="0" aria-valuemax="100">
            ${easy ? '<span class="power-zone" data-ui="zone"></span>' : ""}
            <span class="power-fill" data-ui="powerFill"></span>
          </div>
        </div>
        <div class="field">
          <canvas width="${config.width}" height="${config.height}" aria-label="${easy ? "Площадка с корзиной" : "Волейбольная площадка"}"></canvas>
          ${easy ? "" : '<span class="streak" data-ui="serve"></span>'}
          <span class="streak field-notice" data-ui="notice" role="status"></span>
          <div class="message" data-ui="message" role="status" hidden>
            <strong data-ui="messageTitle"></strong><span data-ui="messageDetail"></span>
          </div>
        </div>
        <div class="controlbar">
          <div class="phase-copy">
            <strong>${easy ? "Зажмите и отпустите пробел для удара" : "A / D — движение · W — прыжок · S — приём · Пробел — удар"}</strong>
            ${easy ? "" : "<span>Удерживайте S, чтобы принять мяч, когда он окажется рядом.</span>"}
            <span>Последняя попытка: <b data-ui="last">—</b></span>
          </div>
          <div class="buttons">
            <button type="button" class="button primary" data-ui="start">Начать уровень</button>
            <button type="button" class="button secondary" data-ui="stop" hidden>Завершить уровень</button>
          </div>
        </div>
      </section>`;
    root.querySelector("#player-name").textContent = name;
    game = new Volley.Game(root, index, result => storeResult(name, campaign, index, result));
  }

  function row(body, values) {
    const entry = body.insertRow();
    values.forEach(value => { entry.insertCell().textContent = value; });
  }

  function results() {
    const name = read(keys.name, "");
    const campaign = campaignFor(name);
    const played = campaign?.levels.filter(Boolean) || [];
    const passed = played.filter(result => result.passed).length;
    const recentIndex = campaign?.lastLevel ?? played.length - 1;
    const recent = campaign?.levels[recentIndex];
    const recommended = recent?.passed
      ? levels.findIndex((_, i) => i > recentIndex && !campaign.levels[i]?.passed)
      : recentIndex;
    const total = played.reduce((sum, level) => sum + level.score, 0);
    const hits = played.reduce((sum, level) => sum + level.hits, 0);
    const misses = played.reduce((sum, level) => sum + level.misses, 0);
    const records = [...read(keys.records, [])].sort((a, b) => b.score - a.score || b.accuracy - a.accuracy);

    root.innerHTML = `
      <div class="page-title">
        <div><h1>${recent ? "Итоги игры" : "Рейтинг"}</h1></div>
        <div class="buttons">
          ${recent && recommended >= 0 ? link(recent.passed ? "Следующий уровень" : "Повторить уровень", "game", "button primary", recommended) : ""}
          ${recent?.passed ? link("Сыграть этот уровень снова", "game", "button secondary", recentIndex) : ""}
          ${recent ? '<button type="button" class="button secondary" id="restart">Играть с первого уровня</button><button type="button" class="button secondary" id="show-ranking">К рейтингу</button>' : ""}
          ${link("Главное меню", "home")}
        </div>
      </div>
      ${recent ? `<section class="result-panel">
        <div class="result-intro"><p>${passed === levels.length ? "Все уровни пройдены" : reasons[recent.reason]}</p><h2 id="result-name"></h2><strong>${total}</strong><span>ВСЕГО ОЧКОВ</span></div>
        <dl class="metrics">
          <div><dt>Пройдено уровней</dt><dd>${passed} из ${levels.length}</dd></div>
          <div><dt>Успешные попытки</dt><dd>${hits}</dd></div>
          <div><dt>Неудачные попытки</dt><dd>${misses}</dd></div>
        </dl>
      </section>
      <section class="ranking">
        <h2>Результаты по уровням</h2>
        <div class="table-scroll"><table>
          <thead><tr><th scope="col">Уровень</th><th scope="col">Очки</th><th scope="col">Успешные</th><th scope="col">Неудачные</th><th scope="col">Статус</th></tr></thead>
          <tbody id="levels"></tbody>
        </table></div>
      </section>` : ""}
      <section class="ranking" id="ranking" tabindex="-1">
        <h2>Рейтинг игроков</h2>
        ${records.length ? `<div class="table-scroll"><table>
          <thead><tr><th scope="col">Место</th><th scope="col">Игрок</th><th scope="col">Очки</th><th scope="col">Уровень</th><th scope="col">Точность</th><th scope="col">Дата</th></tr></thead>
          <tbody id="rankings"></tbody>
        </table></div>` : "<p>Здесь появятся результаты после первой игры.</p>"}
      </section>`;
    if (recent) {
      root.querySelector("#result-name").textContent = name;
      root.querySelector("#restart").addEventListener("click", () => {
        saveCampaign(name, newCampaign());
        go("game", 0);
      });
      root.querySelector("#show-ranking").addEventListener("click", () => root.querySelector("#ranking").focus());
      const body = root.querySelector("#levels");
      levels.forEach((level, i) => {
        const result = campaign.levels[i];
        row(body, [level.name, result?.score ?? "—", result?.hits ?? "—", result?.misses ?? "—",
          result ? result.passed ? "Пройден" : "Не пройден" : "Доступен"]);
      });
    }
    const body = root.querySelector("#rankings");
    const format = new Intl.DateTimeFormat("ru", { dateStyle: "short", timeStyle: "short" });
    records.forEach((record, i) => {
      row(body, [i + 1, record.name, record.score, record.level, `${record.accuracy}%`, format.format(new Date(record.date))]);
    });
  }

  function render() {
    game?.dispose();
    difficultyEffects?.dispose();
    game = null;
    difficultyEffects = null;
    const [hash, query] = location.hash.slice(1).split("?");
    const search = file ? query : location.search;
    const candidate = file && hash ? hash : initialPage;
    const alias = candidate === "duoGame" || candidate === "duoResults" ? "duo" : candidate;
    const route = Object.hasOwn(routes, alias) ? alias : "home";
    document.title = { home: "Курсовая", game: "Площадка — Волейбол", results: "Результаты — Волейбол", duo: "Игра на двоих — Волейбол" }[route];
    document.querySelectorAll("[data-route]").forEach(element => {
      element.href = address(element.dataset.route);
      if (element.closest("nav") && element.dataset.route === route) element.setAttribute("aria-current", "page");
      else element.removeAttribute("aria-current");
    });
    ({ home, game: play, results, duo: () => { game = Volley.duoApp.play(root, link); } })[route](search);
    if (route === "game" || route === "duo") window.scrollTo(0, 0);
  }

  if (file) window.addEventListener("hashchange", render);
  render();
})();
