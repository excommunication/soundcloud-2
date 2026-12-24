<div align="center">

<img src="assets/icons/soundcloud.png" width="72" alt="">

<h1>SoundCloud 2</h1>

<p>SoundCloud в своём окне для Windows. С живой пластинкой и без лишнего.</p>

<h3><a href="https://github.com/excommunication/soundcloud-2/releases/latest/download/SoundCloud-2-Setup.exe">Скачать</a></h3>

<sub>Windows 10 и 11 · бесплатно · обновляется сам</sub>

<br>

<img src="assets/readme/deluxe.webp" width="100%" alt="Вид Deluxe: обложка с выезжающей пластинкой, волна трека и плеер">

<img src="assets/readme/vinyl.webp" width="49%" alt="Режим покоя: большая пластинка на весь экран"> <img src="assets/readme/crate.webp" width="49%" alt="Ящик с пластинками: лайки листаются конвертами">

<img src="assets/readme/default.webp" width="49%" alt="Вид Default: обычный SoundCloud на чёрном"> <img src="assets/readme/island.webp" width="49%" alt="Остров: маленькая плашка с треком и раскрытая с управлением">

</div>

## Что внутри

- **Default** — обычный SoundCloud на чёрном. **Deluxe** — сцена с пластинкой, которую можно крутить рукой.
- **Моя волна** — бесконечная музыка по твоим лайкам.
- **Остров** — трек и управление поверх всех окон.
- **Ящик** — лайки, которые листаешь как пластинки в магазине.
- **Ещё** — текст песен, запись роликов, джем с друзьями, история и итоги, статус в Discord, блокировка рекламы.

<kbd>Ctrl</kbd> <kbd>K</kbd> поиск и команды · <kbd>F1</kbd> настройки

## Если что-то не так

- **Windows не даёт запустить установщик.** «Подробнее» → «Выполнить в любом случае»: у сборки нет платного сертификата.
- **Не входит через Google.** Нажми <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>L</kbd>, клиент проведёт через вход в обычном браузере.
- **Другое.** Напиши в [Issues](https://github.com/excommunication/soundcloud-2/issues).

История и статистика хранятся только на твоём компьютере.

## Сборка

Node.js 24 и pnpm.

```bash
pnpm i
pnpm dev
```

<sub>[MIT](LICENSE). Основан на [soundcloud-desktop](https://github.com/zxczxczxczxczxczxc1111/soundcloud-desktop) и [soundcloud-rpc](https://github.com/richardhbtz/soundcloud-rpc). Не связан с компанией SoundCloud.</sub>
