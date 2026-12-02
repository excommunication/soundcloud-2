// Меню острова: рисует пункты, которые прислал main, закрывается по Esc (по потере фокуса его закрывает main)
(() => {
    const api = window.islandMenuAPI;
    const menu = document.getElementById('menu');
    const ICONS = {
        play: '<path d="M5 3.5v9l7.5-4.5z"/>',
        pause: '<path d="M5.5 3.5v9M10.5 3.5v9"/>',
        next: '<path d="M3 3.5v9l6.5-4.5zM12.5 3.5v9"/>',
        previous: '<path d="M13 3.5v9L6.5 8zM3.5 3.5v9"/>',
        liked: '<path fill="currentColor" d="M8 13.5S2.5 10.2 2.5 6.4A2.9 2.9 0 0 1 8 5a2.9 2.9 0 0 1 5.5 1.4C13.5 10.2 8 13.5 8 13.5z"/>',
        repeat: '<path d="M3 7.5v-1A2.5 2.5 0 0 1 5.5 4h7.5M11 2l2 2-2 2M13 8.5v1A2.5 2.5 0 0 1 10.5 12H3M5 14l-2-2 2-2"/>',
        like: '<path d="M8 13.5S2.5 10.2 2.5 6.4A2.9 2.9 0 0 1 8 5a2.9 2.9 0 0 1 5.5 1.4C13.5 10.2 8 13.5 8 13.5z"/>',
        open: '<path d="M6.5 3.5h-3v9h9v-3M9 2.5h4.5V7M13.5 2.5 7.5 8.5"/>',
        hide: '<path d="M2 8s2.3-4 6-4 6 4 6 4-2.3 4-6 4-6-4-6-4zM3 13 13 3"/>',
        copy: '<path d="M6.5 9.5 9.5 6.5M7 4.5l1.2-1.2a2.5 2.5 0 0 1 3.5 3.5L10.5 8M9 11.5l-1.2 1.2a2.5 2.5 0 0 1-3.5-3.5L5.5 8"/>',
        lyrics: '<path d="M3 4h10M3 7h10M3 10h6"/><path d="M11.5 9v4.2a1.3 1.3 0 1 1-1-1.25"/>',
        'lyrics-over': '<rect x="2.5" y="2.5" width="11" height="11" rx="2.5"/><path d="M5 7h6M6 9.5h4"/>',
        cover: '<rect x="2.5" y="2.5" width="11" height="11" rx="2.5"/><path d="M2.5 10.5 6 7.5l3 2.5 1.5-1.2 3 2.2"/>',
        fullscreen: '<rect x="1.5" y="4" width="13" height="8.5" rx="2"/><path d="M5 8.2h2.5M6.2 7v2.5M10.2 7.6v.1M11.5 9v.1"/>',
        reset: '<path d="M3 8a5 5 0 1 0 1.6-3.7M3 2.5v3h3"/>',
        move: '<path d="M8 1.8v12.4M1.8 8h12.4M8 1.8 6.2 3.6M8 1.8l1.8 1.8M8 14.2l-1.8-1.8M8 14.2l1.8-1.8M1.8 8l1.8-1.8M1.8 8l1.8 1.8M14.2 8l-1.8-1.8M14.2 8l-1.8 1.8"/>',
        settings: '<path d="M2.5 5h6M11.5 5h2M2.5 11h2M7.5 11h6"/><circle cx="10" cy="5" r="1.5"/><circle cx="6" cy="11" r="1.5"/>',
        off: '<path d="M8 2.5v5M4.6 4.4a5 5 0 1 0 6.8 0"/>',
    };
    const svg = (id) => '<svg viewBox="0 0 16 16" aria-hidden="true">' + (ICONS[id] || '') + '</svg>';

    void api.items().then((payload) => {
        if (!payload) return;
        document.documentElement.classList.toggle('shaped', payload.shaped === true);
        for (const item of payload.items) {
            if (item.separator) {
                const sep = document.createElement('div');
                sep.className = 'sep';
                sep.setAttribute('role', 'separator');
                menu.append(sep);
                continue;
            }
            if (item.slider === 'volume') {
                menu.append(volumeRow(item));
                continue;
            }
            const row = document.createElement('button');
            row.className = 'row' + (item.danger ? ' danger' : '');
            row.setAttribute('role', 'menuitem');
            row.innerHTML = svg(item.icon || item.id);
            const label = document.createElement('span');
            label.className = 'label';
            label.textContent = item.label;
            row.append(label);
            if (typeof item.checked === 'boolean') {
                const tick = document.createElement('i');
                tick.className = 'switch' + (item.checked ? ' on' : '');
                row.append(tick);
                row.setAttribute('role', 'menuitemcheckbox');
                row.setAttribute('aria-checked', String(item.checked));
            }
            if (item.disabled) row.disabled = true;
            row.addEventListener('click', () => {
                // Переключатель сначала щёлкает на месте, а меню закрывается чуть позже: видно, что нажалось
                if (typeof item.checked === 'boolean') {
                    row.querySelector('.switch')?.classList.toggle('on');
                    setTimeout(() => api.pick(item.id), 140);
                } else api.pick(item.id);
            });
            row.addEventListener('mousemove', () => row !== document.activeElement && !row.disabled && row.focus({ preventScroll: true }));
            menu.append(row);
        }
    });
    // Громкость: значок выключает звук, ползунок тянется мышью и колесом, справа проценты. Меню при этом не закрывается.
    // Пока тянут, значение уходит не чаще раза в 60 мс, последнее — всегда
    function volumeRow(item) {
        const row = document.createElement('div');
        row.className = 'slider-row';
        row.innerHTML = '<button class="vol-icon" type="button"><svg viewBox="0 0 16 16" aria-hidden="true"><path class="spk" d="M2 6h2.5L8 3v10L4.5 10H2z"/><path class="w1" d="M10.5 5.8a3 3 0 0 1 0 4.4"/><path class="w2" d="M12.4 3.9a5.6 5.6 0 0 1 0 8.2"/><path class="x" d="M10.5 6l4 4M14.5 6l-4 4"/></svg></button><div class="vol-track" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100"><div class="vol-fill"></div></div><span class="vol-out"></span>';
        const icon = row.querySelector('.vol-icon');
        const track = row.querySelector('.vol-track');
        icon.setAttribute('aria-label', item.label);
        track.setAttribute('aria-label', item.label);
        let level = typeof item.value === 'number' ? item.value : -1;
        let sentAt = 0;
        let timer = 0;
        let drag = false;
        const show = (value) => {
            if (typeof value !== 'number' || value < 0) {
                row.classList.add('off');
                return;
            }
            level = Math.max(0, Math.min(1, value));
            row.classList.remove('off');
            row.dataset.level = level === 0 ? '0' : level < 0.5 ? '1' : '2';
            row.style.setProperty('--v', String(level));
            track.setAttribute('aria-valuenow', String(Math.round(level * 100)));
            row.querySelector('.vol-out').textContent = String(Math.round(level * 100));
        };
        const send = (value) => {
            show(value);
            clearTimeout(timer);
            const go = () => {
                sentAt = Date.now();
                void api.volume(level);
            };
            if (Date.now() - sentAt >= 60) go();
            else timer = setTimeout(go, 60);
        };
        const at = (event) => {
            const rect = track.getBoundingClientRect();
            return rect.width ? Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)) : level;
        };
        show(level);
        track.addEventListener('pointerdown', (event) => {
            if (event.button !== 0 || level < 0) return;
            drag = true;
            row.classList.add('dragging');
            try {
                track.setPointerCapture(event.pointerId);
            } catch { /* без захвата тянется, пока мышь над полосой */ }
            send(at(event));
        });
        track.addEventListener('pointermove', (event) => {
            if (drag && event.buttons & 1) send(at(event));
        });
        const stop = () => {
            drag = false;
            row.classList.remove('dragging');
        };
        track.addEventListener('pointerup', stop);
        track.addEventListener('pointercancel', stop);
        track.addEventListener('lostpointercapture', stop);
        row.addEventListener('wheel', (event) => {
            event.preventDefault();
            if (level >= 0) send(Math.round((level + (event.deltaY < 0 ? 0.05 : -0.05)) * 100) / 100);
        }, { passive: false });
        track.addEventListener('keydown', (event) => {
            if (level < 0) return;
            if (event.key === 'ArrowRight') { event.preventDefault(); event.stopPropagation(); send(Math.round((level + 0.05) * 100) / 100); }
            else if (event.key === 'ArrowLeft') { event.preventDefault(); event.stopPropagation(); send(Math.round((level - 0.05) * 100) / 100); }
        });
        icon.addEventListener('click', () => {
            if (level >= 0) void api.volume('mute').then(show);
        });
        return row;
    }
    // Стрелки ходят по пунктам, Home/End — к краям, Enter и пробел нажимают, как в системном меню
    function rows() {
        return [...menu.querySelectorAll('.row:not(:disabled)')];
    }
    function step(delta) {
        const list = rows();
        if (!list.length) return;
        const at = list.indexOf(document.activeElement);
        const next = at < 0 ? (delta > 0 ? 0 : list.length - 1) : (at + delta + list.length) % list.length;
        list[next].focus();
    }
    document.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowDown') { event.preventDefault(); step(1); }
        else if (event.key === 'ArrowUp') { event.preventDefault(); step(-1); }
        else if (event.key === 'Home') { event.preventDefault(); rows()[0]?.focus(); }
        else if (event.key === 'End') { event.preventDefault(); rows().at(-1)?.focus(); }
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') api.pick('');
    });
    document.addEventListener('contextmenu', (event) => event.preventDefault());
})();
