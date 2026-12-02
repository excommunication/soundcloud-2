// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { installJam } from './jam';

function setup(lang: 'ru' | 'en') {
    let emit: (event: unknown) => void = () => undefined;
    const api = {
        create: async () => ({ ok: true }),
        join: async () => ({ ok: true }),
        leave: async () => undefined,
        send: async () => undefined,
        snapshot: async () => null,
        onState: (callback: (event: unknown) => void) => {
            emit = callback;
            return () => undefined;
        },
    };
    const section = installJam({ lang, disposed: () => false, api: () => api, current: () => null, seek: () => undefined, setPlaying: () => undefined });
    const slot = document.createElement('div');
    document.body.append(slot);
    section.mount(slot);
    // Кнопка без подписи: число участников живёт только в бейдже на иконке
    const label = () => slot.querySelector('.scj-n')?.textContent;
    const chip = () => slot.querySelector<HTMLButtonElement>('.scj-chip')!;
    const members = (count: number) =>
        Array.from({ length: count }, (_, index) => ({ id: 'm' + index, name: 'u' + index, avatar: '', isHost: index === 0, canControl: false }));
    const live = (count: number) => {
        emit({ type: 'status', status: 'open' });
        emit({ type: 'state', state: { code: 'ABC123', members: members(count), queue: [], now: null, settings: { everyoneCanAdd: false, everyoneCanControl: false } }, you: 'm0', offset: 0, synced: true });
    };
    return { section, label, chip, live, emit };
}

describe('Джем: кнопка-иконка без подписи', () => {
    afterEach(() => {
        document.body.textContent = '';
    });

    it('в простое иконка без текста и без бейджа, смысл в подсказке и aria-label', () => {
        const { section, label, chip } = setup('ru');
        expect(label()).toBe('');
        expect(chip().textContent).toBe('');
        expect(chip().querySelector('svg')).not.toBeNull();
        expect(chip().classList.contains('live')).toBe(false);
        expect(chip().getAttribute('aria-label')).toBe('Слушать вместе с другом');
        expect(chip().title).toBe('Слушать вместе с другом (Ctrl+Shift+J)');
        section.dispose();
    });

    it('в простое по-английски', () => {
        const { section, chip } = setup('en');
        expect(chip().textContent).toBe('');
        expect(chip().getAttribute('aria-label')).toBe('Listen together with a friend');
        section.dispose();
    });

    it('при активном джеме на иконке бейдж с числом: считает всех участников, включая хозяина', () => {
        const { section, label, chip, live } = setup('ru');
        live(1);
        expect(label()).toBe('1');
        expect(chip().classList.contains('live')).toBe(true);
        live(3);
        expect(label()).toBe('3');
        expect(chip().textContent).toBe('3');
        expect(chip().getAttribute('aria-label')).toContain('Джем · 3');
        section.dispose();
    });

    it('после выхода бейдж пропадает', () => {
        const { section, label, chip, live, emit } = setup('en');
        live(2);
        expect(label()).toBe('2');
        emit({ type: 'status', status: 'idle' });
        expect(label()).toBe('');
        expect(chip().classList.contains('live')).toBe(false);
        expect(chip().getAttribute('aria-label')).toBe('Listen together with a friend');
        section.dispose();
    });

    it('в баре встаёт перед кнопкой эффектов, в правой группе', () => {
        const { section } = setup('ru');
        const bar = document.createElement('div');
        bar.className = 'playControls';
        bar.innerHTML = '<div class="scv" data-kind="bar"></div><button class="sca-fx"></button>';
        document.body.append(bar);
        section.sync();
        const kids = [...bar.children].map((node) => node.className);
        expect(kids.indexOf('scj-chip bar')).toBe(kids.indexOf('sca-fx') - 1);
        section.dispose();
    });
});

