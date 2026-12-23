// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { commandBarCss, commandBarScript } from './commandBar';
import type { DeckNow, DeckTrack } from './deck';

const host = window as unknown as {
    __scCommandBar?: { toggle(): void };
    __scCommandBarOff?: () => void;
    __scDeck?: unknown;
    __scVolume?: (value: number) => void;
    __scSiteTranslation?: { language: string };
    soundcloudAPI?: { command(name: string): void };
};
const track: DeckTrack = { id: 7, title: '<b>Night</b>', artist: 'Artist', url: 'https://soundcloud.com/a/night', art: '' };
const playing: DeckNow = { ...track, positionMs: 0, durationMs: 1000, playing: true, liked: false };

const bridge = (now: DeckNow | null = playing) => ({
    now: () => now,
    search: vi.fn<(query: string) => Promise<DeckTrack[]>>(async () => [track]),
    play: vi.fn(),
    go: vi.fn(),
    act: vi.fn(),
    setPlaying: vi.fn(),
});
const toggle = (): void => host.__scCommandBar!.toggle();
const input = (): HTMLInputElement => document.querySelector('.scb-input')!;
const names = (): string[] => Array.from(document.querySelectorAll('.scb-name'), (node) => node.textContent ?? '');
const selected = (): string => document.querySelector('[aria-selected="true"] .scb-name')?.textContent ?? '';
const type = (value: string): void => {
    input().value = value;
    input().dispatchEvent(new Event('input', { bubbles: true }));
};
const key = (name: string, init: KeyboardEventInit = {}): void => {
    input().dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));
};

beforeEach(() => {
    vi.useFakeTimers();
    host.__scSiteTranslation = { language: 'ru' };
    window.eval(commandBarScript(true));
});
afterEach(() => {
    host.__scCommandBarOff?.();
    delete host.__scDeck;
    delete host.__scVolume;
    delete host.soundcloudAPI;
    localStorage.clear();
    document.body.innerHTML = '';
    vi.useRealTimers();
});

