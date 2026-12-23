// Ящик с пластинками: лайки конвертами в глубину, листаются как в магазине. Открывается через window.__scCrate.toggle().
// installCrate уходит на страницу текстом и ни на что снаружи не ссылается; плеер и данные только через window.__scDeck
import type { DeckBridge, DeckTrack } from './deck';

export function installCrate(): void {
    const host = window as Window & { __scDeck?: DeckBridge; __scCrate?: { toggle(): void }; __scCrateOff?: () => void; __scSiteTranslation?: { language?: string } };
    host.__scCrateOff?.();
    // Узлов на экране: 4 упавших вперёд, текущий и 9 позади. Остальные из двухсот не существуют
    const POOL = 14;
    const FRONT = 4;
    const root = document.documentElement;
    let layer: HTMLElement | null = null;
    let stage: HTMLElement;
    let crate: HTMLElement;
    let title: HTMLElement;
    let artist: HTMLElement;
    let counter: HTMLElement;
    let retry: HTMLButtonElement;
    let closer: HTMLButtonElement;
    let pool: HTMLElement[] = [];
    let tracks: DeckTrack[] = [];
    let cur = 0;
    let lastUrl = '';
    let ru = false;
    let still = false;
    let leaving = false;
    // Ответ прошлого открытия не должен рисоваться в новом
    let generation = 0;
    let returnFocus: HTMLElement | null = null;
    let typed = '';
    let typedTimer: ReturnType<typeof setTimeout> | undefined;
    let coastTimer: ReturnType<typeof setTimeout> | undefined;
    let playTimer: ReturnType<typeof setTimeout> | undefined;
    let wheelSum = 0;
    let wheelAt = 0;
    let streak = 0;
    let drag: { x: number; y: number; done: number; moved: boolean } | null = null;
    let dragged = false;

    const text = (russian: string, english: string): string => (ru ? russian : english);
    const make = <K extends keyof HTMLElementTagNameMap>(tag: K, name: string): HTMLElementTagNameMap[K] => {
        const node = document.createElement(tag);
        node.className = name;
        return node;
    };

    /** Кладёт узлы по местам. Узел привязан к номеру по остатку, поэтому при листании меняется только один */
    function place(): void {
        const from = cur - FRONT;
        for (let k = 0; k < POOL; k++) {
            const i = from + k;
            const node = pool[((i % POOL) + POOL) % POOL];
            const track = tracks[i];
            const d = i - cur;
            const fresh = node.dataset.i !== String(i);
            node.hidden = !track || (still && d !== 0);
            node.classList.toggle('scr-cur', d === 0 && !!track);
            // Переехавший с края на край узел не должен лететь через весь ящик
            if (fresh) node.classList.add('scr-jump');
            if (still) node.style.transform = 'none';
            else if (d === 0) node.style.transform = 'translate3d(0,0,60px)';
            else if (d > 0) node.style.transform = `translate3d(0,${-d * 6}%,${-d * 55}px) rotateX(5deg)`;
            else node.style.transform = `translate3d(0,${-d * 3}%,${70 - d * 26}px) rotateX(${-(74 - d * 3)}deg)`;
            node.style.opacity = d < 0 ? String(Math.max(0, 0.48 + d * 0.12)) : '1';
            node.style.setProperty('--scr-dim', String(d > 0 ? Math.min(0.85, 0.2 + d * 0.08) : d < 0 ? 0.35 : 0));
            if (fresh) {
                node.dataset.i = String(i);
                const face = node.querySelector<HTMLElement>('.scr-face')!;
                const label = node.querySelector<HTMLElement>('.scr-label')!;
                // Только https без кавычек и скобок: адрес уходит внутрь url("…")
                const art = track && /^https:\/\/[^\s"'()\\]+$/.test(track.art) ? `url("${track.art}")` : '';
                face.style.backgroundImage = art;
                label.style.backgroundImage = art;
                void node.offsetWidth;
                node.classList.remove('scr-jump');
            }
        }
        const now = tracks[cur];
        title.textContent = now ? now.title : '';
        artist.textContent = now ? now.artist : '';
        counter.textContent = now ? `${cur + 1} ${text('из', 'of')} ${tracks.length}` : '';
    }

    function go(next: number): void {
        if (!tracks.length || leaving) return;
        const at = Math.max(0, Math.min(tracks.length - 1, next));
        if (at === cur) return;
        cur = at;
        lastUrl = tracks[at].url;
        place();
    }

    function message(line: string, again: boolean): void {
        title.textContent = line;
        artist.textContent = '';
        counter.textContent = '';
        retry.hidden = !again;
    }

    function load(): void {
        const mine = ++generation;
        tracks = [];
        retry.hidden = true;
        // Один пустой конверт, пока лайки едут
        for (const node of pool) {
            node.hidden = true;
            delete node.dataset.i;
        }
        layer!.classList.add('scr-empty');
        message(text('Достаю пластинки…', 'Pulling out records…'), false);
        const fail = (): void => {
            if (mine !== generation || !layer) return;
            message(text('Не получилось открыть ящик', 'Could not open the crate'), true);
        };
        const deck = host.__scDeck;
        if (!deck) {
            fail();
            return;
        }
        void deck.likes(200).then((list) => {
            if (mine !== generation || !layer) return;
            tracks = list.slice(0, 200);
            if (!tracks.length) {
                // Пустой список бывает и без входа, и при сбое, поэтому повтор предлагается тоже
                message(text('Лайкни пару треков, и ящик наполнится', 'Like a few tracks and the crate will fill up'), true);
                return;
            }
            layer.classList.remove('scr-empty');
            cur = Math.max(0, tracks.findIndex((item) => item.url === lastUrl));
            place();
        }).catch(fail);
    }

    function play(): void {
        const track = tracks[cur];
        const deck = host.__scDeck;
        if (!track || leaving || !deck) return;
        stopCoast();
        leaving = true;
        lastUrl = track.url;
        layer!.classList.add('scr-leaving');
        deck.play(track.url);
        playTimer = setTimeout(close, 600);
    }

    function stopCoast(): void {
        clearTimeout(coastTimer);
    }

    /** Раскрутили колесо быстро: ящик долистывает ещё несколько конвертов, всё медленнее */
    function coast(direction: number, steps: number, delay: number): void {
        coastTimer = setTimeout(() => {
            go(cur + direction);
            if (steps > 1) coast(direction, steps - 1, delay * 1.35);
        }, delay);
    }

    function onWheel(event: WheelEvent): void {
        event.preventDefault();
        const raw = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
        if (!raw) return;
        stopCoast();
        const direction = raw > 0 ? 1 : -1;
        // Щелчок колеса (строки или крупная дельта) это ровно один конверт, тачпад копит до шага
        if (event.deltaMode !== 0 || Math.abs(raw) >= 50) {
            const stamp = Date.now();
            streak = stamp - wheelAt < 70 && wheelSum === direction ? streak + 1 : 0;
            wheelAt = stamp;
            wheelSum = direction;
            go(cur + direction);
            if (streak >= 3 && !still) coast(direction, Math.min(8, streak - 1), 90);
            return;
        }
        streak = 0;
        wheelSum += raw;
        if (Math.abs(wheelSum) < 50) return;
        wheelSum = 0;
        go(cur + direction);
    }

    function jump(letter: string): void {
        clearTimeout(typedTimer);
        typed += letter.toLowerCase();
        typedTimer = setTimeout(() => (typed = ''), 700);
        // Первая буква ищет следующего, набор слова уточняет и может остаться на месте
        const start = typed.length === 1 ? cur + 1 : cur;
        for (let k = 0; k < tracks.length; k++) {
            const i = (start + k) % tracks.length;
            if (tracks[i].artist.toLowerCase().startsWith(typed) || tracks[i].title.toLowerCase().startsWith(typed)) {
                go(i);
                return;
            }
        }
    }

    /** Поверх ящика открыта строка Ctrl+K: клавиши и фокус её */
    function inBar(event: Event): boolean {
        return event.target instanceof Element && !!event.target.closest('.scb-root');
    }

    function onKey(event: KeyboardEvent): void {
        if (inBar(event)) return;
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        // Пока ящик открыт, клавиши плеера сайта молчат
        event.stopPropagation();
        const key = event.key;
        if (key === 'Escape') {
            event.preventDefault();
            close();
            return;
        }
        if (key === 'Tab') {
            event.preventDefault();
            const ring = [stage, retry, closer].filter((node) => !node.hidden);
            const at = ring.indexOf(document.activeElement as HTMLElement);
            ring[(at + (event.shiftKey ? ring.length - 1 : 1)) % ring.length].focus();
            return;
        }
        // Enter и пробел на кнопке нажимают её саму
        if ((key === 'Enter' || key === ' ') && (event.target === retry || event.target === closer)) return;
        const steps: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, PageDown: 10, PageUp: -10, Home: -tracks.length, End: tracks.length };
        if (key in steps) {
            stopCoast();
            go(cur + steps[key]);
        } else if (key === 'Enter' || (key === ' ' && !typed)) {
            if (!event.repeat) play();
        } else if (key.length === 1) {
            stopCoast();
            jump(key);
        } else return;
        event.preventDefault();
    }

    function onDown(event: PointerEvent): void {
        dragged = false;
        if (event.button !== 0) return;
        stopCoast();
        drag = { x: event.clientX, y: event.clientY, done: 0, moved: false };
    }

    function onMove(event: PointerEvent): void {
        if (!drag) return;
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        // Тянем на себя (вниз) или влево: следующий конверт
        const travel = Math.abs(dy) >= Math.abs(dx) ? dy : -dx;
        if (Math.abs(travel) > 6) drag.moved = true;
        const step = Math.trunc(travel / 36);
        if (step === drag.done) return;
        go(cur + step - drag.done);
        drag.done = step;
    }

    function onUp(): void {
        dragged = !!drag?.moved;
        drag = null;
    }

    function onClick(event: MouseEvent): void {
        // Щелчок после протаскивания это конец жеста, а не выбор
        if (dragged) {
            dragged = false;
            return;
        }
        const target = event.target as HTMLElement;
        if (target.closest('button')) return;
        const item = target.closest<HTMLElement>('.scr-item');
        if (item) {
            const i = Number(item.dataset.i);
            if (i === cur) play();
            else go(i);
        } else if (!target.closest('.scr-blank')) close();
    }

    function onFocus(event: FocusEvent): void {
        if (layer && !inBar(event) && event.target instanceof Node && !layer.contains(event.target)) stage.focus({ preventScroll: true });
    }

    function open(): void {
        ru = host.__scSiteTranslation?.language === 'ru';
        still = root.classList.contains('scm-reduce') || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
        returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        layer = make('div', still ? 'scr scr-still' : 'scr');
        layer.setAttribute('role', 'dialog');
        layer.setAttribute('aria-modal', 'true');
        layer.setAttribute('aria-label', text('Ящик с пластинками', 'Record crate'));
        stage = make('div', 'scr-stage');
        stage.tabIndex = 0;
        stage.setAttribute('role', 'group');
        stage.setAttribute('aria-label', text('Стрелки листают, буквы ищут, Enter включает', 'Arrows flip, letters search, Enter plays'));
        crate = make('div', 'scr-crate');
        const blank = make('div', 'scr-blank');
        blank.setAttribute('aria-hidden', 'true');
        crate.append(blank);
        pool = [];
        for (let k = 0; k < POOL; k++) {
            const node = make('div', 'scr-item');
            node.hidden = true;
            node.setAttribute('aria-hidden', 'true');
            const disc = make('div', 'scr-disc');
            disc.append(make('div', 'scr-label'));
            node.append(disc, make('div', 'scr-face'));
            pool.push(node);
            crate.append(node);
        }
        stage.append(crate);
        const info = make('div', 'scr-info');
        info.setAttribute('aria-live', 'polite');
        title = make('div', 'scr-title');
        artist = make('div', 'scr-artist');
        counter = make('div', 'scr-count');
        retry = make('button', 'scr-retry');
        retry.type = 'button';
        retry.textContent = text('Повторить', 'Retry');
        retry.addEventListener('click', () => {
            stage.focus({ preventScroll: true });
            load();
        });
        info.append(title, artist, counter, retry);
        closer = make('button', 'scr-close');
        closer.type = 'button';
        closer.textContent = text('Закрыть', 'Close');
        closer.setAttribute('aria-label', text('Закрыть ящик, Esc', 'Close the crate, Esc'));
        closer.addEventListener('click', close);
        layer.append(stage, info, closer);
        layer.addEventListener('wheel', onWheel, { passive: false });
        layer.addEventListener('pointerdown', onDown);
        layer.addEventListener('click', onClick);
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
        window.addEventListener('keydown', onKey, true);
        document.addEventListener('focusin', onFocus);
        document.body.append(layer);
        root.classList.add('scr-lock');
        stage.focus({ preventScroll: true });
        load();
    }

    function close(): void {
        if (!layer) return;
        generation++;
        stopCoast();
        clearTimeout(typedTimer);
        clearTimeout(playTimer);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        window.removeEventListener('keydown', onKey, true);
        document.removeEventListener('focusin', onFocus);
        layer.remove();
        layer = null;
        root.classList.remove('scr-lock');
        pool = [];
        tracks = [];
        typed = '';
        drag = null;
        leaving = false;
        streak = 0;
        wheelSum = 0;
        if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
        returnFocus = null;
    }

    host.__scCrate = {
        toggle() {
            if (layer) close();
            else open();
        },
    };
    host.__scCrateOff = () => {
        close();
        delete host.__scCrate;
    };
}

