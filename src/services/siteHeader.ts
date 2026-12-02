// Верхняя полоса сайта (логотип, поиск, Go+, загрузка, колокольчик, меню профиля) заменена шапкой и левой панелью клиента.
// Узел остаётся в разметке скрытым: из него читаются ник, ссылка профиля и значок непрочитанного. Сайт отступает от неё сверху
// (body и #content), поэтому отступ тоже снимается, иначе под шапкой клиента остаётся пустая полоса
export const SITE_HEADER_SELECTOR = '.header';

export const HIDE_SITE_HEADER_CSS = [
    SITE_HEADER_SELECTOR + '{display:none!important}',
    'html{--header-height:0px!important}',
    'html body,html body #content{padding-top:0!important}',
].join('');
