// Стили двух видов клиента (uiMode.ts): чёрный Default и сцена «Пластинка» в Deluxe.
// Default: стили оформления (aurora.ts, polish.ts) не подключаются вовсе, здесь только чёрный цвет и скрытие блоков клиента.
// «Пластинка» ложится последней поверх оформления, поэтому селекторы той же силы (html body …), что у polish.ts.
// Приёмы сцены: пластинка выезжает из-за обложки, перемотка гасит всё, кроме волны, плеер это капсула над страницей
import { lyricsCss } from './aurora';
import type { Addons, UiMode, UiScene } from './uiMode';

const BAR = 'html body .playControls';
const W = 'html body #sc-wave';
const EASE = 'cubic-bezier(.2,.8,.2,1)';
const HIDE = '{display:none!important}';

/** Блоки клиента в Default: скрыты, пока не добавлены. Кнопки бара остаются в странице, их нажимает меню «⋯» */
function defaultHidden(addons: Addons): string[] {
    const rows: string[] = ['#sca-bg,#sca-club,#sca-thump,#scx-snow,.scl-streak,.sca-fx-pop' + HIDE];
    if (!addons.addonWave) rows.push('#sc-vibe,#sc-foryou' + HIDE);
    else rows.push(...lyricsCss(), `${W} .scw-cover{position:relative;overflow:hidden;border-radius:4px}`);
    if (!addons.addonRows) rows.push('.scd-quick' + HIDE);
    if (!addons.addonPlayer) {
        rows.push(
            `${BAR} :is(.scd-dock,.scc-open,.scj-chip.bar,.sca-bar-sep,.scv[data-kind="bar"]),${BAR} button.sca-fx,${BAR} .playbackSoundBadge__actions>button.sca-more` + HIDE,
            // Громкость сайта возвращается на своё место: её прячет наш столбик (wave/volume.ts), а он здесь скрыт
            'html.scv-bar-on body .playControls .playControls__volume{display:block!important;order:2;align-self:auto}',
            'html.scv-bar-on body .playControls .volume{display:block!important}',
            // Очередь сайта в тесном баре тоже уходит в «⋯»: без него она остаётся в ряду
            `${BAR} .playControls__elements .playbackSoundBadge__actions .sca-ovf.sca-ovf{display:inline-block!important}`,
            // Подписка в бейдже трека уходит в «⋯», а «⋯» здесь нет: кнопка остаётся на виду, как у сайта
            'html.sca-tidy body .playControls .playControls__elements .playbackSoundBadge__actions .sc-button-follow.sc-button-follow{display:inline-block!important}',
        );
    }
    return rows;
}

export function defaultSkinCss(addons: Addons): string {
    return [
        ...defaultHidden(addons),
        // Чистый чёрный: у сайта фон местами задан цветом, а не переменной
        // Тёмная схема красит и желоб прокрутки: без неё справа от страницы белая полоса
        'html{color-scheme:dark}',
        // В узком окне у body своя пустая полоса прокрутки рядом с настоящей
        '@media (max-width:900px){body{scrollbar-width:none}}',
        'html,body,#app,#content,.l-container.l-content{background-color:#000!important}',
        '.header,.header__inner,.playControls__inner,.playControls__bg{background:#000!important}',
        '.header{border-bottom:1px solid #1a1a1a!important;box-shadow:none!important}',
        '.playControls__inner{border-top:1px solid #1a1a1a!important}',
        '.dropdownMenu,.moreActions,.dropbar,.queue,.modal__modal,.dialog{background-color:#0b0b0b!important}',
        '.headerSearch__input{background:#161616!important}',
        '::selection{background:#f50;color:#fff}',
        // Палитра оформления здесь не действует: свои окна клиента с оранжевым SoundCloud
        '.scb-root,.scr{--sca-c1:#ff5500}',
    ].join('\n');
}

