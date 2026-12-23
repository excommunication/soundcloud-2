// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { crateCss, crateScript } from './crate';
import type { DeckTrack } from './deck';

interface Host extends Window {
    __scDeck?: { likes: ReturnType<typeof vi.fn>; play: ReturnType<typeof vi.fn> };
    __scCrate?: { toggle(): void };
    __scCrateOff?: () => void;
    __scSiteTranslation?: { language: string };
}
const host = window as unknown as Host;

const list = (count: number): DeckTrack[] =>
    Array.from({ length: count }, (_, i) => ({ id: i, title: i === 40 ? 'Zebra <b>' : `Трек ${i}`, artist: i === 7 ? 'Боня' : 'Кто-то', url: `https://soundcloud.com/a/${i}`, art: `https://i1.sndcdn.com/${i}.jpg` }));
const deck = (tracks: DeckTrack[]): void => {
    host.__scDeck = { likes: vi.fn().mockResolvedValue(tracks), play: vi.fn() };
};
const open = async (): Promise<void> => {
    host.__scCrate!.toggle();
    await vi.advanceTimersByTimeAsync(0);
};
const key = (name: string): void => {
    (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
};
const wheel = (deltaY: number): void => {
    document.querySelector('.scr')!.dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true }));
};
const count = (): string => document.querySelector('.scr-count')!.textContent ?? '';

beforeEach(() => {
    vi.useFakeTimers();
    host.__scSiteTranslation = { language: 'ru' };
    window.eval(crateScript());
});
afterEach(() => {
    host.__scCrateOff?.();
    delete host.__scDeck;
    document.documentElement.className = '';
    document.body.innerHTML = '';
    vi.useRealTimers();
});

describe('ящик с пластинками', () => {
    it('двести лайков это четырнадцать узлов; стрелки, колесо и буквы листают', async () => {
        deck(list(200));
        await open();
        expect(document.querySelectorAll('.scr-item')).toHaveLength(14);
        expect(count()).toBe('1 из 200');
        key('ArrowRight');
        wheel(100);
        expect(count()).toBe('3 из 200');
        // Тачпад копит мелкие дельты до одного шага
        vi.advanceTimersByTime(500);
        for (let i = 0; i < 5; i++) wheel(10);
        expect(count()).toBe('4 из 200');
        key('б');
        expect(count()).toBe('8 из 200');
        vi.advanceTimersByTime(800);
        key('z');
        expect(count()).toBe('41 из 200');
        expect(document.querySelector('.scr-title')!.textContent).toBe('Zebra <b>');
        key('End');
        expect(count()).toBe('200 из 200');
    });

    it('быстрое колесо долистывает по инерции', async () => {
        deck(list(50));
        await open();
        for (let i = 0; i < 6; i++) wheel(100);
        expect(count()).toBe('7 из 50');
        await vi.advanceTimersByTimeAsync(3000);
        expect(count()).toBe('11 из 50');
    });

    it('Enter достаёт пластинку, включает и закрывает, фокус возвращается', async () => {
        deck(list(3));
        const before = document.body.appendChild(document.createElement('button'));
        before.focus();
        await open();
        expect(document.querySelector('.scr')!.getAttribute('role')).toBe('dialog');
        expect(document.activeElement?.className).toBe('scr-stage');
        key('Enter');
        expect(host.__scDeck!.play).toHaveBeenCalledWith('https://soundcloud.com/a/0');
        expect(document.querySelector('.scr-leaving')).not.toBeNull();
        vi.advanceTimersByTime(600);
        expect(document.querySelector('.scr')).toBeNull();
        expect(document.activeElement).toBe(before);
    });

    it('пустой список, сбой с повтором и Escape', async () => {
        deck([]);
        await open();
        expect(document.querySelector('.scr-title')!.textContent).toBe('Лайкни пару треков, и ящик наполнится');
        key('Escape');
        expect(document.querySelector('.scr')).toBeNull();
        host.__scDeck!.likes.mockRejectedValueOnce(new Error('сеть')).mockResolvedValue(list(2));
        await open();
        const retry = document.querySelector<HTMLButtonElement>('.scr-retry')!;
        expect(retry.hidden).toBe(false);
        retry.click();
        await vi.advanceTimersByTimeAsync(0);
        expect(count()).toBe('1 из 2');
        document.querySelector<HTMLElement>('.scr')!.click();
        expect(document.querySelector('.scr')).toBeNull();
    });

    it('без моста показывает повтор, повторная установка убирает прошлый ящик', async () => {
        await open();
        expect(document.querySelector<HTMLElement>('.scr-retry')!.hidden).toBe(false);
        window.eval(crateScript());
        expect(document.querySelector('.scr')).toBeNull();
        expect(document.documentElement.classList.contains('scr-lock')).toBe(false);
    });

    it('с «меньше анимаций» виден только текущий конверт', async () => {
        document.documentElement.classList.add('scm-reduce');
        deck(list(20));
        await open();
        key('ArrowRight');
        const shown = [...document.querySelectorAll<HTMLElement>('.scr-item')].filter((node) => !node.hidden);
        expect(shown).toHaveLength(1);
        expect(shown[0].style.transform).toBe('none');
        const css = crateCss();
        expect(css.split('{').length).toBe(css.split('}').length);
        expect(css).toContain('prefers-reduced-motion:reduce');
    });
});
