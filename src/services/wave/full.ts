// Полный трек вместо отрывка Go+ (30 секунд): для трека-отрывка, который играет сейчас или стоит в очереди ближайшим,
// main находит ту же песню на YouTube и отдаёт ссылку на аудио. Раздел подменяет источник у аудиоэлемента сайта на эту
// ссылку с того же места, поэтому полоса, пауза и перемотка сайта работают как обычно, а конец трека сайт считает сам.
// Раздел страницы волны: installFull уходит на страницу текстом и зовёт помощников разбора по голому имени
import * as identity from '../trackIdentity';
import type { WaveTrack } from '../waveTypes';
import type { SitePlayer, SiteQueueItem } from '../wave';

const { trackDuration } = identity;

export interface FullCore {
    player(): SitePlayer | null;
    disposed(): boolean;
    /** Ссылка на полный поток или null, если main ничего подходящего не нашёл (или функция выключена) */
    resolve(query: { title: string; uploader: string; durationMs: number }): Promise<{ url: string } | null>;
    /** Трек по пути страницы (/artist/track); null, если сайт его не отдал. Нужен, чтобы понять, закрыт ли трек под кнопкой */
    lookup?(path: string): Promise<WaveTrack | null>;
    showToast?(text: string): void;
}
export interface FullSection {
    dispose(): void;
}

/** Трек закрыт в стране (BLOCK) или не отдаёт поток (streamable: false без отрывка Go+): сайт отключает у него кнопку «играть».
 *  Правило то же, что у автозамены в swap.ts. Отрывок Go+ (SNIP) сюда не входит: он играет и подменяется в step() */
export function isBlockedTrack(track: { policy?: string; streamable?: boolean } | null | undefined): boolean {
    if (!track) return false;
    if (track.policy === 'BLOCK') return true;
    return track.streamable === false && track.policy !== 'SNIP';
}

