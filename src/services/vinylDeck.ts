// Живая пластинка сцены «Пластинка» (uiSkins.ts): вместо нарисованного псевдоэлемента в карточке волны лежит настоящий
// диск. Его крутят рукой (перемотка со звуком), у него есть игла, сторона Б за обложкой, редкие цвета и большой диск
// на весь экран, когда к мыши не прикасаются.
// Плеер берётся только из window.__scDeck (deck.ts) и в момент действия: волна ставит и убирает его сама
import type { DeckBridge, DeckNow } from './deck';
import type { SoundFxBridge } from './soundFx';

export interface VinylDeckOptions {
    /** Большой диск на весь экран через минуту без движения */
    idle: boolean;
}

const EASE = 'cubic-bezier(.2,.8,.2,1)';
const BODY = 'html body #sc-wave .scw-body';
const HAS = `${BODY}:has(>.vd-record)`;

function recordCss(): string[] {
    const cell = 'position:absolute;inset:auto;grid-area:1/1;align-self:center;justify-self:start;width:var(--scw-cover-size);height:var(--scw-cover-size)';
    return [
        // Цвет винила: обычный, цветной у любимых, золотой у заслушанных
        'html{--vd-g1:#0b0b0b;--vd-g2:#191919;--vd-shine:rgba(255,255,255,.13)}',
        'html[data-vinyl="color"]{--vd-g1:color-mix(in srgb,var(--sca-c1,#ff5500) 34%,rgba(0,0,0,.72));--vd-g2:color-mix(in srgb,var(--sca-c1,#ff5500) 62%,rgba(0,0,0,.5));--vd-shine:rgba(255,255,255,.24)}',
        'html[data-vinyl="gold"]{--vd-g1:#5a4312;--vd-g2:#a88332;--vd-shine:rgba(255,240,190,.42)}',
        `${HAS}::before,${HAS}::after{content:none!important;display:none!important}`,
        `${BODY}>.vd-record{${cell};z-index:0;border-radius:50%;translate:var(--vn-out,0) 0;transition:translate .8s ${EASE},scale .24s ${EASE};cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;outline:none}`,
        `${BODY}>.vd-record:focus-visible{outline:2px solid var(--sc2-focus,#fff);outline-offset:3px}`,
        `${BODY}>.vd-record[aria-disabled="true"]{cursor:default}`,
        '.vd-disc{position:absolute;inset:0;border-radius:50%;pointer-events:none;' +
            'background:conic-gradient(from 20deg,transparent 0 8%,var(--vd-shine) 13%,transparent 19% 56%,var(--vd-shine) 63%,transparent 70%),' +
            'repeating-radial-gradient(circle,var(--vd-g1) 0 1.4px,var(--vd-g2) 1.8px 2.6px);box-shadow:0 24px 50px -18px #000,inset 0 0 0 1px rgba(255,255,255,.07)}',
        '.vd-spin{position:absolute;inset:0;border-radius:50%;pointer-events:none;rotate:var(--vd-angle,0deg)}',
        '.vd-label{position:absolute;inset:32%;border-radius:50%;background:radial-gradient(circle,#050505 0 5%,rgba(0,0,0,.5) 5.5% 6.5%,transparent 7%),var(--sca-cover,linear-gradient(#f50,#a30)) center/cover}',
        // Метка на диске: без неё под рукой не видно, что дорожки крутятся
        '.vd-mark{position:absolute;left:50%;top:3%;width:2px;height:27%;margin-left:-1px;border-radius:2px;background:var(--sca-c1,#ff5500);opacity:0;transition:opacity .18s ease}',
        // Новый трек: пластинка заезжает в конверт и выезжает другой стороной. Возраст смены сдвигает фазу: пересборка блока не рвёт движение
        `html.sca-playing body #sc-wave.scw-turning .scw-body>.vd-record{animation:vd-out .7s ${EASE} calc(0s - var(--scw-age,0s)) both}`,
        '@keyframes vd-out{from{translate:0 0}}',
        '.vd-needle{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}',
        `.vd-arm{transform-origin:90px 4px;rotate:var(--vd-arm,-12deg);opacity:.5;transition:rotate .8s ${EASE},opacity .3s ease}`,
        '.vd-record.vd-down .vd-arm{opacity:1}',
        '.vd-arm line{stroke:#cfcfcf;stroke-width:1.5px;stroke-linecap:round;vector-effect:non-scaling-stroke}',
        '.vd-arm .vd-head{stroke:#fff;stroke-width:4px}',
        '.vd-needle circle{fill:#cfcfcf}',
    ];
}

function scratchCss(): string[] {
    const dim = ['>:not(.scw-body)', ' .scw-top', ' .scw-meta'].map((item) => `html.sc-scratch body #sc-wave${item}`);
    dim.push('html.sc-scratch body #sc-vibe', 'html.sc-scratch body #sc-foryou', 'html.sc-scratch body .l-sidebar-right', 'html.sc-scratch body .header');
    return [
        // Пауза снимает sca-playing, а диск под рукой должен остаться снаружи
        'html.sc-scratch body #sc-wave{--vn-out:calc(var(--scw-cover-size) * .46)}',
        'html.sc-scratch,html.sc-scratch *{cursor:grabbing!important;user-select:none!important;-webkit-user-select:none!important}',
        `html.sc-scratch body #sc-wave .scw-body>.vd-record{z-index:3;scale:1.12;animation:none!important}`,
        'html.sc-scratch .vd-record .vd-mark{opacity:1}',
        'html.sc-scratch .vd-record .vd-arm{transition-duration:.12s}',
        `${dim.join(',')}{opacity:.16!important}`,
        '.vd-time{position:absolute;left:50%;bottom:calc(100% + 8px);translate:-50% 0;pointer-events:none;white-space:nowrap;font-weight:800;font-size:40px;line-height:1;letter-spacing:-.04em;font-variant-numeric:tabular-nums;color:#fff;text-shadow:0 4px 24px #000;opacity:0;transition:opacity .16s ease}',
        'html.sc-scratch .vd-time{opacity:1}',
        'html.sc-scrub body #sc-wave .scw-body>:is(.vd-record,.vd-back){filter:brightness(.2)}',
    ];
}

