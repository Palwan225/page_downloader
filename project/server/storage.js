// storage.js — модуль сохранения HTML-страниц на диск
'use strict';

const fs   = require('fs').promises;  // промис-версия fs (Node.js 10+)
const path = require('path');

// Директория для сохранения файлов
const SAVE_DIR = path.join(__dirname, '..', 'downloads');

// ─── Вспомогательная функция: генерация имени файла из URL ───────────────────
/**
 * Формирует безопасное имя файла на основе URL.
 * Убирает схему (https://), заменяет спецсимволы на '_',
 * добавляет временну́ю метку для уникальности.
 *
 * @param {string} url
 * @returns {string}  имя файла вида "example.com_path_1716800000000.html"
 */
function generateFileName(url) {
  const withoutScheme = url.replace(/^https?:\/\//, '');

  const safe = withoutScheme
    .replace(/[^a-zA-Z0-9а-яёА-ЯЁ._-]/g, '_')
    .slice(0, 80);

  const timestamp = Date.now();
  return `${safe}_${timestamp}.html`;
}

// ─── Публичная функция: сохранение массива результатов ───────────────────────
/**
 * Сохраняет успешно загруженные страницы на диск.
 * Страницы с html === null (ошибки загрузки) пропускаются.
 *
 * @param {Array<{url: string, html: string|null, error: string|null}>} results
 * @returns {Promise<Array<{url: string, file: string}>>}
 */
async function saveAll(results) {
  // Создаём директорию, если не существует
  await fs.mkdir(SAVE_DIR, { recursive: true });

  // Фильтруем: сохраняем только успешные результаты
  const successful = results.filter(r => r.html !== null);

  // Параллельно сохраняем все файлы
  const saved = await Promise.all(
    successful.map(async (result) => {
      const fileName = generateFileName(result.url);
      const filePath = path.join(SAVE_DIR, fileName);

      try {
        await fs.writeFile(filePath, result.html, 'utf8');
        console.log(`[storage] Сохранено: ${fileName}`);
        return { url: result.url, file: fileName };
      } catch (err) {
        console.error(`[storage] Ошибка сохранения ${fileName}: ${err.message}`);
        return { url: result.url, file: null, error: err.message };
      }
    })
  );

  const count = saved.filter(s => s.file).length;
  console.log(`[storage] Итого сохранено файлов: ${count}`);
  return saved;
}

// ─── Экспорт публичного интерфейса ───────────────────────────────────────────
module.exports = { saveAll };
