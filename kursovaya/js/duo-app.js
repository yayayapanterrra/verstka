"use strict";

(() => {
  function play(root, link) {
    const { width, height, pointsToWin } = Volley.duoModel.C;
    root.innerHTML = `
      <div class="page-title">
        <div><p class="kicker"><span></span> ИГРА НА ДВОИХ</p><h1>Волейбольный зал</h1></div>
        <span>Матч до ${pointsToWin} очков</span>
      </div>
    <div class="buttons" data-duo-name-fields>
      <div>
        <label for="duo-red-name">Имя красного игрока</label>
        <input id="duo-red-name" data-duo-name-input
              type="text" maxlength="24" placeholder="Красный">
      </div>
      <div>
          <label for="duo-blue-name">Имя синего игрока</label>
          <input id="duo-blue-name" data-duo-name-input
                type="text" maxlength="24" placeholder="Синий">
      </div>
    </div>
      <section class="duo-score" aria-label="Счёт матча">
      <div class="duo-red">
          <span data-duo-name="0">Красный</span> <strong data-duo-score>0</strong>
      </div>
      <div class="duo-blue">
        <span data-duo-name="1">Синий</span> <strong data-duo-score>0</strong>
      </div>
      </section>
      <section class="match duo-match" aria-label="Игровое поле">
        <div class="field">
          <canvas width="${width}" height="${height}" tabindex="-1" aria-label="Игроки и волейбольная сетка"></canvas>
          <div class="message duo-callout" data-duo-overlay aria-hidden="true" hidden>
            <strong data-duo-callout></strong><span data-duo-detail></span>
          </div>
        </div>
        <div class="controlbar">
          <div class="phase-copy">
            <strong role="status" data-duo-status>Ожидание начала матча</strong>
            <span>Удерживайте клавишу удара для набора силы. Отпустите её рядом с мячом.</span>
          </div>
          <div class="buttons">
            <button type="button" class="button primary" data-duo-start>Начать матч</button>
            <button type="button" class="button secondary" data-duo-pause hidden>Пауза</button>
            ${link("В меню", "home", "button secondary")}
          </div>
        </div>
      </section>
      <section class="duo-keys" aria-label="Управление">
        <div><strong class="duo-red " data-duo-name="0">Красный</strong> <kbd>A</kbd> <kbd>D</kbd> движение · <kbd>W</kbd> прыжок · <kbd>S</kbd> приём · <kbd>Space</kbd> замах и удар</div>
        <div><strong class="duo-blue " data-duo-name="1" >Синий</strong> <kbd>←</kbd> <kbd>→</kbd> движение · <kbd>↑</kbd> прыжок · <kbd>↓</kbd> приём · <kbd>Enter</kbd> замах и удар</div>
      </section>`;
    return new Volley.DuoGame(root);
  }

  Volley.duoApp = { play };
})();
