(function () {
    const input = document.getElementById("input");
    const parseButton = document.getElementById("parse");
    const list = document.getElementById("list");
    const field = document.getElementById("field");
    const result = document.getElementById("result");

    const baseColor = 'hsl(' + Math.floor(Math.random() * 360) + ', 70%, 78%)';

    let items = {};

    function randomColor() {
        return 'hsl(' + Math.floor(Math.random() * 360) + ', 75%, 55%)';
    }

    function parseWords(str) {
        const parts = str.split(/\s*[-\u2013\u2014]\s*/).map(function (s) {
            return s.trim();
        }).filter(Boolean);

        const lower = [];
        const upper = [];
        const nums = [];

        parts.forEach(function (p) {
            if (!isNaN(p)) {
                nums.push(p);
            } else if (p[0] === p[0].toLowerCase()) {
                lower.push(p);
            } else {
                upper.push(p);
            }
        });

        const byAlphabet = function (x, y) { return x.localeCompare(y, 'ru'); };
        const byNumber = function (x, y) {
            return parseFloat(x.replace(',', '.')) - parseFloat(y.replace(',', '.'));
        };

        lower.sort(byAlphabet);
        upper.sort(byAlphabet);
        nums.sort(byNumber);

        const parsed = {};
        lower.forEach(function (w, i) { parsed['a' + (i + 1)] = w; });
        upper.forEach(function (w, i) { parsed['b' + (i + 1)] = w; });
        nums.forEach(function (w, i) { parsed['n' + (i + 1)] = w; });
        return parsed;
    }

    function setColors(el, background, border) {
        el.style.backgroundColor = background;
        el.style.borderColor = border;
    }

    function renderList() {
        list.replaceChildren();
        Object.keys(items).forEach(function (key) {
            const item = items[key];
            if (item.inField) return;

            item.el.classList.remove('word--field');
            item.el.style.left = '';
            item.el.style.top = '';
            setColors(item.el, baseColor, item.fieldColor || baseColor);
            list.appendChild(item.el);
        });
    }

    function inside(rect, x, y) {
        return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
    }

    function clamp(value, min, max) {
        return Math.min(Math.max(value, min), Math.max(min, max));
    }

    function onClick(key) {
        const item = items[key];
        if (!item.inField) return;

        const span = document.createElement('span');
        span.textContent = item.word + ' ';
        span.style.color = item.fieldColor;
        result.appendChild(span);
    }

    function drop(key, x, y, offX, offY, prev) {
        const item = items[key];
        const el = item.el;
        const fieldRect = field.getBoundingClientRect();
        const listRect = list.getBoundingClientRect();

        if (inside(fieldRect, x, y)) {
            if (!item.inField) {
                item.inField = true;
                item.fieldColor = randomColor();
            }
            el.classList.add('word--field');
            field.appendChild(el);
            setColors(el, item.fieldColor, item.fieldColor);

            const left = x - offX - fieldRect.left - field.clientLeft;
            const top = y - offY - fieldRect.top - field.clientTop;
            el.style.left = clamp(left, 0, field.clientWidth - el.offsetWidth) + 'px';
            el.style.top = clamp(top, 0, field.clientHeight - el.offsetHeight) + 'px';
        } else if (inside(listRect, x, y)) {
            item.inField = false;
            renderList();
        } else if (item.inField) {
            el.style.left = prev.left;
            el.style.top = prev.top;
        } else {
            renderList();
        }
    }

    function makeDraggable(key) {
        const el = items[key].el;
        let active = false;
        let moved = false;
        let startX = 0;
        let startY = 0;
        let offX = 0;
        let offY = 0;
        let prev = { left: '', top: '' };

        el.addEventListener('pointerdown', function (e) {
            if (e.button !== 0) return;
            const rect = el.getBoundingClientRect();
            active = true;
            moved = false;
            startX = e.clientX;
            startY = e.clientY;
            offX = e.clientX - rect.left;
            offY = e.clientY - rect.top;
            prev = { left: el.style.left, top: el.style.top };
            el.setPointerCapture(e.pointerId);
        });

        el.addEventListener('pointermove', function (e) {
            if (!active) return;
            if (!moved) {
                if (Math.hypot(e.clientX - startX, e.clientY - startY) < 5) return;
                moved = true;
                el.classList.add('word--drag');
            }
            el.style.left = (e.clientX - offX) + 'px';
            el.style.top = (e.clientY - offY) + 'px';
        });

        el.addEventListener('pointerup', function (e) {
            if (!active) return;
            active = false;
            if (!moved) {
                onClick(key);
                return;
            }
            el.classList.remove('word--drag');
            drop(key, e.clientX, e.clientY, offX, offY, prev);
        });

        el.addEventListener('pointercancel', function () {
            if (!active) return;
            active = false;
            el.classList.remove('word--drag');
            el.style.left = prev.left;
            el.style.top = prev.top;
            if (!items[key].inField) renderList();
        });
    }

    parseButton.addEventListener('click', function () {
        const parsed = parseWords(input.value);

        items = {};
        Object.keys(parsed).forEach(function (key) {
            const el = document.createElement('div');
            el.className = 'word';
            el.dataset.key = key;
            el.textContent = key + ' ' + parsed[key];

            items[key] = { word: parsed[key], el: el, fieldColor: null, inField: false };
            makeDraggable(key);
        });

        field.replaceChildren();
        result.replaceChildren();
        renderList();
    });
})();