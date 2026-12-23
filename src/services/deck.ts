// Мост страницы для пластинки, строки Ctrl+K и ящика с пластинками: только данные и действия плеера, без вида.
// Ставит его волна (wave.ts) как window.__scDeck и убирает вместе с собой, поэтому брать его надо в момент действия
export interface DeckTrack {
    id: number;
    title: string;
    artist: string;
    /** Ссылка на трек, https://soundcloud.com/… */
    url: string;
    /** Обложка 500×500 или '' */
    art: string;
}

export interface DeckNow extends DeckTrack {
    positionMs: number;
    durationMs: number;
    playing: boolean;
    liked: boolean;
}

export interface DeckBridge {
    /** Играющий трек; null, пока плеер пуст */
    now(): DeckNow | null;
    seek(ms: number): void;
    setPlaying(on: boolean): void;
    /** Скорость вместе с высотой тона, как у пластинки: 1 это как записано. Без числа только отвечает */
    speed(rate?: number): number;
    /** Приглушить музыку, пока под рукой звучит пластинка: 0 тишина, 1 как было. Песня при этом идёт дальше */
    duck(level: number): void;
    /** Что заиграет следом; null, если очередь кончилась или трек на повторе */
    next(): { title: string; artist: string } | null;
    /** Цепочка звука сайта для записи отрывка; null, если сайт её ещё не собрал */
    audio(): { context: AudioContext; gain: GainNode } | null;
    /** Текст играющего трека, если волна его уже нашла */
    lyrics(): { plain: string; synced: Array<{ at: number; text: string }> | null } | null;
    /** Окно с полным текстом и окно «Версии» играющего трека */
    openLyrics(): void;
    openVersions(): void;
    /** Сколько раз трек дослушан и когда впервые включён (мс, 0 если не был) */
    plays(id: number): Promise<{ count: number; firstAt: number }>;
    /** Лайки, новые сверху; [] без входа или при сбое */
    likes(limit: number): Promise<DeckTrack[]>;
    search(query: string): Promise<DeckTrack[]>;
    /** Включить трек по ссылке */
    play(url: string): void;
    /** Перейти на страницу сайта без перезагрузки, путь вида /you/likes */
    go(path: string): void;
    /** Действия волны: like, later, more, shake, drop */
    act(action: string): void;
    toast(text: string): void;
}