describe('Джем: очередь «Далее»', () => {
    afterEach(() => {
        document.body.textContent = '';
    });
    const track = (id: number, extra: object = {}) => ({ id, url: 'https://soundcloud.com/a/t' + id, title: 'Трек ' + id, artist: 'Артист', artwork: 'https://i1.sndcdn.com/a' + id + '.jpg', durationMs: 1000, qid: String(id), addedBy: 'Вася', ...extra });
    function open(queue: object[], you = 'm0') {
        let emit: (event: unknown) => void = () => undefined;
        const api = { create: async () => ({ ok: true }), join: async () => ({ ok: true }), leave: async () => undefined, send: async () => undefined, snapshot: async () => null, onState: (cb: (event: unknown) => void) => { emit = cb; return () => undefined; } };
        const section = installJam({ lang: 'ru', disposed: () => false, api: () => api, current: () => null, seek: () => undefined, setPlaying: () => undefined });
        section.open();
        const members = [{ id: 'm0', name: 'Я', avatar: '', isHost: true, canControl: false }, { id: 'm1', name: 'Вася', avatar: '', isHost: false, canControl: false }];
        emit({ type: 'status', status: 'open' });
        emit({ type: 'state', state: { code: 'ABC234', members, queue, now: null, settings: { everyoneCanAdd: true, everyoneCanControl: false }, seq: 3 }, you, offset: 0, synced: true });
        return { section, text: () => document.querySelector('.scj')!.textContent ?? '' };
    }
    it('у друга «добавил Вася», у меня «добавил ты», обложка из sndcdn', async () => {
        const { section, text } = open([track(1), track(2, { addedBy: 'Я' })]);
        await new Promise((resolve) => setTimeout(resolve, 100));
        expect(text()).toContain('Далее · 2');
        expect(text()).toContain('добавил Вася');
        expect(text()).toContain('добавил ты');
        expect(document.querySelector('.scj-qitem img')?.getAttribute('src')).toBe('https://i1.sndcdn.com/a1.jpg');
        section.dispose();
    });
    it('пустая очередь: подсказка, как добавить трек', async () => {
        const { section, text } = open([]);
        await new Promise((resolve) => setTimeout(resolve, 100));
        expect(text()).toContain('Очередь пуста');
        expect(text()).toContain('Добавить играющий трек');
        section.dispose();
    });
    it('чужой трек участник без прав убрать не может, свой может', async () => {
        const { section } = open([track(1), track(2, { addedBy: 'Вася' })], 'm1');
        await new Promise((resolve) => setTimeout(resolve, 100));
        const rows = [...document.querySelectorAll('.scj-qitem')];
        expect(rows).toHaveLength(2);
        expect(rows.every((row) => row.querySelector('[aria-label="Убрать"]'))).toBe(true);
        section.dispose();
    });
    it('участники: строка на каждого, короткий список без своей прокрутки; стиль с ровными отступами и зазором под полосу', async () => {
        const { section } = open([]);
        await new Promise((resolve) => setTimeout(resolve, 100));
        const list = document.querySelector('.scj-members')!;
        expect(list.querySelectorAll('.scj-member')).toHaveLength(2);
        expect(list.classList.contains('scj-scroll')).toBe(false);
        expect(list.textContent).toContain('Я (ты)');
        const css = document.getElementById('sc-jam-style')!.textContent!;
        expect(css).toContain('padding:16px 8px 16px 16px');
        expect(css).toContain('scrollbar-gutter:stable');
        expect(css).toMatch(/\.scj-scroll\{max-height:\d+px;overflow-x:hidden;overflow-y:auto/);
        section.dispose();
    });
});

describe('Джем: трек из меню очереди', () => {
    afterEach(() => {
        document.body.textContent = '';
    });
    const track = { id: 5, url: 'https://soundcloud.com/a/b', title: 'T', artist: 'A', artwork: '', durationMs: 1000 };
    function make(everyoneCanAdd: boolean, member: 'm0' | 'm1') {
        const sent: unknown[] = [];
        let emit: (event: unknown) => void = () => undefined;
        const api = {
            create: async () => ({ ok: true }), join: async () => ({ ok: true }), leave: async () => undefined,
            send: async (msg: unknown) => { sent.push(msg); }, snapshot: async () => null,
            onState: (callback: (event: unknown) => void) => { emit = callback; return () => undefined; },
        };
        const section = installJam({ lang: 'ru', disposed: () => false, api: () => api, current: () => null, seek: () => undefined, setPlaying: () => undefined });
        const members = [0, 1].map((index) => ({ id: 'm' + index, name: 'u' + index, avatar: '', isHost: index === 0, canControl: false }));
        const live = () => {
            emit({ type: 'status', status: 'open' });
            emit({ type: 'state', state: { code: 'ABC123', members, queue: [], now: null, settings: { everyoneCanAdd, everyoneCanControl: false } }, you: member, offset: 0, synced: true });
        };
        return { section, sent, live };
    }
    it('без джема не берёт трек себе', () => {
        const { section, sent } = make(false, 'm0');
        expect(section.addTrack(track, false)).toEqual({ handled: false });
        expect(sent).toEqual([]);
    });
    it('в активном джеме шлёт add, «следующим» с next', () => {
        const { section, sent, live } = make(false, 'm0');
        live();
        expect(section.addTrack(track, false)).toEqual({ handled: true });
        expect(section.addTrack(track, true)).toEqual({ handled: true });
        expect(sent).toEqual([{ t: 'add', track }, { t: 'add', track, next: true }]);
    });
    it('без права добавлять трек не уходит, ошибка показывается', () => {
        const { section, sent, live } = make(false, 'm1');
        live();
        const result = section.addTrack(track, false);
        expect(result.handled).toBe(true);
        expect(result.error).toBeTruthy();
        expect(sent).toEqual([]);
    });
    it('если все могут добавлять, участник добавляет', () => {
        const { section, sent, live } = make(true, 'm1');
        live();
        expect(section.addTrack(track, false)).toEqual({ handled: true });
        expect(sent).toHaveLength(1);
    });
});
