// Строка команд Ctrl+K для обоих видов: одно поле у верха окна и список простым текстом.
// Плеер и поиск берутся только из window.__scDeck (deck.ts) и в момент действия: волна ставит и убирает его сама.
// Пока строка закрыта, нет ни узлов, ни обработчиков, ни таймеров: всё создаётся при открытии
import { BRAINROT_WORDS } from './brainrot';
import type { DeckBridge, DeckNow, DeckTrack } from './deck';
import type { SoundFxBridge } from './soundFx';
import { pastedLink } from './searchLink';

interface CommandBarWindow extends Window {
    __scCommandBar?: { toggle(): void };
    __scCommandBarOff?: () => void;
    __scDeck?: DeckBridge;
    __scSoundFx?: SoundFxBridge;
    __scCrate?: { toggle?(): void };
    __scVolume?: (value: number) => unknown;
    __scNavigate?: (path: string) => unknown;
    __scVibeRun?: (text: string) => unknown;
    __scQueue?: () => void;
    __scSiteTranslation?: { language?: string };
    soundcloudAPI?: { command?(name: string): void };
}

/** Уходит на страницу текстом: ставит window.__scCommandBar. Повторный вызов убирает прошлую строку.
 *  parseLink разбирает вставленную ссылку (searchLink.ts), secret это слова пасхалки (brainrot.ts),
 *  wave: на главной есть «Моя волна», без неё её команды только путают */
