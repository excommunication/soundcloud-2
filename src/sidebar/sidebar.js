// Левая панель: пункты, подсветка по маршруту, меню профиля. Что открыто и куда идти, решает main: страница присылает состояние
// и просит действие по id пункта
const api = window.sidebarAPI;
// Панель раскрыта наведением поверх страницы (см. внизу): main присылает это в состоянии
let peeking = false;
const send = (channel, ...args) => api.send(channel, ...args);

let texts = {};
let state = { collapsed: false, forced: false, active: [], jamLive: false, unread: false, recap: false, signedOut: false, profile: null };
let accounts = null;
let confirmLogout = false;
const GROUPS_KEY = 'sidebarGroups';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

// Раскрытые группы помнятся между запусками; без хранилища панель работает так же
function readGroups() {
    try {
        const value = JSON.parse(window.localStorage.getItem(GROUPS_KEY) || 'null');
        if (value && typeof value === 'object') return value;
    } catch {
        // хранилище недоступно
    }
    return { library: true, settings: false };
}
const groups = readGroups();
function saveGroups() {
    try {
        window.localStorage.setItem(GROUPS_KEY, JSON.stringify(groups));
    } catch {
        // хранилище недоступно
    }
}

function setGroup(group, open) {
    groups[group] = open;
    const wrap = $(`.grp[data-group="${group}"]`);
    if (!wrap) return;
    const toggle = $('[data-toggle]', wrap);
    toggle.setAttribute('aria-expanded', String(open));
    const sub = $('.sub', wrap);
    const was = !sub.hidden;
    sub.hidden = !open;
    // Раскрытая группа целиком в поле зрения:  низ уходил под край списка
    if (open && !was) window.requestAnimationFrame(() => ($('.si.on', wrap) || sub).scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }));
}
// Тени у краёв списка, только когда за краем есть пункты
const navList = $('#nav');
function navEdges() {
    if (!navList) return;
    navList.classList.toggle('more-up', navList.scrollTop > 2);
    navList.classList.toggle('more-down', navList.scrollTop + navList.clientHeight < navList.scrollHeight - 2);
}
navList?.addEventListener('scroll', navEdges, { passive: true });
window.addEventListener('resize', navEdges);
if (navList && window.ResizeObserver) new window.ResizeObserver(navEdges).observe(navList);
if (navList && window.MutationObserver) new window.MutationObserver(() => window.requestAnimationFrame(navEdges)).observe(navList, { subtree: true, attributes: true, attributeFilter: ['hidden'] });

