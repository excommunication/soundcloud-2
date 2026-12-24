// Полный трек вместо отрывка Go+: ищет ту же песню на YouTube через yt-dlp и отдаёт прямую ссылку на аудиопоток.
// Включается только когда в папке данных лежит yt-cookies.txt (экспорт cookies отдельного аккаунта): без входа YouTube
// отвечает «подтвердите, что вы не бот». yt-dlp скачивается с официального релиза при первом использовании.
import { execFile } from 'child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'fs';
import { join } from 'path';

export const COOKIE_BROWSERS = ['firefox', 'chrome', 'edge', 'brave', 'opera', 'vivaldi'] as const;
export type CookieBrowser = (typeof COOKIE_BROWSERS)[number];
const BROWSER_EXE: Record<CookieBrowser, string> = {
    firefox: 'firefox.exe',
    chrome: 'chrome.exe',
    edge: 'msedge.exe',
    brave: 'brave.exe',
    opera: 'opera.exe',
    vivaldi: 'vivaldi.exe',
};
export interface FullTrackStatus {
    state: 'ready' | 'blocked' | 'missing' | 'unsupported';
    updatedAt: number | null;
    blockedUntil: number;
    browsers: CookieBrowser[];
}

/** Браузеры, у которых найдена папка профиля/cookie на Windows (без чтения самих cookie) */
export function detectInstalledBrowsers(env: NodeJS.ProcessEnv = process.env): CookieBrowser[] {
    if (process.platform !== 'win32') return [];
    const local = env.LOCALAPPDATA ?? '';
    const roaming = env.APPDATA ?? '';
    const checks: Array<[CookieBrowser, string]> = [
        ['firefox', join(roaming, 'Mozilla', 'Firefox', 'Profiles')],
        ['chrome', join(local, 'Google', 'Chrome', 'User Data', 'Default', 'Network', 'Cookies')],
        ['edge', join(local, 'Microsoft', 'Edge', 'User Data', 'Default', 'Network', 'Cookies')],
        ['brave', join(local, 'BraveSoftware', 'Brave-Browser', 'User Data', 'Default', 'Network', 'Cookies')],
        ['opera', join(roaming, 'Opera Software', 'Opera Stable', 'Network', 'Cookies')],
        ['vivaldi', join(local, 'Vivaldi', 'User Data', 'Default', 'Network', 'Cookies')],
    ];
    return checks.filter(([, p]) => p && existsSync(p)).map(([name]) => name);
}
export type BrowserCookiesExportResult =
    | { ok: true; text: string; restarted?: boolean }
    | { ok: false; reason: 'unsupported' | 'browser-locked' | 'browser-encrypted' | 'not-found' | 'failed'; detail?: string; restarted?: boolean };

export interface FullQuery {
    title: string;
    uploader: string;
    durationMs: number;
}
export interface FullResult {
    url: string;
    videoId: string;
    title: string;
}
export interface FlatEntry {
    id?: unknown;
    title?: unknown;
    channel?: unknown;
    uploader?: unknown;
    duration?: unknown;
}

const norm = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// Нужная песня, а не её переделка: эти слова в названии видео допустимы, только если они есть и в названии трека
const VARIANT = /\b(remix|cover|slowed|sped|reverb|nightcore|8d|bass boosted|karaoke|instrumental|mashup|live|ремикс|кавер)\b/;
const LYRICS = /\b(lyrics?|audio|official audio|topic|visualizer|hd)\b/;