function vinylStage(): string[] {
    return [
        // Чёрная сцена, свет только от обложки: холст виден сверху и растворяется к списку
        'html{background:#050505!important}',
        '#sca-bg.on{opacity:.5;-webkit-mask-image:radial-gradient(80% 62% at 34% 0,#000 0,transparent 100%);mask-image:radial-gradient(80% 62% at 34% 0,#000 0,transparent 100%)}',
        '#sca-club,#sca-thump' + HIDE,
        'html body .header{background:rgba(5,5,5,.7)!important;border-bottom:0!important}',
        'html body .headerSearch__input{border:0!important;background:rgba(255,255,255,.06)!important;border-radius:999px!important}',
        // Колонка справа без плашки: подпись к сцене, а не второй центр внимания
        'html[data-sc-home] body .l-sidebar-right .sidebarModule{background:none!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;opacity:.62;transition:opacity .24s ease}',
        'html[data-sc-home] body .l-sidebar-right .sidebarModule:is(:hover,:focus-within){opacity:1}',
    ];
}

function vinylHero(): string[] {
    // Псевдоэлементы лежат в ячейке обложки, поэтому центр пластинки совпадает с её центром при любой высоте текста
    const disc = 'inset:auto;grid-area:1/1;align-self:center;justify-self:start;width:var(--scw-cover-size);height:var(--scw-cover-size);border-radius:50%;pointer-events:none;mix-blend-mode:normal';
    return [
        // На паузе пластинка чуть выглядывает из конверта, с музыкой выезжает
        `${W}{--scw-cover-size:132px!important;--vn-out:calc(var(--scw-cover-size) * .16)}`,
        `html.sca-playing body #sc-wave{--vn-out:calc(var(--scw-cover-size) * .46)}`,
        // Плашки больше нет: обложка, пластинка и текст лежат прямо на сцене
        `${W} .scw-body.scw-body{position:relative;isolation:isolate;display:grid!important;grid-template-columns:var(--scw-cover-size) minmax(0,1fr);align-items:center;column-gap:calc(var(--vn-out) + 28px)!important;padding:0!important;margin:8px 0 0;` +
            `overflow:visible!important;background:none!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;transform:none!important;transition:column-gap .8s ${EASE}!important}`,
        `${W} .scw-body>.scw-glow` + HIDE,
        `${W} .scw-body>.scw-cover{grid-column:1;grid-row:1;z-index:2;width:var(--scw-cover-size)!important;height:var(--scw-cover-size)!important;border-radius:6px!important;box-shadow:0 18px 36px -18px #000,0 0 60px -18px color-mix(in srgb,var(--sca-c1,#ff5500) 55%,transparent)!important}`,
        // На паузе прежний вид сжимал обложку, и из-под неё торчал бы край диска
        'html:not(.sca-playing) body #sc-wave .scw-body>.scw-cover{transform:none!important}',
        `${W} .scw-body>.scw-info{grid-column:2;grid-row:1;min-width:0;z-index:2}`,
        // Пластинка: дорожки и блики стоят, крутится только яблоко с обложкой, как у настоящей под лампой
        `${W} .scw-body::before{content:"";position:absolute;${disc};z-index:0;opacity:1;filter:none;translate:var(--vn-out) 0;transition:translate .8s ${EASE};` +
            'background:conic-gradient(from 20deg,transparent 0 8%,rgba(255,255,255,.13) 13%,transparent 19% 56%,rgba(255,255,255,.09) 63%,transparent 70%),' +
            'repeating-radial-gradient(circle,#0b0b0b 0 1.4px,#191919 1.8px 2.6px);box-shadow:0 24px 50px -18px #000,inset 0 0 0 1px rgba(255,255,255,.07)}',
        `${W} .scw-body::after{content:"";position:absolute;${disc};z-index:1;opacity:1;translate:var(--vn-out) 0;scale:.36;transition:translate .8s ${EASE};` +
            'background:radial-gradient(circle,#050505 0 5%,rgba(0,0,0,.5) 5.5% 6.5%,transparent 7%),var(--sca-cover,linear-gradient(#f50,#a30)) center/cover;animation:vn-spin 5.4s linear infinite;animation-play-state:paused}',
        'html.sca-playing body #sc-wave .scw-body::after{animation-play-state:running}',
        'html.sca-idle body #sc-wave .scw-body::after{animation-play-state:paused}',
        '@keyframes vn-spin{to{rotate:360deg}}',
        // Новый трек: пластинка заезжает в конверт и выезжает другой стороной
        `html.sca-playing body #sc-wave.scw-turning .scw-body::before{animation:vn-out .9s ${EASE} both}`,
        '@keyframes vn-out{from{translate:0 0}}',
        // Трек это строка, а не афиша: название и кнопки в один ряд, главная начинается с музыки. Крупно трек показывает режим роликов
        `${W} .scw-top{display:flex;flex-wrap:nowrap;align-items:center;gap:4px}`,
        `${W} .scw-top>[data-lines]{order:-1;flex:1 1 0;min-width:0;margin:0 12px 0 0}`,
        // «Играть» у правого края, шаги по трекам перед ней: пока они скрыты, справа нет дыры
        `${W} .scw-top>.scw-play{order:2}`,
        `${W} .scw-track{font-size:24px!important;line-height:30px!important;font-weight:800!important;letter-spacing:-.03em!important}`,
        // Служебная строка («Не удалось подобрать…») это не название: читается целиком
        `${W} .scw-track.wrap{font-size:18px!important;line-height:24px!important;letter-spacing:-.01em!important;white-space:normal}`,
        `${W} .scw-artist{font-size:14px!important;line-height:20px!important}`,
        `${W} .scw-play{width:44px!important;height:44px!important}`,
        `${W} canvas.scw-wf{height:36px!important;margin:8px 0 2px!important}`,
        `${W} .scw-head{margin-bottom:8px!important}`,
        'html body #sc-vibe{margin-bottom:8px!important}',
        `${W} .scw-meta{gap:4px;min-height:32px}`,
        // Текст песни живёт одной строкой под артистом: обложка чистая, строки в ней идут невидимо и только отмеряют такт
        `${W} .scw-lyrics,${W} .scw-lyrics-note,${W} .scw-cover-chip{visibility:hidden!important;pointer-events:none!important}`,
        `${W} .scw-cover.lyr .scw-img{filter:none!important}`,
        `${W} .scw-live{all:unset;box-sizing:border-box;display:block;max-width:100%;height:22px;margin-top:4px;font-size:14px;line-height:22px;font-weight:600;color:var(--sca-c1,#ff5500);color:color-mix(in srgb,var(--sca-c1,#ff5500) 45%,#fff);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}`,
        `${W} .scw-live:hover{color:#fff}`,
        `${W} .scw-live:focus-visible{outline:2px solid var(--sc2-focus,#fff);outline-offset:2px;border-radius:4px}`,
    ];
}

