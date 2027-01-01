// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DeckBridge, DeckNow } from './deck';
import { vinylDeckCss, vinylDeckScript } from './vinylDeck';

const root = document.documentElement;
const host = window as unknown as { __scDeck?: DeckBridge; __scVinylOff?: () => void; __scSiteTranslation?: { language: string }; __scVolume?: () => number };
let track: DeckNow | null;
let deck: { [K in keyof DeckBridge]: ReturnType<typeof vi.fn> };

const install = (idle = false): void => {
    window.eval(vinylDeckScript(true, { idle }));
};
const q = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector)!;
/** Как render() волны: содержимое блока собирается заново */
const render = (): void => {
    q('#sc-wave').innerHTML = '<div class="scw-body"><div class="scw-info"></div><div class="scw-cover"><button class="scw-cover-chip"></button></div></div>';
};
const pointer = (type: string, target: EventTarget, x: number, y: number, pointerId = 1): Event => {
    const event = new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, pointerId, isPrimary: true });
    target.dispatchEvent(event);
    return event;
};
const key = (target: EventTarget, name: string, type = 'keydown'): KeyboardEvent => {
    const event = new KeyboardEvent(type, { key: name, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
};
const settle = async (): Promise<void> => {
    for (let i = 0; i < 5; i++) await Promise.resolve();
};
/** Центр диска в (100, 100): нажатие справа от него и полный оборот по часовой четвертями */
const turn = (): void => {
    for (const [x, y] of [[100, 140], [60, 100], [100, 60], [140, 100]]) pointer('pointermove', document, x, y);
};

let speed = 1;
beforeEach(() => {
    speed = 1;
    vi.useFakeTimers({ now: 1_800_000_000_000 });
    host.__scSiteTranslation = { language: 'ru' };
    track = { id: 7, title: 'Трек', artist: 'Автор', url: 'https://soundcloud.com/a/b', art: 'https://i1.sndcdn.com/a-t500x500.jpg', positionMs: 60000, durationMs: 200000, playing: true, liked: false };
    deck = {
        now: vi.fn(() => (track ? { ...track } : null)),
        seek: vi.fn((ms: number) => { if (track) track.positionMs = ms; }),
        setPlaying: vi.fn((on: boolean) => {
            if (track) track.playing = on;
            render();
        }),
        speed: vi.fn((rate?: number) => (rate ? (speed = rate) : speed)),
        duck: vi.fn(),
        next: vi.fn(() => null),
        audio: vi.fn(() => null),
        lyrics: vi.fn(() => null),
        openLyrics: vi.fn(),
        openVersions: vi.fn(),
        plays: vi.fn(() => Promise.resolve({ count: 3, firstAt: Date.UTC(2026, 2, 12, 12) })),
        likes: vi.fn(), search: vi.fn(), play: vi.fn(), go: vi.fn(), act: vi.fn(), toast: vi.fn(),
    };
    host.__scDeck = deck as unknown as DeckBridge;
    document.body.innerHTML = '<input id="field"><button id="below"></button><section id="sc-wave"></section>';
    render();
    const rect = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
        return this.classList.contains('vd-record') ? ({ left: 50, top: 50, width: 100, height: 100 } as DOMRect) : rect.call(this);
    });
});
afterEach(() => {
    window.eval(vinylDeckScript(false, { idle: false }));
    document.body.innerHTML = '';
    root.className = '';
    delete host.__scDeck;
    delete host.__scVolume;
    vi.restoreAllMocks();
    vi.useRealTimers();
});

describe('стили', () => {
    it('скобки сходятся, псевдоэлементы сцены уступают место, движение выключается', () => {
        const css = vinylDeckCss();
        expect(css.split('{').length).toBe(css.split('}').length);
        expect(css).toContain(':has(>.vd-record)::before');
        expect(css).toContain('html.sc-scratch body #sc-wave{--vn-out:');
        expect(css).toContain('html.scm-reduce body #vd-idle .vd-spin{animation:none!important}');
        expect(css).toContain('prefers-reduced-motion:reduce');
    });
});

