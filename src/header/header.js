const ipcRenderer = {
    send: (channel, ...args) => window.headerAPI.send(channel, ...args),
    invoke: (channel, ...args) => window.headerAPI.invoke(channel, ...args),
    on: (channel, listener) => window.headerAPI.on(channel, (...args) => listener(null, ...args)),
};
const platform = window.headerAPI.platform;

let isMaximized = false;
let canGoBack = false;
let canGoForward = false;
// Открытая история закрывается кнопкой «Назад», даже если сайту назад некуда
let historyOpen = false;
let isRefreshing = false;
let navButtons = null;
let minimizeGlyphEl = null;
let maximizeGlyphEl = null;
let closeGlyphEl = null;

const SEGOE_GLYPHS = {
    minimize: '\uE921',
    maximize: '\uE922',
    restore: '\uE923',
    close: '\uE8BB',
    closeHighContrast: '\uEF2C',
};
const forcedColorsQuery = window.matchMedia ? window.matchMedia('(forced-colors: active)') : null;

// Подсказки кнопок на языке приложения; до ответа main действуют русские из разметки
let texts = { headerRefresh: 'Обновить страницу', headerStop: 'Остановить загрузку', headerMaximize: 'Развернуть', headerRestore: 'Восстановить' };
function applyTexts(next) {
    if (!next || typeof next !== 'object') return;
    texts = { ...texts, ...next };
    const label = (selector, text, aria) => {
        const element = document.querySelector(selector);
        if (!element || typeof text !== 'string') return;
        element.title = text;
        if (aria) element.setAttribute('aria-label', text);
    };
    label('#back-btn', texts.headerBack, true);
    label('#forward-btn', texts.headerForward, true);
    label('#refresh-btn', isRefreshing ? texts.headerStop : texts.headerRefresh, true);
    label('.title-bar', texts.headerTitleBar);
    label('#minimize-btn', texts.headerMinimize, true);
    label('#close-btn', texts.headerClose, true);
    label('#history-btn', texts.headerHistory, true);
    label('#likes-btn', texts.headerLikes, true);
    label('#queue-btn', texts.headerQueue, true);
    label('#settings-btn', texts.headerSettings, true);
    label('#add-btn', texts.headerAdd, true);
    if (typeof texts.headerLook === 'string') document.getElementById('ui-switch')?.setAttribute('aria-label', texts.headerLook);
    updateWindowControls();
}

function updateNavigationState(state = {}) {
    if (!navButtons) {
        navButtons = {
            back: document.getElementById('back-btn'),
            forward: document.getElementById('forward-btn'),
            refresh: document.getElementById('refresh-btn'),
        };
    }

    if ('canGoBack' in state) canGoBack = state.canGoBack;
    if ('canGoForward' in state) canGoForward = state.canGoForward;

    if ('refreshing' in state) {
        isRefreshing = state.refreshing;
        if (navButtons.refresh) {
            navButtons.refresh.classList.toggle('refreshing', isRefreshing);
            navButtons.refresh.title = isRefreshing ? texts.headerStop : texts.headerRefresh;
            navButtons.refresh.setAttribute('aria-label', navButtons.refresh.title);
        }
    }

    if (navButtons.back) {
        navButtons.back.classList.toggle('disabled', !canGoBack && !historyOpen);
        navButtons.back.setAttribute('aria-disabled', String(!canGoBack && !historyOpen));
    }
    if (navButtons.forward) {
        navButtons.forward.classList.toggle('disabled', !canGoForward);
        navButtons.forward.setAttribute('aria-disabled', String(!canGoForward));
    }
}

// Helper function to update window controls
function updateWindowControls() {
    if (platform === 'win32') {
        if (!maximizeGlyphEl) {
            maximizeGlyphEl = document.querySelector('#maximize-btn .icon-glyph');
        }
        if (!maximizeGlyphEl) return;

        setIconGlyph(maximizeGlyphEl, isMaximized ? SEGOE_GLYPHS.restore : SEGOE_GLYPHS.maximize);

        // Update the button title
        document.getElementById('maximize-btn').title = isMaximized ? texts.headerRestore : texts.headerMaximize;
        document.getElementById('maximize-btn').setAttribute('aria-label', isMaximized ? texts.headerRestore : texts.headerMaximize);
    }
}

function setIconGlyph(element, glyph) {
    if (!element) return;
    element.textContent = glyph;
}

// Initialize icons
function initializeIcons() {
    try {
        // Only initialize SVG icons if we're on Windows
        if (platform === 'win32') {
            minimizeGlyphEl = document.querySelector('#minimize-btn .icon-glyph');
            maximizeGlyphEl = document.querySelector('#maximize-btn .icon-glyph');
            closeGlyphEl = document.querySelector('#close-btn .icon-glyph');

            setIconGlyph(minimizeGlyphEl, SEGOE_GLYPHS.minimize);
            setIconGlyph(maximizeGlyphEl, SEGOE_GLYPHS.maximize);
            setIconGlyph(closeGlyphEl, getCloseGlyph());

            if (forcedColorsQuery?.addEventListener) {
                forcedColorsQuery.addEventListener('change', handleForcedColorsChange);
            } else if (forcedColorsQuery?.addListener) {
                forcedColorsQuery.addListener(handleForcedColorsChange);
            }
        }
    } catch (error) {
        console.error('Error initializing icons:', error);
    }
}

function getCloseGlyph() {
    return forcedColorsQuery?.matches ? SEGOE_GLYPHS.closeHighContrast : SEGOE_GLYPHS.close;
}