function vinylQuiet(): string[] {
    return [
        // «Настрой волну» одной строкой: кнопка появляется, когда есть что отправить
        'html body #sc-vibe .scv-bar{background:none!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;border:0!important;padding-left:0!important;max-width:680px}',
        'html body #sc-vibe:not(:focus-within):not(:hover) .scv-bar{opacity:.6}',
        'html body #sc-vibe .scv-bar:not(:focus-within):has(input:placeholder-shown) .scv-go' + HIDE,
        `${W} .scw-title{font-size:20px!important;line-height:28px!important;font-weight:700!important;letter-spacing:-.02em!important}`,
        `${W} .scw-seg,${W} .scw-genre:not(.set),${W} .scw-icon,${W} .scw-pin{background:transparent!important;box-shadow:none!important}`,
        // Списки без коробок: воздух вместо рамок, заливка только под курсором
        `${W} .scw-tile,${W} .scw-mix,${W} .scw-lib{background:transparent!important;box-shadow:none!important}`,
        `${W} .scw-tile:is(:hover,:focus-within){background:rgba(255,255,255,.07)!important}`,
        `${W} .scw-mix,${W} .scw-lib{padding-left:0!important;padding-right:0!important}`,
        `${W} .scw-up-h{text-transform:none!important;letter-spacing:0!important;font-size:14px!important;line-height:20px!important}`,
        `${W} .scw-moods .scw-chip{background:none!important;box-shadow:none!important;padding:0!important;margin-right:20px;color:rgba(255,255,255,.5)!important}`,
        `${W} .scw-moods .scw-chip:is(:hover,[aria-checked="true"]){color:#fff!important}`,
        `${W} .scw-shelf-h{font-size:20px!important;line-height:28px!important}`,
    ];
}

