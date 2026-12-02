// Верхняя полоса сайта (логотип, поиск, Go+, загрузка, колокольчик, меню профиля) заменена шапкой и левой панелью клиента.
// Узел остаётся в разметке скрытым: из него читаются ник, ссылка профиля и значок непрочитанного. Сайт отступает от неё сверху
// (.l-container.l-content), поэтому отступ тоже снимается, иначе под шапкой клиента остаётся пустая полоса
export const SITE_HEADER_SELECTOR = '.header';

export const HIDE_SITE_HEADER_CSS = [
    SITE_HEADER_SELECTOR + '{display:none!important}',
    'html{--header-height:0px!important}',
    // Отступ под шапкой у сайта один: .l-container.l-content{padding-top:46px} (app.css, проверено на живой странице)
    'html body .l-container.l-content{padding-top:0!important}',
].join('');
