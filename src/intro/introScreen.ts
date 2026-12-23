import { WebContentsView, type BrowserWindow } from 'electron';
import { join } from 'path';
import { trustLocalFile } from '../trustedViews';

/** Самая короткая заставка: пластинка успевает выехать, экран не мигает */
export const INTRO_MIN_MS = 700;
/** Сайт так и не загрузился: заставка уходит сама */
export const INTRO_MAX_MS = 9000;
/** Сколько гаснет экран заставки (intro.css, 0,28 с) с запасом на кадр */
export const INTRO_OUT_MS = 340;
/** Крайний срок после ухода заставки: что бы ни случилось, вид заставки к этому времени снят и клиент доступен */
export const INTRO_HARD_MS = 3000;

// Заставка поверх всего окна при запуске (шапка тоже под ней): пластинка выезжает из конверта и крутится, пока
// грузится сайт, потом экран гаснет и открывает клиент
export class IntroScreen {
    private view: WebContentsView | null;
    private readonly started = Date.now();
    private leaving = false;
    private loaded = false;
    private pendingGo = false;
    private readonly resize = (): void => this.layout();
    private readonly safety: NodeJS.Timeout;
    private hard: NodeJS.Timeout | null = null;

    constructor(private window: BrowserWindow) {
        const view = new WebContentsView({
            webPreferences: {
                nodeIntegration: false,
                contextIsolation: true,
                sandbox: true,
                webSecurity: true,
                devTools: process.argv.includes('--dev'),
                spellcheck: false,
            },
        });
        // Непрозрачный фон с первого кадра: прозрачный вид до загрузки страницы показывал белые шапку и сайт под собой
        view.setBackgroundColor('#000000');
        const file = join(__dirname, 'intro.html');
        trustLocalFile(view.webContents, file);
        view.webContents.on('did-finish-load', () => {
            if (this.view !== view) return;
            this.loaded = true;
            if (this.pendingGo) this.play();
        });
        // Заставка, которая не загрузилась или упала, не должна оставаться непрозрачной поверх клиента: он выглядел бы
        // открытым, но не отвечал
        view.webContents.on('did-fail-load', () => this.close());
        view.webContents.on('render-process-gone', () => this.close());
        window.contentView.addChildView(view);
        window.on('resize', this.resize);
        this.view = view;
        this.layout();
        void view.webContents.loadFile(file).catch((error: unknown) => {
            console.error('Заставка не открылась:', error);
            this.close();
        });
        this.safety = setTimeout(() => this.finish(), INTRO_MAX_MS);
    }
    /** Заставка снова сверху: виды, добавленные после неё, иначе легли бы поверх */
    public raise(): void {
        if (!this.view || this.window.isDestroyed() || this.view.webContents.isDestroyed()) return;
        this.window.contentView.addChildView(this.view);
        this.layout();
    }
    public layout(): void {
        if (!this.view || this.window.isDestroyed() || this.view.webContents.isDestroyed()) return;
        const { width, height } = this.window.getContentBounds();
        this.view.setBounds({ x: 0, y: 0, width, height });
    }
    /** Сайт готов: заставка гаснет */
    public finish(): void {
        if (this.leaving || !this.view) return;
        this.leaving = true;
        clearTimeout(this.safety);
        const wait = Math.max(0, INTRO_MIN_MS - (Date.now() - this.started));
        // Страница заставки не дала did-finish-load или анимация не дошла до конца: вид снимается принудительно
        this.hard = setTimeout(() => this.close(), wait + INTRO_OUT_MS + INTRO_HARD_MS);
        setTimeout(() => {
            if (this.loaded) this.play();
            else this.pendingGo = true;
        }, wait);
    }
    private play(): void {
        const view = this.view;
        if (!view || view.webContents.isDestroyed()) return this.close();
        this.raise();
        // С этого момента вид прозрачный, чёрный фон рисует и гасит сама страница
        view.setBackgroundColor('#00000000');
        void view.webContents.executeJavaScript('window.introGo && window.introGo()').catch(() => undefined);
        setTimeout(() => this.close(), INTRO_OUT_MS);
    }
    public close(): void {
        clearTimeout(this.safety);
        if (this.hard) clearTimeout(this.hard);
        this.hard = null;
        const view = this.view;
        this.view = null;
        if (!view) return;
        if (!this.window.isDestroyed()) {
            this.window.removeListener('resize', this.resize);
            this.window.contentView.removeChildView(view);
        }
        if (!view.webContents.isDestroyed()) view.webContents.close();
    }
}