/** Кнопки проявляются, когда мышь или фокус рядом. Без мыши (сенсорный экран) всё видно сразу */
function vinylReveal(): string[] {
    const reveal = (zone: string, items: string): string => `${zone} ${items}{opacity:0;transition:opacity .18s ease}${zone}:is(:hover,:focus-within) ${items}{opacity:1}`;
    return [
        // Есть в меню трека («⋯» и правый клик), на карточке второй раз не нужны. Громкость карточки уже есть в капсуле
        `${W} .scw-meta>:is([data-act="later"],[data-act="more"],[data-act="dislike"],[data-act="wave-current"],.scv)` + HIDE,
        `${W} .scw-sub` + HIDE,
        // «Моя волна» словами, без белой капсулы: главная кнопка на карточке одна, и это «играть»
        `${W} .scw-meta .scw-chip-main{background:none!important;box-shadow:none!important;color:rgba(255,255,255,.62)!important;padding:0!important}`,
        `${W} .scw-meta .scw-chip-main:hover{color:#fff!important}`,
        `${W} .scw-meta .scw-chip-main svg` + HIDE,
        `${W} .scw-lyrics-toggle{background:none!important;box-shadow:none!important;width:32px!important;min-width:0!important;padding:0!important;justify-content:center}`,
        `${W} .scw-lyrics-toggle span` + HIDE,
        `${W} .scw-lyrics-toggle[aria-pressed="false"]{color:rgba(255,255,255,.45)!important}`,
        `${W} .scl-streak{background:none!important;box-shadow:none!important;padding:0!important}`,
        `${W} .scl-streak.scl-cold` + HIDE,
        // Зима остаётся тихим снегом: без шапки на карточке, снежинки у заголовка и звёзд
        `${W} .scw-body>.scw-info::before,${W} .scw-title::after,#scx-snow .st` + HIDE,
        `${W} .scw-title{text-shadow:none!important}`,
        '#scx-snow{opacity:.4}',
        // Заголовок поиска закреплён: вместо серой плиты растворяется в фоне
        'html body .searchTitle{background:linear-gradient(#050505 70%,transparent)!important}',
        '@media (hover:hover){' +
            reveal(W + ' .scw-head', ':is(.scw-seg,.scw-genre:not(.set),.scw-icon)') +
            reveal(W + ' .scw-body', ':is(.scw-step,.scw-lyrics-toggle,.scc-open)') +
            reveal(`${BAR} .playControls__inner`, ':is(.shuffleControl:not(.m-shuffling),.repeatControl:not(.m-one):not(.m-all),.scd-dock,.scc-open,.sca-bar-sep)') +
            // Списки сайта: у строки только обложка, название и волна, кнопки и лица комментаторов приходят с мышью
            reveal('html body :is(.soundList__item,.searchList__item)', ':is(.soundActions,.waveformCommentsNode)') +
            '}',
    ];
}

