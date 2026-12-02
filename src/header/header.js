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
const searchInput = document.getElementById('searchInput');
const searchForm = document.getElementById('searchForm');
const searchMode = document.getElementById('searchMode');
const modeButtons = [...document.querySelectorAll('.mode-btn')];
const crumbsNode = document.getElementById('crumbs');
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
    if (typeof texts.headerSearchPlaceholder === 'string') searchInput.placeholder = texts.headerSearchPlaceholder;
    if (typeof texts.headerSearchLabel === 'string') {
        searchInput.setAttribute('aria-label', texts.headerSearchLabel);
        searchMode.setAttribute('aria-label', texts.headerSearchLabel);
    }
    if (typeof texts.headerModeHint === 'string') searchMode.title = texts.headerModeHint;
    for (const button of modeButtons) {
        const text = button.dataset.mode === 'wave' ? texts.headerModeWave : texts.headerModeSearch;
        if (typeof text === 'string') button.textContent = text;
    }
    if (typeof texts.headerCrumbs === 'string') crumbsNode.setAttribute('aria-label', texts.headerCrumbs);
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

// История (итоги) открыта: «Назад» закрывает её, даже если сайту назад некуда
ipcRenderer.on('history-state', (_, open) => {
    historyOpen = open === true;
    updateNavigationState();
});

// Крошки «Раздел / Подраздел» присылает main: все части кроме последней приглушены
ipcRenderer.on('header-crumbs', (_, crumbs) => {
    if (!Array.isArray(crumbs)) return;
    const parts = crumbs.filter((part) => typeof part === 'string' && part).slice(0, 4);
    crumbsNode.textContent = '';
    parts.forEach((part, index) => {
        const last = index === parts.length - 1;
        const node = document.createElement(last ? 'b' : 'span');
        node.textContent = last ? part : part + ' /';
        if (last) node.title = part;
        crumbsNode.append(node);
    });
});

// ---- Общее поле: поиск по сайту или волна по описанию ----
let mode = 'search';
function setMode(next) {
    mode = next === 'wave' ? 'wave' : 'search';
    searchForm.dataset.mode = mode;
    for (const button of modeButtons) button.setAttribute('aria-checked', String(button.dataset.mode === mode));
}
for (const button of modeButtons) {
    // Фокус остаётся в поле: режим переключается, а набранное не теряется
    button.addEventListener('mousedown', (event) => event.preventDefault());
    button.addEventListener('click', () => {
        setMode(button.dataset.mode);
        searchInput.focus();
    });
}
searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = searchInput.value.replace(/\s+/g, ' ').trim();
    if (!text) return;
    ipcRenderer.send('header-search', { text, mode });
    searchInput.blur();
});
searchInput.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    // Tab в поле переключает режим, а не уводит фокус на кнопки окна
    if (event.key === 'Tab' && !event.ctrlKey && !event.altKey && !event.metaKey) {
        event.preventDefault();
        setMode(mode === 'search' ? 'wave' : 'search');
    } else if (event.key === 'Escape') {
        event.preventDefault();
        searchInput.blur();
        ipcRenderer.send('header-release');
    }
});
// Ctrl+K отовсюду: main ловит сочетание и просит поле взять фокус
ipcRenderer.on('focus-search', () => {
    searchInput.focus();
    searchInput.select();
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
    ipcRenderer.invoke('get-header-texts').then(applyTexts).catch((error) => console.error('Не удалось получить подписи шапки:', error));
});

ipcRenderer.on('header-texts', (_, next) => applyTexts(next));

function setMaximized(maximized) {
    if (isMaximized === maximized) return;
    isMaximized = maximized;
    updateWindowControls();
}

ipcRenderer.on('window-maximized-changed', (_, maximized) => setMaximized(maximized === true));