/** Лучшее видео из поиска: сначала строгая длительность (±4 с), иначе для отрывков ≤35 с без неё, либо ±12 с при точном совпадении */
export function pickCandidate(entries: FlatEntry[], query: FullQuery): { id: string; title: string } | null {
    const rawWant = Math.round(query.durationMs / 1000);
    // SoundCloud иногда отдаёт у закрытого трека/отрывка длительность превью (~30 с) вместо полной
    const want = rawWant > 35 ? rawWant : 0;
    const wantTitle = norm(query.title);
    const wantArtist = norm(query.uploader);
    const wantVariant = VARIANT.test(wantTitle);
    const pick = (maxDiff: number, minRawScore: number): { id: string; title: string } | null => {
        let best: { id: string; title: string; raw: number; score: number } | null = null;
        for (const entry of entries) {
            const id = typeof entry.id === 'string' ? entry.id : '';
            const title = typeof entry.title === 'string' ? entry.title : '';
            const duration = typeof entry.duration === 'number' ? entry.duration : 0;
            if (!id || !title) continue;
            if (want && duration && Math.abs(duration - want) > maxDiff) continue;
            const text = norm(title);
            if (!wantVariant && VARIANT.test(text)) continue;
            const channel = norm(String(entry.channel ?? entry.uploader ?? ''));
            let raw = 0;
            const core = wantTitle.replace(/\b(feat|ft|prod)\b.*$/, '').trim();
            if (core && text.includes(core)) raw += 4;
            if (wantArtist && (text.includes(wantArtist) || channel.includes(wantArtist))) raw += 3;
            if (/ topic$/.test(channel) || channel.includes('vevo') || channel.includes('official')) raw += 2;
            if (LYRICS.test(text)) raw += 1;
            const score = raw - (want && duration ? Math.abs(duration - want) / 4 : 0);
            if (!best || score > best.score) best = { id, title, raw, score };
        }
        return best && best.raw >= minRawScore ? { id: best.id, title: best.title } : null;
    };
    return pick(4, 4) ?? (want ? pick(12, 7) : null);
}

type Run = (file: string, args: string[], env: NodeJS.ProcessEnv, timeoutMs: number) => Promise<string>;
const run: Run = (file, args, env, timeoutMs) =>
    new Promise((resolve, reject) => {
        execFile(file, args, { env, timeout: timeoutMs, maxBuffer: 16 * 1024 * 1024, windowsHide: true }, (error, stdout, stderr) => {
            if (error) reject(Object.assign(error, { stdout: String(stdout ?? ''), stderr: String(stderr ?? '') }));
            else resolve(String(stdout));
        });
    });

export interface FullTrackOptions {
    dataDir: string;
    /** Исполняемый файл, который yt-dlp использует как Node для расшифровки ссылок YouTube (в Electron с ELECTRON_RUN_AS_NODE) */
    nodePath: string;
    download(url: string): Promise<Buffer>;
    run?: Run;
}

/** Пауза после отказа «не бот» */
export const BOT_PAUSE_MS = 30 * 60_000;
const BINARY_URL ='https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe';

export class FullTrackService {
    private readonly cache = new Map<string, FullResult | null>();
    private readonly pending = new Map<string, Promise<FullResult | null>>();
    private binary: Promise<string | null> | null = null;
    private readonly exec: Run;
    private botPending = false;
    /** После отказа «не бот» YouTube не дёргается до этого времени или до новых cookies: каждый запрос лишь закрепляет блок */
    private blockedUntil = 0;
    /** YouTube только что отказал проверкой «не бот»: true один раз на каждый такой блок, чтобы позвать человека войти */
    public takeBotWarning(): boolean {
        if (!this.botPending) return false;
        this.botPending = false;
        return true;
    }
    /** Сейчас пауза после отказа YouTube */
    public blocked(now = Date.now()): boolean {
        return now < this.blockedUntil;
    }
    /** Новые cookie: пауза снимается, неудачи забываются, поиск повторится сразу */
    public unblock(): void {
        this.blockedUntil = 0;
        for (const [key, value] of this.cache) if (!value) this.cache.delete(key);
    }