function vinylCapsule(): string[] {
    return [
        // Плеер-капсула: висит над страницей и не режет её линией во всю ширину
        `${BAR}{background:none!important;box-shadow:none!important;border:0!important;height:auto!important;pointer-events:none}`,
        `${BAR}::before,${BAR} .playControls__bg` + HIDE,
        `${BAR} .playControls__inner{pointer-events:auto;position:relative!important;width:min(1040px,calc(100vw - 32px))!important;height:60px!important;margin:0 auto 14px!important;padding:0 14px 0 8px!important;box-sizing:border-box;border:0!important;border-radius:999px!important;` +
            'background:rgba(20,20,20,.86)!important;box-shadow:0 18px 50px -14px #000,inset 0 0 0 1px rgba(255,255,255,.08)!important}',
        `${BAR} .playControls__wrapper{width:100%!important;max-width:none!important;height:100%!important;padding:0!important;margin:0!important}`,
        `${BAR} .playControls__elements>.playControls__soundBadge{flex:1 1 0!important;min-width:270px!important;max-width:none!important}`,
        `${BAR} .playControls__elements{width:100%!important;max-width:none!important;height:100%!important;padding:0!important;margin:0!important}`,
        // Линия трека внутри капсулы, в ряду с кнопками: прошло, линия, длительность. У скруглённой кромки ей негде лечь ровно
        `html body .playControls .playControls__elements>.playControls__timeline{flex:1 1 0!important;min-width:140px!important;margin:0 20px 0 8px!important}`,
        `${BAR} .playbackTimeline{width:100%!important;gap:10px}`,
        `${BAR} .playbackTimeline__progressWrapper{position:relative!important;inset:auto!important;flex:1 1 0;min-width:0;height:24px!important}`,
        `${BAR} :is(.playbackTimeline__progressBackground,.playbackTimeline__progressBar){top:50%!important;bottom:auto!important;margin-top:-1.5px!important;border-radius:999px!important;transform-origin:50% 50%}`,
        `${BAR} .playControls__inner .playbackTimeline__progressHandle{top:50%!important;bottom:auto!important;margin:-5px 0 0 -5px!important;transform-origin:50% 50%}`,
        // Обложка в капсуле круглая: та же пластинка, только маленькая
        `${BAR} .playbackSoundBadge__avatar,${BAR} .playbackSoundBadge__avatar :is(.sc-artwork,.image,span){border-radius:50%!important}`,
        'html body #content{padding-bottom:104px!important}',
    ];
}

function vinylScrub(): string[] {
    const dim = [`html.sc-scrub body #sc-wave>:not(.scw-body)`, 'html.sc-scrub body #sc-vibe', 'html.sc-scrub body #sc-foryou', 'html.sc-scrub body .l-sidebar-right', 'html.sc-scrub body .header', 'html.sc-scrub body #sc-wave .scw-top', 'html.sc-scrub body #sc-wave .scw-meta'];
    const rest = dim.map((item) => item.replace('html.sc-scrub ', 'html '));
    return [
        // Перемотка: гаснет всё, кроме волны, время крупно над курсором
        `${rest.slice(4).join(',')}{transition:opacity .22s ease}`,
        `${dim.join(',')}{opacity:.16!important}`,
        // Обложка и пластинка темнеют, а не просвечивают: прозрачная обложка показала бы диск под собой
        `${W} .scw-body>.scw-cover{transition:filter .22s ease}`,
        'html.sc-scrub body #sc-wave .scw-body>.scw-cover,html.sc-scrub body #sc-wave .scw-body::before,html.sc-scrub body #sc-wave .scw-body::after{filter:brightness(.2)}',
        `${W} canvas.scw-wf{transition:scale .3s ${EASE};transform-origin:50% 75%}`,
        'html.sc-scrub[data-sc-scrub="wave"] body #sc-wave canvas.scw-wf{scale:1 1.8}',
        '#sc-scrub-time{position:fixed;left:0;top:0;z-index:2147483600;pointer-events:none;font-weight:800;font-size:40px;line-height:1;letter-spacing:-.04em;font-variant-numeric:tabular-nums;color:#fff;text-shadow:0 4px 24px #000;opacity:0;transition:opacity .16s ease}',
        'html.sc-scrub #sc-scrub-time{opacity:1}',
    ];
}