export function installFull(core: FullCore): FullSection {
    // По id трека: ссылка, null (не нашлось) или промис ещё идёт
    const urls = new Map<number, string | null>();
    const asked = new Set<number>();
    const applied = new Map<number, string>();

    const trackOf = (item: SiteQueueItem | null | undefined): (NonNullable<SiteQueueItem['sound']>['attributes']) | undefined => {
        const attributes = item?.sound?.attributes;
        return attributes && typeof attributes.id === 'number' ? attributes : undefined;
    };
    const isSnippet = (track: ReturnType<typeof trackOf>, sound?: { isSnippetized?(): boolean } | null): boolean =>
        !!track && (track.policy === 'SNIP' || !!sound?.isSnippetized?.());
    const isBlocked = (track: ReturnType<typeof trackOf>, sound?: { isBlocked?(): boolean } | null): boolean =>
        !!track && (isBlockedTrack(track) || !!sound?.isBlocked?.());
    const needsFull = (track: ReturnType<typeof trackOf>, sound?: { isSnippetized?(): boolean; isBlocked?(): boolean } | null): boolean =>
        isSnippet(track, sound) || isBlocked(track, sound);
    function ask(track: NonNullable<ReturnType<typeof trackOf>>): void {
        if (asked.has(track.id)) return;
        asked.add(track.id);
        void core
            .resolve({ title: track.title ?? '', uploader: track.user?.username ?? '', durationMs: trackDuration(track) })
            .then((found) => {
                urls.set(track.id, found?.url ?? null);
                // Без результата запрос не повторяется до перезапуска, кроме сбоя сети: его main не запоминает
                if (!found) setTimeout(() => asked.delete(track.id), 10 * 60_000);
            })
            .catch(() => asked.delete(track.id));
    }
    let own: HTMLAudioElement | null = null;
    let ownPath = '';
    let ownTrackId = 0;
    const stopOwn = (): void => {
        if (!own) return;
        own.pause();
        ownPath = '';
        ownTrackId = 0;
    };
    const startOwn = async (url: string, path: string, trackId: number): Promise<void> => {
        core.player()?.pauseCurrent({ userInitiated: true });
        stopOwn();
        const audio = new Audio(url);
        own = audio;
        ownPath = path;
        ownTrackId = trackId;
        audio.addEventListener('ended', () => {
            if (own === audio) {
                ownPath = '';
                ownTrackId = 0;
            }
        });
        await audio.play().catch(() => {
            if (own === audio) {
                ownPath = '';
                ownTrackId = 0;
            }
            core.showToast?.(document.documentElement.lang === 'ru' ? 'Не удалось запустить трек' : 'Could not start the track');
        });
    };
    function step(): void {
        const p = core.player();
        if (!p || core.disposed()) return;
        // Обычный трек сайта начал играть: глушим отдельный поток YouTube, чтобы не накладывались
        if (own && !own.paused && p.isPlaying()) stopOwn();
        const items = p.getQueue().slice();
        const index = p.getQueueState().currentIndex;
        const sound = p.getCurrentSound();
        const current = sound?.attributes ?? trackOf(items[index]);
        if (current && needsFull(current, sound)) ask(current);
        // Ближайшие в очереди готовятся заранее, чтобы к их началу ссылка уже была
        for (let i = index + 1; i <= index + 2 && i < items.length; i++) {
            const next = trackOf(items[i]);
            if (next && needsFull(next)) ask(next);
        }
        if (!current || !needsFull(current, sound)) return;
        const url = urls.get(current.id);
        if (!url || applied.get(current.id) === url) return;
        // Аудиоэлемент, который сейчас играет трек сайта: играющий, иначе единственный с источником
        const elements = [...document.querySelectorAll('audio,video')] as HTMLMediaElement[];
        const el = elements.find((item) => !item.paused && item.currentSrc) ?? elements.find((item) => item.currentSrc);
        if (!el) {
            if (isBlocked(current, sound) && ownTrackId !== current.id) {
                applied.set(current.id, url);
                void startOwn(url, '', current.id);
            }
            return;
        }
        if (el.currentSrc === url) return;
        const position = el.currentTime || 0;
        const playing = !el.paused || isBlocked(current, sound);
        applied.set(current.id, url);
        const resume = (): void => {
            el.removeEventListener('loadedmetadata', resume);
            // Отрывок и полный трек одной песни: место то же, ставим его и продолжаем, если играло
            try {
                if (position > 0 && position < (el.duration || Infinity)) el.currentTime = position;
            } catch {
                // перемотка не удалась: играет с начала
            }
            if (playing) void el.play().catch(() => undefined);
        };
        el.addEventListener('loadedmetadata', resume);
        el.src = url;
        el.load();
    }
    // Закрытые в стране и Go+ треки: если сайт отключил кнопку «играть», включаем её сразу и по клику ставим полный поток
    // с YouTube на собственный аудиоэлемент (плеер сайта закрытый трек не играет вовсе)
    const PLAY_BUTTON = '.sc-button-play, .playButton, .sc-button-startstop, button[class*="playButton"], button[class*="PlayButton"]';
    const ITEM = '.soundList__item, .searchItem__trackItem, .trackItem, .compactTrackList__item, .playableTile, .soundBadge, .sound, .listenEngagement, .fullListenHero, .l-listen-hero';
    const TRACK_PAGE_ITEM = '.listenEngagement, .fullListenHero, .l-listen-hero';
    const TRACK_LINK = 'a.soundTitle__title, a.trackItem__trackTitle, a.playableTile__mainHeading, a.playableTile__heading, a.sound__coverArt, a.playableTile__artworkLink, a.sc-link-primary';
    const blockedByPath = new Map<string, ReturnType<typeof trackOf> | null>();
    const lookups = new Set<string>();
    const shouldUnlock = (track: { policy?: string; streamable?: boolean } | null | undefined): boolean =>
        !!track && (isBlockedTrack(track) || track.policy === 'SNIP');
    const pathOf = (button: Element): string => {
        const item = button.closest(ITEM);
        const link = item?.querySelector<HTMLAnchorElement>(TRACK_LINK);
        // На странице самого трека кнопка лежит внутри .fullListenHero / .listenEngagement без ссылки: берём location.pathname
        const href = link?.getAttribute('href') ?? (!item || item.matches(TRACK_PAGE_ITEM) ? location.pathname : '');
        const clean = (href ?? '').replace(/^https?:\/\/(?:www\.|m\.)?soundcloud\.com/i, '').split(/[?#]/)[0];
        const match = /^\/([a-z0-9_-]{1,100})\/([a-z0-9_-]{1,255})\/?$/i.exec(clean);
        return match ? '/' + match[1].toLowerCase() + '/' + match[2].toLowerCase() : '';
    };
    function unlockButton(button: HTMLElement, path: string): void {
        button.removeAttribute('disabled');
        button.removeAttribute('aria-disabled');
        button.removeAttribute('inert');
        if (button.getAttribute('tabindex') === '-1') button.setAttribute('tabindex', '0');
        button.classList.remove('sc-button-disabled', 'disabled', 'm-disabled');
        button.setAttribute('data-sc-blocked', path);
        button.style.pointerEvents = 'auto';
        button.style.opacity = '1';
        button.style.cursor = 'pointer';
    }
    function lookupBlocked(path: string): void {
        if (!path || lookups.has(path) || !core.lookup) return;
        lookups.add(path);
        void core
            .lookup(path)
            .then((track) => {
                const unlock = !!track && typeof track.id === 'number' && shouldUnlock(track);
                blockedByPath.set(path, unlock ? (track as NonNullable<ReturnType<typeof trackOf>>) : null);
                if (unlock && !core.disposed()) enableBlockedButtons();
            })
            .catch(() => lookups.delete(path));
    }
    // Кнопки закрытых и отключённых Go+ треков: сайт ставит disabled / aria-disabled / sc-button-disabled / disabled
    function enableBlockedButtons(): void {
        for (const button of document.querySelectorAll<HTMLElement>(PLAY_BUTTON)) {
            const off =
                button.hasAttribute('disabled') ||
                button.getAttribute('aria-disabled') === 'true' ||
                button.classList.contains('sc-button-disabled') ||
                button.classList.contains('disabled') ||
                button.classList.contains('m-disabled');
            if (!off && !button.hasAttribute('data-sc-blocked')) continue;
            const path = pathOf(button);
            if (!path) continue;
            if (!blockedByPath.has(path)) {
                lookupBlocked(path);
                continue;
            }
            if (!blockedByPath.get(path)) {
                button.removeAttribute('data-sc-blocked');
                continue;
            }
            unlockButton(button, path);
        }
    }
    async function playBlocked(path: string): Promise<void> {
        const track = blockedByPath.get(path);
        if (!track) return;
        if (own && ownPath === path) {
            if (own.paused) {
                core.player()?.pauseCurrent({ userInitiated: true });
                void own.play().catch(() => undefined);
            } else own.pause();
            return;
        }
        const found = await core
            .resolve({ title: track.title ?? '', uploader: track.user?.username ?? '', durationMs: trackDuration(track) })
            .catch(() => null);
        if (core.disposed()) return;
        if (!found?.url) {
            core.showToast?.(document.documentElement.lang === 'ru' ? 'Не нашёл, откуда сыграть этот трек (проверь подключение YouTube)' : 'Could not find a source for this track (check YouTube connection)');
            return;
        }
        await startOwn(found.url, path, track.id);
    }
    const onClick = (event: MouseEvent): void => {
        const button = event.target instanceof Element ? event.target.closest<HTMLElement>(PLAY_BUTTON) : null;
        const path = button?.getAttribute('data-sc-blocked');
        if (!button || !path) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        void playBlocked(path);
    };
    document.addEventListener('click', onClick, true);
    try {
        enableBlockedButtons();
    } catch (error) {
        console.warn('Полный трек: первичный проход не удался', error);
    }
    const timer = setInterval(() => {
        try {
            step();
            enableBlockedButtons();
        } catch (error) {
            console.warn('Полный трек: шаг не удался', error);
        }
    }, 2500);
    return {
        dispose() {
            clearInterval(timer);
            document.removeEventListener('click', onClick, true);
            own?.pause();
        },
    };
}