    constructor(private readonly options: FullTrackOptions) {
        this.exec = options.run ?? run;
    }
    /** Включено, когда пользователь положил cookies; без них YouTube не отдаёт потоки */
    public enabled(): boolean {
        return process.platform === 'win32' && existsSync(join(this.options.dataDir, 'yt-cookies.txt'));
    }
    /** Текущее состояние подключения YouTube для панели настроек */
    public status(now = Date.now()): FullTrackStatus {
        if (process.platform !== 'win32') return { state: 'unsupported', updatedAt: null, blockedUntil: 0, browsers: [] };
        const browsers = detectInstalledBrowsers();
        const file = join(this.options.dataDir, 'yt-cookies.txt');
        if (!existsSync(file)) return { state: 'missing', updatedAt: null, blockedUntil: 0, browsers };
        let updatedAt: number | null;
        try {
            updatedAt = statSync(file).mtimeMs;
        } catch {
            updatedAt = null;
        }
        return { state: this.blocked(now) ? 'blocked' : 'ready', updatedAt, blockedUntil: this.blockedUntil, browsers };
    }
    /** Экспорт cookie из выбранного пользователем браузера средствами yt-dlp (--cookies-from-browser).
     *  При closeIfLocked=true и занятой базе временно закрывает процессы браузера, повторяет экспорт и запускает браузер обратно */
    public async exportCookiesFromBrowser(browser: CookieBrowser, options: { closeIfLocked?: boolean } = {}): Promise<BrowserCookiesExportResult> {
        if (process.platform !== 'win32') return { ok: false, reason: 'unsupported' };
        const binary = await this.ensureBinary();
        if (!binary) return { ok: false, reason: 'failed', detail: 'yt-dlp unavailable' };
        mkdirSync(this.options.dataDir, { recursive: true });
        const temp = join(this.options.dataDir, `yt-cookies.import-${Date.now()}.txt`);
        const env = { ...process.env, ELECTRON_RUN_AS_NODE: '1' };
        const runOnce = () =>
            this.exec(
                binary,
                ['--cookies-from-browser', browser, '--cookies', temp, '--no-warnings', '--no-playlist', '--flat-playlist', '-J', 'ytsearch1:music'],
                env,
                30000,
            );
        const failOf = (error: unknown): BrowserCookiesExportResult => {
            const stderr = String((error as { stderr?: unknown })?.stderr ?? '');
            const firstLine = stderr.split(/\r?\n/).find((line) => /ERROR:|could not|failed|locked|permission|dpapi|app[- ]bound/i.test(line)) ?? '';
            console.warn(`Импорт cookie из ${browser} не удался:`, firstLine || error);
            return { ok: false, reason: classifyBrowserCookieError(error), detail: firstLine.slice(0, 180) };
        };
        let closedForExport = false;
        const exe = BROWSER_EXE[browser];
        const relaunchBrowser = (): void => {
            if (!closedForExport) return;
            const args = browser === 'firefox' ? [] : ['--restore-last-session'];
            void this.exec('cmd.exe', ['/c', 'start', '', exe, ...args], env, 5000).catch(() => undefined);
        };
        try {
            try {
                await runOnce();
            } catch (firstError: unknown) {
                const reason = classifyBrowserCookieError(firstError);
                if (reason !== 'browser-locked' || !options.closeIfLocked) return failOf(firstError);
                closedForExport = true;
                await this.exec('taskkill.exe', ['/IM', exe, '/T', '/F'], env, 10000).catch(() => undefined);
                await new Promise((resolve) => setTimeout(resolve, 1500));
                try {
                    await runOnce();
                } catch (retryError: unknown) {
                    return { ...failOf(retryError), restarted: closedForExport };
                }
            }
            if (!existsSync(temp)) return { ok: false, reason: 'not-found', restarted: closedForExport };
            return { ok: true, text: readFileSync(temp, 'utf8'), restarted: closedForExport };
        } finally {
            relaunchBrowser();
            try {
                if (existsSync(temp)) unlinkSync(temp);
            } catch {
                // временный файл уже удалён
            }
        }
    }
    private ensureBinary(): Promise<string | null> {
        const path = join(this.options.dataDir, 'yt-dlp.exe');
        this.binary ??= (async () => {
            if (existsSync(path)) return path;
            try {
                mkdirSync(this.options.dataDir, { recursive: true });
                const data = await this.options.download(BINARY_URL);
                if (data.length < 5_000_000 || data.subarray(0, 2).toString() !== 'MZ') return null;
                writeFileSync(path + '.part', data);
                renameSync(path + '.part', path);
                return path;
            } catch (error) {
                console.warn('yt-dlp не скачан', error);
                return null;
            }
        })();
        void this.binary.then((value) => {
            if (!value) this.binary = null;
        });
        return this.binary;
    }
    public resolve(query: FullQuery): Promise<FullResult | null> {
        if (!this.enabled() || !query.title || this.blocked()) return Promise.resolve(null);
        const key = norm(query.uploader + ' ' + query.title) + '|' + Math.round(query.durationMs / 1000);
        if (this.cache.has(key)) return Promise.resolve(this.cache.get(key) ?? null);
        const waiting = this.pending.get(key);
        if (waiting) return waiting;
        let failed = false;
        const job = this.find(query)
            .catch((error: unknown) => {
                console.warn('Полный трек не найден', error);
                failed = true;
                // YouTube требует вход: cookies устарели или адрес (часто VPN) помечен. Полчаса тишины и просьба войти
                if (isBotCheck(error) && !this.blocked()) {
                    this.blockedUntil = Date.now() + BOT_PAUSE_MS;
                    this.botPending = true;
                }
                return null;
            })
            .then((result) => {
                // Сбой не запоминается: следующая попытка повторит поиск. Найденное и «нет такого видео» помнятся
                if (!failed) {
                    this.cache.set(key, result);
                    setTimeout(() => this.cache.delete(key), result ? 3 * 3600_000 : 20 * 60_000).unref?.();
                }
                return result;
            })
            .finally(() => this.pending.delete(key));
        this.pending.set(key, job);
        return job;
    }
    private async find(query: FullQuery): Promise<FullResult | null> {
        const binary = await this.ensureBinary();
        if (!binary) return null;
        const env = { ...process.env, ELECTRON_RUN_AS_NODE: '1' };
        // yt-dlp переписывает файл cookie по итогам запроса: ему достаётся копия, вставленный человеком файл не меняется
        const cookies = join(this.options.dataDir, 'yt-cookies.run.txt');
        copyFileSync(join(this.options.dataDir, 'yt-cookies.txt'), cookies);
        const base = [
            '--js-runtimes', 'node:' + this.options.nodePath,
            '--remote-components', 'ejs:github',
            '--no-warnings', '--no-playlist',
        ];
        // Поиск идёт без cookies, чтобы протухшие cookie не мешали выдаче и не портились раньше времени
        const search = await this.exec(binary, [...base, '--flat-playlist', '-J', 'ytsearch6:' + (query.uploader + ' ' + query.title).slice(0, 200)], env, 30000);
        const entries = (JSON.parse(search) as { entries?: FlatEntry[] }).entries ?? [];
        const pick = pickCandidate(entries, query);
        if (!pick) return null;
        const out = await this.exec(binary, ['--cookies', cookies, ...base, '-f', 'bestaudio', '-g', 'https://www.youtube.com/watch?v=' + pick.id], env, 40000);
        const url = out.split(/\r?\n/).map((line) => line.trim()).find((line) => /^https:\/\/[a-z0-9.-]+\.googlevideo\.com\//.test(line));
        return url ? { url, videoId: pick.id, title: pick.title } : null;
    }
}
/** Причина отказа yt-dlp при чтении cookie из браузера */
export function classifyBrowserCookieError(error: unknown): 'browser-locked' | 'browser-encrypted' | 'not-found' | 'failed' {
    const text =
        error instanceof Error
            ? error.message + ' ' + String((error as { stderr?: unknown }).stderr ?? '') + ' ' + String((error as { stdout?: unknown }).stdout ?? '')
            : String(error);
    if (/could not copy|database is locked|permission denied|being used by another process/i.test(text)) return 'browser-locked';
    if (/app[- ]bound|failed to decrypt|dpapi|could not decrypt/i.test(text)) return 'browser-encrypted';
    if (/could not find .*cookies database|no such file or directory|cannot find .*profile/i.test(text)) return 'not-found';
    return 'failed';
}
/** Отказ YouTube «Sign in to confirm you're not a bot» или протухшие cookie (cookies are no longer valid / LOGIN_REQUIRED) */
export function isBotCheck(error: unknown): boolean {
    const text =
        error instanceof Error
            ? error.message + ' ' + String((error as { stderr?: unknown }).stderr ?? '') + ' ' + String((error as { stdout?: unknown }).stdout ?? '')
            : String(error);
    return /confirm you.{1,3}re not a bot|cookies are no longer valid|LOGIN_REQUIRED|Sign in to confirm your age/i.test(text);
}
export { BINARY_URL };