export function crateScript(): string {
    return `(${installCrate.toString()})()`;
}

export function crateCss(): string {
    const ease = 'cubic-bezier(.2,.8,.2,1)';
    const groove = 'repeating-radial-gradient(circle,#0b0b0b 0 1.4px,#1c1c1c 1.8px 2.6px)';
    const moving = '.scr,.scr-item,.scr-disc';
    return [
        'html.scr-lock{overflow:hidden!important}',
        '.scr{--scr-s:min(44vh,70vw);position:fixed;inset:0;z-index:2147482000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5vh;overflow:hidden;background:#000;color:#fff;user-select:none;touch-action:none;animation:scr-in .24s ease both}',
        '@keyframes scr-in{from{opacity:0}}',
        // Верх оставлен под конверты, что выглядывают сзади, и под выезжающую пластинку
        `.scr-stage{position:relative;width:var(--scr-s);height:var(--scr-s);margin-top:12vh;perspective:1400px;perspective-origin:50% -10%;outline:none}`,
        '.scr-crate,.scr-blank{position:absolute;inset:0;transform-style:preserve-3d}',
        '.scr-blank{display:none;border-radius:4px;background:#0d0d0d;box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)}',
        '.scr-empty .scr-blank{display:block}',
        `.scr-item{position:absolute;inset:0;transform-origin:50% 100%;cursor:pointer;transition:transform .34s ${ease},opacity .34s ${ease}}`,
        '.scr-item[hidden],.scr-retry[hidden]{display:none}',
        '.scr-item.scr-jump{transition:none}',
        '.scr-face{position:absolute;inset:0;z-index:1;border-radius:4px;background:#111 center/cover no-repeat;box-shadow:0 -1px 0 rgba(255,255,255,.14),0 -14px 30px -12px #000}',
        '.scr-face::after{content:"";position:absolute;inset:0;border-radius:inherit;background:#000;opacity:var(--scr-dim,0)}',
        // Рамку на конверте 3D режет соседями, поэтому фокус отмечен цветом счётчика
        '.scr-stage:focus-visible~.scr-info .scr-count{color:var(--sca-c1,#ff5500)}',
        `.scr-disc{position:absolute;inset:3%;border-radius:50%;opacity:0;background:${groove};box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);transition:transform .5s ${ease}}`,
        '.scr-label{position:absolute;inset:32%;border-radius:50%;background:var(--sca-c1,#ff5500) center/cover no-repeat}',
        '.scr-leaving .scr-cur .scr-disc{opacity:1;transform:translateY(-50%)}',
        '.scr-info{position:relative;z-index:1;width:min(560px,86vw);min-height:96px;text-align:center;text-shadow:0 2px 12px #000}',
        '.scr-title,.scr-artist{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
        '.scr-title{font-size:22px;line-height:30px;font-weight:800;letter-spacing:-.02em}',
        '.scr-artist{font-size:14px;line-height:22px;color:rgba(255,255,255,.6)}',
        '.scr-count{margin-top:8px;font-size:12px;line-height:16px;font-variant-numeric:tabular-nums;color:rgba(255,255,255,.38)}',
        '.scr-close,.scr-retry{all:unset;cursor:pointer;font-size:13px;font-weight:600}',
        '.scr-close{position:absolute;top:18px;right:22px;color:rgba(255,255,255,.45)}',
        '.scr-close:hover{color:#fff}',
        '.scr-retry{color:var(--sca-c1,#ff5500)}',
        '.scr-close:focus-visible,.scr-retry:focus-visible{outline:2px solid var(--sca-c1,#ff5500);outline-offset:4px;border-radius:2px}',
        `.scr-still,.scr-still .scr-item,.scr-still .scr-disc{animation:none;transition:none}`,
        `html.scm-reduce :is(${moving}){animation:none!important;transition:none!important}`,
        `@media (prefers-reduced-motion:reduce){${moving}{animation:none!important;transition:none!important}}`,
    ].join('\n');
}
