/**
 * @vitest-environment jsdom
 * @vitest-environment-options { "url": "https://soundcloud.com/lady-gaga/abracadabra" }
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installFull, isBlockedTrack } from './full';

describe('isBlockedTrack', () => {
    it('BLOCK закрыт в стране', () => {
        expect(isBlockedTrack({ policy: 'BLOCK' })).toBe(true);
        expect(isBlockedTrack({ policy: 'BLOCK', streamable: true })).toBe(true);
    });
    it('streamable: false без отрывка тоже закрыт', () => {
        expect(isBlockedTrack({ streamable: false })).toBe(true);
        expect(isBlockedTrack({ policy: 'ALLOW', streamable: false })).toBe(true);
    });
    it('отрывок Go+ (SNIP) играет и не считается закрытым', () => {
        expect(isBlockedTrack({ policy: 'SNIP' })).toBe(false);
        expect(isBlockedTrack({ policy: 'SNIP', streamable: false })).toBe(false);
    });
    it('обычный трек и пустые данные не закрыты', () => {
        expect(isBlockedTrack({ policy: 'ALLOW', streamable: true })).toBe(false);
        expect(isBlockedTrack({})).toBe(false);
        expect(isBlockedTrack(null)).toBe(false);
        expect(isBlockedTrack(undefined)).toBe(false);
    });
});

describe('installFull', () => {
    afterEach(() => {
        vi.useRealTimers();
        document.body.innerHTML = '';
    });

    it('включает кнопку на странице закрытого трека внутри .fullListenHero без ссылки и берёт путь из location.pathname', async () => {
        vi.useFakeTimers();
        document.body.innerHTML = '<div class="fullListenHero"><button class="sc-button-play sc-button-disabled" disabled aria-disabled="true" tabindex="-1"></button></div>';
        const lookup = vi.fn(async () => ({ id: 42, title: 'Abracadabra', policy: 'BLOCK', user: { username: 'Lady Gaga' }, duration: 224000 }));
        const resolve = vi.fn(async () => ({ url: 'https://rr1.googlevideo.com/audio' }));
        const section = installFull({ player: () => null, disposed: () => false, lookup, resolve });
        try {
            await vi.advanceTimersByTimeAsync(10);
            expect(lookup).toHaveBeenCalledWith('/lady-gaga/abracadabra');
            const btn = document.querySelector('button')!;
            expect(btn.hasAttribute('disabled')).toBe(false);
            expect(btn.hasAttribute('aria-disabled')).toBe(false);
            expect(btn.getAttribute('tabindex')).toBe('0');
            expect(btn.classList.contains('sc-button-disabled')).toBe(false);
            expect(btn.getAttribute('data-sc-blocked')).toBe('/lady-gaga/abracadabra');
        } finally {
            section.dispose();
        }
    });

    it('разблокирует отключённую кнопку Go+ (SNIP) трека с абсолютной ссылкой в списке', async () => {
        vi.useFakeTimers();
        document.body.innerHTML =
            '<div class="soundList__item"><a class="soundTitle__title" href="https://soundcloud.com/artist/go-track?si=1">Go Track</a>' +
            '<button class="sc-button-play disabled m-disabled" disabled aria-disabled="true"></button></div>';
        const lookup = vi.fn(async () => ({ id: 77, title: 'Go Track', policy: 'SNIP', user: { username: 'Artist' }, duration: 30000, full_duration: 210000 }));
        const resolve = vi.fn(async () => ({ url: 'https://rr1.googlevideo.com/audio' }));
        const section = installFull({ player: () => null, disposed: () => false, lookup, resolve });
        try {
            await vi.advanceTimersByTimeAsync(10);
            expect(lookup).toHaveBeenCalledWith('/artist/go-track');
            const btn = document.querySelector('button')!;
            expect(btn.hasAttribute('disabled')).toBe(false);
            expect(btn.classList.contains('disabled')).toBe(false);
            expect(btn.classList.contains('m-disabled')).toBe(false);
            expect(btn.getAttribute('data-sc-blocked')).toBe('/artist/go-track');
        } finally {
            section.dispose();
        }
    });

    it('заранее ищет на YouTube закрытый трек (BLOCK) в очереди плеера', async () => {
        vi.useFakeTimers();
        const blockedTrack = { id: 99, title: 'Abracadabra', policy: 'BLOCK', user: { username: 'Lady Gaga' }, duration: 224000 };
        const sound = { id: 99, attributes: blockedTrack, seek: () => undefined, isBlocked: () => true };
        const player = {
            getQueue: () => ({ slice: () => [{ sound }], length: 1, model: class {}, add: () => undefined, reset: () => undefined }),
            getQueueState: () => ({ currentIndex: 0 }),
            getCurrentQueueItem: () => null,
            getCurrentSound: () => sound,
            replaceQueue: () => undefined,
            playCurrent: () => undefined,
            pauseCurrent: () => undefined,
            isPlaying: () => false,
            setCurrentItem: () => undefined,
            getState: () => undefined,
            toggleState: () => undefined,
        };
        const resolve = vi.fn(async () => null);
        const section = installFull({ player: () => player, disposed: () => false, resolve });
        try {
            await vi.advanceTimersByTimeAsync(2600);
            expect(resolve).toHaveBeenCalledWith({ title: 'Abracadabra', uploader: 'Lady Gaga', durationMs: 224000 });
        } finally {
            section.dispose();
        }
    });
});
