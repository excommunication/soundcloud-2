/** Шаг перед выходом: пока он не закончен, окна и службы живы */
export interface QuitStage {
    name: string;
    needed(): boolean;
    run(): Promise<unknown>;
}

/**
 * Выход ждёт свои шаги по очереди: страница отдаёт сессию и последнее прослушивание, потом закрывается база. before-quit
 * приходит столько раз, сколько просили выйти («Выйти» нажали дважды, закрылось последнее окно). Раньше второй запрос
 * проходил мимо ожидания и закрывал базу раньше, чем страница успевала в неё записать.
 * Возвращает true, когда ждать больше нечего и выход идёт дальше
 */
export function createQuitSequence(stages: QuitStage[], quit: () => void): (event: { preventDefault(): void }) => boolean {
    let state: 'idle' | 'running' | 'done' = 'idle';
    const run = async (): Promise<void> => {
        for (const stage of stages) {
            try {
                if (stage.needed()) await stage.run();
            } catch (error) {
                console.warn(`Выход: «${stage.name}» не завершено`, error);
            }
        }
        state = 'done';
        quit();
    };
    return (event) => {
        if (state === 'done') return true;
        if (state === 'idle') {
            if (!stages.some((stage) => stage.needed())) {
                state = 'done';
                return true;
            }
            state = 'running';
            void run();
        }
        event.preventDefault();
        return false;
    };
}

/** Сколько ждать запись сессии и всю страницу целиком: зависшая страница не держит выход */
export const PAGE_SAVE_LIMIT = 3500;
export const PAGE_LIMIT = 5000;

/**
 * Скрипт страницы перед выходом. Сессия и последнее прослушивание независимы: раньше ошибка сохранения сессии
 * отменяла и прослушивание. Причина сбоя возвращается рядом с прослушиванием
 */
export function pageFarewellScript(limit = PAGE_SAVE_LIMIT): string {
    return `(async()=>{let failed=null;try{await Promise.race([Promise.resolve(window.__scSaveSession?.()),new Promise((_,no)=>setTimeout(()=>no(new Error('страница не успела')),${limit}))])}catch(error){failed=String(error?.message??error)}return {failed,taken:window.__scWaveTakeSignals?.()??null}})()`;
}