describe('скорость', () => {
    it('три скорости словами, выбранная отмечена и видна без мыши', () => {
        install();
        const names = Array.from(document.querySelectorAll('.vd-rpm [role="radio"]'), (node) => node.textContent);
        expect(names).toEqual(['slowed', '33', 'sped up']);
        const checked = (): string[] => Array.from(document.querySelectorAll('.vd-rpm [aria-checked="true"]'), (node) => node.textContent ?? '');
        expect(checked()).toEqual(['33']);
        expect(q('.vd-rpm').classList.contains('vd-odd')).toBe(false);
        document.querySelector<HTMLElement>('.vd-rpm button')!.click();
        expect(speed).toBe(0.85);
        expect(checked()).toEqual(['slowed']);
        expect(q('.vd-rpm').classList.contains('vd-odd')).toBe(true);
    });
    it('реверб рядом со скоростью: включается сразу и запоминается клиентом', () => {
        let reverb = 0;
        const command = vi.fn();
        const fx = { set: vi.fn(), output: () => null, state: () => ({ bands: [], reverb }), toggleReverb: () => (reverb = reverb ? 0 : 35) > 0 };
        Object.assign(window, { __scSoundFx: fx, soundcloudAPI: { command } });
        try {
            install();
            const button = document.querySelector<HTMLElement>('.vd-rpm [aria-pressed]')!;
            expect([button.textContent, button.getAttribute('aria-pressed')]).toEqual(['реверб', 'false']);
            button.click();
            expect(button.getAttribute('aria-pressed')).toBe('true');
            expect(q('.vd-rpm').classList.contains('vd-odd')).toBe(true);
            button.click();
            expect(command.mock.calls).toEqual([['reverb-on'], ['reverb-off']]);
        } finally {
            Reflect.deleteProperty(window, '__scSoundFx');
            Reflect.deleteProperty(window, 'soundcloudAPI');
        }
    });
});

describe('узел пластинки', () => {
    it('переезжает в пересобранный блок тем же узлом, поворот и фокус остаются', async () => {
        install();
        const record = q('.vd-record');
        record.focus();
        pointer('pointerdown', record, 140, 100);
        await settle();
        pointer('pointermove', document, 100, 140);
        const angle = q('.vd-spin').style.getPropertyValue('--vd-angle');
        expect(angle).toBe('90.0deg');
        render();
        await settle();
        expect(q('.scw-body>.vd-record')).toBe(record);
        expect(document.querySelectorAll('.vd-record,.vd-back')).toHaveLength(2);
        expect(q('.vd-spin').style.getPropertyValue('--vd-angle')).toBe(angle);
        expect(document.activeElement).toBe(record);
    });
    it('находит блок, появившийся позже, а повторная установка и снятие ничего не копят', () => {
        document.body.innerHTML = '';
        install();
        expect(document.querySelector('.vd-record')).toBeNull();
        document.body.innerHTML = '<section id="sc-wave"></section>';
        render();
        vi.advanceTimersByTime(2100);
        expect(document.querySelectorAll('.vd-record')).toHaveLength(1);
        install();
        expect(document.querySelectorAll('.vd-record')).toHaveLength(1);
        window.eval(vinylDeckScript(false, { idle: false }));
        expect(document.querySelector('.vd-record,.vd-back')).toBeNull();
        expect(q('.scw-cover').hasAttribute('role')).toBe(false);
        expect(root.dataset.vinyl).toBeUndefined();
        expect(vi.getTimerCount()).toBe(0);
    });
    it('без моста не падает', () => {
        delete host.__scDeck;
        install();
        const record = q('.vd-record');
        expect(record.getAttribute('aria-disabled')).toBe('true');
        pointer('pointerdown', record, 140, 100);
        key(record, ' ');
        expect(root.classList.contains('sc-scratch')).toBe(false);
    });
});