// Подсветка сменилась (человек перешёл на другую страницу): группа с подсвеченным подпунктом раскрывается
let openActive = false;
function render() {
    document.body.toggleAttribute('data-black', state.black === true);
    document.body.classList.toggle('collapsed', state.collapsed);
    const collapse = $('#collapse');
    collapse.setAttribute('aria-expanded', String(!state.collapsed));
    const toggleText = state.collapsed ? texts.sidebarExpand : texts.sidebarCollapse;
    if (toggleText) {
        collapse.title = toggleText;
        collapse.setAttribute('aria-label', toggleText);
    }
    const active = new Set(state.active);
    for (const node of $$('[data-id]')) node.classList.toggle('on', active.has(node.dataset.id));
    for (const wrap of $$('.grp')) {
        const has = $$('[data-id].on', wrap).length > 0;
        wrap.classList.toggle('has-active', has);
        if (has && openActive && !state.collapsed && !groups[wrap.dataset.group]) {
            // Раскрывается группа с подсвеченным подпунктом; остальные складываются, чтобы список не уходил в прокрутку
            for (const other of Object.keys(groups)) groups[other] = other === wrap.dataset.group;
            saveGroups();
        }
    }
    openActive = false;
    for (const group of Object.keys(groups)) setGroup(group, groups[group] === true);
    // В узкой полоске подпись только в подсказке
    for (const node of $$('.it, .me')) {
        const label = node.getAttribute('aria-label');
        if (state.collapsed && label) node.title = label;
        else node.removeAttribute('title');
    }
    const live = state.jamLive === true;
    $('.tag', $('[data-id="jam"]')).hidden = !live;
    $('.dot.live').hidden = !live;
    const jam = $('[data-id="jam"]');
    jam.setAttribute('aria-label', live && texts.sidebarJam ? texts.sidebarJam + ' · ' + (texts.sidebarLive || 'LIVE') : texts.sidebarJam || 'Джем');
    $('.dot.unread').hidden = state.unread !== true;
    $('.dot.recap').hidden = state.recap !== true;
    const recap = $('[data-id="recap"]');
    recap.setAttribute('aria-label', state.recap && texts.sidebarRecapReady ? texts.sidebarRecapReady : texts.sidebarRecap || 'Итоги');
    if (state.collapsed) recap.title = recap.getAttribute('aria-label');
    const bell = $('[data-id="notifications"]');
    bell.setAttribute('aria-label', state.unread && texts.sidebarNotificationsNew ? texts.sidebarNotificationsNew : texts.sidebarNotifications || 'Уведомления');
    if (state.collapsed) bell.title = bell.getAttribute('aria-label');
    const profile = state.profile;
    // Не вошёл: вместо профиля приглашение войти, меню профиля не нужно
    const signedOut = state.signedOut === true && !profile;
    $('#userName').textContent = signedOut ? texts.sidebarSignIn || 'Войти' : profile?.name || 'SoundCloud';
    $('#me').setAttribute('aria-haspopup', signedOut ? 'false' : 'menu');
    $('#me').classList.toggle('signedout', signedOut);
    if (signedOut) closeMenu();
    const avatar = $('#avatar');
    avatar.style.backgroundImage = profile?.avatar && /^https:\/\//.test(profile.avatar) ? `url("${profile.avatar.replace(/"/g, '%22')}")` : '';
    if (state.collapsed) closeMenu();
}

function applyTexts() {
    for (const node of $$('[data-t]')) {
        const text = texts[node.dataset.t];
        if (typeof text !== 'string') continue;
        node.textContent = text;
        const button = node.closest('button');
        // Подпись кнопки целиком: у «Джем» к ней добавляется LIVE в render
        if (button && button.hasAttribute('aria-label') && !node.classList.contains('tag')) button.setAttribute('aria-label', text);
    }
    if (typeof texts.sidebarNav === 'string') $('#nav').setAttribute('aria-label', texts.sidebarNav);
    if (typeof texts.sidebarProfileMenu === 'string') $('#me').setAttribute('aria-label', texts.sidebarProfileMenu);
    document.documentElement.lang = texts.lang === 'en' ? 'en' : 'ru';
    render();
}

function setState(patch) {
    if (!patch || typeof patch !== 'object') return;
    openActive = Array.isArray(patch.active) && patch.active.join() !== state.active.join();
    state = { ...state, ...patch };
    render();
}

// ---- Меню профиля ----
function menuOpen() {
    return !$('#profileMenu').hidden;
}
function closeMenu() {
    const menu = $('#profileMenu');
    if (menu.hidden) return;
    menu.hidden = true;
    $('#me').setAttribute('aria-expanded', 'false');
    $('#accounts').hidden = true;
    $('[data-act="accounts"]').setAttribute('aria-expanded', 'false');
    resetLogout();
}
function openMenu() {
    $('#profileMenu').hidden = false;
    $('#me').setAttribute('aria-expanded', 'true');
    $('[data-act="profile"]').focus();
}
function resetLogout() {
    confirmLogout = false;
    const button = $('[data-act="logout"]');
    button.classList.remove('confirm');
    const label = $('span', button);
    if (texts.sidebarLogout) label.textContent = texts.sidebarLogout;
}

async function showAccounts() {
    const list = $('#accounts');
    const toggle = $('[data-act="accounts"]');
    const open = list.hidden;
    list.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (!open) return;
    try {
        accounts = await api.invoke('get-accounts');
    } catch {
        accounts = null;
    }
    list.textContent = '';
    for (const account of accounts?.accounts ?? []) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'si' + (account.id === accounts.currentAccountId ? ' on' : '');
        button.textContent = account.name;
        button.dataset.account = account.id;
        list.append(button);
    }
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'si';
    add.dataset.add = '1';
    add.textContent = '+ ' + (texts.sidebarAddAccount || 'Добавить аккаунт');
    const hint = document.createElement('div');
    hint.className = 'hint';
    hint.textContent = texts.sidebarAccountsHint || '';
    list.append(add, hint);
}