function handleForcedColorsChange() {
    if (closeGlyphEl) {
        setIconGlyph(closeGlyphEl, getCloseGlyph());
    }
}

// Set platform class on body
document.body.classList.add(`platform-${platform}`);

// Navigation event delegation
document.querySelector('.navigation-controls')?.addEventListener('click', (e) => {
    const { id } = e.target.closest('.nav-button') || {};

    switch (id) {
        case 'back-btn':
            if (canGoBack || historyOpen) ipcRenderer.send('navigate-back');
            break;
        case 'forward-btn':
            if (canGoForward) ipcRenderer.send('navigate-forward');
            break;
        case 'refresh-btn':
            if (isRefreshing) {
                ipcRenderer.send('cancel-refresh');
                updateNavigationState({ refreshing: false });
            } else {
                ipcRenderer.send('refresh-page');
                updateNavigationState({ refreshing: true });
            }
            break;
    }
});

// Вид клиента: переключатель «Default | Deluxe», настоящее состояние присылает main
const uiSwitch = document.getElementById('ui-switch');
const uiRadios = [...(uiSwitch?.querySelectorAll('[role="radio"]') ?? [])];
function paintUiMode(mode) {
    for (const radio of uiRadios) {
        const on = radio.dataset.uiMode === mode;
        radio.setAttribute('aria-checked', String(on));
        radio.tabIndex = on ? 0 : -1;
    }
    uiSwitch?.setAttribute('data-mode', mode);
    document.body.dataset.ui = mode;
    const add = document.getElementById('add-btn');
    if (add) add.hidden = mode !== 'default';
}
function applyUiState(state) {
    if (!state || (state.mode !== 'default' && state.mode !== 'custom')) return;
    document.body.toggleAttribute('data-addon-header', state.addonHeader === true);
    document.body.toggleAttribute('data-sidebar', state.sidebar === true);
    document.getElementById('history-btn')?.toggleAttribute('data-dot', state.recap === true);
    document.body.dataset.scene = state.scene === 'glass' ? 'glass' : 'vinyl';
    paintUiMode(state.mode);
}
function chooseUiMode(mode) {
    if (document.body.dataset.ui === mode) return;
    paintUiMode(mode);
    ipcRenderer.send('set-ui-mode', mode);
}
for (const radio of uiRadios) radio.addEventListener('click', () => chooseUiMode(radio.dataset.uiMode));
uiSwitch?.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    const at = uiRadios.indexOf(document.activeElement);
    if (at < 0) return;
    event.preventDefault();
    const next = uiRadios[(at + 1) % uiRadios.length];
    next.focus();
    chooseUiMode(next.dataset.uiMode);
});
document.getElementById('add-btn')?.addEventListener('click', () => ipcRenderer.send('open-look'));
ipcRenderer.on('ui-mode-changed', (_, state) => applyUiState(state));

// Кнопки, которые человек добавил: то же, что пункты левой панели
for (const [id, action] of [['likes-btn', 'likes'], ['queue-btn', 'queue'], ['history-btn', 'recap']])
    document.getElementById(id)?.addEventListener('click', () => ipcRenderer.send('sidebar-action', action));
document.getElementById('settings-btn')?.addEventListener('click', () => ipcRenderer.send('toggle-settings'));

// История (итоги) открыта: «Назад» закрывает её, даже если сайту назад некуда
ipcRenderer.on('history-state', (_, open) => {
    historyOpen = open === true;
    document.getElementById('history-btn')?.setAttribute('aria-pressed', String(historyOpen));
    updateNavigationState();
});

// Window control event listeners for Windows
document.getElementById('minimize-btn')?.addEventListener('click', () => {
    ipcRenderer.send('minimize-window');
});

document.getElementById('maximize-btn')?.addEventListener('click', () => {
    ipcRenderer.send('maximize-window');
    isMaximized = !isMaximized;
    updateWindowControls();
});

document.getElementById('close-btn')?.addEventListener('click', () => {
    ipcRenderer.send('close-window');
});

// Double click on title bar to maximize/restore
document.querySelector('.title-bar')?.addEventListener('dblclick', () => {
    ipcRenderer.send('title-bar-double-click');
    isMaximized = !isMaximized;
    updateWindowControls();
});

// Listen for navigation state changes
ipcRenderer.on('navigation-state-changed', (_, state) => {
    updateNavigationState(state);
});

// Listen for refresh state changes
ipcRenderer.on('refresh-state-changed', (_, refreshing) => {
    updateNavigationState({ refreshing });
});

// Initialize icons and navigation state when the document is loaded
document.addEventListener('DOMContentLoaded', () => {
    initializeIcons();
    updateNavigationState();

    // Начальное состояние окна; дальше его присылает главный процесс
    ipcRenderer.invoke('is-maximized').then(setMaximized).catch((error) => console.error('Не удалось узнать состояние окна:', error));
    ipcRenderer.invoke('get-ui-state').then(applyUiState).catch((error) => console.error('Не удалось узнать вид клиента:', error));
    ipcRenderer.invoke('get-header-texts').then(applyTexts).catch((error) => console.error('Не удалось получить подписи шапки:', error));
});

ipcRenderer.on('header-texts', (_, next) => applyTexts(next));

function setMaximized(maximized) {
    if (isMaximized === maximized) return;
    isMaximized = maximized;
    updateWindowControls();
}

ipcRenderer.on('window-maximized-changed', (_, maximized) => setMaximized(maximized === true));