describe('перемотка рукой', () => {
    it('оборот это 1,8 с музыки: песня не останавливается, перемотка одна, на отпускании и от места, где песня уже играет', async () => {
        install();
        pointer('pointerdown', q('.vd-record'), 140, 100);
        await settle();
        turn();
        expect(root.classList.contains('sc-scratch')).toBe(true);
        expect(q('.vd-time').textContent).toBe('1:01');
        expect(deck.seek).not.toHaveBeenCalled();
        // Пока пластинку держат, песня ушла ещё на две секунды
        track!.positionMs = 62000;
        pointer('pointerup', document, 140, 100);
        expect(deck.seek.mock.calls).toEqual([[63800]]);
        expect(deck.setPlaying).not.toHaveBeenCalled();
        expect(root.classList.contains('sc-scratch')).toBe(false);
        pointer('pointermove', document, 60, 100);
        pointer('pointerup', document, 60, 100);
        expect(deck.seek).toHaveBeenCalledTimes(1);
    });
    it('нажатие без движения ставит паузу и снова включает', async () => {
        install();
        for (const want of [false, true]) {
            pointer('pointerdown', q('.vd-record'), 140, 100);
            await settle();
            pointer('pointermove', document, 142, 101);
            pointer('pointerup', document, 142, 101);
            await settle();
            expect(track?.playing).toBe(want);
        }
        expect(deck.seek).not.toHaveBeenCalled();
    });
    it('сменившийся трек не перематывается, обрыв и уход из окна ничего не меняют, песня играет', async () => {
        install();
        pointer('pointerdown', q('.vd-record'), 140, 100);
        await settle();
        turn();
        track!.id = 8;
        pointer('pointerup', document, 140, 100);
        expect(deck.seek).not.toHaveBeenCalled();
        for (const stop of [() => pointer('pointercancel', document, 0, 0), () => window.dispatchEvent(new Event('blur'))]) {
            track!.playing = true;
            await settle();
            pointer('pointerdown', q('.vd-record'), 140, 100);
            await settle();
            turn();
            expect(root.classList.contains('sc-scratch')).toBe(true);
            stop();
            expect(track!.playing).toBe(true);
            expect(root.classList.contains('sc-scratch')).toBe(false);
        }
        expect(deck.setPlaying).not.toHaveBeenCalled();
        expect(deck.seek).not.toHaveBeenCalled();
    });
    it('песня кончилась под рукой: диск отпускается сам, следующий трек не трогается', async () => {
        install();
        pointer('pointerdown', q('.vd-record'), 140, 100);
        await settle();
        turn();
        track!.id = 8;
        pointer('pointermove', document, 100, 140);
        expect(root.classList.contains('sc-scratch')).toBe(false);
        pointer('pointerup', document, 100, 140);
        expect(deck.seek).not.toHaveBeenCalled();
        expect(deck.setPlaying).not.toHaveBeenCalled();
    });
    it('стрелки перематывают на 5 с и складываются, пробел ставит паузу, сайту клавиши не достаются', () => {
        install();
        const outer = vi.fn();
        document.addEventListener('keydown', outer);
        const record = q('.vd-record');
        // Плеер отвечает прежней позицией, пока не перемотал
        deck.seek.mockImplementation(() => undefined);
        key(record, 'ArrowRight');
        key(record, 'ArrowRight');
        key(record, 'ArrowLeft');
        expect(deck.seek.mock.calls).toEqual([[65000], [70000], [65000]]);
        expect(record.getAttribute('aria-valuetext')).toBe('1:05 из 3:20');
        key(record, ' ');
        expect(deck.setPlaying).toHaveBeenCalledWith(false);
        expect(outer).not.toHaveBeenCalled();
        document.removeEventListener('keydown', outer);
    });
    it('игла опущена с музыкой и отведена на паузе', () => {
        install();
        const record = q('.vd-record');
        expect(record.style.getPropertyValue('--vd-arm')).toBe('5.5deg');
        track!.playing = false;
        vi.advanceTimersByTime(1100);
        expect(record.style.getPropertyValue('--vd-arm')).toBe('-12.0deg');
        expect(record.classList.contains('vd-down')).toBe(false);
    });
});

