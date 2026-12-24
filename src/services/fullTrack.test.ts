import { describe, expect, it } from 'vitest';
import { classifyBrowserCookieError, FullTrackService, isBotCheck, pickCandidate } from './fullTrack';
import { allowFullTrackMedia } from '../contentPolicy';

const q = { title: 'HIGHEST IN THE ROOM', uploader: 'Travis Scott', durationMs: 175000 };
describe('полный трек', () => {
    it('берёт официальное видео нужной длительности, не ремикс и не слишком длинное', () => {
        const pick = pickCandidate(
            [
                { id: 'a', title: 'Travis Scott - HIGHEST IN THE ROOM (Remix)', duration: 175, channel: 'x' },
                { id: 'b', title: 'HIGHEST IN THE ROOM (1 hour)', duration: 3600, channel: 'y' },
                { id: 'c', title: 'Travis Scott - HIGHEST IN THE ROOM (Official Music Video)', duration: 177, channel: 'Travis Scott' },
            ],
            q,
        );
        expect(pick?.id).toBe('c');
    });
    it('ничего, если подходящей длительности нет', () => {
        expect(pickCandidate([{ id: 'a', title: 'Travis Scott - HIGHEST IN THE ROOM', duration: 240, channel: 'Travis Scott' }], q)).toBeNull();
    });
    it('для превью ≤35 секунд не отбрасывает полный трек с YouTube', () => {
        const pick = pickCandidate(
            [{ id: 'full', title: 'Lady Gaga - Abracadabra (Audio)', duration: 224, channel: 'Lady Gaga - Topic' }],
            { title: 'Abracadabra', uploader: 'Lady Gaga', durationMs: 30000 },
        );
        expect(pick?.id).toBe('full');
    });
    it('допускает ±12 секунд при точном совпадении названия и артиста', () => {
        const pick = pickCandidate(
            [{ id: 'pad', title: 'Travis Scott - HIGHEST IN THE ROOM (Official Audio)', duration: 185, channel: 'Travis Scott' }],
            q,
        );
        expect(pick?.id).toBe('pad');
    });
    it('политика: media-src получает googlevideo, остальное остаётся', () => {
        const out = allowFullTrackMedia("default-src 'self'; media-src blob: https://cf-media.sndcdn.com; img-src *");
        expect(out).toContain('https://*.googlevideo.com');
        expect(out).toContain("default-src 'self'");
        expect(out).toContain('img-src *');
        expect(allowFullTrackMedia("img-src *")).toBe('img-src *');
    });
});

describe('отказ YouTube «не бот»', () => {
    it('узнаёт ответ yt-dlp с любым апострофом и в stderr', () => {
        expect(isBotCheck(new Error("ERROR: [youtube] x: Sign in to confirm you’re not a bot."))).toBe(true);
        expect(isBotCheck(new Error("Sign in to confirm you�re not a bot"))).toBe(true);
        expect(isBotCheck(Object.assign(new Error('Command failed'), { stderr: "Sign in to confirm you're not a bot" }))).toBe(true);
        expect(isBotCheck(Object.assign(new Error('Command failed'), { stderr: 'WARNING: [youtube] The provided YouTube account cookies are no longer valid.' }))).toBe(true);
        expect(isBotCheck(new Error('playability status: LOGIN_REQUIRED'))).toBe(true);
        expect(isBotCheck(new Error('Video unavailable'))).toBe(false);
    });

    it('после отказа YouTube не дёргается, пока не придут новые cookie, поиск идёт без cookie, а -g получает копию', async () => {
        if (process.platform !== 'win32') return;
        const { mkdtempSync, writeFileSync, readFileSync } = await import('fs');
        const { join } = await import('path');
        const { tmpdir } = await import('os');
        const dir = mkdtempSync(join(tmpdir(), 'sc-full-'));
        writeFileSync(join(dir, 'yt-cookies.txt'), 'original');
        writeFileSync(join(dir, 'yt-dlp.exe'), 'MZ');
        let calls = 0;
        let searchHadCookies = false;
        let cookieArg = '';
        let answer: 'bot' | 'none' = 'bot';
        const service = new FullTrackService({
            dataDir: dir,
            nodePath: 'node',
            download: () => Promise.reject(new Error('no')),
            run: (_file, args) => {
                calls++;
                if (args.includes('--flat-playlist')) {
                    searchHadCookies = args.includes('--cookies');
                    return Promise.resolve(JSON.stringify({ entries: [{ id: 'vid1', title: 'Artist - Song', duration: 180, channel: 'Artist' }] }));
                }
                cookieArg = args[args.indexOf('--cookies') + 1];
                writeFileSync(cookieArg, 'rewritten by yt-dlp');
                return answer === 'bot' ? Promise.reject(new Error("Sign in to confirm you're not a bot")) : Promise.resolve('https://rr1.googlevideo.com/videoplayback?id=1');
            },
        });
        await service.resolve({ title: 'Song', uploader: 'Artist', durationMs: 180000 });
        expect(calls).toBe(2);
        expect(searchHadCookies).toBe(false);
        expect(cookieArg).not.toBe(join(dir, 'yt-cookies.txt'));
        expect(readFileSync(join(dir, 'yt-cookies.txt'), 'utf8')).toBe('original');
        expect(service.blocked()).toBe(true);
        await service.resolve({ title: 'Another', uploader: 'Artist', durationMs: 180000 });
        expect(calls).toBe(2);
        service.unblock();
        answer = 'none';
        const found = await service.resolve({ title: 'Song', uploader: 'Artist', durationMs: 180000 });
        expect(found?.url).toContain('googlevideo.com');
        expect(calls).toBe(4);
        expect(service.blocked()).toBe(false);
    });

    it('предупреждение отдаётся один раз на каждый блок', async () => {
        if (process.platform !== 'win32') return;
        const { mkdtempSync, writeFileSync } = await import('fs');
        const { join } = await import('path');
        const { tmpdir } = await import('os');
        const dir = mkdtempSync(join(tmpdir(), 'sc-full-'));
        writeFileSync(join(dir, 'yt-cookies.txt'), '');
        writeFileSync(join(dir, 'yt-dlp.exe'), 'MZ');
        const service = new FullTrackService({
            dataDir: dir,
            nodePath: 'node',
            download: () => Promise.reject(new Error('no')),
            run: () => Promise.reject(new Error("ERROR: Sign in to confirm you're not a bot")),
        });
        expect(await service.resolve({ title: 'Song', uploader: 'Artist', durationMs: 180000 })).toBeNull();
        expect(service.takeBotWarning()).toBe(true);
        expect(service.takeBotWarning()).toBe(false);
        expect(await service.resolve({ title: 'Other', uploader: 'Artist', durationMs: 180000 })).toBeNull();
        expect(service.takeBotWarning()).toBe(false);
    });
});