function vinylNarrow(): string[] {
    const still = [`${W} .scw-body`, `${W} .scw-body::before`, `${W} .scw-body::after`, `${W} canvas.scw-wf`];
    const stop = `{animation:none!important;transition:none!important}`;
    return [
        `@media (max-width:1180px){${W}{--scw-cover-size:112px!important}${W} .scw-body.scw-body{column-gap:calc(var(--vn-out) + 20px)!important}}`,
        still.map((item) => item.replace('html body', 'html.scm-reduce body')).join(',') + stop,
        `@media (prefers-reduced-motion:reduce){${still.join(',')}${stop}}`,
    ];
}

/** Стили сцены поверх оформления. «Стекло» это прежний вид, ему добавлять нечего */
export function sceneCss(scene: UiScene): string {
    if (scene !== 'vinyl') return '';
    return [...vinylStage(), ...vinylHero(), ...vinylQuiet(), ...vinylReveal(), ...vinylCapsule(), ...vinylScrub(), ...vinylNarrow()].join('\n');
}

interface SkinWindow extends Window {
    __scSkinOff?: () => void;
}

/** Уходит на страницу текстом: метит вид на <html> и ведёт режим перемотки. Повторный вызов снимает прошлые обработчики */
export function installSkin(mode: string, scene: string): void {
    const host = window as SkinWindow;
    const root = document.documentElement;
    host.__scSkinOff?.();
    host.__scSkinOff = undefined;
    root.dataset.scUi = mode;
    root.dataset.scScene = mode === 'custom' ? scene : 'none';
    if (mode !== 'custom' || scene !== 'vinyl') return;
    const LINE = '.playControls .playbackTimeline__progressWrapper';
    const time = document.createElement('div');
    time.id = 'sc-scrub-time';
    time.setAttribute('aria-hidden', 'true');
    document.body.append(time);
    let track: Element | null = null;
    const show = (x: number): void => {
        if (!track) return;
        const rect = track.getBoundingClientRect();
        const total = Number(document.querySelector(LINE)?.getAttribute('aria-valuemax'));
        if (!rect.width || !Number.isFinite(total) || total <= 0) return;
        const part = Math.max(0, Math.min(1, (x - rect.left) / rect.width));
        const at = Math.floor(part * total);
        const minutes = Math.floor(at / 60) % 60;
        const hours = Math.floor(at / 3600);
        const two = (value: number): string => String(value).padStart(2, '0');
        time.textContent = (hours ? hours + ':' + two(minutes) : String(minutes)) + ':' + two(at % 60);
        const left = Math.max(8, Math.min(window.innerWidth - time.offsetWidth - 8, rect.left + rect.width * part - time.offsetWidth / 2));
        time.style.transform = `translate(${Math.round(left)}px,${Math.round(rect.top - time.offsetHeight - 14)}px)`;
    };
    const down = (event: PointerEvent): void => {
        if (event.button !== 0 || !(event.target instanceof Element)) return;
        const wave = event.target.closest('#sc-wave canvas.scw-wf.live');
        track = wave ?? event.target.closest(LINE);
        if (!track) return;
        root.dataset.scScrub = wave ? 'wave' : 'bar';
        root.classList.add('sc-scrub');
        show(event.clientX);
    };
    const move = (event: PointerEvent): void => show(event.clientX);
    const up = (): void => {
        if (!track) return;
        track = null;
        root.classList.remove('sc-scrub');
        delete root.dataset.scScrub;
    };
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('pointermove', move, true);
    document.addEventListener('pointerup', up, true);
    document.addEventListener('pointercancel', up, true);
    window.addEventListener('blur', up);
    host.__scSkinOff = () => {
        up();
        document.removeEventListener('pointerdown', down, true);
        document.removeEventListener('pointermove', move, true);
        document.removeEventListener('pointerup', up, true);
        document.removeEventListener('pointercancel', up, true);
        window.removeEventListener('blur', up);
        time.remove();
    };
}

export function uiScenePageScript(mode: UiMode, scene: UiScene): string {
    return `(${installSkin.toString()})(${JSON.stringify(mode)},${JSON.stringify(scene)})`;
}
