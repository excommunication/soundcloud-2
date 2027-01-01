// Тёмный значок SoundCloud для предпросмотра статуса, тот же, что загружен в Discord.
const SOUNDCLOUD_BADGE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAFIUlEQVR42u2aO4sUWxCAq04/pl+z06PICuOO+EJMVBAWFUQwMFD8CRqIroEmC8IGCgqLYDKKyQYamhiogaJgaCKmKmykiAiLyTrTz9Ovc84NijvB5eL07l6vCl3B0D00feqrdw2DmzZtgj9ZGPzh0gA0AA1AA9AANAANQAPQADQADUAD0AA0AOsU/WcfgIiapimlpJQAwBhDRCkl3f7uAIyxPM+TJGGMtVotRMzzXAjhOI5t21JKpdRvCsAYA4A0Tfv9/unTp48cOTIzM8MYW1lZefv27fPnz5eXlzudjqZpG3QF/ozfhZRSRVEIIY4fP/7o0SPf9//xQBzHDx48uHXrVp7ntm0LIX5xEiulKBg0TQMA0zSPHTuWZdnRo0d938+yTAhBcS+EqKrK87z5+fmXL19u3ryZc07u+gUAiMgYU0ppmqbrulIqDMMkSbZu3bq0tGTbdpqmSild1zVNY4wxxsZPlmU5Ozv75MkT0zSFEIj4fwMgYlVVnPMgCK5cuXL58uUgCC5dutTv9xljvu9bliWl/FfNENEwjLIsDx06dP369SAINE1bHwNbq9J0DCJmWbZz586bN29KKffv3793714p5Y0bNw4cOKCU8n3fcZyqqn5UQHRdSjk3N7dnzx7yFbnoZwEgYlEURVEgoq7reZ7v2rXr/PnziNjpdGzb1jTNdV2yPSI6jvPj7EREpZTruidPnkzT1LKsOI6/f/8+NtN/BkDNqCzLbdu29Xq9sizTNK2qqt1u27btuu7U1JTnee12u9VqdTqdVqsFAHXKC6XQwsLC+/fv37x58+LFi4sXL+Z5XlVVzczWa8Z6VVVJkty7d68sy7m5ufv379++fds0Tdu2p6ambNvO89x1XQBwXdeyLAKYWOPJ0r1er9frAcD27dtPnDhx5syZc+fOVVVFLXxDHkBEzvnu3bsXFxcBYMeOHf1+3zCMCxcu7Nu3j+LV8zzTNE3TdBwHACzLMk2TLmo2KRo0qMgWRXHq1KnBYBDHcR0nsIku5pzPzs7Oz893u13f97vd7pYtWwBgenqaFHUch5LPMAwAMAxD13W6qDkpUDkev0QIcfbs2YMHD9IMslEPKKWmp6eVUjMzM7quO47j+z4idrtdCgDTNMcajMe1cXisozrTSw4fPpxl2UYBSMjShmGQonRLnwBQVRUFABVNShgAWPeQQ33d87w6DqyVxGEYAsBoNCJd0zQFgLIsi6KgiU0IUZYl5xwA8jzPsgwAOOfrdgIifv78uU4S6xONgYjfvn2TUq6srGRZlud5EAQ0kJGiYRhyzjnnURQBQJIkSZIQ2DoAhBA0tL5+/drzvIlunAAgpbQs68OHD0tLS5zz4XDIOSdXDIfDsizLshyNRkEQBEEQRVFRFKPRKI5jKWUYhpqmCSHqjzo0OAHA1atXV1dXfd+f2Ekme8C27Y8fP167dg0Avn79WhQF7SjD4VAplf4tcRxTg4uiKEkSKWUQBFRY1jQdrK6uLiwsPH78uI72tXKArEK1ZTAYUN28e/fuly9fAODOnTuGYTx79ixJEtM0B4PB8vJyGIaLi4tSylevXj18+ND3fQrFHx+Upum7d++ePn366dOnbrdbc0lYw0JDsxDVnyiKqG2ladputylfLcuKosiyLE3T4jhut9vUv2leqFl8qJHXX3HWtpGRFWkBGC/plHaUMPQ9PUChv6ZlBRGFEGtalLH5q0ED0AA0AA1AA9AANAANQAPQADQADUAD0AD8mfIX6D7c8Va+XZUAAAAASUVORK5CYII=';