function backCss(): string[] {
    const flipped = `${BODY}:has(>.vd-back.on)`;
    return [
        // Перспектива от центра обложки, иначе переворот косит вправо
        `${HAS}{perspective:700px;perspective-origin:calc(var(--scw-cover-size) / 2) 50%}`,
        `${HAS}>.scw-cover{backface-visibility:hidden;rotate:y 0deg;transition:rotate .5s ${EASE},transform .4s ${EASE},filter .22s ease!important}`,
        // С музыкой обложка вздрагивает на бите (aurora.ts), этот шаг остаётся коротким
        `html.sca-playing body #sc-wave .scw-body:has(>.vd-record)>.scw-cover{transition:rotate .5s ${EASE},transform 70ms ease-out,filter .22s ease!important}`,
        `${HAS}>.scw-cover[role="button"]{cursor:pointer}`,
        `${HAS}>.scw-cover:focus-visible{outline:2px solid var(--sc2-focus,#fff);outline-offset:3px}`,
        `${flipped}>.scw-cover{rotate:y 180deg;pointer-events:none}`,
        `${BODY}>.vd-back{position:absolute;inset:auto;grid-area:1/1;align-self:center;justify-self:start;z-index:2;box-sizing:border-box;width:var(--scw-cover-size);height:var(--scw-cover-size);padding:8px;border-radius:6px;background:#0d0d0d;box-shadow:0 18px 36px -18px #000,inset 0 0 0 1px rgba(255,255,255,.08);color:#fff;` +
            'display:flex;flex-direction:column;justify-content:space-between;text-align:left;font-size:11px;line-height:14px;cursor:pointer;backface-visibility:hidden;' +
            `rotate:y -180deg;visibility:hidden;pointer-events:none;transition:rotate .5s ${EASE},visibility 0s linear .5s}`,
        `${BODY}>.vd-back.on{rotate:y 0deg;visibility:visible;pointer-events:auto;transition:rotate .5s ${EASE},visibility 0s}`,
        '.vd-back :is(.vd-side,.vd-unit,.vd-first){white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:rgba(255,255,255,.6)}',
        '.vd-back .vd-count{font-size:30px;line-height:30px;font-weight:800;letter-spacing:-.04em;font-variant-numeric:tabular-nums;color:color-mix(in srgb,var(--sca-c1,#ff5500) 45%,#fff)}',
        '.vd-back .vd-acts{display:flex;gap:12px}',
        '.vd-back button{all:unset;font-size:11px;line-height:16px;font-weight:700;color:#fff;cursor:pointer}',
        '.vd-back button:hover{color:var(--sca-c1,#ff5500)}',
        '.vd-back button:focus-visible{outline:2px solid var(--sc2-focus,#fff);outline-offset:2px;border-radius:2px}',
    ];
}

function speedCss(): string[] {
    return [
        // Скорость под пластинкой: видна под мышью, а не на обычной скорости стоит всегда
        `${BODY}>.vd-rpm{position:absolute;inset:auto;grid-area:1/1;align-self:end;justify-self:start;translate:0 100%;z-index:4;display:flex;gap:2px;margin-left:-6px;padding-top:4px;opacity:0;pointer-events:none;transition:opacity .2s ease}`,
        `${BODY}:hover>.vd-rpm,${BODY}>.vd-rpm:is(:hover,:focus-within,.vd-odd){opacity:1;pointer-events:auto}`,
        `${BODY}>.vd-rpm[hidden]{display:none}`,
        `${BODY}>.vd-rpm button{all:unset;padding:3px 6px;border-radius:6px;font-size:11px;line-height:14px;font-weight:700;color:rgba(255,255,255,.42);white-space:nowrap;cursor:pointer;transition:color .16s ease}`,
        `${BODY}>.vd-rpm button:hover{color:#fff}`,
        `${BODY}>.vd-rpm [role="radiogroup"]{display:contents}`,
        `${BODY}>.vd-rpm button:is([aria-checked="true"],[aria-pressed="true"]){color:color-mix(in srgb,var(--sca-c1,#ff5500) 60%,#fff)}`,
        `${BODY}>.vd-rpm button:focus-visible{outline:2px solid var(--sc2-focus,#fff);outline-offset:-1px}`,
        'html:is(.sc-scratch,.sc-scrub) body #sc-wave .scw-body>.vd-rpm{opacity:0!important}',
    ];
}

function idleCss(): string[] {
    return [
        '#vd-idle{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#000;color:#fff;cursor:none;opacity:0;transition:opacity .8s ease;text-align:center;user-select:none}',
        '#vd-idle.on{opacity:1}',
        '#vd-idle.off{opacity:0;transition-duration:.24s}',
        // Уже уходит от движения мыши: страница под ним снова доступна
        '#vd-idle.pass{pointer-events:none}',
        '#vd-idle .vd-big{position:relative;flex:none;width:min(56vh,56vw);height:min(56vh,56vw);margin-bottom:32px}',
        '#vd-idle .vd-label{background-image:radial-gradient(circle,#050505 0 5%,rgba(0,0,0,.5) 5.5% 6.5%,transparent 7%),var(--vd-art,var(--sca-cover,linear-gradient(#f50,#a30)))}',
        '#vd-idle .vd-spin{animation:vd-turn 5.4s linear infinite;animation-play-state:paused}',
        'html.sca-playing:not(.sca-idle) #vd-idle .vd-spin{animation-play-state:running}',
        '@keyframes vd-turn{to{rotate:360deg}}',
        '#vd-idle p{margin:0;max-width:min(720px,80vw);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
        '#vd-idle .vd-title{font-size:18px;line-height:26px;font-weight:700;letter-spacing:-.01em}',
        '#vd-idle .vd-artist{font-size:14px;line-height:20px;color:rgba(255,255,255,.5)}',
        '#vd-idle .vd-line{height:26px;margin-top:20px;font-size:16px;line-height:26px;color:color-mix(in srgb,var(--sca-c1,#ff5500) 45%,#fff)}',
    ];
}

function calmCss(): string[] {
    const own = ['.vd-record', '.vd-back', '.vd-mark', '.vd-arm', '.vd-time', '#vd-idle'];
    const still = (root: string): string =>
        `${own.map((item) => (item === '.vd-record' || item === '.vd-back' ? `${root} body #sc-wave .scw-body.scw-body>${item}` : `${root} body ${item}`)).join(',')},` +
        `${root} body #sc-wave .scw-body.scw-body:has(>.vd-record)>.scw-cover{animation:none!important;transition:none!important}` +
        `${root} body #vd-idle .vd-spin{animation:none!important}` +
        `${root}.sc-scratch body #sc-wave .scw-body>.vd-record{scale:none}`;
    return [still('html.scm-reduce'), `@media (prefers-reduced-motion:reduce){${still('html')}}`];
}

/** Стили пластинки. Ложатся после sceneCss('vinyl'): размер и вылет диска берутся из её переменных */
export function vinylDeckCss(): string {
    return [...recordCss(), ...scratchCss(), ...backCss(), ...speedCss(), ...idleCss(), ...calmCss()].join('\n');
}

interface VinylWindow extends Window {
    __scVinylOff?: () => void;
    __scSoundFx?: SoundFxBridge;
    soundcloudAPI?: { command?(name: string): void };
    __scDeck?: DeckBridge;
    __scVolume?: () => number;
    __scSiteTranslation?: { language?: string };
}

