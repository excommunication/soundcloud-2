// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DeckNow } from './deck';
import { vinylMovesCss, vinylMovesScript } from './vinylMoves';

const host = window as unknown as { __scDeck?: { now(): DeckNow | null }; __scMovesOff?: () => void };
const art = (name: string, size = 't50x50'): string => `https://i1.sndcdn.com/artworks-${name}-0-${size}.jpg`;
let track: DeckNow;
let moves: Array<{ node: Element; onfinish: (() => void) | null }>;
const flying = (): number => document.querySelectorAll('.vm-fly').length;
const click = (selector: string): void => document.querySelector<HTMLElement>(selector)!.click();

beforeEach(() => {
    vi.useFakeTimers();
    moves = [];
    track = { id: 1, title: 'Прошлый', artist: 'А', url: 'https://soundcloud.com/a/1', art: art('old', 't500x500'), positionMs: 0, durationMs: 1000, playing: true, liked: false };
    host.__scDeck = { now: () => ({ ...track }) };
    document.body.innerHTML = `
        <ul><li class="searchList__item"><a class="cover"><span class="pic" style="background-image:url('${art('new')}')"></span></a><button class="sc-button-play"></button><b class="name">Трек</b><button class="sc-button-like"></button></li></ul>
        <div class="playControls"><div class="playControls__inner"><a class="playbackSoundBadge__avatar"></a><button class="playbackSoundBadge__like"></button><button class="scc-open"></button></div></div>`;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ left: 10, top: 10, right: 60, bottom: 60, width: 50, height: 50 } as DOMRect);
    Element.prototype.animate = function (this: Element) {
        const move = { node: this, onfinish: null };
        moves.push(move);
        return move as unknown as Animation;
    };
    window.eval(vinylMovesScript(true));
});
afterEach(() => {
    window.eval(vinylMovesScript(false));
    Reflect.deleteProperty(Element.prototype, 'animate');
    delete host.__scDeck;
    document.documentElement.className = '';
    document.body.innerHTML = '';
    vi.restoreAllMocks();
    vi.useRealTimers();
});

describe('перелёты', () => {
    it('обложка включённого трека летит в капсулу и пропадает, приземлившись', () => {
        click('.sc-button-play');
        vi.advanceTimersByTime(300);
        expect(flying()).toBe(0);
        track = { ...track, id: 2, art: art('new', 't500x500') };
        vi.advanceTimersByTime(150);
        expect(flying()).toBe(1);
        moves.find((move) => move.node.classList.contains('vm-fly'))!.onfinish!();
        expect(flying()).toBe(0);
    });
    it('трек сменился сам, пока нажали на строку с другой обложкой: никто не летит', () => {
        click('.name');
        track = { ...track, id: 2, art: art('other', 't500x500') };
        vi.advanceTimersByTime(5000);
        expect(flying()).toBe(0);
    });
    it('лайк падает в ящик, только когда сайт его принял; снятый вылетает обратно', () => {
        const like = document.querySelector('.playbackSoundBadge__like')!;
        click('.playbackSoundBadge__like');
        vi.advanceTimersByTime(2000);
        expect(flying()).toBe(0);
        click('.playbackSoundBadge__like');
        like.classList.add('sc-button-selected');
        vi.advanceTimersByTime(100);
        expect(document.querySelectorAll('.vm-disc')).toHaveLength(1);
        expect(document.documentElement.classList.contains('vm-drop')).toBe(true);
        moves.find((move) => move.node.classList.contains('vm-disc'))!.onfinish!();
        moves = [];
        click('.playbackSoundBadge__like');
        like.classList.remove('sc-button-selected');
        vi.advanceTimersByTime(100);
        expect(flying()).toBe(1);
    });
    it('с выключенной анимацией ничего не летает, снятие убирает всё своё', () => {
        document.documentElement.classList.add('scm-reduce');
        click('.sc-button-play');
        track = { ...track, id: 2, art: art('new') };
        vi.advanceTimersByTime(1000);
        expect(flying()).toBe(0);
        document.documentElement.classList.remove('scm-reduce');
        click('.sc-button-play');
        track = { ...track, id: 3 };
        vi.advanceTimersByTime(150);
        expect(flying()).toBe(1);
        window.eval(vinylMovesScript(false));
        expect(flying()).toBe(0);
        expect(host.__scMovesOff).toBeUndefined();
        expect(vi.getTimerCount()).toBe(0);
    });
    it('скобки в стилях сходятся', () => {
        expect(vinylMovesCss().split('{').length).toBe(vinylMovesCss().split('}').length);
    });
});
