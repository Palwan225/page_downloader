// app.js — клиентская логика приложения
'use strict';

// ─── Ссылки на DOM-элементы ───────────────────────────────────────────────────
const urlInput        = document.getElementById('urlInput');
const downloadBtn     = document.getElementById('downloadBtn');
const clearBtn        = document.getElementById('clearBtn');
const validationMsg   = document.getElementById('validationMsg');
const progressPanel   = document.getElementById('progressPanel');
const progressFill    = document.getElementById('progressFill');
const progressText    = document.getElementById('progressText');
const progressPct     = document.getElementById('progressPct');
const resultsPanel    = document.getElementById('resultsPanel');
const resultsList     = document.getElementById('resultsList');
const successCount    = document.getElementById('successCount');
const errorCount      = document.getElementById('errorCount');
const totalCount      = document.getElementById('totalCount');

// ─── Вспомогательные функции ─────────────────────────────────────────────────

function showValidation(msg) {
  validationMsg.textContent = msg;
  validationMsg.hidden = false;
}

function hideValidation() {
  validationMsg.hidden = true;
}

function setProgress(pct, statusText) {
  progressFill.style.width = pct + '%';
  progressPct.textContent  = pct + '%';
  progressText.textContent = statusText;
}

function setLoading(isLoading) {
  downloadBtn.disabled = isLoading;
  urlInput.disabled    = isLoading;

  if (isLoading) {
    downloadBtn.classList.add('btn--loading');
    progressPanel.hidden = false;
    setProgress(5, 'Инициализация...');
  } else {
    downloadBtn.classList.remove('btn--loading');
  }
}

// Строит один элемент списка результатов
function buildResultItem(result, index) {
  const li   = document.createElement('li');
  const isOk = !result.error;
  li.className = `result-item result-item--${isOk ? 'success' : 'error'}`;
  li.style.animationDelay = `${index * 60}ms`;

  // Иконка
  const icon = document.createElement('div');
  icon.className   = 'result-item__icon';
  icon.textContent = isOk ? '✓' : '✗';

  // Тело
  const body    = document.createElement('div');
  body.className = 'result-item__body';

  const urlDiv = document.createElement('div');
  urlDiv.className   = 'result-item__url';
  urlDiv.textContent = result.url;

  const meta = document.createElement('div');
  meta.className   = 'result-item__meta';
  meta.textContent = isOk
    ? `→ сохранено: ${result.file}`
    : `→ ошибка: ${result.error}`;

  body.appendChild(urlDiv);
  body.appendChild(meta);

  li.appendChild(icon);
  li.appendChild(body);
  return li;
}

function renderStats(results) {
  const ok  = results.filter(r => !r.error).length;
  const err = results.length - ok;
  successCount.textContent = ok;
  errorCount.textContent   = err;
  totalCount.textContent   = results.length;
}

// ─── Основная функция обработчика ────────────────────────────────────────────
async function handleDownload() {
  hideValidation();

  // 1. Сбор и валидация URL
  const raw = urlInput.value.trim();
  if (!raw) {
    showValidation('Введите хотя бы один URL-адрес.');
    urlInput.focus();
    return;
  }

  const urls = raw
    .split('\n')
    .map(u => u.trim())
    .filter(u => u.length > 0);

  // Проверка формата каждого URL
  const invalid = urls.filter(u => {
    try { new URL(u); return false; }
    catch { return true; }
  });

  if (invalid.length > 0) {
    showValidation(`Некорректный формат URL: ${invalid[0]}`);
    return;
  }

  // 2. Переход в режим загрузки
  setLoading(true);
  resultsPanel.hidden   = true;
  resultsList.innerHTML = '';

  try {
    // 3. Отправка запроса на сервер
    setProgress(20, `Загружаем ${urls.length} страниц(у) параллельно...`);

    const response = await fetch('/download', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ urls }),
    });

    setProgress(75, 'Получаем результаты...');

    if (!response.ok) {
      throw new Error(`Ошибка сервера: ${response.status}`);
    }

    const data = await response.json();

    // 4. Отображение результатов
    setProgress(100, 'Готово!');

    setTimeout(() => {
      progressPanel.hidden = true;

      renderStats(data.results);
      data.results.forEach((result, i) => {
        resultsList.appendChild(buildResultItem(result, i));
      });

      resultsPanel.hidden = false;
    }, 500);

  } catch (err) {
    setProgress(0, '');
    progressPanel.hidden = true;
    showValidation(`Ошибка соединения с сервером: ${err.message}`);
  } finally {
    setLoading(false);
  }
}

// ─── Обработчики событий ─────────────────────────────────────────────────────
downloadBtn.addEventListener('click', handleDownload);

clearBtn.addEventListener('click', () => {
  urlInput.value        = '';
  resultsList.innerHTML = '';
  resultsPanel.hidden   = true;
  progressPanel.hidden  = true;
  hideValidation();
  urlInput.focus();
});

// Ctrl+Enter / Cmd+Enter для запуска
urlInput.addEventListener('keydown', e => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    handleDownload();
  }
});