describe('звук под рукой', () => {
    interface Processor { onaudioprocess: ((event: unknown) => void) | null; connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> }
    let hands: Processor[];
    const processor = (): Processor => ({ onaudioprocess: null, connect: vi.fn(), disconnect: vi.fn() });
    /** Цепочка сайта: ступенька уровня растёт, по ней видно, вперёд или назад читается запись */
    const audio = () => {
        const tap = processor();
        const gain = { connect: vi.fn(), disconnect: vi.fn() };
        const context = { sampleRate: 1000, destination: {}, createScriptProcessor: () => tap };
        let level = 0;
        const feed = (loud = 1): void => {
            const side = Float32Array.from({ length: 500 }, () => (level += 0.0001) * loud);
            tap.onaudioprocess?.({ inputBuffer: { numberOfChannels: 1, getChannelData: () => side }, outputBuffer: { numberOfChannels: 2, getChannelData: () => new Float32Array(500) } });
        };
        return { site: { context, gain }, tap, gain, feed };
    };
    const hear = (length = 20): Float32Array => {
        const side = new Float32Array(length);
        hands[hands.length - 1].onaudioprocess?.({ outputBuffer: { getChannelData: (i: number) => (i ? new Float32Array(length) : side) } });
        return side;
    };
    const loud = (side: Float32Array): number => Math.max(...side.map(Math.abs));
    beforeEach(() => {
        hands = [];
        vi.spyOn(Math, 'random').mockReturnValue(0.5);
        vi.stubGlobal('AudioContext', class {
            sampleRate: number;
            currentTime = 0;
            destination = {};
            constructor(options: { sampleRate: number }) { this.sampleRate = options.sampleRate; }
            createGain = () => ({ gain: { setTargetAtTime: vi.fn() }, connect: vi.fn(), disconnect: vi.fn() });
            createScriptProcessor = () => { const node = processor(); hands.push(node); return node; };
            resume = () => Promise.resolve();
            suspend = () => Promise.resolve();
            close = () => Promise.resolve();
        });
    });
    afterEach(() => vi.unstubAllGlobals());

    it('под рукой звучит запись вперёд и назад, музыка молчит, пока диск движется, и возвращается', async () => {
        const chain = audio();
        deck.audio.mockReturnValue(chain.site);
        install();
        await settle();
        for (let i = 0; i < 4; i++) chain.feed();
        pointer('pointerdown', q('.vd-record'), 140, 100);
        expect(loud(hear())).toBe(0);
        expect(deck.duck).not.toHaveBeenCalledWith(0);
        pointer('pointermove', document, 100, 60);
        hear();
        const back = hear();
        expect(back[19]).toBeLessThan(back[0]);
        expect(back[0]).toBeGreaterThan(0.05);
        expect(deck.duck).toHaveBeenLastCalledWith(0);
        // Приглушённая музыка запись не портит
        chain.feed(0.001);
        pointer('pointermove', document, 140, 100);
        pointer('pointermove', document, 100, 140);
        hear();
        hear();
        const ahead = hear();
        // Петля может перескочить на стыке, остальные шаги идут вверх
        expect(ahead.filter((value, i) => i > 0 && value > ahead[i - 1]).length).toBeGreaterThan(10);
        // Рука встала: диск молчит, песня снова слышна
        for (let i = 0; i < 80; i++) hear();
        expect(loud(hear())).toBeLessThan(0.001);
        expect(deck.duck).toHaveBeenLastCalledWith(1);
        pointer('pointermove', document, 60, 100);
        hear();
        expect(deck.duck).toHaveBeenLastCalledWith(0);
        pointer('pointerup', document, 60, 100);
        expect(deck.duck).toHaveBeenLastCalledWith(1);
        expect(deck.setPlaying).not.toHaveBeenCalled();
        vi.advanceTimersByTime(100);
        expect(hands[0].onaudioprocess).toBeNull();
    });
    it('стык петли не щёлкает: соседние отсчёты близки, сколько ни крути', async () => {
        const chain = audio();
        deck.audio.mockReturnValue(chain.site);
        install();
        await settle();
        for (let i = 0; i < 4; i++) chain.feed();
        pointer('pointerdown', q('.vd-record'), 140, 100);
        let last = 0;
        let jump = 0;
        for (let lap = 0; lap < 8; lap++) {
            turn();
            for (let i = 0; i < 20; i++) for (const value of hear(50)) {
                jump = Math.max(jump, Math.abs(value - last));
                last = value;
            }
        }
        expect(last).not.toBe(0);
        expect(jump).toBeLessThan(0.12);
    });
    it('записи нет: слышен шорох дорожек; звук выключен или аудио сломано: тихая перемотка', async () => {
        vi.mocked(Math.random).mockReturnValue(0.9);
        install();
        await settle();
        pointer('pointerdown', q('.vd-record'), 140, 100);
        pointer('pointermove', document, 100, 140);
        hear();
        expect(loud(hear())).toBeGreaterThan(0.01);
        pointer('pointerup', document, 100, 140);
        host.__scVolume = () => 0;
        pointer('pointerdown', q('.vd-record'), 140, 100);
        expect(hands).toHaveLength(1);
        pointer('pointerup', document, 140, 100);
        delete host.__scVolume;
        vi.stubGlobal('AudioContext', class { constructor() { throw new Error('нет звука'); } });
        window.eval(vinylDeckScript(false, { idle: false }));
        install();
        await settle();
        deck.seek.mockClear();
        pointer('pointerdown', q('.vd-record'), 140, 100);
        turn();
        pointer('pointerup', document, 140, 100);
        expect(deck.seek).toHaveBeenCalledTimes(1);
    });
});