export function installCommandBar(parseLink: (text: string) => string | null, secret: string[], wave: boolean): void {
    const host = window as unknown as CommandBarWindow;
    host.__scCommandBarOff?.();

    const STORE = 'sc2-commands';
    const ROWS = 8;
    const EN = "qwertyuiop[]asdfghjkl;'zxcvbnm,.`";
    const RU = 'йцукенгшщзхъфывапролджэячсмитьбюё';

    interface Command {
        id: string;
        ru: string;
        en: string;
        /** Другие слова, по которым команда тоже находится */
        also?: string[];
        hint?: string;
        run: () => void;
    }
    interface Row {
        key: string;
        name: string;
        hint: string;
        /** id команды, которую стоит запомнить как недавнюю */
        recent?: string;
        run: () => void;
    }

    const deck = (): DeckBridge | undefined => host.__scDeck;
    const vibe = (): boolean => wave && !!host.__scVibeRun;
    const playing = (): DeckNow | null => {
        try {
            return deck()?.now() ?? null;
        } catch {
            return null;
        }
    };
    const go = (path: string): void => {
        const bridge = deck();
        if (bridge) bridge.go(path);
        else if (host.__scNavigate) host.__scNavigate(path);
        else location.assign(path);
    };
    const click = (selector: string): void => document.querySelector<HTMLElement>(selector)?.click();
    const client = (name: string): void => host.soundcloudAPI?.command?.(name);

    // Порядок в списке и есть порядок «самого нужного» при пустом запросе
    const commands = (): Command[] => {
        const now = playing();
        const list: Command[] = [];
        const add = (id: string, ru: string, en: string, run: () => void, hint?: string, also?: string[]): void => {
            list.push({ id, ru, en, run, hint, also });
        };
        const act = (id: string, ru: string, en: string, hint: string, also?: string[]): void => add(id, ru, en, () => deck()?.act(id), hint, also);
        if (now) {
            add(
                'play',
                now.playing ? 'Пауза' : 'Играть',
                now.playing ? 'Pause' : 'Play',
                () => {
                    const current = playing();
                    if (current) deck()?.setPlaying(!current.playing);
                },
                'Space',
                ['Играть', 'Пауза', 'Play', 'Pause'],
            );
            add('next', 'Следующий трек', 'Next track', () => click('.playControls .skipControl__next'), 'Shift →');
            add('like', now.liked ? 'Убрать лайк' : 'Лайк', now.liked ? 'Unlike' : 'Like', () => deck()?.act('like'), 'Ctrl+L', ['Лайк', 'Like']);
            add('previous', 'Предыдущий трек', 'Previous track', () => click('.playControls .skipControl__previous'), 'Shift ←');
            act('drop', 'К дропу', 'Jump to the drop', 'Ctrl+J');
            if (wave) act('more', 'Больше такого', 'More like this', 'Ctrl+M');
            if (wave) act('later', 'Не сейчас', 'Not now', 'Ctrl+D');
        }
        if (wave && deck()) act('shake', 'Встряхнуть волну', 'Shake up the wave', 'Ctrl+S');
        if (now) {
            add('lyrics', 'Текст песни', 'Lyrics', () => deck()?.openLyrics());
            add('versions', 'Версии трека', 'Track versions', () => deck()?.openVersions());
        }
        if (host.__scCrate?.toggle) add('crate', 'Ящик с пластинками', 'Record crate', () => host.__scCrate?.toggle?.());
        if (host.__scQueue) add('queue', 'Очередь', 'Queue', () => host.__scQueue?.());
        const rate = now ? deck()?.speed?.() : undefined;
        if (rate !== undefined) {
            if (rate !== 0.85) add('slowed', 'Скорость: slowed', 'Speed: slowed', () => deck()?.speed(0.85), undefined, ['Замедлить', 'Медленнее', 'Slowed']);
            if (rate !== 1) add('speed-33', 'Скорость: обычная', 'Speed: normal', () => deck()?.speed(1), undefined, ['33', 'Normal']);
            if (rate !== 1.2) add('sped-up', 'Скорость: sped up', 'Speed: sped up', () => deck()?.speed(1.2), undefined, ['Ускорить', 'Быстрее', 'Nightcore', 'Sped up']);
        }
        const fx = host.__scSoundFx;
        if (fx) {
            const echo = fx.state().reverb > 0;
            add('reverb', echo ? 'Реверб: выключить' : 'Реверб: включить', echo ? 'Reverb: off' : 'Reverb: on', () => client(fx.toggleReverb() ? 'reverb-on' : 'reverb-off'), undefined, ['Эхо', 'Зал', 'Reverb', 'slowed reverb']);
            add('equalizer', 'Эквалайзер', 'Equalizer', () => client('sound'), undefined, ['Звук', 'Бас', 'Sound', 'Bass', 'EQ']);
        }
        add('jam', 'Джем', 'Jam', () => client('jam'), 'Ctrl+Shift+J', ['С другом', 'Together']);
        add('likes', 'Мои лайки', 'My likes', () => go('/you/likes'));
        add('home', 'Главная', 'Home', () => go('/discover'));
        add('feed', 'Лента', 'Feed', () => go('/feed'));
        add('library', 'Библиотека', 'Library', () => go('/you/library'));
        add('settings', 'Настройки', 'Settings', () => client('settings'), 'F1');
        add('history', 'История', 'History', () => client('history'), 'Ctrl+H');
        add('look-default', 'Вид: Default', 'Look: Default', () => client('look-default'));
        add('look-custom', 'Вид: Deluxe', 'Look: Deluxe', () => client('look-custom'));
        add('island', 'Остров: вкл/выкл', 'Island: on/off', () => client('island'));
        add('updates', 'Проверить обновления', 'Check for updates', () => client('updates'));
        return list;
    };

    const recent = (): string[] => {
        try {
            const value: unknown = JSON.parse(localStorage.getItem(STORE) ?? '[]');
            return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string').slice(0, 5) : [];
        } catch {
            return [];
        }
    };
    const remember = (id: string): void => {
        try {
            localStorage.setItem(STORE, JSON.stringify([id, ...recent().filter((other) => other !== id)].slice(0, 5)));
        } catch {
            // хранилище закрыто или полно: без «недавних» строка работает так же
        }
    };

    const plain = (text: string): string => text.toLowerCase().replace(/ё/g, 'е').trim();
    const swap = (text: string, from: string, to: string): string =>
        Array.from(text.toLowerCase(), (char) => {
            const at = from.indexOf(char);
            return at < 0 ? char : to[at];
        }).join('');
    // Запрос как набран и он же, набранный не в той раскладке
    const variants = (query: string): string[] => [query, swap(query, EN, RU), swap(query, RU, EN)].map(plain);
    // Только вхождение: буквы вразброс нашли бы «Больше такого» по слову «лето», и Enter включил бы команду вместо трека
    const rank = (name: string, query: string): number => {
        const at = name.indexOf(query);
        if (at === 0) return 4;
        if (at > 0) return name.split(/[^a-zа-я0-9]+/).some((_, index, words) => words.slice(index).join(' ').startsWith(query)) ? 3 : 2;
        return 0;
    };
    const score = (command: Command, queries: string[]): number => {
        let best = 0;
        for (const name of [command.ru, command.en, ...(command.also ?? [])].map(plain)) {
            queries.forEach((query, index) => {
                const value = query ? rank(name, query) : 0;
                // При равенстве набранное как есть важнее переведённой раскладки
                if (value) best = Math.max(best, index ? value - 0.5 : value);
            });
        }
        return best;
    };

    let close: (() => void) | null = null;

    const open = (): void => {
        const ru = host.__scSiteTranslation?.language === 'ru';
        const previous = document.activeElement;
        const make = (tag: string, className: string): HTMLElement => {
            const node = document.createElement(tag);
            node.className = className;
            return node;
        };
        const root = make('div', 'scb-root');
        const panel = make('div', 'scb-panel');
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-modal', 'true');
        panel.setAttribute('aria-label', ru ? 'Строка команд' : 'Command bar');
        const input = document.createElement('input');
        input.className = 'scb-input';
        input.type = 'text';
        input.maxLength = 300;
        input.autocomplete = 'off';
        input.spellcheck = false;
        input.placeholder = ru ? 'Команда или трек' : 'Command or track';
        input.setAttribute('role', 'combobox');
        input.setAttribute('aria-label', ru ? 'Команда или трек' : 'Command or track');
        input.setAttribute('aria-autocomplete', 'list');
        input.setAttribute('aria-expanded', 'true');
        input.setAttribute('aria-controls', 'scb-list');
        const list = make('div', 'scb-list');
        list.id = 'scb-list';
        list.setAttribute('role', 'listbox');
        list.setAttribute('aria-label', ru ? 'Результаты' : 'Results');
        panel.append(input, list);
        root.append(panel);

        let rows: Row[] = [];
        let active = 0;
        /** Человек уже выбирал строку сам: пришедшие позже треки не должны уводить выбор */
        let chosen = false;
        let tracks: DeckTrack[] = [];
        let timer: number | undefined;
        let request = 0;
        let mouse: string | null = null;

        const select = (index: number): void => {
            active = rows.length ? (index + rows.length) % rows.length : 0;
            Array.from(list.children).forEach((node, at) => node.setAttribute('aria-selected', String(at === active)));
            if (rows.length) input.setAttribute('aria-activedescendant', 'scb-option-' + active);
            else input.removeAttribute('aria-activedescendant');
        };
        const run = (row: Row | undefined): void => {
            if (!row) return;
            // Сначала закрыться: окно, которое откроет команда, должно получить фокус и вернуть его на место
            close?.();
            if (row.recent) remember(row.recent);
            try {
                row.run();
            } catch (error) {
                console.warn('Строка команд: команда не выполнена', error);
            }
        };
        const commandRow = (command: Command): Row => ({
            key: 'command:' + command.id,
            name: ru ? command.ru : command.en,
            hint: command.hint ?? '',
            recent: command.id,
            run: command.run,
        });
        const searchPath = (query: string): string => {
            // navigate() волны пропускает только эти символы и не длиннее 500 после «?»
            const chars = Array.from(query).filter((char) => !/^[\ud800-\udfff]$/.test(char));
            const encode = (): string => encodeURIComponent(chars.join('')).replace(/[!'()*]/g, (char) => '%' + char.charCodeAt(0).toString(16).toUpperCase());
            while (encode().length > 490) chars.pop();
            return '/search?q=' + encode();
        };
        const build = (): Row[] => {
            const query = input.value.trim();
            const all = commands();
            if (!query) {
                const used = recent();
                const first = used.map((id) => all.find((command) => command.id === id)).filter((command): command is Command => !!command);
                return [...first, ...all.filter((command) => !used.includes(command.id))].slice(0, ROWS).map(commandRow);
            }
            if (secret.includes(query.toLowerCase().replace(/\s+/g, ' '))) return [{ key: 'secret', name: 'Колхоз прайм', hint: '', run: () => client('kolkhoz') }];
            const found: Row[] = [];
            const link = parseLink(query);
            if (link) found.push({ key: 'link', name: ru ? 'Открыть ссылку' : 'Open link', hint: '', run: () => location.assign(link) });
            const queries = variants(query);
            const volume = queries.map((text) => /^(?:(?:громкость|volume|vol)\s*(\d{1,3})\s*%?|(\d{1,3})\s*%)$/.exec(text)).find(Boolean);
            if (volume && host.__scVolume) {
                const percent = Math.min(100, Number(volume[1] ?? volume[2]));
                found.push({ key: 'volume', name: (ru ? 'Громкость ' : 'Volume ') + percent + '%', hint: '', run: () => host.__scVolume?.(percent / 100) });
            }
            const matched = all
                .map((command) => ({ command, value: score(command, queries) }))
                .filter((item) => item.value > 0)
                .sort((a, b) => b.value - a.value)
                .map((item) => commandRow(item.command));
            // Для треков всегда остаётся хотя бы три строки, если они нашлись
            found.push(...matched.slice(0, ROWS - (vibe() ? 2 : 1) - found.length - Math.min(tracks.length, 3)));
            for (const track of tracks.slice(0, ROWS - (vibe() ? 2 : 1) - found.length)) {
                found.push({
                    key: 'track:' + track.id,
                    name: track.artist ? track.title + ' — ' + track.artist : track.title,
                    hint: ru ? 'трек' : 'track',
                    run: () => deck()?.play(track.url),
                });
            }
            // «Волна по описанию»: блок волны встаёт на главной не сразу, поэтому его ждём
            if (vibe()) {
                found.push({
                    key: 'vibe',
                    name: ru ? `Волна: «${query}»` : `Wave: “${query}”`,
                    hint: '',
                    run: () => {
                        go('/discover');
                        let left = 60;
                        const wait = (): void => {
                            if (document.getElementById('sc-wave') && host.__scVibeRun?.(query)) return;
                            if (left-- > 0) window.setTimeout(wait, 250);
                        };
                        wait();
                    },
                });
            }
            found.push({
                key: 'search',
                name: ru ? `Искать «${query}» на SoundCloud` : `Search SoundCloud for “${query}”`,
                hint: '',
                run: () => go(searchPath(query)),
            });
            return found;
        };
        const render = (): void => {
            const kept = chosen ? rows[active]?.key : undefined;
            rows = build();
            list.replaceChildren(
                ...rows.map((row, index) => {
                    const option = make('div', 'scb-option');
                    option.id = 'scb-option-' + index;
                    option.setAttribute('role', 'option');
                    const name = make('span', 'scb-name');
                    name.textContent = row.name;
                    const hint = make('span', 'scb-hint');
                    hint.textContent = row.hint;
                    option.append(name, hint);
                    // Браузер шлёт mousemove и под неподвижной мышью, когда список под ней сменился: выбирает только сдвиг
                    option.addEventListener('mousemove', (event) => {
                        const at = event.clientX + ':' + event.clientY;
                        const moved = mouse !== null && mouse !== at;
                        mouse = at;
                        if (!moved) return;
                        chosen = true;
                        select(index);
                    });
                    option.addEventListener('click', () => run(rows[index]));
                    return option;
                }),
            );
            const at = rows.findIndex((row) => row.key === kept);
            select(Math.max(0, at));
        };
        const stopSearch = (): void => {
            window.clearTimeout(timer);
            timer = undefined;
            request++;
        };

        input.addEventListener('input', () => {
            stopSearch();
            tracks = [];
            chosen = false;
            render();
            const query = input.value.trim();
            if (query.length < 2) return;
            const mine = request;
            timer = window.setTimeout(() => {
                timer = undefined;
                const bridge = deck();
                if (!bridge) return;
                new Promise<DeckTrack[]>((resolve) => resolve(bridge.search(query))).then(
                    (answer) => {
                        // Ответ на прошлый запрос или после закрытия не нужен
                        if (mine !== request || !answer.length) return;
                        tracks = answer;
                        render();
                    },
                    (error: unknown) => console.warn('Строка команд: поиск не ответил', error),
                );
            }, 250);
        });

        // Клавиши строки не должны доходить до горячих клавиш сайта, поэтому разбираются прямо здесь, на перехвате
        const keys = (event: KeyboardEvent): void => {
            event.stopPropagation();
            if (event.type !== 'keydown' || event.isComposing || event.keyCode === 229) return;
            const moves: Record<string, number> = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: rows.length - 1 };
            if (event.key in moves) {
                event.preventDefault();
                chosen = true;
                select(moves[event.key]);
            } else if (event.key === 'Enter') {
                event.preventDefault();
                if (!event.repeat) run(rows[active]);
            } else if (event.key === 'Escape') {
                event.preventDefault();
                close?.();
            } else if (event.key === 'Tab') {
                // Фокус живёт в поле, пока строка открыта
                event.preventDefault();
                input.focus();
            }
        };
        for (const type of ['keydown', 'keyup', 'keypress'] as const) root.addEventListener(type, keys, true);
        root.addEventListener('mousedown', (event) => {
            // Нажатие мышью не уводит фокус из поля, мимо панели закрывает
            if (event.target !== input) event.preventDefault();
            if (event.target === root) close?.();
        });

        close = () => {
            close = null;
            stopSearch();
            root.remove();
            if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
        };
        // Ролик на весь экран показывает только свой узел: строка должна лежать внутри него
        const full = document.fullscreenElement;
        (full && full !== document.documentElement ? full : document.body).append(root);
        render();
        input.focus();
    };

    host.__scCommandBar = {
        toggle: () => {
            if (close) close();
            else open();
        },
    };
    host.__scCommandBarOff = () => {
        close?.();
        delete host.__scCommandBar;
        delete host.__scCommandBarOff;
    };
}

export function commandBarScript(wave: boolean): string {
    return `(${installCommandBar.toString()})(${pastedLink.toString()},${JSON.stringify(BRAINROT_WORDS)},${wave})`;
}

export function commandBarCss(): string {
    const ease = 'cubic-bezier(.2,.8,.2,1)';
    const accent = 'var(--sca-c1,#ff5500)';
    return [
        '.scb-root{position:fixed;inset:0;z-index:2147483600;background:rgba(0,0,0,.86);font-family:Onest,Inter,"Segoe UI",sans-serif;animation:scb-fade .12s ' + ease + ' both}',
        `.scb-panel{box-sizing:border-box;width:min(600px,calc(100vw - 32px));margin:12vh auto 0;animation:scb-rise .18s ${ease} both}`,
        // !important: у сайта свои стили полей ввода
        '.scb-root input.scb-input{all:unset;box-sizing:border-box;display:block;width:100%;height:56px!important;padding:0!important;font-size:26px!important;font-weight:700;letter-spacing:-.02em;color:#fff!important;' +
            `caret-color:${accent};border-bottom:1px solid rgba(255,255,255,.16)!important;transition:border-color .18s ${ease}}`,
        `.scb-root input.scb-input:focus{border-bottom-color:${accent}!important}`,
        '.scb-root input.scb-input::placeholder{color:rgba(255,255,255,.32)}',
        '.scb-list{margin-top:8px}',
        '.scb-option{display:flex;align-items:center;gap:16px;height:40px;font-size:15px;line-height:20px;color:rgba(255,255,255,.55);cursor:pointer}',
        '.scb-option[aria-selected="true"]{color:#fff}',
        // Выбранная строка помечена точкой, яблоком маленькой пластинки: заливок и рамок нет
        `.scb-option::before{content:"";flex:none;width:6px;height:6px;border-radius:50%;background:${accent};opacity:0;margin-right:-6px;transition:opacity .12s ${ease}}`,
        '.scb-option[aria-selected="true"]::before{opacity:1}',
        '.scb-name{flex:1 1 0;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
        '.scb-hint{flex:none;font-size:12px;color:rgba(255,255,255,.32);font-variant-numeric:tabular-nums}',
        '@keyframes scb-fade{from{opacity:0}}',
        '@keyframes scb-rise{from{opacity:0;translate:0 -8px}}',
        'html.scm-reduce .scb-root,html.scm-reduce .scb-root *,html.scm-reduce .scb-option::before{animation:none!important;transition:none!important}',
        '@media (prefers-reduced-motion:reduce){.scb-root,.scb-root *,.scb-option::before{animation:none!important;transition:none!important}}',
    ].join('\n');
}
