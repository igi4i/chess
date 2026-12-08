/**
 * Пути к статическим ресурсам.
 *
 * Файлы лежат в public/ и скачиваются скриптом `node scripts/fetch-assets.mjs`.
 * import.meta.env.BASE_URL учитывает размещение в подкаталоге:
 * на GitHub Pages сайт живёт по адресу /chess/, и пути должны это учитывать.
 *
 * Почему картинки локальные, а не с внешних CDN:
 * обложки видео раньше брались с i.ytimg.com. В России YouTube замедлен,
 * и превью часто не загружается — вместо картинки получался чёрный
 * прямоугольник. Свои файлы отдаютcя вместе с сайтом и работают всегда.
 */
export const ASSET_BASE = import.meta.env.BASE_URL

/** Фигура: king-white, pawn-black и т. д. */
export function pieceUrl(name: string): string {
  return `${ASSET_BASE}pieces/${name}.svg`
}

/** Скриншот интерфейса: debuts-main.jpg и т. п. */
export function screenUrl(name: string): string {
  return `${ASSET_BASE}screens/${name}`
}

/** Превью ролика на YouTube — резервный вариант, если своего постера нет. */
export function youtubeThumb(youtubeId: string): string {
  return `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`
}

/** Все скриншоты тренажёра готовыми ссылками. */
export function screenUrls(names: string[]): string[] {
  return names.map(screenUrl)
}