describe('импорт cookie из браузера и статус', () => {
    it('распознаёт типичные ошибки yt-dlp --cookies-from-browser', () => {
        expect(classifyBrowserCookieError(Object.assign(new Error('fail'), { stderr: 'Could not copy Chrome cookie database' }))).toBe('browser-locked');
        expect(classifyBrowserCookieError(Object.assign(new Error('fail'), { stderr: 'Failed to decrypt with DPAPI' }))).toBe('browser-encrypted');
        expect(classifyBrowserCookieError(Object.assign(new Error('fail'), { stderr: 'could not find firefox cookies database' }))).toBe('not-found');
        expect(classifyBrowserCookieError(new Error('something else'))).toBe('failed');
    });

    it('status() показывает missing/ready/blocked и exportCookiesFromBrowser удаляет временный файл', async () => {
        if (process.platform !== 'win32') return;
        const { mkdtempSync, writeFileSync, existsSync, readdirSync } = await import('fs');
        const { join } = await import('path');
        const { tmpdir } = await import('os');
        const dir = mkdtempSync(join(tmpdir(), 'sc-ck-'));
        writeFileSync(join(dir, 'yt-dlp.exe'), 'MZ');
        const service = new FullTrackService({
            dataDir: dir,
            nodePath: 'node',
            download: () => Promise.reject(new Error('no')),
            run: (_file, args) => {
                const out = args[args.indexOf('--cookies') + 1];
                writeFileSync(out, '.youtube.com\tTRUE\t/\tTRUE\t2000000000\tSID\tabc\n');
                return Promise.resolve('{}');
            },
        });
        expect(service.status().state).toBe('missing');
        const exported = await service.exportCookiesFromBrowser('firefox');
        expect(exported.ok).toBe(true);
        if (exported.ok) expect(exported.text).toContain('SID\tabc');
        expect(readdirSync(dir).some((name) => name.startsWith('yt-cookies.import-'))).toBe(false);
        writeFileSync(join(dir, 'yt-cookies.txt'), 'ok');
        expect(existsSync(join(dir, 'yt-cookies.txt'))).toBe(true);
        expect(service.status().state).toBe('ready');
    });

    it('при closeIfLocked=true закрывает занятый браузер, повторяет экспорт и запускает его обратно', async () => {
        if (process.platform !== 'win32') return;
        const { mkdtempSync, writeFileSync } = await import('fs');
        const { join } = await import('path');
        const { tmpdir } = await import('os');
        const dir = mkdtempSync(join(tmpdir(), 'sc-ck-kill-'));
        writeFileSync(join(dir, 'yt-dlp.exe'), 'MZ');
        const commands: string[] = [];
        let attempts = 0;
        const service = new FullTrackService({
            dataDir: dir,
            nodePath: 'node',
            download: () => Promise.reject(new Error('no')),
            run: (file, args) => {
                commands.push(`${file} ${args.join(' ')}`);
                if (file === 'taskkill.exe' || file === 'cmd.exe') return Promise.resolve('');
                attempts++;
                if (attempts === 1) return Promise.reject(Object.assign(new Error('locked'), { stderr: 'Could not copy Chrome cookie database' }));
                const out = args[args.indexOf('--cookies') + 1];
                writeFileSync(out, '.youtube.com\tTRUE\t/\tTRUE\t2000000000\tSID\tok\n');
                return Promise.resolve('{}');
            },
        });
        const res = await service.exportCookiesFromBrowser('chrome', { closeIfLocked: true });
        expect(res.ok).toBe(true);
        expect(res.restarted).toBe(true);
        expect(attempts).toBe(2);
        expect(commands.some((c) => c.startsWith('taskkill.exe /IM chrome.exe'))).toBe(true);
        expect(commands.some((c) => c.startsWith('cmd.exe /c start  chrome.exe --restore-last-session'))).toBe(true);
    });
});
