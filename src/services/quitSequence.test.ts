import { afterEach, describe, expect, it, vi } from 'vitest';
import { createQuitSequence, pageFarewellScript, type QuitStage } from './quitSequence';

const event = () => ({ preventDefault: vi.fn() });
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function gate() {
    let open = (): void => {};
    const promise = new Promise<void>((resolve) => { open = resolve; });
    return { promise, open };
}

describe('порядок выхода', () => {
    afterEach(() => vi.restoreAllMocks());

    it('второй запрос на выход ждёт вместе с первым, база закрывается после страницы', async () => {
        const log: string[] = [];
        const page = gate();
        const quit = vi.fn();
        const stages: QuitStage[] = [
            { name: 'страница', needed: () => true, run: async () => { await page.promise; log.push('страница'); } },
            { name: 'библиотека', needed: () => true, run: async () => { log.push('библиотека'); } },
        ];
        const request = createQuitSequence(stages, quit);
        const events = [event(), event(), event()];
        for (const item of events) expect(request(item)).toBe(false);
        await settle();
        for (const item of events) expect(item.preventDefault).toHaveBeenCalledOnce();
        expect(log).toEqual([]);
        expect(quit).not.toHaveBeenCalled();
        page.open();
        await settle();
        expect(log).toEqual(['страница', 'библиотека']);
        expect(quit).toHaveBeenCalledOnce();
        const last = event();
        expect(request(last)).toBe(true);
        expect(last.preventDefault).not.toHaveBeenCalled();
    });

    it('сбой шага не держит выход и не отменяет следующие', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const close = vi.fn(async () => {});
        const quit = vi.fn();
        createQuitSequence([
            { name: 'страница', needed: () => true, run: () => Promise.reject(new Error('вид снят')) },
            { name: 'библиотека', needed: () => true, run: close },
        ], quit)(event());
        await settle();
        expect(warn).toHaveBeenCalledOnce();
        expect(close).toHaveBeenCalledOnce();
        expect(quit).toHaveBeenCalledOnce();
    });

    it('ждать нечего: выход идёт сразу', () => {
        const quit = vi.fn();
        const item = event();
        expect(createQuitSequence([{ name: 'страница', needed: () => false, run: async () => {} }], quit)(item)).toBe(true);
        expect(item.preventDefault).not.toHaveBeenCalled();
        expect(quit).not.toHaveBeenCalled();
    });
});

describe('прощание страницы', () => {
    const run = (window: Record<string, unknown>, limit = 20) =>
        new Function('window', 'return ' + pageFarewellScript(limit))(window) as Promise<{ failed: string | null; taken: unknown }>;
    const taken = { userId: 1, signals: [{ id: 5 }] };

    it('сессия сохраняется раньше, чем заканчивается прослушивание', async () => {
        const log: string[] = [];
        const result = await run({
            __scSaveSession: async () => { await settle(); log.push('сессия'); },
            __scWaveTakeSignals: () => { log.push('прослушивание'); return taken; },
        }, 1000);
        expect(log).toEqual(['сессия', 'прослушивание']);
        expect(result).toEqual({ failed: null, taken });
    });
    it('ошибка или зависание сессии не теряет прослушивание', async () => {
        const __scWaveTakeSignals = () => taken;
        expect(await run({ __scSaveSession: () => Promise.reject(new Error('нет места')), __scWaveTakeSignals })).toEqual({ failed: 'нет места', taken });
        expect(await run({ __scSaveSession: () => { throw new Error('сразу'); }, __scWaveTakeSignals })).toEqual({ failed: 'сразу', taken });
        expect(await run({ __scSaveSession: () => new Promise(() => {}), __scWaveTakeSignals })).toEqual({ failed: 'страница не успела', taken });
    });
    it('страница без волны: брать нечего', async () => {
        expect(await run({})).toEqual({ failed: null, taken: null });
    });
});
