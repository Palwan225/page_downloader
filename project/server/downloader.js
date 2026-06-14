// downloader.js — модуль параллельной загрузки веб-страниц
'use strict';

// ─── Константы ────────────────────────────────────────────────────────────────
const DEFAULT_RETRIES = 3;       // количество попыток (включая первую)
const REQUEST_TIMEOUT = 10_000;  // таймаут одного запроса, мс
const RETRY_DELAY_MS  = 1_000;   // пауза перед повторной попыткой, мс

// ─── Вспомогательная функция: пауза между попытками ──────────────────────────
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ─── Вспомогательная функция: формирование объекта ошибки ────────────────────
function makeError(url, message) {
  return { url, html: null, error: message };
}

// ─── Основная функция: загрузка одного URL с повторными попытками ─────────────
/**
 * Загружает содержимое веб-страницы по указанному URL.
 * При сетевой ошибке или неуспешном HTTP-ответе повторяет попытку.
 *
 * @param {string} url       - адрес загружаемой страницы
 * @param {number} retries   - количество оставшихся попыток
 * @param {number} attempt   - номер текущей попытки (для логирования)
 * @returns {Promise<{url: string, html: string|null, error: string|null}>}
 */
async function downloadWithRetry(url, retries = DEFAULT_RETRIES, attempt = 1) {
  console.log(`[downloader] Попытка ${attempt} из ${DEFAULT_RETRIES}: ${url}`);

  try {
    // Создаём контроллер для принудительного прерывания по таймауту
    const controller = new AbortController();
    const timer      = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

    let response;
    try {
      // Используем встроенный fetch (Node.js 18+)
      response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; PageDownloader/1.0)',
        },
      });
    } finally {
      clearTimeout(timer); // всегда очищаем таймер, даже при ошибке
    }

    // Проверяем успешность HTTP-ответа
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText}`);
    }

    // Читаем тело ответа как текст (HTML)
    const html = await response.text();

    console.log(`[downloader] Успешно загружено: ${url} (${html.length} байт)`);
    return { url, html, error: null };

  } catch (err) {
    const reason = err.name === 'AbortError'
      ? 'Таймаут соединения'
      : err.message;

    console.warn(`[downloader] Ошибка (попытка ${attempt}/${DEFAULT_RETRIES}): ${url} — ${reason}`);

    if (retries > 1) {
      // Пауза перед следующей попыткой
      await delay(RETRY_DELAY_MS);
      return downloadWithRetry(url, retries - 1, attempt + 1);
    }

    // Все попытки исчерпаны
    console.error(`[downloader] Все ${DEFAULT_RETRIES} попытки исчерпаны: ${url}`);
    return makeError(url, reason);
  }
}

// ─── Публичная функция: параллельная загрузка массива URL ────────────────────
/**
 * Параллельно загружает все переданные URL-адреса.
 * Возвращает массив результатов в том же порядке, что и входной массив.
 *
 * @param {string[]} urls - массив URL-адресов
 * @returns {Promise<Array<{url, html, error}>>}
 */
async function downloadAll(urls) {
  // Нормализация: убираем пробелы, фильтруем пустые строки
  const cleanUrls = urls
    .map(u => u.trim())
    .filter(u => u.length > 0);

  console.log(`[downloader] Начало загрузки ${cleanUrls.length} URL(ов) параллельно`);

  // Запускаем все загрузки одновременно
  const tasks   = cleanUrls.map(url => downloadWithRetry(url));
  const results = await Promise.all(tasks);

  const success = results.filter(r => !r.error).length;
  console.log(`[downloader] Завершено: ${success}/${results.length} успешно`);

  return results;
}

// ─── Экспорт публичного интерфейса ───────────────────────────────────────────
module.exports = { downloadAll };