async function initializeSettings() {
    const initial = await window.settingsAPI.invoke('get-settings-state');
    document.documentElement.classList.toggle('reduce-motion', initial.reduceMotion === true);
    // Панель говорит на языке сайта. Ключ словаря это русская строка, поэтому разметка остаётся русской
    const englishText = window.SETTINGS_EN || {};
    let language = initial.siteLanguage === 'en' ? 'en' : 'ru';
    const tr = (text) => (language === 'en' && Object.hasOwn(englishText, text) ? englishText[text] : text);
    for (const [key, value] of Object.entries(initial)) {
        const element = document.getElementById(key);
        if (!(element instanceof HTMLInputElement)) continue;
        if (element.type === 'checkbox') element.checked = value === true;
        else element.value = String(value ?? '');
    }
    document.addEventListener('keydown', (event) => {
        if (event.repeat || (event.key !== 'F1' && event.key !== 'Escape')) return;
        event.preventDefault();
        ipcRenderer.send('toggle-settings');
    });
    document.getElementById('useArtistInStatusLineToggle').checked = initial.statusDisplayType === 1;
    document.getElementById('siteLanguage').value = initial.siteLanguage === 'en' ? 'en' : 'ru';
    const gpuSelector = document.getElementById('gpuCompatibilityMode');
    gpuSelector.value = initial.gpuCompatibilityMode;
    function updateGpuStatus() {
        const runtime = initial.gpuRuntime;
        let text = 'Применится после перезапуска.';
        if (runtime?.detection === 'unsupported') text = 'Доступно на Windows.';
        else if (runtime && gpuSelector.value === runtime.mode) {
            if (runtime.interrupted) text = 'Отключено после аварийного завершения.';
            else if (runtime.active) text = runtime.mode === 'auto' ? 'Включено автоматически для NVIDIA.' : 'Включено.';
            else if (runtime.mode === 'auto') text = runtime.detection === 'nvidia' ? 'Отключено параметром запуска.' : runtime.detection === 'unknown' ? 'Не удалось определить видеокарту.' : 'NVIDIA не обнаружена.';
            else text = 'Выключено.';
        }
        document.getElementById('gpuCompatibilityStatus').textContent = tr(text);
    }
    for (const [id, setting] of [
        ['proxyFields', 'proxyEnabled'],
        ['webhookFields', 'webhookEnabled'],
        ['webhookFields2', 'webhookEnabled'],
        ['discordDetails', 'discordRichPresence'],
    ]) {
        const element = document.getElementById(id);
        if (element) element.style.display = initial[setting] ? 'block' : 'none';
    }

    // Раздел открывают левая панель (settings-section от main) и список на самой странице, когда панели нет.
    // Вкладка показывает свой раздел и части с data-tab: редкое лежит под ним в раскрывающихся блоках
    const navButtons = [...document.querySelectorAll('.nav-list button[data-target]')];
    const sections = [...document.querySelectorAll('.section')];
    const tabOf = (section) => section.dataset.tab || section.id;
    function showTab(tab) {
        const same = navOf(tab)?.getAttribute('aria-current') === 'true';
        for (const button of navButtons) button.setAttribute('aria-current', String(button.dataset.target === tab));
        for (const section of sections) section.hidden = tabOf(section) !== tab || (uiMode === 'default' && CUSTOM_ONLY.includes(section.id));
        // Обновления клиента нужны только на своей вкладке
        document.querySelector('.page-foot').hidden = tab !== 'general';
        // Та же вкладка перерисовалась (щёлкнули выключатель, ответил main): страница остаётся, где была
        if (!same) document.querySelector('.page-body').scrollTop = 0;
    }
    /** Нужной вкладки в этом виде нет: открывается «Вид», и main узнаёт об этом, иначе панель подсветит не то */
    function fallBack() {
        showTab('look');
        window.settingsAPI.send('open-settings', 'look');
    }
    /** Открыть раздел по id: часть вкладки ещё и раскрывается. Недоступный в этом виде раздел открывает «Вид» */
    function openSection(id) {
        const section = sections.find((item) => item.id === id);
        if (!section) return;
        const button = navOf(tabOf(section));
        if (!button || button.hidden) return fallBack();
        showTab(tabOf(section));
        if (section.hidden || !section.dataset.tab) return;
        const fold = section.querySelector('details.part');
        if (fold) fold.open = true;
        section.scrollIntoView?.({ block: 'start' });
    }
    for (const button of navButtons) 
        button.addEventListener('click', () => {
            showTab(button.dataset.target);
            window.settingsAPI.send('open-settings', button.dataset.target);
        });
    // Вид клиента: карточки «Default | Deluxe», сцена Deluxe и добавки Default. Фон с цветами и полки главной действуют
    // только в Deluxe, поэтому в Default этих частей нет
    const CUSTOM_ONLY = ['appearance', 'home'];
    let uiMode = initial.uiMode === 'custom' ? 'custom' : 'default';
    let uiScene = initial.uiScene === 'glass' ? 'glass' : 'vinyl';
    const navOf = (target) => navButtons.find((button) => button.dataset.target === target);
    function paintLook() {
        for (const [id, value] of [['uiModeCards', uiMode], ['uiSceneCards', uiScene]]) {
            for (const card of document.querySelectorAll('#' + id + ' [role="radio"]')) {
                const on = card.dataset.value === value;
                card.setAttribute('aria-checked', String(on));
                card.tabIndex = on ? 0 : -1;
            }
        }
        document.body.dataset.ui = uiMode;
        document.getElementById('lookScene').hidden = uiMode !== 'custom';
        document.getElementById('lookAddons').hidden = uiMode !== 'default';
        document.getElementById('vinylIdleRow').hidden = uiScene !== 'vinyl';
        // Остров в Default добавляют здесь, его вкладка с видом и местом появляется вместе с ним
        const islandNav = navOf('island');
        islandNav.hidden = uiMode === 'default' && !document.getElementById('addonIsland').checked;
        const current = navButtons.find((button) => button.getAttribute('aria-current') === 'true');
        if (!current || current.hidden) fallBack();
        else showTab(current.dataset.target);
        // В Default волну и остров добавляют на этой вкладке, а звука лайка и режима эффектов там нет
        for (const id of ['islandEnabledRow', 'homeWaveRow', 'likeSoundRow', 'effectsModeRow']) document.getElementById(id).hidden = uiMode === 'default';
        document.getElementById('addonIslandRow').hidden = initial.islandAvailable === false;
    }
    document.getElementById('uiModeCards').addEventListener('click', (event) => {
        const card = event.target.closest('[role="radio"]');
        if (!card || card.dataset.value === uiMode) return;
        uiMode = card.dataset.value;
        paintLook();
        window.settingsAPI.send('setting-changed', { key: 'uiMode', value: uiMode });
    });
    document.getElementById('uiSceneCards').addEventListener('click', (event) => {
        const card = event.target.closest('[role="radio"]');
        if (!card || card.dataset.value === uiScene) return;
        uiScene = card.dataset.value;
        paintLook();
        window.settingsAPI.send('setting-changed', { key: 'uiScene', value: uiScene });
    });
    document.getElementById('vinylIdle').addEventListener('change', (event) => window.settingsAPI.send('setting-changed', { key: 'vinylIdle', value: event.target.checked }));
    for (const input of document.querySelectorAll('#look input[id^="addon"]'))
        input.addEventListener('change', () => {
            paintLook();
            window.settingsAPI.send('setting-changed', { key: input.id, value: input.checked });
        });
    // Вид переключили из шапки при открытой панели
    window.settingsAPI.on('ui-mode-changed', (state) => {
        if (state?.mode !== 'default' && state?.mode !== 'custom') return;
        uiMode = state.mode;
        if (typeof state.sidebar === 'boolean') document.body.classList.toggle('has-sidebar', state.sidebar);
        if (typeof state.addonIsland === 'boolean') document.getElementById('addonIsland').checked = state.addonIsland;
        paintLook();
        renderIsland();
    });
    document.body.classList.toggle('has-sidebar', initial.addonSidebar === true);
    paintLook();

    // Включённые прокси или вебхук легко забыть, поэтому у их раздела точка
    function updateAdvancedMarker() {
        document.getElementById('proxyNav').classList.toggle('has-active', document.getElementById('proxyEnabled').checked);
        document.getElementById('advancedNav').classList.toggle('has-active', document.getElementById('webhookEnabled').checked);
        document.getElementById('clientNav').classList.toggle('has-active', !!document.querySelector('#proxyEnabled:checked, #webhookEnabled:checked'));
    }
    updateAdvancedMarker();

    // Прокси, блокировке рекламы и языку сайта нужна перезагрузка страницы, остальное применяется сразу
    const networkNotice = document.getElementById('networkNotice');
    const showNetworkNotice = () => {
        networkNotice.hidden = false;
    };
    document.getElementById('applyNetwork').addEventListener('click', () => {
        networkNotice.hidden = true;
        window.settingsAPI.send('apply-changes');
    });

    const ipcRenderer = {
        send: (channel, ...args) => window.settingsAPI.send(channel, ...args),
        invoke: (channel, ...args) => window.settingsAPI.invoke(channel, ...args),
        on: (channel, listener) => window.settingsAPI.on(channel, (...args) => listener(null, ...args)),
    };
    const shell = {
        openExternal: (url) => window.settingsAPI.openExternal(url),
    };

    // data loading functions
    async function loadAccounts() {
        try {
            const data = await ipcRenderer.invoke('get-accounts');
            const selector = document.getElementById('accountSelector');
            if (!selector) return;

            selector.innerHTML = '';
            data.accounts.forEach((acc) => {
                const option = document.createElement('option');
                option.value = acc.id;
                // Имена по умолчанию хранятся по-русски и переводятся при показе; ник с сайта остаётся как есть
                option.textContent = tr(acc.name);
                selector.appendChild(option);
            });
            selector.value = data.currentAccountId || 'default';
        } catch (e) {
            console.error('Failed to load accounts:', e);
        }
    }

    document.getElementById('exportDiagnostics').addEventListener('click', async (event) => {
        const button = event.currentTarget;
        const status = document.getElementById('diagnosticsStatus');
        button.disabled = true;
        status.textContent = '';
        try {
            const saved = await ipcRenderer.invoke('export-diagnostics');
            status.textContent = saved ? tr('Журнал сохранён, его можно отправить для разбора проблемы') : '';
        } catch (error) {
            console.error('Не удалось сохранить журнал:', error);
            status.textContent = tr('Не удалось сохранить журнал, попробуй другую папку');
        } finally { button.disabled = false; }
    });

    document.getElementById('openDataFolder').addEventListener('click', () => {
        ipcRenderer.invoke('open-data-folder').catch((error) => console.error('Не удалось открыть папку данных:', error));
    });

    function renderUpdateState(state) {
        if (!state) return;
        const toggle = document.getElementById('autoUpdateEnabled');
        toggle.checked = state.enabled;
        toggle.disabled = state.mode === 'dev';
        document.getElementById('checkUpdates').disabled = state.mode === 'dev' || !state.enabled;
        // В режиме разработки подсказка совпадает со статусом, второй раз её не выводим
        const hint = state.hint !== state.status ? state.hint : '';
        document.getElementById('updateHint').textContent = [tr('Версия') + ' ' + state.version + '.', hint].filter(Boolean).join(' ');
        // Пасхалка: наведи на версию
        document.getElementById('updateHint').title = 'Sound Claude';
        document.getElementById('updateStatus').textContent = state.status;
        document.getElementById('installUpdate').hidden = state.canInstall !== true;
    }

    const installUpdate = document.getElementById('installUpdate');
    installUpdate.addEventListener('click', () => {
        installUpdate.disabled = true;
        ipcRenderer.invoke('install-update-now').then((started) => {
            if (!started) installUpdate.disabled = false;
        }).catch((error) => {
            installUpdate.disabled = false;
            console.error('Не удалось поставить обновление:', error);
        });
    });

    document.getElementById('checkUpdates').addEventListener('click', () => {
        ipcRenderer.invoke('check-updates').catch((error) => console.error('Не удалось проверить обновления:', error));
    });

    document.getElementById('autoUpdateEnabled').addEventListener('change', (e) => {
        ipcRenderer.send('setting-changed', { key: 'autoUpdateEnabled', value: e.target.checked });
    });
    document.getElementById('openReleasePage').addEventListener('click', () => {
        ipcRenderer.invoke('open-release-page').catch((error) => console.error('Не удалось открыть страницу релиза:', error));
    });
    for (const button of document.querySelectorAll('.open-news')) button.addEventListener('click', () => shell.openExternal('https://t.me/soundclaude2'));
    ipcRenderer.on('update-state', (_, state) => renderUpdateState(state));
    ipcRenderer
        .invoke('get-update-state')
        .then(renderUpdateState)
        .catch((error) => console.error('Не удалось получить состояние обновлений:', error));

    // Значение select ставит и код (renderIsland, paintAppearance, ответы main) без события change:
    // свойства экземпляра пропускают запись к настоящему select и сразу перерисовывают его замену
    function watchSelect(select, sync) {
        for (const name of ['value', 'selectedIndex', 'disabled']) {
            const base = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, name);
            if (!base?.get || !base.set) continue;
            Object.defineProperty(select, name, {
                configurable: true,
                get() {
                    return base.get.call(this);
                },
                set(next) {
                    base.set.call(this, next);
                    sync();
                },
            });
        }
        // Варианты заполняются асинхронно и переводятся на месте: подписи повторяют их текст
        new MutationObserver(sync).observe(select, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['disabled'] });
    }

    // Короткий список вариантов: ряд кнопок-таблеток вместо выпадающего списка. Скрытый select хранит значение,
    // его data-атрибуты и событие change, поэтому обработчики разделов не меняются
    function segmentSelect(select) {
        const group = document.createElement('div');
        group.className = 'segmented';
        group.setAttribute('role', 'radiogroup');
        group.setAttribute('aria-label', select.getAttribute('aria-label') || '');
        select.parentNode.insertBefore(group, select);
        group.appendChild(select);
        select.classList.add('native-select');
        select.tabIndex = -1;
        select.setAttribute('aria-hidden', 'true');

        const choose = (index) => {
            if (select.disabled || index < 0 || index >= select.options.length) return;
            if (index !== select.selectedIndex) {
                select.selectedIndex = index;
                select.dispatchEvent(new Event('change', { bubbles: true }));
            }
            buttons[index]?.focus();
        };
        const buttons = [...select.options].map((option, index) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'segment';
            button.setAttribute('role', 'radio');
            // Текст кнопки повторяет option, переводится только он
            button.setAttribute('data-no-i18n', '');
            button.dataset.value = option.value;
            button.addEventListener('click', () => choose(index));
            group.appendChild(button);
            return button;
        });
        group.addEventListener('keydown', (event) => {
            const count = buttons.length;
            const at = select.selectedIndex < 0 ? 0 : select.selectedIndex;
            const next = { ArrowLeft: at - 1, ArrowUp: at - 1, ArrowRight: at + 1, ArrowDown: at + 1, Home: 0, End: count - 1 }[event.key];
            if (next === undefined) return;
            event.preventDefault();
            choose((next + count) % count);
        });
        const sync = () => {
            buttons.forEach((button, index) => {
                const option = select.options[index];
                if (option && button.textContent !== option.textContent) button.textContent = option.textContent;
                const on = index === select.selectedIndex;
                button.setAttribute('aria-checked', String(on));
                button.tabIndex = on || (select.selectedIndex < 0 && index === 0) ? 0 : -1;
                button.disabled = select.disabled;
            });
            group.classList.toggle('disabled', select.disabled);
        };
        watchSelect(select, sync);
        sync();
    }

    // Свой выпадающий список поверх скрытого select: значение и событие change остаются у select
    function enhanceSelect(select) {
        const wrap = document.createElement('div');
        wrap.className = 'dropdown';
        select.parentNode.insertBefore(wrap, select);
        wrap.appendChild(select);
        select.classList.add('native-select');
        select.tabIndex = -1;
        select.setAttribute('aria-hidden', 'true');

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'input dropdown-button';
        button.setAttribute('aria-haspopup', 'listbox');
        button.setAttribute('aria-expanded', 'false');
        button.setAttribute('aria-label', select.getAttribute('aria-label') || '');
        const label = document.createElement('span');
        label.className = 'dropdown-label';
        // Подпись и список повторяют текст option, переводится только он
        label.setAttribute('data-no-i18n', '');
        button.appendChild(label);
        const chevron = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        chevron.setAttribute('class', 'chev');
        chevron.setAttribute('viewBox', '0 0 24 24');
        const chevronPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        chevronPath.setAttribute('d', 'M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z');
        chevron.appendChild(chevronPath);
        button.appendChild(chevron);

        const list = document.createElement('div');
        list.className = 'dropdown-list';
        list.id = select.id + 'List';
        list.setAttribute('role', 'listbox');
        list.setAttribute('data-no-i18n', '');
        list.hidden = true;
        button.setAttribute('aria-controls', list.id);
        wrap.appendChild(button);
        wrap.appendChild(list);

        let activeIndex = -1;
        const sync = () => {
            const selected = select.options[select.selectedIndex];
            label.textContent = selected ? selected.textContent : '';
            button.disabled = select.options.length === 0 || select.disabled;
        };
        const highlight = (index) => {
            activeIndex = index;
            [...list.children].forEach((item, itemIndex) => item.classList.toggle('active', itemIndex === index));
            const item = list.children[index];
            if (!item) return;
            button.setAttribute('aria-activedescendant', item.id);
            item.scrollIntoView?.({ block: 'nearest' });
        };
        const close = () => {
            list.hidden = true;
            button.setAttribute('aria-expanded', 'false');
            button.removeAttribute('aria-activedescendant');
        };
        const choose = (index) => {
            close();
            if (index < 0 || index === select.selectedIndex) return;
            select.selectedIndex = index;
            sync();
            select.dispatchEvent(new Event('change', { bubbles: true }));
        };
        const open = () => {
            if (button.disabled) return;
            list.textContent = '';
            [...select.options].forEach((option, index) => {
                const item = document.createElement('div');
                item.className = 'dropdown-option';
                item.id = list.id + '-' + index;
                item.setAttribute('role', 'option');
                item.setAttribute('aria-selected', String(index === select.selectedIndex));
                item.textContent = option.textContent;
                // Фокус остаётся на кнопке, иначе список закроется раньше клика
                item.addEventListener('mousedown', (event) => event.preventDefault());
                item.addEventListener('click', () => choose(index));
                item.addEventListener('mousemove', () => highlight(index));
                list.appendChild(item);
            });
            list.hidden = false;
            button.setAttribute('aria-expanded', 'true');
            highlight(select.selectedIndex);
        };

        button.addEventListener('click', () => (list.hidden ? open() : close()));
        button.addEventListener('blur', close);
        button.addEventListener('keydown', (event) => {
            const count = select.options.length;
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                if (list.hidden) open();
                else highlight((activeIndex + (event.key === 'ArrowDown' ? 1 : -1) + count) % count);
            } else if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                if (list.hidden) open();
                else choose(activeIndex);
            } else if (event.key === 'Escape' && !list.hidden) {
                // Esc закрывает список, а не всю панель
                event.preventDefault();
                event.stopPropagation();
                close();
            }
        });
        watchSelect(select, sync);
        sync();
    }
    // Радар релизов: день и время слота в выбранной зоне. main проверяет значение и пересчитывает расписание
    const radarDay = document.getElementById('radarDay');
    const radarTime = document.getElementById('radarTime');
    const radarZone = document.getElementById('radarZone');
    radarDay.value = String(initial.radarDay ?? 6);
    const zones = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
    for (const zone of new Set([initial.radarZone, ...zones].filter((item) => typeof item === 'string' && item))) {
        const option = document.createElement('option');
        option.value = zone;
        option.textContent = zone.replace(/_/g, ' ');
        radarZone.appendChild(option);
    }
    radarZone.value = initial.radarZone || '';
    document.getElementById('crossfadeSeconds').value = String(initial.crossfadeSeconds ?? 5);
    radarDay.addEventListener('change', () => ipcRenderer.send('setting-changed', { key: 'radarDay', value: Number(radarDay.value) }));
    radarZone.addEventListener('change', () => ipcRenderer.send('setting-changed', { key: 'radarZone', value: radarZone.value }));
    let radarTimeSaved = radarTime.value;
    radarTime.addEventListener('change', () => {
        // Пустое или неполное время не сохраняется, поле возвращается к прежнему
        if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(radarTime.value)) {
            radarTime.value = radarTimeSaved;
            return;
        }
        radarTimeSaved = radarTime.value;
        ipcRenderer.send('setting-changed', { key: 'radarTime', value: radarTime.value });
    });

    // Длинные списки раскрываются своим тёмным списком, короткие (data-segmented) становятся рядом кнопок
    for (const id of ['accountSelector', 'radarDay', 'radarZone', 'crossfadeSeconds', 'aiProvider']) {
        const select = document.getElementById(id);
        if (select) enhanceSelect(select);
    }
    for (const select of document.querySelectorAll('select[data-segmented]')) segmentSelect(select);

    // Статичные подписи меняются на месте, русский оригинал узла хранится для обратного переключения.
    // Внутри data-no-i18n пользовательские названия, а свои подписи там код рисует через tr()
    const sourceText = new WeakMap();
    const sourceAttributes = new WeakMap();
    const words = (text) => text.replace(/\s+/g, ' ').trim();
    function applyLanguage() {
        document.documentElement.lang = language;
        const walker = document.createTreeWalker(document.body, window.NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            if (node.parentElement?.closest('[data-no-i18n]')) continue;
            if (!sourceText.has(node)) {
                if (!Object.hasOwn(englishText, words(node.nodeValue))) continue;
                sourceText.set(node, node.nodeValue);
            }
            const source = sourceText.get(node);
            const next = language === 'en' ? englishText[words(source)] : source;
            if (node.nodeValue !== next) node.nodeValue = next;
        }
        for (const element of document.body.querySelectorAll('[title], [aria-label], [placeholder], [alt]')) {
            if (element.closest('[data-no-i18n]')) continue;
            const sources = sourceAttributes.get(element) || {};
            for (const name of ['title', 'aria-label', 'placeholder', 'alt']) {
                const value = element.getAttribute(name);
                if (!(name in sources) && value !== null && Object.hasOwn(englishText, value)) sources[name] = value;
                if (name in sources) element.setAttribute(name, tr(sources[name]));
            }
            sourceAttributes.set(element, sources);
        }
        updateGpuStatus();
    }
    applyLanguage();

    // initilization

    loadAccounts();

    // account manager event listeners
    ipcRenderer.on('accounts-updated', loadAccounts);

    const accSelector = document.getElementById('accountSelector');
    if (accSelector) {
        accSelector.addEventListener('change', (e) => {
            ipcRenderer.send('switch-account', e.target.value);
        });
    }

    const addBtn = document.getElementById('addAccountBtn');
    if (addBtn) {
        addBtn.addEventListener('click', () => {
            ipcRenderer.send('add-account');
        });
    }

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            ipcRenderer.send('logout-account');
        });
    }

    // UI customization toggles
    document.getElementById('hidePromotions')?.addEventListener('change', (e) => {
        ipcRenderer.send('setting-changed', { key: 'hidePromotions', value: e.target.checked });
    });

    document.getElementById('hideEventsNearYou')?.addEventListener('change', (e) => {
        ipcRenderer.send('setting-changed', { key: 'hideEventsNearYou', value: e.target.checked });
    });

    document.getElementById('hideArtistUpsells')?.addEventListener('change', (e) => {
        ipcRenderer.send('setting-changed', { key: 'hideArtistUpsells', value: e.target.checked });
    });

    document.getElementById('fullShuffle')?.addEventListener('change', (e) => {
        ipcRenderer.send('setting-changed', { key: 'fullShuffle', value: e.target.checked });
    });
    // Длина нужна только включённому переходу
    const paintCrossfade = () => { document.getElementById('crossfadeRow').hidden = !document.getElementById('crossfade').checked; };
    paintCrossfade();
    for (const key of ['quietEdges', 'crossfade']) {
        document.getElementById(key)?.addEventListener('change', (e) => {
            paintCrossfade();
            ipcRenderer.send('setting-changed', { key, value: e.target.checked });
        });
    }
    document.getElementById('crossfadeSeconds')?.addEventListener('change', (e) => {
        ipcRenderer.send('setting-changed', { key: 'crossfadeSeconds', value: Number(e.target.value) });
    });
    // Эквалайзер и реверб: объект целиком. Полосы видны только у «Своего», он начинается с того, что играло до него
    const EQ = { flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], bass: [6, 6, 5, 2, 0, 0, 0, 0, 0, 0], voice: [-3, -2, -1, 0, 2, 3, 3, 2, 0, -1], bright: [0, 0, 0, 0, 0, 1, 2, 3, 5, 5], soft: [2, 2, 1, 0, 0, -1, -2, -4, -5, -6] };
    const eqPreset = document.getElementById('eqPreset');
    const eqBands = [...document.querySelectorAll('[data-band]')];
    const reverb = document.getElementById('reverb');
    const sound = { bands: [...(initial.soundFx?.bands || EQ.flat)], reverb: initial.soundFx?.reverb || 0 };
    function paintSound() {
        eqBands.forEach((input, index) => {
            input.value = String(sound.bands[index]);
            input.style.setProperty('--fill', ((sound.bands[index] + 12) / 24) * 100 + '%');
            input.title = (sound.bands[index] > 0 ? '+' : '') + sound.bands[index] + ' dB';
        });
        document.getElementById('eqBands').hidden = eqPreset.value !== 'own';
        reverb.value = String(sound.reverb);
        reverb.style.setProperty('--fill', sound.reverb + '%');
        document.getElementById('reverbOut').textContent = sound.reverb ? String(sound.reverb) : tr('нет');
    }
    function saveSound() {
        paintSound();
        ipcRenderer.send('setting-changed', { key: 'soundFx', value: { bands: [...sound.bands], reverb: sound.reverb } });
    }
    eqPreset.value = Object.keys(EQ).find((name) => EQ[name].every((gain, index) => gain === sound.bands[index])) || 'own';
    paintSound();
    eqPreset.addEventListener('change', () => {
        if (EQ[eqPreset.value]) sound.bands = [...EQ[eqPreset.value]];
        saveSound();
    });
    eqBands.forEach((input, index) => input.addEventListener('input', () => {
        sound.bands[index] = Number(input.value);
        saveSound();
    }));
    reverb.addEventListener('input', () => {
        sound.reverb = Number(reverb.value);
        saveSound();
    });
    document.getElementById('reduceMotion')?.addEventListener('change', (e) => {
        document.documentElement.classList.toggle('reduce-motion', e.target.checked);
        ipcRenderer.send('setting-changed', { key: 'reduceMotion', value: e.target.checked });
    });
    // Новогодняя тема: состояние сейчас (с учётом сезона); main сам решает, запомнить ли это как явный выбор
    const winterToggle = document.getElementById('winterTheme');
    if (winterToggle) {
        winterToggle.checked = initial.winterTheme === true;
        winterToggle.addEventListener('change', () => ipcRenderer.send('setting-changed', { key: 'winterTheme', value: winterToggle.checked }));
    }
    // Остров: все поля одним объектом; main проверяет его целиком и сразу переставляет плашку
    const islandInputs = [...document.querySelectorAll('[data-island]')];
    let island = { ...(initial.island || {}) };
    function renderIsland() {
        // В Default вкладка видна, только когда остров добавлен: сохранённый выключатель Deluxe поля не гасит
        const islandOn = uiMode === 'default' || island.enabled === true;
        for (const input of islandInputs) {
            const value = island[input.dataset.island];
            if (input.type === 'checkbox') input.checked = value === true;
            else input.value = String(value ?? '');
        }
        document.getElementById('islandOffsetOut').textContent = (island.offset ?? 0) + ' px';
        document.getElementById('islandColorRow').hidden = island.look !== 'color' && island.look !== 'gradient';
        document.getElementById('islandColor2Row').hidden = island.look !== 'gradient';
        document.getElementById('islandOpacityOut').textContent = Math.round((island.opacity ?? 1) * 100) + ' %';
        const available = initial.islandAvailable !== false;
        document.getElementById('islandUnavailable').hidden = available;
        for (const input of islandInputs) input.disabled = !available || (input.dataset.island !== 'enabled' && !islandOn);
        document.getElementById('islandFields').classList.toggle('off', !available || !islandOn);
        // Текст песни есть только у плашки с большой обложкой
        document.getElementById('islandShowLyricsRow').hidden = island.layout !== 'cover';
        document.getElementById('islandLyricsRow').hidden = island.layout !== 'cover' || island.showLyrics === false;
        document.getElementById('islandPlaced').hidden = !island.place;
        document.getElementById('islandReset').disabled = !available || !islandOn;
    }
    document.getElementById('islandReset').addEventListener('click', () => {
        island = { ...island, place: null };
        renderIsland();
        ipcRenderer.send('setting-changed', { key: 'island', value: island });
    });
    for (const input of islandInputs) {
        input.addEventListener('change', () => {
            const key = input.dataset.island;
            island = { ...island, [key]: input.type === 'checkbox' ? input.checked : key === 'offset' || key === 'opacity' ? Number(input.value) : input.value };
            // Новое положение, экран или отступ из настроек сильнее перетаскивания: плашка встаёт по ним
            if (key === 'position' || key === 'display' || key === 'offset') island.place = null;
            renderIsland();
            ipcRenderer.send('setting-changed', { key: 'island', value: island });
        });
        if (input.type === 'range') input.addEventListener('input', () => {
            if (input.dataset.island === 'opacity') document.getElementById('islandOpacityOut').textContent = Math.round(Number(input.value) * 100) + ' %';
            else document.getElementById('islandOffsetOut').textContent = input.value + ' px';
        });
    }
    // Остров выключен из его собственного меню, пока панель открыта
    ipcRenderer.on('island-changed', (_event, next) => {
        island = { ...next };
        renderIsland();
    });
    renderIsland();
    const effectsSelect = document.getElementById('effectsMode');
    if (effectsSelect) {
        effectsSelect.value = ['full', 'light', 'solid', 'off'].includes(initial.effectsMode) ? initial.effectsMode : 'full';
        effectsSelect.addEventListener('change', () => ipcRenderer.send('setting-changed', { key: 'effectsMode', value: effectsSelect.value }));
        // Режим можно сменить и из шапки, пока панель открыта
        ipcRenderer.on('effects-mode-changed', (_, mode) => { effectsSelect.value = mode; });
    }
    gpuSelector.addEventListener('change', () => {
        ipcRenderer.send('setting-changed', { key: 'gpuCompatibilityMode', value: gpuSelector.value });
        updateGpuStatus();
    });

    // Перевод сайта ставится до его скриптов, поэтому сайт ждёт перезагрузки, а панель переводится сразу.
    // Строки обновлений main присылает заново уже на новом языке
    document.getElementById('siteLanguage').addEventListener('change', (e) => {
        ipcRenderer.send('setting-changed', { key: 'siteLanguage', value: e.target.value });
        showNetworkNotice();
        language = e.target.value === 'en' ? 'en' : 'ru';
        applyLanguage();
        document.getElementById('diagnosticsStatus').textContent = '';
        renderSiteState(lastSiteState);
        loadAccounts();
        loadWaveExclusions();
        loadBackupState();
        updatePreview(lastPreview);
        paintSound();
    });

    // Блоки главной и волна на главной прячутся сразу, без перезагрузки
    for (const input of document.querySelectorAll('#home input[type="checkbox"], #wave input[type="checkbox"]'))
        input.addEventListener('change', (e) => {
            ipcRenderer.send('setting-changed', { key: e.target.id, value: e.target.checked });
        });

    // Отметки волны ставятся на сайте (меню по ПКМ, кнопки у играющего трека), здесь только снятие.
    // У записи списка «Не сейчас» свой вид: трек или артист
    function renderExcluded(containerId, kind, entries, action = 'Вернуть') {
        const box = document.getElementById(containerId);
        if (!box) return;
        const count = document.getElementById(containerId + 'Count');
        if (count) count.textContent = String(entries.length);
        box.textContent = '';
        if (!entries.length) {
            const empty = document.createElement('div');
            empty.className = 'hint pad';
            empty.textContent = tr('Пусто');
            box.appendChild(empty);
            return;
        }
        for (const entry of entries) {
            const entryKind = entry.kind || kind;
            const row = document.createElement('div');
            row.className = 'row';
            const text = document.createElement('span');
            text.className = 'text';
            const title = document.createElement('span');
            title.className = 'excluded-title';
            title.textContent = entry.title || tr(entryKind.endsWith('artist') ? 'Артист' : 'Трек') + ' ' + entry.id;
            title.title = title.textContent;
            text.appendChild(title);
            const until = typeof entry.until === 'number' ? tr('до') + ' ' + new Date(entry.until).toLocaleDateString(language === 'en' ? 'en-GB' : 'ru-RU', { day: 'numeric', month: 'long' }) : '';
            const details = [entry.artist, until].filter(Boolean).join(', ');
            if (details) {
                const artist = document.createElement('span');
                artist.className = 'hint excluded-title';
                artist.textContent = details;
                text.appendChild(artist);
            }
            const restore = document.createElement('button');
            restore.type = 'button';
            restore.className = 'text-btn';
            restore.textContent = tr(action);
            restore.addEventListener('click', () => {
                restore.disabled = true;
                ipcRenderer.invoke('remove-wave-exclusion', entryKind, entry.id).then(loadWaveExclusions, (error) => {
                    console.error('Не удалось вернуть в волну:', error);
                    restore.disabled = false;
                });
            });
            row.append(text, restore);
            box.appendChild(row);
        }
    }
    async function loadWaveExclusions() {
        try {
            const data = await ipcRenderer.invoke('get-wave-exclusions');
            renderExcluded('waveExcludedTracks', 'track', Array.isArray(data?.tracks) ? data.tracks : []);
            renderExcluded('waveExcludedArtists', 'artist', Array.isArray(data?.artists) ? data.artists : []);
            const later = [
                ...(Array.isArray(data?.laterTracks) ? data.laterTracks.map((entry) => ({ ...entry, kind: 'later-track' })) : []),
                ...(Array.isArray(data?.laterArtists) ? data.laterArtists.map((entry) => ({ ...entry, kind: 'later-artist' })) : []),
            ].sort((a, b) => (b.at || 0) - (a.at || 0));
            renderExcluded('waveLater', 'later-track', later);
            renderExcluded('waveMore', 'more', Array.isArray(data?.more) ? data.more : [], 'Убрать');
            renderExcluded('waveFamilies', 'family', Array.isArray(data?.families) ? data.families : []);
        } catch (error) {
            console.error('Не удалось загрузить исключения волны:', error);
        }
    }
    ipcRenderer.on('wave-exclusions-changed', () => loadWaveExclusions());
    loadWaveExclusions();

    // Подключение YouTube для отрывков Go+ и закрытых по региону треков: из браузера, файла или буфера
    const ytStatusText = document.getElementById('ytStatusText');
    const ytActionStatus = document.getElementById('ytActionStatus');
    const ytBrowser = document.getElementById('ytBrowser');
    const ytButtons = ['ytFromBrowser', 'ytFromFile', 'ytFromClipboard'].map((id) => document.getElementById(id));
    const YT_LABELS = { firefox: 'Firefox', chrome: 'Chrome', edge: 'Edge', brave: 'Brave', opera: 'Opera', vivaldi: 'Vivaldi' };
    const YT_ERRORS = {
        empty: 'В буфере пусто — скопируй JSON из Cookie-Editor на youtube.com',
        format: 'Нужен JSON из Cookie-Editor или cookies.txt',
        'no-login': 'В cookie нет входа YouTube — войди в аккаунт и попробуй снова',
        'browser-locked': 'Браузер держит базу cookie (часто висит в фоне в трее). Быстрее всего: «Открыть YouTube» → Cookie-Editor → «Из буфера»',
        'browser-encrypted': 'Windows шифрует cookie этого браузера — используй «Открыть YouTube» → Cookie-Editor → «Из буфера» или «Из файла»',
        'not-found': 'Профиль браузера не найден',
        'read-failed': 'Не удалось прочитать файл',
        unsupported: 'Доступно только на Windows',
        failed: 'Не удалось достать cookie — попробуй «Из буфера» или «Из файла»',
    };
    const ytFromBrowserBtn = document.getElementById('ytFromBrowser');
    const ytFromFileBtn = document.getElementById('ytFromFile');
    function syncYtBrowsers(list) {
        if (!ytBrowser || !Array.isArray(list) || !list.length) return;
        const prev = ytBrowser.value;
        ytBrowser.textContent = '';
        for (const name of list) {
            const opt = document.createElement('option');
            opt.value = name;
            opt.textContent = YT_LABELS[name] || name;
            ytBrowser.appendChild(opt);
        }
        ytBrowser.value = list.includes(prev) ? prev : list[0];
        const hasFirefox = list.includes('firefox');
        ytFromBrowserBtn?.classList.toggle('solid', hasFirefox);
        ytFromFileBtn?.classList.toggle('solid', !hasFirefox);
    }
    function renderYtStatus(status) {
        if (!ytStatusText || !status) return;
        if (Array.isArray(status.browsers)) syncYtBrowsers(status.browsers);
        if (status.state === 'unsupported') ytStatusText.textContent = tr('Доступно только на Windows');
        else if (status.state === 'missing') ytStatusText.textContent = tr('Не подключён');
        else if (status.state === 'blocked') ytStatusText.textContent = tr('YouTube просит обновить вход');
        else {
            const when = status.updatedAt ? new Date(status.updatedAt).toLocaleDateString(language === 'en' ? 'en-US' : 'ru-RU') : '';
            ytStatusText.textContent = when ? `${tr('Подключён')} (${when})` : tr('Подключён');
        }
    }
    async function loadYtStatus() {
        if (!ytStatusText) return;
        try {
            renderYtStatus(await ipcRenderer.invoke('youtube:status'));
        } catch (error) {
            console.error('Не удалось получить статус YouTube:', error);
        }
    }
    async function runYtImport(channel, arg) {
        if (!ytActionStatus) return;
        for (const btn of ytButtons) if (btn) btn.disabled = true;
        ytActionStatus.textContent = tr('Импортирую…');
        try {
            const result = await (arg !== undefined ? ipcRenderer.invoke(channel, arg) : ipcRenderer.invoke(channel));
            if (result?.ok) {
                ytActionStatus.textContent = result.restarted
                    ? tr('Готово: YouTube подключён, браузер открыт обратно')
                    : tr('Готово: YouTube подключён');
                renderYtStatus(result.status);
                await loadYtStatus();
            } else if (result?.reason === 'canceled') {
                ytActionStatus.textContent = '';
            } else {
                const msg = tr(YT_ERRORS[result?.reason] || YT_ERRORS.failed);
                ytActionStatus.textContent = result?.detail ? `${msg} (${result.detail})` : msg;
            }
        } catch (error) {
            console.error('Ошибка импорта cookie YouTube:', error);
            ytActionStatus.textContent = tr(YT_ERRORS.failed);
        } finally {
            for (const btn of ytButtons) if (btn) btn.disabled = false;
        }
    }
    document.getElementById('ytFromBrowser')?.addEventListener('click', () => runYtImport('youtube:import-browser', ytBrowser?.value || 'firefox'));
    document.getElementById('ytFromFile')?.addEventListener('click', () => runYtImport('youtube:import-file'));
    document.getElementById('ytFromClipboard')?.addEventListener('click', () => runYtImport('youtube:import-clipboard'));
    document.getElementById('ytOpenSite')?.addEventListener('click', () => window.settingsAPI.openExternal('https://www.youtube.com/'));
    document.getElementById('ytOpenTxtExt')?.addEventListener('click', () => window.settingsAPI.openExternal('https://chromewebstore.google.com/detail/get-cookiestxt-locally/cclelndahbckbenkjhflpdbgdldlbecc'));
    document.getElementById('ytOpenExt')?.addEventListener('click', () => window.settingsAPI.openExternal('https://cookie-editor.com/'));
    ipcRenderer.on('youtube-status-changed', (status) => renderYtStatus(status));
    loadYtStatus();

    // Резервная копия: файл выбирается диалогом в main, сюда приходят только сводка и итог
    const BACKUP_REASONS = {
        'not-backup': 'Это не файл резервной копии клиента',
        'newer-format': 'Копию сделала более новая версия клиента, сначала обнови клиент',
        damaged: 'Файл повреждён или обрезан',
        'too-big': 'Файл слишком большой',
        'unknown-part': 'В файле есть незнакомые части',
        'bad-part': 'Часть данных в файле испорчена',
        changed: 'Файл изменился после проверки, выбери его заново',
        'inside-profile': 'Папка данных клиента не подходит: копия пропадёт вместе с ней',
        'no-folder': 'Папки нет, выбери другую',
        'no-space': 'На диске не хватает места',
        'no-access': 'Нет прав на запись в эту папку',
        'io-error': 'Не получилось прочитать или записать файл',
        busy: 'Копия уже сохраняется или восстанавливается, подожди',
    };
    const FILE_REASONS = new Set(['not-backup', 'newer-format', 'damaged', 'too-big', 'unknown-part', 'bad-part', 'changed']);
    const backupStatus = document.getElementById('backupStatus');
    const backupPreview = document.getElementById('backupPreview');
    const backupSummary = document.getElementById('backupSummary');
    const backupButtons = ['backupSave', 'backupRestore', 'backupConfirm', 'backupFolder'].map((id) => document.getElementById(id));
    let backupToken = null;
    const backupLocale = () => (language === 'en' ? 'en-GB' : 'ru-RU');
    const backupNumber = (value) => Number(value || 0).toLocaleString(backupLocale());
    const backupDate = (at, withTime = true) =>
        new Date(at).toLocaleString(backupLocale(), withTime ? { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'long', year: 'numeric' });
    const backupFailure = (reason) => tr(BACKUP_REASONS[reason] || BACKUP_REASONS['io-error']);
    const setBackupBusy = (busy) => {
        for (const button of backupButtons) if (button) button.disabled = busy;
    };
    function renderBackupState(state) {
        if (!state) return;
        const toggle = document.getElementById('backupAuto');
        toggle.disabled = !state.folder;
        toggle.checked = state.auto === true;
        const folder = document.getElementById('backupFolderPath');
        folder.textContent = state.folder || tr('Не выбрана');
        folder.title = state.folder || '';
        const hint = document.getElementById('backupAutoHint');
        if (!state.folder) hint.textContent = tr('Сначала выбери папку');
        else if (state.busy) hint.textContent = tr('Идёт копирование…');
        else if (state.lastError) hint.textContent = tr('Не получилось') + ': ' + backupFailure(state.lastError) + (state.lastAt ? '. ' + tr('Последняя удачная') + ': ' + backupDate(state.lastAt) : '');
        else hint.textContent = state.lastAt ? tr('Последняя копия') + ': ' + backupDate(state.lastAt) : tr('Копий ещё не было');
    }
    async function loadBackupState() {
        try {
            renderBackupState(await ipcRenderer.invoke('backup-state'));
        } catch (error) {
            console.error('Не удалось прочитать состояние резервной копии:', error);
        }
    }
    function renderBackupSummary({ summary, current, settingsChanged }) {
        backupSummary.textContent = '';
        const line = (text, className) => {
            const node = document.createElement('div');
            node.textContent = text;
            if (className) node.className = className;
            backupSummary.appendChild(node);
        };
        const withNew = (label, total, fresh) => label + ' ' + backupNumber(total) + (total ? ' (' + tr('новых') + ' ' + backupNumber(fresh) + ')' : '');
        line(tr('Копия от') + ' ' + backupDate(summary.created) + (summary.app?.version ? ', ' + tr('версия клиента') + ' ' + summary.app.version : ''));
        for (const account of summary.accounts) {
            line(tr('Аккаунт SoundCloud') + ' ' + account.id + (account.id === current ? ', ' + tr('открыт сейчас') : ''), 'backup-account');
            line(withNew(tr('Прослушиваний'), account.plays, account.newPlays) +
                (account.plays ? ', ' + backupDate(account.firstAt, false) + ' - ' + backupDate(account.lastAt, false) : ''));
            const extra = [
                account.marks ? tr('отметок волны') + ' ' + backupNumber(account.marks) : '',
                account.tasteRemoved ? tr('убрано из вкуса') + ' ' + backupNumber(account.tasteRemoved) : '',
                account.mixes ? withNew(tr('сохранённых очередей'), account.mixes, account.newMixes) : '',
                account.editions ? withNew(tr('выпусков радара'), account.editions, account.newEditions) : '',
                account.links ? tr('решений о версиях') + ' ' + backupNumber(account.links) : '',
            ].filter(Boolean);
            const details = extra.join(', ');
            if (details) line(details.charAt(0).toUpperCase() + details.slice(1));
        }
        if (!summary.accounts.length) line(tr('В копии только настройки'));
        line(tr('Настроек в копии') + ' ' + backupNumber(summary.settings) + ', ' + tr('поменяется') + ' ' + backupNumber(settingsChanged));
        if (current && summary.accounts.length && !summary.accounts.some((account) => account.id === current))
            line(tr('В копии другой аккаунт, не тот, что открыт сейчас. Его данные лягут отдельно и появятся, когда войдёшь в него'), 'backup-warn');
        line(tr('История, отметки, сохранённые очереди и радар сливаются с текущими, ничего не удаляется. Настройки берутся из копии'), 'hint');
    }
    document.getElementById('backupSave').addEventListener('click', async () => {
        setBackupBusy(true);
        backupPreview.hidden = true;
        backupToken = null;
        backupStatus.textContent = tr('Сохраняю копию…');
        try {
            const outcome = await ipcRenderer.invoke('backup-save');
            if (!outcome) backupStatus.textContent = '';
            else if (outcome.ok) backupStatus.textContent = tr('Копия сохранена') + ': ' + outcome.file;
            else backupStatus.textContent = tr('Копия не сохранена') + ': ' + backupFailure(outcome.reason);
        } catch (error) {
            console.error('Резервная копия не сохранена:', error);
            backupStatus.textContent = tr('Копия не сохранена') + ': ' + backupFailure('io-error');
        } finally {
            setBackupBusy(false);
        }
    });
    document.getElementById('backupRestore').addEventListener('click', async () => {
        setBackupBusy(true);
        backupPreview.hidden = true;
        backupToken = null;
        backupStatus.textContent = tr('Проверяю файл…');
        try {
            const outcome = await ipcRenderer.invoke('backup-pick');
            if (!outcome) {
                backupStatus.textContent = '';
                return;
            }
            if (!outcome.ok) {
                backupStatus.textContent = tr(FILE_REASONS.has(outcome.reason) ? 'Файл не подходит' : 'Не получилось') + ': ' + backupFailure(outcome.reason);
                return;
            }
            // Ничего не записано: сначала человек видит, что в копии, и подтверждает
            backupToken = outcome.token;
            renderBackupSummary(outcome);
            backupStatus.textContent = '';
            backupPreview.hidden = false;
        } catch (error) {
            console.error('Резервная копия не проверена:', error);
            backupStatus.textContent = tr('Не получилось') + ': ' + backupFailure('io-error');
        } finally {
            setBackupBusy(false);
            if (!backupPreview.hidden) document.getElementById('backupConfirm').focus();
        }
    });
    document.getElementById('backupCancel').addEventListener('click', () => {
        backupToken = null;
        backupPreview.hidden = true;
        document.getElementById('backupRestore').focus();
    });
    document.getElementById('backupConfirm').addEventListener('click', async () => {
        if (!backupToken) return;
        const token = backupToken;
        backupToken = null;
        setBackupBusy(true);
        backupPreview.hidden = true;
        backupStatus.textContent = tr('Восстанавливаю…');
        try {
            const outcome = await ipcRenderer.invoke('backup-restore', token);
            if (!outcome.ok) {
                backupStatus.textContent = tr('Не восстановлено, данные остались как были') + ': ' + backupFailure(outcome.reason);
                return;
            }
            // Восстановленные настройки видны после перечитывания панели: итог переживает перезагрузку F1
            try {
                window.sessionStorage.setItem('backupDone', JSON.stringify({ plays: outcome.plays, mixes: outcome.mixes, editions: outcome.editions, reload: outcome.reload === true }));
            } catch (error) {
                console.warn('Итог восстановления не сохранён до перезагрузки панели:', error);
            }
            window.location.reload();
        } catch (error) {
            console.error('Резервная копия не восстановлена:', error);
            backupStatus.textContent = tr('Не восстановлено, данные остались как были') + ': ' + backupFailure('io-error');
        } finally {
            setBackupBusy(false);
        }
    });
    document.getElementById('backupFolder').addEventListener('click', async () => {
        try {
            const state = await ipcRenderer.invoke('backup-folder');
            renderBackupState(state);
            backupStatus.textContent = state?.rejected ? backupFailure(state.rejected) : '';
        } catch (error) {
            console.error('Папка автокопии не выбрана:', error);
        }
    });
    document.getElementById('backupAuto').addEventListener('change', async (event) => {
        const toggle = event.currentTarget;
        try {
            renderBackupState(await ipcRenderer.invoke('backup-auto', toggle.checked));
        } catch (error) {
            console.error('Автокопия не переключена:', error);
            toggle.checked = !toggle.checked;
        }
    });
    // Сайт поменялся: страница не нашла плеер, API или модель трека, либо не встал перевод; null, когда всё на месте
    let lastSiteState = null;
    function renderSiteState(state) {
        lastSiteState = state && typeof state === 'object' ? state : null;
        const status = document.getElementById('siteStatus');
        status.hidden = !lastSiteState;
        if (!lastSiteState) { status.textContent = ''; return; }
        const modules = lastSiteState.player && lastSiteState.api && lastSiteState.sound;
        status.textContent = tr(modules
            ? 'Сайт SoundCloud изменился, и перевод на русский не встал.'
            : 'Сайт SoundCloud изменился, и клиент не нашёл его плеер. История, волна и радар временно не работают, музыка играет как обычно.');
    }
    ipcRenderer.on('site-state-changed', (_, state) => renderSiteState(state));
    renderSiteState(initial.siteState);
    ipcRenderer.on('backup-state-changed', (_, state) => renderBackupState(state));
    loadBackupState();
    let backupDone = null;
    try {
        backupDone = JSON.parse(window.sessionStorage.getItem('backupDone') || 'null');
        window.sessionStorage.removeItem('backupDone');
    } catch (error) {
        console.warn('Итог восстановления не прочитан:', error);
    }
    if (backupDone && typeof backupDone === 'object') {
        openSection('backup');
        backupStatus.textContent = tr('Восстановлено') + ': ' + tr('прослушиваний') + ' ' + backupNumber(backupDone.plays) + ', ' + tr('сохранённых очередей') + ' ' + backupNumber(backupDone.mixes) + ', ' +
            tr('выпусков радара') + ' ' + backupNumber(backupDone.editions);
        if (backupDone.reload === true) showNetworkNotice();
    }

    document.getElementById('proxyEnabled')?.addEventListener('change', (e) => {
        const isEnabled = e.target.checked;
        document.getElementById('proxyFields').style.display = isEnabled ? 'block' : 'none';
        ipcRenderer.send('setting-changed', { key: 'proxyEnabled', value: isEnabled });
        showNetworkNotice();
    });

    document.getElementById('proxyHost')?.addEventListener('change', (e) => {
        ipcRenderer.send('setting-changed', { key: 'proxyHost', value: e.target.value });
        showNetworkNotice();
    });

    for (const key of ['proxyUsername', 'proxyPassword'])
        document.getElementById(key).addEventListener('change', (event) => {
            ipcRenderer.send('setting-changed', { key, value: event.target.value });
            if (key === 'proxyPassword') event.target.value = '';
            showNetworkNotice();
        });
    document.getElementById('proxyPort')?.addEventListener('change', (e) => {
        ipcRenderer.send('setting-changed', { key: 'proxyPort', value: e.target.value });
        showNetworkNotice();
    });

    document.getElementById('webhookEnabled')?.addEventListener('change', (e) => {
        const isEnabled = e.target.checked;
        document.getElementById('webhookFields').style.display = isEnabled ? 'block' : 'none';
        document.getElementById('webhookFields2').style.display = isEnabled ? 'block' : 'none';
        ipcRenderer.send('setting-changed', { key: 'webhookEnabled', value: isEnabled });
    });

    document.getElementById('webhookUrl')?.addEventListener('change', (e) => {
        ipcRenderer.send('setting-changed', { key: 'webhookUrl', value: e.target.value });
    });

    document.getElementById('jamServer')?.addEventListener('change', (e) => {
        ipcRenderer.send('setting-changed', { key: 'jamServer', value: e.target.value.trim() });
    });

    document.getElementById('webhookTriggerPercentage')?.addEventListener('input', (e) => {
        let value = parseInt(e.target.value);
        if (value < 0) value = 0;
        if (value > 100) value = 100;
        if (isNaN(value)) value = 50;

        e.target.value = value;
        ipcRenderer.send('setting-changed', { key: 'webhookTriggerPercentage', value: value });
    });

    document.getElementById('webhookExampleToggle')?.addEventListener('click', (e) => {
        const toggle = e.currentTarget;
        const content = document.getElementById('webhookExampleContent');
        const expand = content.style.display !== 'block';
        content.style.display = expand ? 'block' : 'none';
        toggle.setAttribute('aria-expanded', String(expand));
    });

    document.getElementById('minimizeToTray')?.addEventListener('change', (e) => {
        ipcRenderer.send('setting-changed', { key: 'minimizeToTray', value: e.target.checked });
    });


    document.getElementById('trackParserEnabled')?.addEventListener('change', (e) => {
        ipcRenderer.send('setting-changed', { key: 'trackParserEnabled', value: e.target.checked });
    });

    document.getElementById('displayGithubLink')?.addEventListener('change', (e) => {
        ipcRenderer.send('setting-changed', { key: 'displayGithubLink', value: e.target.checked });
        updatePreview(lastPreview);
    });

    document.getElementById('displaySCSmallIcon')?.addEventListener('change', (e) => {
        ipcRenderer.send('setting-changed', { key: 'displaySCSmallIcon', value: e.target.checked });
        updatePreview(lastPreview);
    });

    document.getElementById('adBlocker')?.addEventListener('change', (e) => {
        ipcRenderer.send('setting-changed', { key: 'adBlocker', value: e.target.checked });
        showNetworkNotice();
    });

    document.getElementById('discordRichPresence')?.addEventListener('change', (e) => {
        document.getElementById('discordDetails').style.display = e.target.checked ? 'block' : 'none';
        ipcRenderer.send('setting-changed', { key: 'discordRichPresence', value: e.target.checked });
    });

    document.getElementById('displayButtons')?.addEventListener('change', (e) => {
        ipcRenderer.send('setting-changed', { key: 'displayButtons', value: e.target.checked });
        updatePreview(lastPreview);
    });

    document.getElementById('useArtistInStatusLineToggle')?.addEventListener('change', (e) => {
        const useState = e.target.checked;
        ipcRenderer.send('setting-changed', { key: 'statusDisplayType', value: useState ? 1 : 0 });
    });

    // Инкогнито: переключается и отсюда, и из трея, и по Ctrl+Shift+N
    const incognito = document.getElementById('discordIncognito');
    incognito?.addEventListener('change', (e) => {
        ipcRenderer.send('setting-changed', { key: 'discordIncognito', value: e.target.checked });
    });
    ipcRenderer.on('discord-incognito-changed', (_, value) => {
        if (incognito) incognito.checked = value === true;
    });

    // Строки карточки и стоп-листы: сохраняются на ходу, предпросмотр собирает main
    const TEMPLATE_DEFAULTS = { discordLine1: '{track}', discordLine2: '{artist}', discordCoverText: '' };
    const textSettings = ['discordLine1', 'discordLine2', 'discordCoverText', 'discordHiddenArtists', 'discordHiddenGenres'];
    const textTimers = new Map();
    const saveText = (field) => {
        clearTimeout(textTimers.get(field.id));
        textTimers.set(field.id, setTimeout(() => {
            textTimers.delete(field.id);
            ipcRenderer.send('setting-changed', { key: field.id, value: field.value });
        }, 250));
    };
    for (const key of textSettings) {
        const field = document.getElementById(key);
        if (!field) continue;
        const value = initial[key];
        field.value = typeof value === 'string' ? value : TEMPLATE_DEFAULTS[key] ?? '';
        field.addEventListener('input', () => saveText(field));
    }
    // Метка вставляется в последнее поле строки, где стоял курсор
    let templateField = document.getElementById('discordLine1');
    for (const key of Object.keys(TEMPLATE_DEFAULTS)) document.getElementById(key)?.addEventListener('focus', (e) => (templateField = e.target));
    document.getElementById('discordTokens')?.addEventListener('mousedown', (event) => {
        // Фокус остаётся в поле, иначе курсор потеряет место вставки
        if (event.target.closest('[data-token]')) event.preventDefault();
    });
    document.getElementById('discordTokens')?.addEventListener('click', (event) => {
        const token = event.target.closest('[data-token]')?.dataset.token;
        if (!token || !templateField) return;
        const start = templateField.selectionStart ?? templateField.value.length;
        const end = templateField.selectionEnd ?? start;
        const next = templateField.value.slice(0, start) + token + templateField.value.slice(end);
        if (next.length > templateField.maxLength) return;
        templateField.value = next;
        templateField.focus();
        templateField.setSelectionRange(start + token.length, start + token.length);
        saveText(templateField);
    });
    document.getElementById('discordTemplateReset')?.addEventListener('click', () => {
        for (const [key, value] of Object.entries(TEMPLATE_DEFAULTS)) {
            const field = document.getElementById(key);
            if (!field || field.value === value) continue;
            field.value = value;
            saveText(field);
        }
    });

    // rich presence preview logic

    let progressInterval = null;
    // Последний трек нужен, чтобы перерисовать предпросмотр при смене опций
    let lastPreview = null;

    function parseTimeToMs(time) {
        if (!time) return 0;
        const isNegative = time.trim().startsWith('-');
        const raw = isNegative ? time.trim().slice(1) : time.trim();
        const parts = raw.split(':').map((p) => Number(p));
        let seconds = 0;
        for (const part of parts) {
            seconds = seconds * 60 + (isNaN(part) ? 0 : part);
        }
        const ms = seconds * 1000;
        return isNegative ? -ms : ms;
    }

    function formatTime(ms) {
        const totalSeconds = Math.floor(ms / 1000);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }

    function safeText(value, fallback) {
        return typeof value === 'string' && value.trim() ? value : fallback;
    }

    function safeRemoteUrl(value) {
        if (typeof value !== 'string' || !value.trim()) return '';
        try {
            const parsed = new URL(value);
            return parsed.protocol === 'https:' ? parsed.href : '';
        } catch {
            return '';
        }
    }

    function createTextElement(className, text) {
        const el = document.createElement('div');
        el.className = className;
        el.textContent = text;
        return el;
    }

    function appendSmallBadge(imageWrap, options) {
        if (options.displaySCSmallIcon || options.displayGithubLink) {
            const smallIcon = document.createElement('div');
            smallIcon.className = 'small-icon-preview';
            const icon = document.createElement('img');
            icon.src = options.displayGithubLink
                ? 'https://github.githubassets.com/images/modules/logos_page/GitHub-Mark.png'
                : SOUNDCLOUD_BADGE;
            icon.alt = options.displayGithubLink ? 'GitHub' : 'SoundCloud';
            if (options.displayGithubLink) {
                smallIcon.title = tr('SoundCloud на GitHub');
                smallIcon.style.cursor = 'pointer';
                smallIcon.setAttribute('role', 'link');
                smallIcon.tabIndex = 0;
                const openRepository = () => shell.openExternal('https://github.com/excommunication/soundcloud-2');
                smallIcon.addEventListener('click', openRepository);
                smallIcon.addEventListener('keydown', event => { if (event.key === 'Enter') openRepository(); });
            }
            icon.style.width = '16px';
            icon.style.height = '16px';
            icon.style.borderRadius = '50%';
            smallIcon.appendChild(icon);
            imageWrap.appendChild(smallIcon);
        }

    }

    // Карточку собирает main (шаблоны, стоп-листы, запасная обложка), здесь она только рисуется
    function createPlayingPreview(trackInfo, card, options) {
        const fragment = document.createDocumentFragment();
        fragment.appendChild(createTextElement('activity-header-preview', tr('Слушает SoundCloud')));

        const row = document.createElement('div');
        row.style.display = 'flex';
        row.style.alignItems = 'flex-start';
        row.style.gap = '12px';

        const imageWrap = document.createElement('div');
        imageWrap.className = 'activity-image-preview';
        // Ключ ассета приложения Discord вместо адреса: логотип SoundCloud
        const artworkUrl = card.image === 'soundcloud-logo' ? SOUNDCLOUD_BADGE : safeRemoteUrl(card.image);
        if (artworkUrl) {
            const img = document.createElement('img');
            img.src = artworkUrl;
            img.alt = tr('Обложка трека');
            img.addEventListener('error', () => {
                img.style.display = 'none';
            });
            imageWrap.appendChild(img);
        }
        if (card.largeText) imageWrap.title = card.largeText;

        appendSmallBadge(imageWrap, options);

        const details = document.createElement('div');
        details.className = 'activity-details-preview';
        if (card.details) details.appendChild(createTextElement('activity-name-preview', card.details));
        if (card.state) details.appendChild(createTextElement('activity-details-text-preview', card.state));

        const progressContainer = document.createElement('div');
        progressContainer.className = 'progress-bar-container-preview';
        const progressBar = document.createElement('div');
        progressBar.className = 'progress-bar-preview';
        const progressFill = document.createElement('div');
        progressFill.className = 'progress-bar-fill-preview';
        progressFill.id = 'progressFillPreview';
        progressBar.appendChild(progressFill);
        progressContainer.appendChild(progressBar);

        const timeDisplay = document.createElement('div');
        timeDisplay.className = 'time-display-preview';
        const currentTime = document.createElement('span');
        currentTime.id = 'currentTimePreview';
        currentTime.textContent = safeText(trackInfo.elapsed, '0:00');
        const totalTime = document.createElement('span');
        totalTime.id = 'totalTimePreview';
        totalTime.textContent = safeText(trackInfo.duration, '0:00');
        timeDisplay.appendChild(currentTime);
        timeDisplay.appendChild(totalTime);
        progressContainer.appendChild(timeDisplay);
        details.appendChild(progressContainer);

        const trackUrl = safeRemoteUrl(trackInfo.url);
        if (options.displayButtons && trackUrl) {
            const buttons = document.createElement('div');
            buttons.className = 'activity-buttons-preview';
            const button = document.createElement('button');
            button.className = 'activity-button-preview';
            button.textContent = tr('Слушать в SoundCloud');
            button.addEventListener('click', () => shell.openExternal(trackUrl));
            buttons.appendChild(button);
            details.appendChild(buttons);
        }

        row.appendChild(imageWrap);
        row.appendChild(details);
        fragment.appendChild(row);

        const member = document.createElement('div');
        member.className = 'member-line-preview';
        member.textContent = tr('Под ником:') + ' ';
        // В списке участников Discord под ником значок ноты и сама строка, без «Listening to»
        const memberNote = document.createElement('span');
        memberNote.className = 'member-line-note';
        memberNote.setAttribute('aria-hidden', 'true');
        memberNote.textContent = '♫';
        member.appendChild(memberNote);
        const memberText = document.createElement('b');
        memberText.textContent = safeText(card.statusLine, 'SoundCloud');
        member.appendChild(memberText);
        fragment.appendChild(member);
        return fragment;
    }

    // Почему карточки нет, если её прячет сам клиент
    const HIDDEN_TEXT = {
        incognito: 'Инкогнито: Discord не видит, что играет',
        artist: 'Артист в списке скрытых, Discord его не видит',
        genre: 'Жанр в списке скрытых, Discord его не видит',
    };
    function updatePreview(preview) {
        lastPreview = preview;
        const activitySection = document.getElementById('activitySectionPreview');
        const noActivity = document.getElementById('noActivityPreview');
        const existingContent = activitySection?.querySelector('.activity-content-preview');
        if (existingContent) existingContent.remove();

        const trackInfo = preview?.track;
        const card = preview?.card;
        if (!trackInfo || !card) {
            if (noActivity) noActivity.textContent = tr(HIDDEN_TEXT[preview?.hidden] ?? 'Сейчас ничего не играет');
            if (noActivity) noActivity.style.display = 'block';
            clearInterval(progressInterval);
            return;
        }
        if (noActivity) noActivity.style.display = 'none';

        const activityContent = document.createElement('div');
        activityContent.className = 'activity-content-preview';
        // Название трека это данные. «Слушать в SoundCloud» и «SoundCloud на GitHub» Discord получает на языке приложения, как здесь
        activityContent.setAttribute('data-no-i18n', '');
        activityContent.appendChild(
            createPlayingPreview(trackInfo, card, {
                displaySCSmallIcon: document.getElementById('displaySCSmallIcon')?.checked || false,
                displayGithubLink: document.getElementById('displayGithubLink')?.checked || false,
                displayButtons: document.getElementById('displayButtons')?.checked || false,
            }),
        );
        startProgressUpdate(trackInfo);
        if (activitySection) activitySection.appendChild(activityContent);
    }

    function startProgressUpdate(trackInfo) {
        clearInterval(progressInterval);

        if (!trackInfo.isPlaying || !trackInfo.elapsed || !trackInfo.duration) return;

        const startTime = Date.now();
        const elapsedMs = parseTimeToMs(trackInfo.elapsed);
        const totalMs = parseTimeToMs(trackInfo.duration);

        function updateProgress() {
            const now = Date.now();
            const currentElapsed = elapsedMs + (now - startTime);
            const progress = Math.min((currentElapsed / totalMs) * 100, 100);

            const progressFill = document.getElementById('progressFillPreview');
            const currentTimeEl = document.getElementById('currentTimePreview');

            if (progressFill) progressFill.style.transform = `scaleX(${progress / 100})`;
            if (currentTimeEl) currentTimeEl.textContent = formatTime(currentElapsed);

            if (progress >= 100) clearInterval(progressInterval);
        }

        updateProgress();
        progressInterval = setInterval(updateProgress, 1000);
    }

    // external event triggers
    ipcRenderer.on('presence-preview-update', (_, preview) => {
        updatePreview(preview);
    });

    // Оформление: эффект, палитра, ползунки и переключатели собираются в один объект appearance. Изменения видны сразу:
    // main ставит новые стили и переливы на страницу за панелью. Ползунки шлют не чаще раза в 90 мс
    const FX_DEFAULTS = {
        effect: 'liquid', palette: 'cover', colors: ['#3a6bff', '#7a3cff', '#00c2ff'], speed: 35, intensity: 60, grain: 22, glass: 55, blur: 22, radius: 14,
        quality: 'balanced', calmOnPause: true, parallax: true, hoverMotion: true, beat: 40, likeSound: true, keepFramesUnfocused: false,
    };
    let appearance = { ...FX_DEFAULTS, ...(initial.appearance || {}) };
    let fxTimer = 0;
    const sendAppearance = (now = false) => {
        clearTimeout(fxTimer);
        const send = () => ipcRenderer.send('setting-changed', { key: 'appearance', value: { ...appearance, colors: [...appearance.colors] } });
        if (now) send();
        else fxTimer = setTimeout(send, 90);
    };
    function paintAppearance() {
        for (const card of document.querySelectorAll('#fxEffects .fx-card')) {
            const on = card.dataset.effect === appearance.effect;
            card.setAttribute('aria-checked', String(on));
            card.tabIndex = on ? 0 : -1;
        }
        for (const chip of document.querySelectorAll('#fxPalettes .pal')) {
            const on = chip.dataset.palette === appearance.palette;
            chip.setAttribute('aria-checked', String(on));
            chip.tabIndex = on ? 0 : -1;
        }
        document.getElementById('palCustomRow').hidden = appearance.palette !== 'custom';
        const dot = document.getElementById('palCustomDot');
        appearance.colors.forEach((color, i) => {
            dot.style.setProperty('--' + 'abc'[i], color);
            const input = document.getElementById('fxColor' + (i + 1));
            if (input) input.value = color;
        });
        for (const input of document.querySelectorAll('[data-fx]')) {
            const key = input.dataset.fx;
            if (input.type === 'checkbox') input.checked = appearance[key] === true;
            else input.value = String(appearance[key]);
            if (input.type === 'range') {
                input.style.setProperty('--fill', ((Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min))) * 100 + '%');
                const out = document.querySelector('output[data-out="' + key + '"]');
                if (out) out.textContent = key === 'blur' || key === 'radius' ? input.value + ' px' : input.value + '%';
            }
        }
    }
    document.getElementById('fxEffects').addEventListener('click', (event) => {
        const card = event.target.closest('.fx-card');
        if (!card) return;
        appearance.effect = card.dataset.effect;
        paintAppearance();
        sendAppearance(true);
    });
    document.getElementById('fxPalettes').addEventListener('click', (event) => {
        const chip = event.target.closest('.pal');
        if (!chip) return;
        appearance.palette = chip.dataset.palette;
        paintAppearance();
        sendAppearance(true);
    });
    // Стрелки в группах эффектов и палитр, как у радиокнопок
    for (const group of ['fxEffects', 'fxPalettes', 'uiModeCards', 'uiSceneCards'].map((id) => document.getElementById(id))) {
        group.addEventListener('keydown', (event) => {
            if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
            const items = [...group.querySelectorAll('[role="radio"]')];
            const at = items.indexOf(document.activeElement);
            if (at < 0) return;
            event.preventDefault();
            const next = items[(at + (event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? items.length - 1 : 1)) % items.length];
            next.focus();
            next.click();
        });
    }
    for (const [index, id] of ['fxColor1', 'fxColor2', 'fxColor3'].entries()) {
        document.getElementById(id).addEventListener('input', (event) => {
            const colors = [...appearance.colors];
            colors[index] = event.target.value.toLowerCase();
            appearance.colors = colors;
            paintAppearance();
            sendAppearance();
        });
    }
    for (const input of document.querySelectorAll('[data-fx]')) {
        const key = input.dataset.fx;
        input.addEventListener(input.type === 'range' ? 'input' : 'change', () => {
            appearance[key] = input.type === 'checkbox' ? input.checked : input.type === 'range' ? Number(input.value) : input.value;
            paintAppearance();
            sendAppearance(input.type !== 'range');
        });
    }
    document.getElementById('fxReset').addEventListener('click', () => {
        // Звук лайка и кадры без фокуса живут на других вкладках: «Сбросить» у фона их не трогает
        const { likeSound, keepFramesUnfocused } = appearance;
        appearance = { ...FX_DEFAULTS, colors: [...FX_DEFAULTS.colors], likeSound, keepFramesUnfocused };
        paintAppearance();
        sendAppearance(true);
    });
    paintAppearance();
    // Ползунок бита у кнопки эффектов в плеере тоже меняет оформление, пока панель открыта
    ipcRenderer.on('appearance-beat-changed', (_, value) => {
        if (typeof value !== 'number') return;
        appearance.beat = value;
        paintAppearance();
    });

    // Модель для «Волны по описанию»: ключ в поле не показывается, только подсказка о последних знаках
    const aiProvider = document.getElementById('aiProvider');
    const aiFields = document.getElementById('aiFields');
    const aiKey = document.getElementById('aiKey');
    const aiModel = document.getElementById('aiModel');
    const aiBaseUrl = document.getElementById('aiBaseUrl');
    const aiStatus = document.getElementById('aiStatus');
    let aiView = null;
    function paintAi() {
        const provider = aiProvider.value;
        aiFields.hidden = provider === 'off';
        const defaults = aiView?.defaults?.[provider] ?? { baseUrl: '', model: '' };
        aiModel.placeholder = defaults.model || tr('Название модели');
        aiBaseUrl.placeholder = defaults.baseUrl || 'https://…/v1';
        aiKey.closest('.row').hidden = provider === 'ollama';
        aiKey.placeholder = aiView?.hasKey ? tr('Ключ сохранён') + ' ' + aiView.keyHint : tr('Вставь ключ API');
    }
    async function loadAi() {
        try {
            aiView = await ipcRenderer.invoke('ai-config:get');
            aiProvider.value = aiView.provider;
            aiModel.value = aiView.model;
            aiBaseUrl.value = aiView.baseUrl;
            aiKey.value = '';
            aiStatus.textContent = aiView.encrypted ? '' : tr('Системное хранилище ключей недоступно: ключ хранится открыто');
            paintAi();
        } catch (error) {
            console.warn('Настройки модели не прочитаны', error);
        }
    }
    async function saveAi() {
        const change = { provider: aiProvider.value, model: aiModel.value, baseUrl: aiBaseUrl.value };
        if (aiKey.value.trim()) change.key = aiKey.value.trim();
        const ok = await ipcRenderer.invoke('ai-config:set', change).catch(() => false);
        aiStatus.textContent = ok ? tr('Сохранено') : tr('Проверь адрес: нужен https:// или http://');
        if (ok) await loadAi().then(() => (aiStatus.textContent = tr('Сохранено')));
        return ok;
    }
    aiProvider.addEventListener('change', () => {
        paintAi();
        // Без модели сохраняется сразу; у остальных сначала ключ
        if (aiProvider.value === 'off' || aiProvider.value === 'ollama') void saveAi();
    });
    document.getElementById('aiSave').addEventListener('click', () => void saveAi());
    document.getElementById('aiTest').addEventListener('click', async () => {
        if (!(await saveAi())) return;
        aiStatus.textContent = tr('Спрашиваю модель…');
        const result = await ipcRenderer.invoke('ai-config:test').catch((error) => ({ ok: false, error: String(error) }));
        aiStatus.textContent = result.ok
            ? tr('Работает') + ': «' + result.title + '»' + (result.tracks?.length ? ', ' + result.tracks.join(', ') : '')
            : tr('Ошибка') + ': ' + result.error;
    });
    void loadAi();

    // Шапка и трей открывают панель сразу на нужном разделе; скрытый в Default фон открывается как «Вид»
    ipcRenderer.on('settings-section', (_event, section) => openSection(section));
    updatePreview(await ipcRenderer.invoke('get-current-track'));
    window.settingsAPI.send('settings-ready');
}
initializeSettings().catch((error) => {
    console.error('Settings initialization failed:', error);
    // Язык панели applyLanguage ставит в lang, до него остаётся русский из разметки
    document.body.textContent = document.documentElement.lang === 'en'
        ? 'Settings failed to load. Close the panel and open it again.'
        : 'Не удалось загрузить настройки. Закрой панель и открой её заново.';
    document.body.style.opacity = '1';
});