describe('сторона Б и редкий винил', () => {
    it('клик по обложке переворачивает, повторный клик, Escape и новый трек возвращают', async () => {
        install();
        await settle();
        const back = q('.vd-back');
        q('.scw-cover-chip').click();
        expect(back.classList.contains('on')).toBe(false);
        q('.scw-cover').click();
        expect(back.classList.contains('on')).toBe(true);
        expect(q('.vd-count').textContent).toBe('3');
        expect(q('.vd-unit').textContent).toBe('раза до конца');
        expect(q('.vd-first').textContent).toBe('впервые 12.03.26');
        const [lyrics, versions] = back.querySelectorAll('button');
        expect(document.activeElement).toBe(lyrics);
        lyrics.click();
        versions.click();
        expect(deck.openLyrics).toHaveBeenCalledTimes(1);
        expect(deck.openVersions).toHaveBeenCalledTimes(1);
        expect(back.classList.contains('on')).toBe(true);
        key(document.activeElement!, 'Escape');
        expect(back.classList.contains('on')).toBe(false);
        expect(document.activeElement).toBe(q('.scw-cover'));
        key(q('.scw-cover'), 'Enter');
        expect(back.classList.contains('on')).toBe(true);
        back.click();
        expect(back.classList.contains('on')).toBe(false);
        q('.scw-cover').click();
        track = { ...track!, id: 9 };
        vi.advanceTimersByTime(1100);
        expect(back.classList.contains('on')).toBe(false);
    });
    it('счётчик читается один раз на трек; сто прослушиваний дают золото, лайк цвет', async () => {
        deck.plays.mockImplementation((id: number) => (id === 7 ? Promise.resolve({ count: 121, firstAt: 0 }) : Promise.reject(new Error('нет базы'))));
        track!.liked = true;
        install();
        await settle();
        vi.advanceTimersByTime(5000);
        expect(root.dataset.vinyl).toBe('gold');
        expect(deck.plays).toHaveBeenCalledTimes(1);
        q('.scw-cover').click();
        expect(q('.vd-unit').textContent).toBe('раз до конца');
        track!.id = 8;
        vi.advanceTimersByTime(1100);
        await settle();
        expect(root.dataset.vinyl).toBe('color');
        track!.liked = false;
        vi.advanceTimersByTime(1100);
        expect(root.dataset.vinyl).toBe('black');
    });
});