/** Уходит на страницу текстом: ставит пластинку. Повторный вызов сначала убирает прошлую */
export function installVinylDeck(options: { idle: boolean }): void {
    const host = window as unknown as VinylWindow;
    const root = document.documentElement;
    host.__scVinylOff?.();

    const ru = host.__scSiteTranslation?.language === 'ru';
    const T = ru
        ? { record: 'Пластинка: перемотка', flip: 'Перевернуть: сторона Б', side: 'Сторона Б', speed: 'Скорость пластинки', reverb: 'реверб', lyrics: 'Текст', versions: 'Версии', of: 'из' }
        : { record: 'Record: seek', flip: 'Flip to side B', side: 'Side B', speed: 'Record speed', reverb: 'reverb', lyrics: 'Lyrics', versions: 'Versions', of: 'of' };
    // Оборот под рукой это 1,8 с музыки, как на 33 об/мин. Сам по себе диск крутится спокойнее, как в сцене
    const TURN_MUSIC = 1800;
    const TURN_SHOWN = 5400;
    const CLICK = 4;
    const GOLD = 100;
    const IDLE_AFTER = 60000;
    const IDLE_PAUSED = 30000;
    // Звук под рукой: из последних шести секунд, блоками по 1024 отсчёта, не быстрее восьми скоростей песни
    const KEEP = 6;
    const BLOCK = 1024;
    const SEAM = 0.02;
    const FASTEST = 8;

    interface Tap { context: AudioContext; gain: GainNode; node: ScriptProcessorNode; rows: Float32Array[]; at: number; filled: number }
    // at и want: где игла и куда её увела рука, отсчёты; speed: отсчётов записи на отсчёт звука; still: блоков подряд без движения
    interface Scratch { node: ScriptProcessorNode; out: GainNode; rows: Float32Array[] | null; noise: Float32Array; fade: number; at: number; want: number; speed: number; volume: number; still: number; ducked: boolean }
    interface Grab { id: number; duration: number; position: number; offset: number; playing: boolean; pointer: number; x: number; y: number; fromX: number; fromY: number; moved: boolean }
    interface Overlay { box: HTMLElement; title: HTMLElement; artist: HTMLElement; line: HTMLElement; x: number | null; y: number }

    let disposed = false;
    let section: HTMLElement | null = null;
    let cover: HTMLElement | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let trackId = 0;
    let playingShown = false;
    let grab: Grab | null = null;
    let tap: Tap | null = null;
    let scratch: Scratch | null = null;
    let fadeTimer: ReturnType<typeof setTimeout> | undefined;
    let fadeOut: Scratch | null = null;
    let own: AudioContext | null = null;
    let sleepTimer: ReturnType<typeof setTimeout> | undefined;
    let noise: Float32Array | null = null;
    let flipped = false;
    let lastFocus: 'record' | 'cover' | HTMLElement | null = null;
    // Счётчик играющего трека: один раз на трек, при возврате к нему читается заново вместе с новым прослушиванием
    let plays: { id: number; value: { count: number; firstAt: number } | null; failed: boolean } | null = null;
    // После стрелки плеер ещё секунду отвечает прежней позицией: следующий шаг считается от нужной
    let keyed: { id: number; ms: number; at: number } | null = null;
    let overlay: Overlay | null = null;
    let overlayGone: ReturnType<typeof setTimeout> | undefined;
    let lineTimer: ReturnType<typeof setTimeout> | undefined;
    let swallowTimer: ReturnType<typeof setTimeout> | undefined;
    let swallowing = false;
    let watching = false;
    let lastInput = Date.now();
    let pausedAt = 0;

    const deck = (): DeckBridge | undefined => host.__scDeck;
    const now = (): DeckNow | null => {
        try {
            return deck()?.now() ?? null;
        } catch {
            return null;
        }
    };
    const act = (run: (bridge: DeckBridge) => void): void => {
        const bridge = deck();
        if (!bridge) return;
        try {
            run(bridge);
        } catch (error) {
            console.warn('Пластинка: действие плеера не прошло', error);
        }
    };
    const calm = (): boolean => root.classList.contains('scm-reduce') || root.classList.contains('sca-fx-off') || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const clock = (ms: number): string => {
        const at = Math.max(0, Math.floor(ms / 1000));
        const hours = Math.floor(at / 3600);
        const minutes = Math.floor(at / 60) % 60;
        const two = (value: number): string => String(value).padStart(2, '0');
        return (hours ? hours + ':' + two(minutes) : String(minutes)) + ':' + two(at % 60);
    };
    const make = (tag: string, className: string, text = ''): HTMLElement => {
        const node = document.createElement(tag);
        node.className = className;
        if (text) node.textContent = text;
        return node;
    };
    const put = (node: Element, name: string, value: string): void => {
        if (node.getAttribute(name) !== value) node.setAttribute(name, value);
    };

    // ===== Диск =====
    // Узел один на всё время: блок волны пересобирается на каждое событие, а диск переезжает в новый целиком
    const record = make('div', 'vd-record');
    record.tabIndex = 0;
    record.setAttribute('role', 'slider');
    record.setAttribute('aria-label', T.record);
    record.setAttribute('aria-valuemin', '0');
    const spin = make('div', 'vd-spin');
    spin.append(make('div', 'vd-mark'), make('div', 'vd-label'));
    const time = make('div', 'vd-time');
    time.setAttribute('aria-hidden', 'true');
    const SVG = 'http://www.w3.org/2000/svg';
    const needle = document.createElementNS(SVG, 'svg');
    needle.setAttribute('class', 'vd-needle');
    needle.setAttribute('viewBox', '0 0 100 100');
    needle.setAttribute('aria-hidden', 'true');
    const arm = document.createElementNS(SVG, 'g');
    arm.setAttribute('class', 'vd-arm');
    for (const [from, to, name] of [[4, 47, ''], [47, 50, 'vd-head']] as const) {
        const line = document.createElementNS(SVG, 'line');
        line.setAttribute('x1', '90');
        line.setAttribute('x2', '90');
        line.setAttribute('y1', String(from));
        line.setAttribute('y2', String(to));
        if (name) line.setAttribute('class', name);
        arm.append(line);
    }
    const pivot = document.createElementNS(SVG, 'circle');
    pivot.setAttribute('cx', '90');
    pivot.setAttribute('cy', '4');
    pivot.setAttribute('r', '2.4');
    needle.append(arm, pivot);
    record.append(make('div', 'vd-disc'), spin, needle, time);

    // Вращение через Web Animations: анимация из CSS начиналась бы с нуля при каждом переезде узла
    let turning: Animation | null = null;
    try {
        turning = typeof spin.animate === 'function' ? spin.animate({ rotate: ['0deg', '360deg'] }, { duration: TURN_SHOWN, iterations: Infinity }) : null;
        turning?.pause();
    } catch {
        turning = null;
    }
    let angle = 0;
    function turnBy(degrees: number): void {
        if (turning) angle = ((Number(turning.currentTime ?? 0) % TURN_SHOWN) / TURN_SHOWN) * 360;
        angle = (((angle + degrees) % 360) + 360) % 360;
        if (turning) turning.currentTime = (angle / 360) * TURN_SHOWN;
        else spin.style.setProperty('--vd-angle', angle.toFixed(1) + 'deg');
    }
    function syncSpin(): void {
        if (!turning) return;
        const run = record.isConnected && !document.hidden && !grab && root.classList.contains('sca-playing') && !root.classList.contains('sca-idle') && !calm();
        if (run === (turning.playState === 'running')) return;
        if (run) turning.play();
        else turning.pause();
    }
    // Игла от внешней дорожки до края яблока; на паузе поднята и отведена за край диска
    function placeNeedle(position: number, duration: number, down: boolean): void {
        const part = duration > 0 ? Math.max(0, Math.min(1, position / duration)) : 0;
        record.classList.toggle('vd-down', down);
        const value = (down ? -3.5 + part * 30 : -12).toFixed(1) + 'deg';
        if (record.style.getPropertyValue('--vd-arm') !== value) record.style.setProperty('--vd-arm', value);
    }
    function describe(position: number, duration: number): void {
        put(record, 'aria-valuemax', String(Math.floor(Math.max(0, duration) / 1000)));
        put(record, 'aria-valuenow', String(Math.floor(Math.max(0, position) / 1000)));
        put(record, 'aria-valuetext', clock(position) + ' ' + T.of + ' ' + clock(duration));
    }

    // ===== Сторона Б =====
    const back = make('div', 'vd-back');
    back.setAttribute('role', 'group');
    back.setAttribute('aria-label', T.side);
    const count = make('div', 'vd-count');
    const unit = make('div', 'vd-unit');
    const first = make('div', 'vd-first');
    const acts = make('div', 'vd-acts');
    const textButton = (label: string, run: (bridge: DeckBridge) => void): HTMLButtonElement => {
        const node = make('button', '', label) as HTMLButtonElement;
        node.type = 'button';
        node.addEventListener('click', (event) => {
            event.stopPropagation();
            act(run);
        });
        return node;
    };
    const lyricsButton = textButton(T.lyrics, (bridge) => bridge.openLyrics());
    acts.append(lyricsButton, textButton(T.versions, (bridge) => bridge.openVersions()));
    back.append(make('div', 'vd-side', T.side), count, unit, first, acts);

    const unitOf = (value: number): string => {
        if (!ru) return value === 1 ? 'full play' : 'full plays';
        const ten = value % 10;
        const hundred = value % 100;
        return ten >= 2 && ten <= 4 && (hundred < 12 || hundred > 14) ? 'раза до конца' : 'раз до конца';
    };
    function paintBack(): void {
        const known = plays?.id === trackId ? plays : null;
        const value = known?.value ?? null;
        count.textContent = value ? value.count.toLocaleString(ru ? 'ru-RU' : 'en-US') : known?.failed ? '—' : '…';
        unit.textContent = value ? unitOf(value.count) : '';
        const date = value && value.firstAt > 0 ? new Date(value.firstAt).toLocaleDateString(ru ? 'ru-RU' : 'en-US', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '';
        first.textContent = date ? (ru ? 'впервые ' : 'since ') + date : '';
    }
    function loadPlays(id: number): void {
        if (plays?.id === id && !plays.failed) return;
        const slot: NonNullable<typeof plays> = { id, value: null, failed: false };
        plays = slot;
        const done = (value: { count: number; firstAt: number } | null): void => {
            if (disposed || plays !== slot) return;
            slot.value = value;
            slot.failed = !value;
            paintBack();
            paintVinyl(now());
        };
        try {
            const answer = deck()?.plays(id);
            if (answer) answer.then((value) => done({ count: Number(value?.count) || 0, firstAt: Number(value?.firstAt) || 0 }), () => done(null));
            else done(null);
        } catch {
            done(null);
        }
    }
    function paintVinyl(track: DeckNow | null): void {
        const heard = track && plays?.id === track.id ? plays.value?.count ?? 0 : 0;
        const kind = heard >= GOLD ? 'gold' : track?.liked ? 'color' : 'black';
        if (root.dataset.vinyl !== kind) root.dataset.vinyl = kind;
    }
    function flip(on: boolean): void {
        if (on === flipped || (on && !trackId)) return;
        flipped = on;
        const held = back.contains(document.activeElement);
        if (on) {
            loadPlays(trackId);
            paintBack();
            document.addEventListener('keydown', onBackKey, true);
        } else document.removeEventListener('keydown', onBackKey, true);
        back.classList.toggle('on', on);
        dressCover();
        if (on) lyricsButton.focus({ preventScroll: true });
        else if (held) cover?.focus({ preventScroll: true });
    }
    function onBackKey(event: KeyboardEvent): void {
        // Окно или меню поверх закрывается первым
        if (event.key !== 'Escape' || grab || overlay || busy()) return;
        event.preventDefault();
        event.stopPropagation();
        flip(false);
    }
    back.addEventListener('click', (event) => {
        event.stopPropagation();
        flip(false);
    });
    // Обложка принадлежит волне и пересоздаётся с блоком: здесь ей даётся только роль кнопки
    function dressCover(): void {
        if (!cover) return;
        if (!trackId) {
            stripCover();
            return;
        }
        put(cover, 'role', 'button');
        put(cover, 'aria-label', T.flip);
        put(cover, 'aria-expanded', String(flipped));
        put(cover, 'tabindex', flipped ? '-1' : '0');
    }
    function stripCover(): void {
        for (const name of ['role', 'aria-label', 'aria-expanded', 'tabindex']) cover?.removeAttribute(name);
    }
    function onSectionClick(event: MouseEvent): void {
        if (!(event.target instanceof Element) || !cover?.contains(event.target)) return;
        const control = event.target.closest('a,button,input,[data-act]');
        if (control && cover.contains(control)) return;
        flip(!flipped);
    }
    function onSectionKey(event: KeyboardEvent): void {
        if (event.target !== cover || (event.key !== 'Enter' && event.key !== ' ')) return;
        event.preventDefault();
        event.stopPropagation();
        flip(!flipped);
    }

    // ===== Скорость =====
    // Словами, как такие версии подписывают на самом SoundCloud. Тон едет вместе со скоростью, тоже как у пластинки
    const rpm = make('div', 'vd-rpm');
    const rates = make('div', '');
    rates.setAttribute('role', 'radiogroup');
    rates.setAttribute('aria-label', T.speed);
    rpm.append(rates);
    const speeds = ([[0.85, 'slowed'], [1, '33'], [1.2, 'sped up']] as const).map(([rate, name]) => {
        const node = make('button', '', name) as HTMLButtonElement;
        node.type = 'button';
        node.setAttribute('role', 'radio');
        node.addEventListener('click', (event) => {
            event.stopPropagation();
            act((bridge) => void bridge.speed(rate));
            paintSpeed();
        });
        rates.append(node);
        return { rate, node };
    });
    // Реверб рядом со slowed: их слушают вместе. Сохраняет выбор клиент
    const hall = make('button', '', T.reverb) as HTMLButtonElement;
    hall.type = 'button';
    hall.addEventListener('click', (event) => {
        event.stopPropagation();
        const fx = host.__scSoundFx;
        if (fx) host.soundcloudAPI?.command?.(fx.toggleReverb() ? 'reverb-on' : 'reverb-off');
        paintSpeed();
    });
    rpm.append(hall);
    function paintSpeed(): void {
        let rate = 1;
        try {
            rate = deck()?.speed?.() ?? 1;
        } catch {
            // моста ещё нет: скорость обычная
        }
        rpm.hidden = !trackId;
        const echo = (host.__scSoundFx?.state().reverb ?? 0) > 0;
        rpm.classList.toggle('vd-odd', rate !== 1 || echo);
        hall.hidden = !host.__scSoundFx;
        put(hall, 'aria-pressed', String(echo));
        for (const item of speeds) put(item.node, 'aria-checked', String(item.rate === rate));
        // Диск крутится быстрее и медленнее вместе с музыкой. Сеттер playbackRate сбивал бы угол
        if (turning && turning.playbackRate !== rate) turning.updatePlaybackRate(rate);
    }

    // ===== Место в карточке волны =====
    function attach(): void {
        const body = section?.querySelector<HTMLElement>('.scw-body');
        if (!body) return;
        const nextCover = body.querySelector<HTMLElement>(':scope>.scw-cover');
        if (record.parentElement !== body || back.parentElement !== body || nextCover !== cover) {
            const focus = lastFocus;
            cover = nextCover;
            if (record.parentElement !== body) body.append(record);
            if (back.parentElement !== body) body.append(back);
            if (rpm.parentElement !== body) body.append(rpm);
            dressCover();
            // Пересборка снимает фокус вместе с узлом
            if (focus && (document.activeElement === document.body || !document.activeElement)) (focus === 'record' ? record : focus === 'cover' ? cover : focus)?.focus({ preventScroll: true });
        }
        update();
    }
    const rebuilt = new MutationObserver(attach);
    function onFocusIn(event: FocusEvent): void {
        const node = event.target;
        lastFocus = node === record ? 'record' : node === cover ? 'cover' : node instanceof HTMLElement && back.contains(node) ? node : null;
    }
    function onFocusOut(event: FocusEvent): void {
        // Узел сняли вместе с блоком: фокус не ушёл сам, его вернёт attach
        const node = event.target as Node;
        queueMicrotask(() => {
            if (node.isConnected && document.activeElement !== node && !section?.contains(document.activeElement)) lastFocus = null;
        });
    }
    function find(): void {
        // Уход с главной только вынимает блок из страницы, обратно встаёт тот же: наблюдатель на нём остаётся
        const found = document.getElementById('sc-wave');
        if (found && found !== section) {
            leaveSection();
            section = found;
            rebuilt.observe(found, { childList: true });
            found.addEventListener('click', onSectionClick);
            found.addEventListener('keydown', onSectionKey);
            found.addEventListener('focusin', onFocusIn);
            found.addEventListener('focusout', onFocusOut);
        }
        if (found && !found.contains(record)) attach();
    }
    function leaveSection(): void {
        rebuilt.disconnect();
        section?.removeEventListener('click', onSectionClick);
        section?.removeEventListener('keydown', onSectionKey);
        section?.removeEventListener('focusin', onFocusIn);
        section?.removeEventListener('focusout', onFocusOut);
        section = null;
        stripCover();
        cover = null;
        lastFocus = null;
    }

    // ===== Такт: раз в секунду с музыкой, раз в две без неё, в скрытом окне стоит =====
    function update(): void {
        const track = now();
        const id = track?.id ?? 0;
        if (id !== trackId) {
            trackId = id;
            keyed = null;
            flip(false);
            dropTap();
            if (id) loadPlays(id);
            dressCover();
        }
        playingShown = track?.playing ?? false;
        put(record, 'aria-disabled', String(!track));
        if (!grab) {
            placeNeedle(track?.positionMs ?? 0, track?.durationMs ?? 0, playingShown);
            describe(track?.positionMs ?? 0, track?.durationMs ?? 0);
        }
        paintVinyl(track);
        paintSpeed();
        syncSpin();
        // Запись идёт, пока пластинка на странице: схватить её могут в любой миг, а на паузе последние секунды остаются
        if (!record.isConnected) dropTap();
        else if (playingShown && !grab) listen();
        if (options.idle) idleStep(track);
    }
    function tick(): void {
        timer = undefined;
        if (disposed || document.hidden) return;
        find();
        update();
        schedule();
    }
    function schedule(): void {
        if (timer !== undefined) clearTimeout(timer);
        timer = disposed || document.hidden ? undefined : setTimeout(tick, playingShown || overlay ? 1000 : 2000);
    }
    let musicClass = root.classList.contains('sca-playing');
    const rootWatch = new MutationObserver(() => {
        const music = root.classList.contains('sca-playing');
        if (music !== musicClass) {
            musicClass = music;
            tick();
            return;
        }
        syncSpin();
    });
    function onVisibility(): void {
        if (document.hidden) {
            release(true);
            dropTap();
            closeIdle('now');
            watchInput(false);
            syncSpin();
            schedule();
        } else {
            lastInput = Date.now();
            tick();
        }
    }

    // ===== Звук под рукой =====
    // AudioWorklet не пускает CSP сайта. От регулятора сайта отводится ветка, сама цепочка сайта не меняется
    function listen(): void {
        try {
            const site = deck()?.audio() ?? null;
            if (tap && site && tap.gain === site.gain) return;
            dropTap();
            if (!site) return;
            const { context, gain } = site;
            const size = Math.ceil(context.sampleRate * KEEP);
            const node = context.createScriptProcessor(4096, 2, 2);
            const mine: Tap = { context, gain, node, rows: [new Float32Array(size), new Float32Array(size)], at: 0, filled: 0 };
            node.onaudioprocess = (event) => {
                const input = event.inputBuffer;
                // Свой выход молчит: музыка и так идёт по цепочке сайта
                for (let i = 0; i < event.outputBuffer.numberOfChannels; i++) event.outputBuffer.getChannelData(i).fill(0);
                // Под рукой музыка приглушена: в запись она не идёт
                if (grab?.moved) return;
                const left = input.getChannelData(0);
                const sides = [left, input.numberOfChannels > 1 ? input.getChannelData(1) : left];
                // Тишина паузы не вытесняет последние секунды музыки
                if (!left.some((value) => Math.abs(value) > 0.0001) && !sides[1].some((value) => Math.abs(value) > 0.0001)) return;
                for (let i = 0; i < left.length; i++) {
                    mine.rows[0][mine.at] = sides[0][i];
                    mine.rows[1][mine.at] = sides[1][i];
                    mine.at = (mine.at + 1) % size;
                }
                mine.filled = Math.min(size, mine.filled + left.length);
            };
            tap = mine;
            gain.connect(node);
            node.connect(context.destination);
        } catch {
            dropTap();
        }
    }
    function dropTap(): void {
        const mine = tap;
        tap = null;
        if (!mine) return;
        mine.node.onaudioprocess = null;
        try {
            mine.gain.disconnect(mine.node);
        } catch {
            // регулятор прошлого трека уже снят сайтом
        }
        try {
            mine.node.disconnect();
        } catch {
            // ветка и не была подключена
        }
    }
    // Пластинка звучит сама, в своём контексте: читает последние секунды песни с той скоростью и в ту сторону, куда идёт рука
    function startSound(): void {
        endSound(true);
        try {
            const volume = host.__scVolume?.() ?? 1;
            if (volume === 0 || typeof AudioContext !== 'function') return;
            const rate = tap?.context.sampleRate ?? 44100;
            if (!own || own.sampleRate !== rate) {
                void own?.close().catch(() => undefined);
                own = new AudioContext({ sampleRate: rate, latencyHint: 'interactive' });
            }
            if (sleepTimer !== undefined) clearTimeout(sleepTimer);
            void own.resume().catch(() => undefined);
            const rows = cutLoop(rate);
            const out = own.createGain();
            const node = own.createScriptProcessor(BLOCK, 1, 2);
            const length = rows ? rows[0].length : rate;
            const mine: Scratch = { node, out, rows, noise: grooves(rate), fade: Math.floor(rate * SEAM), at: length - 1, want: length - 1, speed: 0, volume, still: 5, ducked: false };
            node.onaudioprocess = (event) => play(mine, event.outputBuffer);
            node.connect(out);
            out.connect(own.destination);
            scratch = mine;
        } catch {
            endSound(true);
        }
    }
    /** Последние секунды песни петлёй: конец сведён с началом, и на стыке не щёлкает. Мало записано: null, останется шорох дорожек */
    function cutLoop(rate: number): Float32Array[] | null {
        if (!tap || tap.filled < rate * 0.5) return null;
        const { rows, at, filled } = tap;
        const size = rows[0].length;
        const seam = Math.floor(rate * SEAM);
        return rows.map((row) => {
            const line = new Float32Array(filled);
            const begin = (at - filled + size) % size;
            const first = Math.min(filled, size - begin);
            line.set(row.subarray(begin, begin + first));
            line.set(row.subarray(0, filled - first), first);
            for (let i = 0; i < seam; i++) line[filled - seam + i] = line[filled - seam + i] * (1 - i / seam) + line[i] * (i / seam);
            return line;
        });
    }
    // Шорох дорожек читается с той же скоростью, что и музыка: быстрее рука, выше «вжик». Он же звучит, когда записи нет
    function grooves(rate: number): Float32Array {
        if (noise?.length === rate) return noise;
        noise = new Float32Array(rate);
        let soft = 0;
        for (let i = 0; i < rate; i++) {
            soft += (Math.random() * 2 - 1 - soft) * 0.35;
            noise[i] = soft;
        }
        return noise;
    }
    function play(mine: Scratch, output: AudioBuffer): void {
        const left = output.getChannelData(0);
        const right = output.getChannelData(1);
        const count = left.length;
        // Рука присылает место рывками: догоняем его за полтора блока, скорость внутри блока меняется плавно
        const target = Math.max(-FASTEST, Math.min(FASTEST, (mine.want - mine.at) / (count * 1.5)));
        const from = mine.speed;
        const line = mine.rows;
        const total = line ? line[0].length - mine.fade : 1;
        const grit = (line ? 0.1 : 0.3) * mine.volume;
        for (let i = 0; i < count; i++) {
            const speed = from + ((target - from) * (i + 1)) / count;
            const pace = Math.abs(speed);
            mine.at += speed;
            const cell = Math.floor(mine.at);
            const part = mine.at - cell;
            const hiss = mine.noise[((cell % mine.noise.length) + mine.noise.length) % mine.noise.length] * grit * Math.min(1, pace / 2);
            // Диск почти стоит: звук уходит в ноль, а не гудит одной нотой
            const loud = Math.min(1, pace / 0.25);
            if (line) {
                const near = mine.fade + ((((cell - mine.fade) % total) + total) % total);
                const next = near + 1 < line[0].length ? near + 1 : mine.fade;
                left[i] = (line[0][near] + (line[0][next] - line[0][near]) * part) * loud + hiss;
                right[i] = (line[1][near] + (line[1][next] - line[1][near]) * part) * loud + hiss;
            } else left[i] = right[i] = hiss;
        }
        mine.speed = target;
        // Крутят: музыка молчит, слышно только пластинку. Рука встала: через миг песня снова слышна
        mine.still = Math.abs(target) > 0.04 ? 0 : mine.still + 1;
        const quiet = mine === scratch && mine.still < 5;
        if (quiet !== mine.ducked) {
            mine.ducked = quiet;
            act((bridge) => bridge.duck(quiet ? 0 : 1));
        }
    }
    /** Затихание за 40 мс, чтобы отпускание не щёлкало; now: снять сразу */
    function endSound(now: boolean): void {
        const mine = scratch;
        scratch = null;
        if (mine && own) {
            cutFade();
            fadeOut = mine;
            if (mine.ducked) act((bridge) => bridge.duck(1));
            mine.ducked = false;
            try {
                mine.out.gain.setTargetAtTime(0, own.currentTime, 0.012);
            } catch {
                // без плавности: ветка снимается следом
            }
            fadeTimer = setTimeout(cutFade, 60);
            // Свой контекст между движениями спит и звуковую карту не держит
            if (sleepTimer !== undefined) clearTimeout(sleepTimer);
            sleepTimer = setTimeout(() => void own?.suspend().catch(() => undefined), 1500);
        }
        if (now) cutFade();
    }
    function cutFade(): void {
        if (fadeTimer !== undefined) clearTimeout(fadeTimer);
        fadeTimer = undefined;
        try {
            if (fadeOut) fadeOut.node.onaudioprocess = null;
            fadeOut?.node.disconnect();
            fadeOut?.out.disconnect();
        } catch {
            // уже снята
        }
        fadeOut = null;
    }

    // ===== Пластинка под рукой =====
    function onDown(event: PointerEvent): void {
        if (event.button !== 0 || event.isPrimary === false || grab) return;
        const track = now();
        if (!track) return;
        keyed = null;
        grab = { id: track.id, duration: track.durationMs, position: track.positionMs, offset: 0, playing: track.playing, pointer: event.pointerId, x: event.clientX, y: event.clientY, fromX: event.clientX, fromY: event.clientY, moved: false };
        // Музыка под рукой не останавливается. Указатель не захватывается: волна пересобирает блок и сняла бы захват вместе с узлом
        document.addEventListener('pointermove', onDrag, true);
        document.addEventListener('pointerup', onUp, true);
        document.addEventListener('pointercancel', onCancel, true);
        document.addEventListener('keydown', onGrabKey, true);
        window.addEventListener('blur', onBlur);
        startSound();
        syncSpin();
    }
    /** Место в треке: где песня сейчас плюс накрученное рукой. Последние полсекунды не отдаются: перемотка в конец включила бы следующий трек */
    function aim(held: Grab, playedMs: number, music: number): number {
        return Math.max(0, Math.min(Math.max(0, held.duration - 500), playedMs + held.offset + music));
    }
    function onDrag(event: PointerEvent): void {
        const held = grab;
        // Диска нет на странице (ушли с главной): крутить нечего
        if (!held || event.pointerId !== held.pointer || !record.isConnected) return;
        // Песня играет и под рукой: доиграла до следующей, значит, крутить уже нечего
        const live = now();
        if (live?.id !== held.id) {
            release(true);
            return;
        }
        if (!held.moved) {
            if (Math.hypot(event.clientX - held.fromX, event.clientY - held.fromY) < CLICK) return;
            held.moved = true;
            root.classList.add('sc-scratch');
        }
        // Центр берётся на каждом шаге: диск ещё выезжает, и сам выезд поворотом считаться не должен
        const rect = record.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const before = Math.atan2(held.y - cy, held.x - cx);
        const after = Math.atan2(event.clientY - cy, event.clientX - cx);
        // У самого центра угол скачет от дрожания руки
        const near = Math.min(Math.hypot(held.x - cx, held.y - cy), Math.hypot(event.clientX - cx, event.clientY - cy)) < 6;
        held.x = event.clientX;
        held.y = event.clientY;
        if (!near) {
            let delta = ((after - before) * 180) / Math.PI;
            if (delta > 180) delta -= 360;
            else if (delta < -180) delta += 360;
            const music = (delta / 360) * TURN_MUSIC;
            held.offset = aim(held, live.positionMs, music) - live.positionMs;
            if (scratch && own) scratch.want += (music / 1000) * own.sampleRate;
            turnBy(delta);
        }
        held.position = aim(held, live.positionMs, 0);
        const text = clock(held.position);
        if (time.textContent !== text) time.textContent = text;
        placeNeedle(held.position, held.duration, true);
        describe(held.position, held.duration);
    }
    function release(cancelled: boolean): void {
        const held = grab;
        if (!held) return;
        grab = null;
        document.removeEventListener('pointermove', onDrag, true);
        document.removeEventListener('pointerup', onUp, true);
        document.removeEventListener('pointercancel', onCancel, true);
        document.removeEventListener('keydown', onGrabKey, true);
        window.removeEventListener('blur', onBlur);
        root.classList.remove('sc-scratch');
        endSound(false);
        // Трек сменился под рукой: ни позиция, ни пауза к новому уже не относятся. Оборванное движение ничего не меняет
        const live = now();
        if (!cancelled && live?.id === held.id) {
            if (held.moved) act((bridge) => bridge.seek(Math.round(aim(held, live.positionMs, 0))));
            // Нажатие без движения это пауза или «играть»
            else act((bridge) => bridge.setPlaying(!held.playing));
        }
        if (disposed) return;
        syncSpin();
        schedule();
    }
    function onUp(event: PointerEvent): void {
        if (grab && event.pointerId === grab.pointer) release(false);
    }
    function onCancel(event: PointerEvent): void {
        if (grab && event.pointerId === grab.pointer) release(true);
    }
    function onBlur(): void {
        release(true);
    }
    function onGrabKey(event: KeyboardEvent): void {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        release(true);
    }
    record.addEventListener('pointerdown', onDown);
    record.addEventListener('keydown', (event) => {
        if (event.ctrlKey || event.altKey || event.metaKey) return;
        const step = ({ ArrowRight: 5000, ArrowUp: 5000, ArrowLeft: -5000, ArrowDown: -5000 } as Record<string, number>)[event.key];
        if (!step && event.key !== ' ') return;
        // Пробел и стрелки сайт понимает и сам: без остановки сработали бы дважды
        event.preventDefault();
        event.stopPropagation();
        const track = now();
        if (!track || grab) return;
        if (!step) {
            if (!event.repeat) act((bridge) => bridge.setPlaying(!track.playing));
            return;
        }
        const from = keyed && keyed.id === track.id && Date.now() - keyed.at < 700 ? keyed.ms : track.positionMs;
        const ms = Math.max(0, Math.min(Math.max(0, track.durationMs - 500), from + step));
        keyed = { id: track.id, ms, at: Date.now() };
        act((bridge) => bridge.seek(ms));
        placeNeedle(ms, track.durationMs, track.playing);
        describe(ms, track.durationMs);
    });

    // ===== Диск на весь экран, пока к клиенту не прикасаются =====
    function busy(): boolean {
        if (document.fullscreenElement) return true;
        const shown = (node: Element): boolean => (typeof node.checkVisibility === 'function' ? node.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : true);
        return [...document.querySelectorAll('.scc,.scw-dialog,.scw-menu,[role="dialog"],[role="menu"],[aria-modal="true"],.modal,.dropdownMenu,.queue.m-visible')].some((node) => !record.contains(node) && shown(node));
    }
    function typing(): boolean {
        const node = document.activeElement;
        // Страница сайта в iframe своих движений сюда не отдаёт: там бездействие не видно
        if (document.body.classList.contains('crossfade-iframe-active') || node instanceof HTMLIFrameElement) return true;
        if (!(node instanceof HTMLElement)) return false;
        const field = node instanceof HTMLInputElement && !['button', 'checkbox', 'radio', 'range', 'submit'].includes(node.type);
        return field || node instanceof HTMLTextAreaElement || node instanceof HTMLSelectElement || node.isContentEditable === true || node.closest('[contenteditable=""],[contenteditable="true"]') !== null;
    }
    // Настройки, история и панель это другие страницы окна, их мышь сюда не доходит. Вернулся фокус: человек здесь
    function onFocus(): void {
        lastInput = Date.now();
        closeIdle('now');
    }
    function touched(): void {
        lastInput = Date.now();
    }
    function watchInput(on: boolean): void {
        if (on === watching) return;
        watching = on;
        if (on) lastInput = Date.now();
        for (const name of ['pointermove', 'pointerdown', 'keydown', 'wheel']) {
            if (on) document.addEventListener(name, touched, { capture: true, passive: true });
            else document.removeEventListener(name, touched, true);
        }
    }
    function idleStep(track: DeckNow | null): void {
        // Без музыки ждать нечего: движения мыши слушаются только пока трек играет
        watchInput(!!track?.playing);
        if (overlay) {
            if (track?.playing) pausedAt = 0;
            else if (!pausedAt) pausedAt = Date.now();
            if (!track || (pausedAt && Date.now() - pausedAt >= IDLE_PAUSED) || busy()) closeIdle('fade');
            else paintIdle(track);
            return;
        }
        if (track?.playing && Date.now() - lastInput >= IDLE_AFTER && !grab && !typing() && !busy()) openIdle(track);
    }
    function openIdle(track: DeckNow): void {
        dropOverlay();
        endSwallow();
        const box = make('div', '');
        box.id = 'vd-idle';
        box.setAttribute('aria-hidden', 'true');
        const big = make('div', 'vd-big');
        const turn = make('div', 'vd-spin');
        turn.append(make('div', 'vd-label'));
        big.append(make('div', 'vd-disc'), turn);
        const title = make('p', 'vd-title');
        const artist = make('p', 'vd-artist');
        const line = make('p', 'vd-line');
        box.append(big, title, artist, line);
        overlay = { box, title, artist, line, x: null, y: 0 };
        pausedAt = 0;
        document.body.append(box);
        paintIdle(track);
        void box.offsetWidth;
        box.classList.add('on');
        // Окно ловит раньше документа: страница под диском нажатия не увидит
        swallowing = true;
        for (const name of guarded) window.addEventListener(name, guard, { capture: true, passive: false });
        window.addEventListener('blur', endSwallowOnBlur);
        schedule();
    }
    function paintIdle(track: DeckNow): void {
        if (!overlay) return;
        const { box, title, artist } = overlay;
        if (title.textContent !== track.title) title.textContent = track.title;
        if (artist.textContent !== track.artist) artist.textContent = track.artist;
        let art = '';
        try {
            const url = new URL(track.art);
            if (url.protocol === 'https:') art = 'url("' + url.href.replace(/["\\\s]/g, encodeURIComponent) + '")';
        } catch {
            // обложки нет: остаётся та, что нашло оформление
        }
        if (box.style.getPropertyValue('--vd-art') !== art) {
            if (art) box.style.setProperty('--vd-art', art);
            else box.style.removeProperty('--vd-art');
        }
        paintLine(track);
    }
    // Строка ставится тактом, а таймер нужен, только если следующая начнётся раньше него
    function paintLine(track: DeckNow): void {
        if (lineTimer !== undefined) clearTimeout(lineTimer);
        lineTimer = undefined;
        if (!overlay) return;
        let rows: Array<{ at: number; text: string }> = [];
        try {
            rows = deck()?.lyrics()?.synced ?? [];
        } catch {
            // текста ещё нет
        }
        let index = -1;
        while (index + 1 < rows.length && rows[index + 1].at <= track.positionMs) index++;
        const text = rows[index]?.text ?? '';
        if (overlay.line.textContent !== text) overlay.line.textContent = text;
        const wait = (rows[index + 1]?.at ?? Infinity) - track.positionMs;
        if (!track.playing || wait > 1000) return;
        lineTimer = setTimeout(() => {
            const fresh = now();
            if (fresh) paintLine(fresh);
        }, Math.max(30, wait));
    }
    /** fade: плавно; now: сразу убрать узел */
    function closeIdle(how: 'fade' | 'now'): void {
        const own = overlay;
        if (!own) {
            if (how === 'now') {
                dropOverlay();
                endSwallow();
            }
            return;
        }
        overlay = null;
        lastInput = Date.now();
        if (lineTimer !== undefined) clearTimeout(lineTimer);
        lineTimer = undefined;
        own.box.classList.remove('on');
        own.box.classList.add('off');
        if (how === 'now') {
            own.box.remove();
            endSwallow();
            return;
        }
        endSwallow();
        own.box.classList.add('pass');
        overlayGone = setTimeout(dropOverlay, calm() ? 0 : 260);
    }
    function dropOverlay(): void {
        if (overlayGone !== undefined) clearTimeout(overlayGone);
        overlayGone = undefined;
        if (!overlay) document.getElementById('vd-idle')?.remove();
    }
    const guarded = ['pointermove', 'pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'auxclick', 'dblclick', 'contextmenu', 'keydown', 'keypress', 'keyup', 'wheel'];
    function guard(event: Event): void {
        const { type } = event;
        if (type === 'pointermove') {
            if (!overlay) return;
            const { clientX, clientY } = event as PointerEvent;
            // Появление узла под неподвижной мышью само присылает движение: первая точка только запоминается
            if (overlay.x === null) {
                overlay.x = clientX;
                overlay.y = clientY;
            } else if (Math.hypot(clientX - overlay.x, clientY - overlay.y) > 6) closeIdle('fade');
            return;
        }
        // Медиаклавиши управляют музыкой, а не экраном
        if (event instanceof KeyboardEvent && /^(Media|Audio)/.test(event.key)) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (overlay && (type === 'pointerdown' || type === 'mousedown' || type === 'keydown' || type === 'wheel')) {
            closeIdle('fade');
            // Закрывшее нажатие глотается до конца: отпускание и клик достались бы странице
            holdSwallow(type === 'wheel' ? 200 : 0);
        } else if (!overlay && (type === 'keyup' || type === 'pointerup' || type === 'mouseup' || type === 'click')) holdSwallow(60);
    }
    function holdSwallow(ms: number): void {
        if (!swallowing) {
            swallowing = true;
            for (const name of guarded) window.addEventListener(name, guard, { capture: true, passive: false });
            window.addEventListener('blur', endSwallowOnBlur);
        }
        if (swallowTimer !== undefined) clearTimeout(swallowTimer);
        swallowTimer = ms ? setTimeout(endSwallow, ms) : undefined;
    }
    function endSwallow(): void {
        if (swallowTimer !== undefined) clearTimeout(swallowTimer);
        swallowTimer = undefined;
        if (!swallowing) return;
        swallowing = false;
        for (const name of guarded) window.removeEventListener(name, guard, true);
        window.removeEventListener('blur', endSwallowOnBlur);
    }
    function endSwallowOnBlur(): void {
        // Диск ещё на экране: другое окно в фокусе ему не мешает
        if (!overlay) endSwallow();
    }

    rootWatch.observe(root, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    host.__scVinylOff = () => {
        release(true);
        disposed = true;
        host.__scVinylOff = undefined;
        if (timer !== undefined) clearTimeout(timer);
        rootWatch.disconnect();
        document.removeEventListener('visibilitychange', onVisibility);
        window.removeEventListener('focus', onFocus);
        flip(false);
        leaveSection();
        dropTap();
        endSound(true);
        if (sleepTimer !== undefined) clearTimeout(sleepTimer);
        void own?.close().catch(() => undefined);
        own = null;
        closeIdle('now');
        watchInput(false);
        turning?.cancel();
        record.remove();
        back.remove();
        rpm.remove();
        root.classList.remove('sc-scratch');
        delete root.dataset.vinyl;
    };
    tick();
}

export function vinylDeckScript(on: boolean, options: VinylDeckOptions): string {
    if (!on) return 'void(window.__scVinylOff&&window.__scVinylOff())';
    return `(${installVinylDeck.toString()})(${JSON.stringify({ idle: options.idle === true })})`;
}