document.body.addEventListener('click', (event) => {
    const target = event.target instanceof window.Element ? event.target : null;
    if (!target) return;
    if (menuOpen() && !target.closest('.me-wrap')) closeMenu();
    if (target.closest('#collapse')) {
        send('sidebar-toggle');
        return;
    }
    const menuButton = target.closest('.menu [data-act]');
    if (menuButton) {
        switch (menuButton.dataset.act) {
            case 'profile':
                closeMenu();
                send('sidebar-action', 'profile');
                break;
            case 'accounts':
                void showAccounts();
                break;
            case 'logout':
                if (!confirmLogout) {
                    confirmLogout = true;
                    menuButton.classList.add('confirm');
                    $('span', menuButton).textContent = texts.sidebarLogoutConfirm || 'Точно выйти?';
                    break;
                }
                closeMenu();
                send('logout-account');
                break;
        }
        return;
    }
    const account = target.closest('[data-account]');
    if (account) {
        if (!account.classList.contains('on')) send('switch-account', account.dataset.account);
        return;
    }
    if (target.closest('[data-add]')) {
        send('add-account');
        return;
    }
    if (target.closest('#me')) {
        if (state.signedOut === true && !state.profile) {
            send('sidebar-action', 'signin');
            return;
        }
        // В узкой полоске меню не поместится: панель сначала раскрывается, меню открывается следом
        if (state.collapsed) {
            send('sidebar-expand', 'profile');
            return;
        }
        if (menuOpen()) closeMenu();
        else openMenu();
        return;
    }
    const toggle = target.closest('[data-toggle]');
    if (toggle) {
        const group = toggle.dataset.toggle;
        if (state.collapsed) {
            // В полоске подпунктов нет: панель раскрывается, и группа открывается
            groups[group] = true;
            saveGroups();
            send('sidebar-expand', group);
            return;
        }
        setGroup(group, groups[group] !== true);
        saveGroups();
        return;
    }
    const item = target.closest('[data-id]');
    if (item) send('sidebar-action', item.dataset.id);
});

document.body.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (menuOpen()) {
        event.preventDefault();
        closeMenu();
        $('#me').focus();
    } else send('sidebar-peek-end');
});

api.on('sidebar-state', (next) => {
    setState(next);
    peeking = !!(next && next.peek);
    document.body.classList.toggle('peek', peeking);
    // Раскрытие из полоски: открыть группу или меню, которые просили
    if (next && typeof next.open === 'string') {
        if (next.open === 'profile') openMenu();
        else if (next.open in groups || next.open === 'library' || next.open === 'settings') setGroup(next.open, true);
    }
});
api.on('sidebar-texts', (next) => {
    if (next && typeof next === 'object') {
        texts = { ...texts, ...next };
        applyTexts();
    }
});

document.body.classList.add('platform-' + api.platform);
render();
Promise.all([
    api.invoke('get-sidebar-texts').then((next) => {
        texts = { ...texts, ...next };
        applyTexts();
    }),
    api.invoke('get-sidebar-state').then(setState),
]).catch((error) => console.error('Панель не получила состояние:', error));

// Наведение на свёрнутую полоску: через 350 мс панель раскрывается поверх страницы, через 300 мс после ухода курсора прячется.
// Кнопка свёртывания не раскрывает: по ней жмут, чтобы закрепить панель. Открытое меню профиля держит панель
let peekTimer = 0;
function wantPeek(on, delay) {
    clearTimeout(peekTimer);
    peekTimer = setTimeout(() => {
        if (on && document.body.classList.contains('collapsed') && !peeking) send('sidebar-peek');
        else if (!on && peeking && !menuOpen()) send('sidebar-peek-end');
    }, delay);
}
document.body.addEventListener('mouseover', (event) => {
    if (event.target instanceof window.Element && event.target.closest('#collapse')) return clearTimeout(peekTimer);
    wantPeek(true, peeking ? 0 : 350);
});
document.documentElement.addEventListener('mouseleave', () => wantPeek(false, 300));