describe('диск на весь экран', () => {
    const shown = (): boolean => q('#vd-idle')?.classList.contains('on') ?? false;
    it('появляется через минуту с музыкой, показывает трек и строку песни', () => {
        deck.lyrics.mockReturnValue({ plain: '', synced: [{ at: 59000, text: 'первая' }, { at: 60400, text: 'вторая' }] });
        install(true);
        vi.advanceTimersByTime(59000);
        expect(document.getElementById('vd-idle')).toBeNull();
        vi.advanceTimersByTime(1000);
        expect(shown()).toBe(true);
        expect(q('#vd-idle').getAttribute('aria-hidden')).toBe('true');
        expect(q('#vd-idle .vd-title').textContent).toBe('Трек');
        expect(q('#vd-idle').style.getPropertyValue('--vd-art')).toBe('url("https://i1.sndcdn.com/a-t500x500.jpg")');
        expect(q('#vd-idle .vd-line').textContent).toBe('первая');
        track!.positionMs = 60400;
        vi.advanceTimersByTime(400);
        expect(q('#vd-idle .vd-line').textContent).toBe('вторая');
    });
    it('выключен настройкой, не лезет поверх поля ввода и окон', () => {
        install(false);
        vi.advanceTimersByTime(90000);
        expect(document.getElementById('vd-idle')).toBeNull();
        install(true);
        q('#field').focus();
        vi.advanceTimersByTime(90000);
        expect(document.getElementById('vd-idle')).toBeNull();
        q('#field').blur();
        const dialog = document.createElement('div');
        dialog.setAttribute('role', 'dialog');
        document.body.append(dialog);
        vi.advanceTimersByTime(3000);
        expect(document.getElementById('vd-idle')).toBeNull();
        dialog.remove();
        vi.advanceTimersByTime(1000);
        expect(shown()).toBe(true);
    });
    it('первое нажатие и первая клавиша закрывают диск и не доходят до страницы, следующие доходят', () => {
        install(true);
        const below = q('#below');
        const hit = vi.fn();
        for (const type of ['pointerdown', 'pointerup', 'click', 'keydown', 'keyup']) below.addEventListener(type, hit);
        vi.advanceTimersByTime(61000);
        expect(shown()).toBe(true);
        pointer('pointerdown', below, 5, 5);
        // Кнопку держат долго: отпускание всё равно не достаётся странице
        vi.advanceTimersByTime(900);
        pointer('pointerup', below, 5, 5);
        below.click();
        expect(hit).not.toHaveBeenCalled();
        vi.advanceTimersByTime(300);
        expect(document.getElementById('vd-idle')).toBeNull();
        below.click();
        expect(hit).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(61000);
        expect(shown()).toBe(true);
        expect(key(below, ' ').defaultPrevented).toBe(true);
        key(below, ' ', 'keyup');
        expect(hit).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(300);
        key(below, ' ');
        expect(hit).toHaveBeenCalledTimes(2);
    });
    it('дрожание мыши не закрывает, движение, долгая пауза и скрытое окно закрывают', () => {
        install(true);
        vi.advanceTimersByTime(61000);
        pointer('pointermove', document, 100, 100);
        pointer('pointermove', document, 104, 100);
        expect(shown()).toBe(true);
        pointer('pointermove', document, 108, 100);
        expect(shown()).toBe(false);
        vi.advanceTimersByTime(62000);
        expect(shown()).toBe(true);
        track!.playing = false;
        vi.advanceTimersByTime(20000);
        expect(shown()).toBe(true);
        vi.advanceTimersByTime(13000);
        expect(document.getElementById('vd-idle')).toBeNull();
        track!.playing = true;
        vi.advanceTimersByTime(64000);
        expect(shown()).toBe(true);
        const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
        document.dispatchEvent(new Event('visibilitychange'));
        expect(document.getElementById('vd-idle')).toBeNull();
        // В скрытом окне не остаётся ни одного таймера
        expect(vi.getTimerCount()).toBe(0);
        hidden.mockRestore();
    });
});
