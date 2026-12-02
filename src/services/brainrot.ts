// Пасхалка «колхоз прайм» (2.16.1): в поле шапки пишешь «колхоз», «ковры» или «паркур» — в углу страницы включается
// сплит-скрин как в роликах: сверху моют ковёр полосами, снизу кубик скачет по блокам. Видео не качаются и в клиент
// не кладутся: обе сцены рисуются на canvas здесь же, своими силами. Повторный ввод, крестик или Esc выключают

const WORDS = ['колхоз', 'колхоз прайм', 'ковры', 'ковер', 'ковёр', 'паркур', 'брейнрот', 'kolkhoz', 'brainrot', 'carpet', 'parkour'];

/** Запрос из поля шапки — код пасхалки, а не поиск */
export function isBrainrotQuery(text: unknown): boolean {
    if (typeof text !== 'string') return false;
    const clean = text.trim().toLowerCase().replace(/\s+/g, ' ');
    return WORDS.includes(clean);
}

/** Скрипт страницы: включает или выключает сплит-скрин (переключатель). Возвращает true, если теперь включён */
export const BRAINROT_SCRIPT = `(() => {
    const ID = 'sc2-brainrot';
    const old = document.getElementById(ID);
    if (old) { old.__stop && old.__stop(); old.remove(); return false; }
    const W = 216, H = 184;
    const box = document.createElement('div');
    box.id = ID;
    box.style.cssText = 'position:fixed;right:18px;bottom:72px;z-index:2147483000;width:' + W + 'px;border-radius:16px;overflow:hidden;' +
        'background:#05070d;box-shadow:0 18px 50px rgba(0,0,0,.55),0 0 0 1px rgba(255,255,255,.08);font:600 11px/1 system-ui,sans-serif;color:#fff;user-select:none';
    const bar = document.createElement('div');
    bar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;height:26px;padding:0 6px 0 10px;background:rgba(255,255,255,.04)';
    const title = document.createElement('span');
    title.textContent = 'колхоз прайм';
    title.style.cssText = 'opacity:.7;letter-spacing:.3px';
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = '✕';
    close.setAttribute('aria-label', 'Закрыть');
    close.style.cssText = 'all:unset;width:20px;height:20px;display:grid;place-items:center;border-radius:6px;cursor:pointer;opacity:.7';
    bar.append(title, close);
    const top = document.createElement('canvas');
    const bottom = document.createElement('canvas');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    for (const canvas of [top, bottom]) {
        canvas.width = W * dpr; canvas.height = H * dpr;
        canvas.style.cssText = 'display:block;width:' + W + 'px;height:' + H + 'px';
    }
    bottom.style.borderTop = '2px solid #05070d';
    box.append(bar, top, bottom);
    document.body.append(box);

    // ===== Ковёр: узор под грязью, мойка идёт полосами сверху вниз, чистое остаётся =====
    const ct = top.getContext('2d');
    ct.scale(dpr, dpr);
    const carpet = document.createElement('canvas');
    carpet.width = W; carpet.height = H;
    const cc = carpet.getContext('2d');
    cc.fillStyle = '#8c1c24'; cc.fillRect(0, 0, W, H);
    cc.strokeStyle = '#e8c36a'; cc.lineWidth = 3; cc.strokeRect(8, 8, W - 16, H - 16);
    cc.strokeStyle = '#1d3d6e'; cc.lineWidth = 6; cc.strokeRect(16, 16, W - 32, H - 32);
    for (let y = 30; y < H - 24; y += 22) for (let x = 30 + ((y / 22) % 2) * 11; x < W - 24; x += 22) {
        cc.fillStyle = (x + y) % 3 ? '#e8c36a' : '#2a5aa0';
        cc.beginPath(); cc.moveTo(x, y - 7); cc.lineTo(x + 7, y); cc.lineTo(x, y + 7); cc.lineTo(x - 7, y); cc.closePath(); cc.fill();
        cc.fillStyle = '#5a0f16'; cc.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
    const dirt = document.createElement('canvas');
    dirt.width = W; dirt.height = H;
    const dc = dirt.getContext('2d');
    function soil() {
        dc.globalCompositeOperation = 'source-over';
        dc.fillStyle = '#4a3a28'; dc.fillRect(0, 0, W, H);
        for (let i = 0; i < 900; i++) {
            dc.fillStyle = 'rgba(' + (40 + Math.random() * 50 | 0) + ',' + (30 + Math.random() * 30 | 0) + ',20,' + (0.3 + Math.random() * 0.5).toFixed(2) + ')';
            dc.beginPath(); dc.arc(Math.random() * W, Math.random() * H, 1 + Math.random() * 4, 0, 7); dc.fill();
        }
    }
    soil();
    const STRIPE = 36;
    let col = 0, y = -20, hold = 0;
    function carpetFrame() {
        if (hold > 0) { hold--; if (!hold) { soil(); col = 0; y = -20; } }
        else {
            y += 2.2;
            dc.globalCompositeOperation = 'destination-out';
            dc.fillStyle = '#000';
            dc.fillRect(col * STRIPE, 0, STRIPE, Math.max(0, y));
            if (y > H + 10) { col++; y = -20; if (col * STRIPE >= W) hold = 70; }
        }
        ct.drawImage(carpet, 0, 0);
        ct.drawImage(dirt, 0, 0);
        if (!hold) {
            const x = col * STRIPE;
            // Мокрый след и брызги у насадки
            ct.fillStyle = 'rgba(255,255,255,.08)'; ct.fillRect(x, Math.max(0, y - 30), STRIPE, 30);
            for (let i = 0; i < 6; i++) { ct.fillStyle = 'rgba(200,230,255,' + (0.3 + Math.random() * 0.5).toFixed(2) + ')'; ct.fillRect(x + Math.random() * STRIPE, y + 2 + Math.random() * 8, 2, 2); }
            ct.fillStyle = '#c9ced6'; ct.fillRect(x - 2, y - 8, STRIPE + 4, 9);
            ct.fillStyle = '#7d848f'; ct.fillRect(x + STRIPE / 2 - 3, y - 60, 6, 52);
        }
    }

    // ===== Паркур: кубик бежит по блокам, сам прыгает через ямы, камера едет за ним =====
    const cp = bottom.getContext('2d');
    cp.scale(dpr, dpr);
    const B = 18, GROUND = H - 40;
    let blocks = [], camera = 0, px = 40, py = 0, vy = 0, onGround = true, nextX = 0;
    function addRun() {
        const len = 2 + (Math.random() * 4 | 0), lift = (Math.random() * 3 | 0) - 1, gap = 1 + (Math.random() * 2 | 0);
        const top = blocks.length ? Math.max(GROUND - 2 * B, Math.min(GROUND, blocks[blocks.length - 1].y - lift * B)) : GROUND;
        for (let i = 0; i < len; i++) blocks.push({ x: nextX + i * B, y: top });
        nextX += (len + gap) * B;
    }
    function reset() { blocks = []; nextX = 0; for (let i = 0; i < 10; i++) blocks.push({ x: i * B, y: GROUND }); nextX = 10 * B; camera = 0; px = 40; py = GROUND - B; vy = 0; onGround = true; }
    reset();
    const ground = (x) => { let best = null; for (const b of blocks) if (x + B * 0.7 > b.x && x + B * 0.3 < b.x + B && (best === null || b.y < best)) best = b.y; return best; };
    function parkourFrame() {
        while (nextX < camera + W + 4 * B) addRun();
        blocks = blocks.filter((b) => b.x > camera - 2 * B);
        px += 1.8;
        camera = px - 60;
        const under = ground(px);
        const ahead = ground(px + B * 1.1);
        if (onGround && (ahead === null || ahead < py + B - 2)) { vy = -5.6; onGround = false; }
        vy += 0.32; py += vy;
        const floor = ground(px);
        if (floor !== null && vy >= 0 && py + B >= floor && py + B - vy <= floor + 4) { py = floor - B; vy = 0; onGround = true; }
        else if (under === null || py + B < (floor ?? 1e9)) onGround = false;
        if (py > H + 40) reset();
        const sky = cp.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#6fb6ff'); sky.addColorStop(1, '#bfe3ff');
        cp.fillStyle = sky; cp.fillRect(0, 0, W, H);
        cp.fillStyle = 'rgba(255,255,255,.85)';
        for (let i = 0; i < 3; i++) { const cx = ((i * 97 - camera * 0.3) % (W + 60) + W + 60) % (W + 60) - 30; cp.fillRect(cx, 18 + i * 16, 34, 8); cp.fillRect(cx + 8, 12 + i * 16, 18, 6); }
        cp.fillStyle = '#ff3b30'; cp.fillRect(0, H - 8, W, 8);
        for (const b of blocks) {
            const x = Math.round(b.x - camera);
            cp.fillStyle = '#7a5230'; cp.fillRect(x, b.y, B, H - b.y - 8);
            cp.fillStyle = '#5fae3a'; cp.fillRect(x, b.y, B, 5);
            cp.strokeStyle = 'rgba(0,0,0,.25)'; cp.strokeRect(x + 0.5, b.y + 0.5, B - 1, B - 1);
        }
        const x = Math.round(px - camera);
        cp.fillStyle = '#ffb000'; cp.fillRect(x, Math.round(py), B, B);
        cp.fillStyle = '#1b1b1b'; cp.fillRect(x + 10, Math.round(py) + 5, 3, 4); cp.fillRect(x + 14, Math.round(py) + 5, 3, 4);
    }

    let frame = 0, raf = 0;
    const tick = () => { frame++; carpetFrame(); parkourFrame(); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    const onKey = (event) => { if (event.key === 'Escape') stop(); };
    function stop() { cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey, true); box.remove(); }
    box.__stop = () => { cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey, true); };
    close.addEventListener('click', stop);
    document.addEventListener('keydown', onKey, true);
    return true;
})()`;