describe('строка команд', () => {
    it('второй вызов закрывает и возвращает фокус, Escape тоже', () => {
        document.body.innerHTML = '<button>x</button>';
        const button = document.querySelector('button')!;
        button.focus();
        toggle();
        expect(document.activeElement).toBe(input());
        expect(names().length).toBeLessThanOrEqual(8);
        toggle();
        expect(document.querySelector('.scb-root')).toBeNull();
        expect(document.activeElement).toBe(button);
        toggle();
        key('Escape');
        expect(document.querySelector('.scb-root')).toBeNull();
        expect(document.activeElement).toBe(button);
    });

    it('без моста остаются только команды клиента и переходы', () => {
        const command = vi.fn();
        host.soundcloudAPI = { command };
        toggle();
        expect(names()).toContain('Настройки');
        expect(names()).not.toContain('Пауза');
        expect(names()).not.toContain('Встряхнуть волну');
        type('настр');
        expect(() => vi.advanceTimersByTime(300)).not.toThrow();
        key('Enter');
        expect(command).toHaveBeenCalledWith('settings');
    });

    it('понимает чужую раскладку и английские названия, помнит недавние', () => {
        const deck = bridge();
        host.__scDeck = deck;
        toggle();
        type('ktynf'); // «лента»
        expect(selected()).toBe('Лента');
        type('lyri');
        expect(selected()).toBe('Текст песни');
        type('дроп');
        key('Enter');
        expect(deck.act).toHaveBeenCalledWith('drop');
        toggle();
        expect(names()[0]).toBe('К дропу');
        expect(JSON.parse(localStorage.getItem('sc2-commands')!)).toEqual(['drop']);
    });

    it('треки приходят после паузы, название идёт текстом, поиск всегда последний', async () => {
        const deck = bridge();
        host.__scDeck = deck;
        toggle();
        type('night');
        expect(deck.search).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(250);
        expect(names()).toEqual(['<b>Night</b> — Artist', 'Искать «night» на SoundCloud']);
        expect(document.querySelector('.scb-list b')).toBeNull();
        key('Enter');
        expect(deck.play).toHaveBeenCalledWith(track.url);
    });

    it('ответ на прошлый запрос отбрасывается, отказ поиска не роняет', async () => {
        let answer: (tracks: DeckTrack[]) => void = () => undefined;
        const deck = bridge();
        deck.search.mockImplementationOnce(() => new Promise<DeckTrack[]>((resolve) => (answer = resolve)));
        deck.search.mockImplementationOnce(() => Promise.reject(new Error('нет сети')));
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        host.__scDeck = deck;
        toggle();
        type('qq');
        await vi.advanceTimersByTimeAsync(250);
        type('qqq');
        await vi.advanceTimersByTimeAsync(250);
        answer([track]);
        await vi.advanceTimersByTimeAsync(0);
        expect(names()).toEqual(['Искать «qqq» на SoundCloud']);
        expect(warn).toHaveBeenCalled();
        warn.mockRestore();
    });

    it('вставленная ссылка SoundCloud открывается первой строкой, чужая остаётся поиском', () => {
        toggle();
        type('https://soundcloud.com/Artist/Night?si=1');
        expect(names()[0]).toBe('Открыть ссылку');
        type('https://evil.example/a/b');
        expect(names()).toEqual(['Искать «https://evil.example/a/b» на SoundCloud']);
    });

    it('без «Моей волны» её команд нет, с ней запрос можно отдать волне', () => {
        host.__scDeck = bridge();
        const vibe = Object.assign(window, { __scVibeRun: vi.fn(() => true) });
        toggle();
        type('фонк');
        expect(names()).toEqual(['Волна: «фонк»', 'Искать «фонк» на SoundCloud']);
        window.eval(commandBarScript(false));
        toggle();
        expect(names()).not.toContain('Встряхнуть волну');
        expect(names()).not.toContain('Не сейчас');
        type('фонк');
        expect(names()).toEqual(['Искать «фонк» на SoundCloud']);
        delete (vibe as { __scVibeRun?: unknown }).__scVibeRun;
    });

    it('буквы вразброс команду не находят: Enter по названию трека не меняет волну', () => {
        host.__scDeck = bridge();
        for (const query of ['лето', 'сон', 'rock', 'каста']) {
            toggle();
            type(query);
            expect(names(), query).toEqual([`Искать «${query}» на SoundCloud`]);
            toggle();
        }
    });

    it('джем и пасхалку просит у клиента', () => {
        const command = vi.fn();
        host.soundcloudAPI = { command };
        toggle();
        type('джем');
        key('Enter');
        expect(command).toHaveBeenLastCalledWith('jam');
        toggle();
        type('Колхоз  прайм');
        expect(names()).toEqual(['Колхоз прайм']);
        key('Enter');
        expect(command).toHaveBeenLastCalledWith('kolkhoz');
    });

    it('путь поиска проходит проверку navigate()', () => {
        const deck = bridge(null);
        host.__scDeck = deck;
        toggle();
        type("it's (я)! " + 'ы'.repeat(100));
        key('End');
        key('Enter');
        const path = deck.go.mock.calls[0][0] as string;
        expect(path).toMatch(/^\/search\?[A-Za-z0-9_.~%&=+/-]{1,500}$/);
        expect(decodeURIComponent(path)).toContain("it's (я)!");
    });

    it('громкость, стрелки по кругу, IME и клавиши не уходят сайту', () => {
        const volume = vi.fn();
        const site = vi.fn();
        host.__scVolume = volume;
        document.addEventListener('keydown', site);
        toggle();
        key('ArrowUp');
        expect(input().getAttribute('aria-activedescendant')).toBe('scb-option-' + (names().length - 1));
        type('громкость 40');
        key('Enter', { isComposing: true });
        expect(volume).not.toHaveBeenCalled();
        key('Enter');
        expect(volume).toHaveBeenCalledWith(0.4);
        expect(site).not.toHaveBeenCalled();
        document.removeEventListener('keydown', site);
    });

    it('мышь выбирает только когда сдвинулась', () => {
        toggle();
        const first = selected();
        const move = (x: number): void => {
            document.querySelectorAll('.scb-option')[2].dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: x }));
        };
        move(10);
        move(10);
        expect(selected()).toBe(first);
        move(11);
        expect(selected()).toBe(names()[2]);
    });

    it('в стилях сходятся скобки и есть выключение движения', () => {
        const css = commandBarCss();
        expect(css.split('{').length).toBe(css.split('}').length);
        expect(css).toContain('prefers-reduced-motion:reduce');
        expect(css).toContain('html.scm-reduce .scb-root');
    });
});
