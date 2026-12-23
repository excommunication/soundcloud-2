// Перелёты сцены «Пластинка»: включённый трек летит своей обложкой в капсулу плеера и по дороге скругляется в диск,
// лайкнутый падает пластинкой в кнопку ящика, снятый лайк вылетает оттуда обратно. Кнопок и надписей не добавляет.
// installVinylMoves уходит на страницу текстом и ни на что снаружи не ссылается; плеер только через window.__scDeck
import type { DeckBridge, DeckNow } from './deck';

/** Кнопка ящика в капсуле видна только под мышью: на время падения она показывается сама */
export function vinylMovesCss(): string {
    return [
        '.vm-fly{position:fixed;left:0;top:0;z-index:2147482000;pointer-events:none;background:#111 center/cover;box-shadow:0 14px 34px -10px #000;will-change:transform}',
        '.vm-fly.vm-disc{border-radius:50%;box-shadow:0 6px 16px -4px #000,inset 0 0 0 1px rgba(255,255,255,.14)}',
        'html.vm-drop body .playControls .playControls__inner .scc-open.scc-open{opacity:1!important;visibility:visible!important}',
    ].join('\n');
}

export function installVinylMoves(): void {
    const host = window as Window & { __scDeck?: DeckBridge; __scMovesOff?: () => void };
    host.__scMovesOff?.();
    const root = document.documentElement;
    const LIKE = '.sc-button-like,.playbackSoundBadge__like,.scw-like';
    const CARD = '.scw-tile,.playableTile,.soundList__item,.searchList__item,.trackItem,.systemPlaylistTrackList__item,.compactTrackList__item,.soundBadge,.fullHero,.sound,article,li';
    const PLAY = '.sc-button-play,.playButton,.scw-tile';
    const flying = new Set<HTMLElement>();
    let watchTimer: ReturnType<typeof setTimeout> | undefined;
    let likeTimer: ReturnType<typeof setTimeout> | undefined;
    let dropTimer: ReturnType<typeof setTimeout> | undefined;

    const now = (): DeckNow | null => {
        try {
            return host.__scDeck?.now() ?? null;
        } catch {
            return null;
        }
    };
    const calm = (): boolean =>
        document.hidden || typeof root.animate !== 'function' || root.classList.contains('scm-reduce') || root.classList.contains('sca-fx-off') ||
        (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    /** Место узла, если его видно на экране */
    const seen = (node: Element | null | undefined): DOMRect | null => {
        const rect = node?.isConnected ? node.getBoundingClientRect() : null;
        return rect && rect.width >= 16 && rect.height >= 16 && rect.right > 0 && rect.bottom > 0 && rect.left < innerWidth && rect.top < innerHeight ? rect : null;
    };
    // Только https без кавычек и скобок: адрес уходит внутрь url("…")
    const safe = (url: string): string => (/^https:\/\/[^\s"'()\\]+$/.test(url) ? url : '');
    const artOf = (node: Element): string => safe(/url\(["']?(.+?)["']?\)/.exec((node as HTMLElement).style?.backgroundImage ?? '')?.[1] ?? '');
    // У одной картинки на сайте много размеров: artworks-…-t50x50.jpg и artworks-…-t500x500.jpg это она же
    const picture = (url: string): string => /\/((?:artworks|avatars)-.+?)-(?:t\d+x\d+|large|small|original)\.\w+$/.exec(url)?.[1] ?? '';
    function coverIn(card: Element | null): { node: HTMLElement; art: string } | null {
        for (const node of card?.querySelectorAll<HTMLElement>('[style*="background-image"]') ?? []) {
            const art = artOf(node);
            if (art && seen(node)) return { node, art };
        }
        return null;
    }

    /** Полёт по дуге: кадры на кривой, скорость задаёт easing всего хода */
    function fly(art: string, from: DOMRect, to: DOMRect, disc: boolean, duration: number, done?: () => void): void {
        const size = disc ? 30 : Math.min(from.width, from.height, 220);
        const node = document.createElement('div');
        node.className = disc ? 'vm-fly vm-disc' : 'vm-fly';
        node.setAttribute('aria-hidden', 'true');
        node.style.width = node.style.height = size + 'px';
        const label = disc ? 'radial-gradient(circle,#050505 0 8%,transparent 9% 40%,#131313 42%),' : '';
        node.style.backgroundImage = label + (art ? `url("${art}")` : 'linear-gradient(#f50,#a30)');
        const x0 = from.left + from.width / 2;
        const y0 = from.top + from.height / 2;
        const x1 = to.left + to.width / 2;
        const y1 = to.top + to.height / 2;
        const end = disc ? 0.7 : Math.min(to.width, to.height) / size;
        // Вершина дуги выше обеих точек, но не за краем окна
        const top = Math.max(size / 2, Math.min(y0, y1) - (disc ? 70 : 110));
        const frames: Keyframe[] = [];
        for (let i = 0; i <= 16; i++) {
            const t = i / 16;
            const back = 1 - t;
            const x = back * back * x0 + 2 * back * t * ((x0 + x1) / 2) + t * t * x1;
            const y = back * back * y0 + 2 * back * t * top + t * t * y1;
            const scale = 1 + (end - 1) * t + 0.12 * Math.sin(Math.PI * Math.min(1, t * 2.4)) * back;
            const frame: Keyframe = { offset: t, transform: `translate(${(x - size / 2).toFixed(1)}px,${(y - size / 2).toFixed(1)}px) scale(${scale.toFixed(3)}) rotate(${Math.round(360 * t)}deg)` };
            if (!disc) frame.borderRadius = Math.min(50, 4 + t * 92).toFixed(1) + '%';
            frames.push(frame);
        }
        const drop = (): void => {
            flying.delete(node);
            node.remove();
        };
        flying.add(node);
        document.body.append(node);
        const move = node.animate(frames, { duration, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' });
        move.onfinish = () => {
            drop();
            done?.();
        };
        move.oncancel = drop;
    }
    const bump = (node: Element, by: number): void => void node.animate({ scale: ['1', String(by), '1'] }, { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });

    // ===== Обложка летит в капсулу =====
    function watchTrack(before: number, cover: HTMLElement, art: string, sure: boolean, left: number): void {
        clearTimeout(watchTimer);
        watchTimer = setTimeout(() => {
            const track = now();
            if (!track || track.id === before) {
                if (left > 0) watchTrack(before, cover, art, sure, left - 1);
                return;
            }
            // Трек мог смениться и сам: без нажатой кнопки «играть» картинка должна совпасть
            if (!sure && (!picture(art) || picture(art) !== picture(track.art))) return;
            const target = document.querySelector('.playControls .playbackSoundBadge__avatar');
            const from = seen(cover);
            const to = seen(target);
            if (!from || !to || !target || calm()) return;
            // Место в капсуле пустует, пока диск в пути
            target.animate({ opacity: [0, 0] }, { duration: 540 });
            fly(safe(track.art) || art, from, to, false, 560, () => bump(target, 1.16));
        }, 100);
    }

    // ===== Лайк падает в ящик =====
    const liked = (node: Element): boolean => node.classList.contains('sc-button-selected') || node.getAttribute('aria-pressed') === 'true';
    function watchLike(node: Element, was: boolean, from: DOMRect, art: string, left: number): void {
        clearTimeout(likeTimer);
        likeTimer = setTimeout(() => {
            // Сайт отказал или ещё думает: пластинка летит только за настоящим лайком
            if (!node.isConnected || liked(node) === was) {
                if (node.isConnected && left > 0) watchLike(node, was, from, art, left - 1);
                return;
            }
            const box = document.querySelector('.playControls .scc-open');
            const to = seen(box);
            if (!box || !to || calm()) return;
            clearTimeout(dropTimer);
            root.classList.add('vm-drop');
            dropTimer = setTimeout(() => root.classList.remove('vm-drop'), 1100);
            if (was) {
                bump(box, 1.2);
                fly(art, to, from, true, 420);
            } else fly(art, from, to, true, 620, () => bump(box, 1.35));
        }, 80);
    }

    function onClick(event: MouseEvent): void {
        const target = event.target;
        if (!(target instanceof Element) || calm()) return;
        const like = target.closest(LIKE);
        if (like) {
            const from = seen(like);
            const own = like.closest('.playControls,#sc-wave .scw-body') ? now()?.art : coverIn(like.closest(CARD))?.art;
            if (from) watchLike(like, liked(like), from, safe(own ?? ''), 14);
            return;
        }
        if (target.closest('.playControls,.scw-body,.header')) return;
        const cover = coverIn(target.closest(CARD));
        if (cover) watchTrack(now()?.id ?? 0, cover.node, cover.art, !!target.closest(PLAY), 40);
    }
    // Ловится до сайта: он пересобирает строку по нажатию
    document.addEventListener('click', onClick, true);
    host.__scMovesOff = () => {
        host.__scMovesOff = undefined;
        document.removeEventListener('click', onClick, true);
        for (const timer of [watchTimer, likeTimer, dropTimer]) clearTimeout(timer);
        root.classList.remove('vm-drop');
        for (const node of flying) node.remove();
        flying.clear();
    };
}

export function vinylMovesScript(on: boolean): string {
    return on ? `(${installVinylMoves.toString()})()` : 'void(window.__scMovesOff&&window.__scMovesOff())';
}
