import { test, expect } from '@playwright/test';

test('private analysis survives reopening and renders prepared text safely', async ({ page }) => {
  const question = { id: 'q1', title: 'Учебный вопрос', type: 'practical', description: '', version: 0 };
  let analysis: Record<string, unknown> | null = null;
  await page.route('**/api/v1/**', async route => {
    const request = route.request(); const path = new URL(request.url()).pathname;
    const json = (body: unknown, status = 200) => route.fulfill({ status, json: body });
    if (path.endsWith('/me')) return json({ username: 'editor' });
    if (path.endsWith('/csrf')) return json({ headerName: 'X-CSRF-TOKEN', token: 'fixture' });
    if (path.endsWith('/analyses')) {
      if (request.method() === 'POST') {
        expect(request.headers()['x-csrf-token']).toBe('fixture');
        const input = request.postDataJSON();
        analysis = { id: 'a1', questionId: 'q1', title: input.title, status: 'draft', source: { id: 's1', type: input.sourceType, text: input.text, preparationNote: input.preparationNote, version: 1, expiresAt: '2027-01-05T12:00:00Z', expired: false } };
        return json(analysis, 201);
      }
      return json({ items: analysis ? [analysis] : [], totalElements: analysis ? 1 : 0, totalPages: analysis ? 1 : 0 });
    }
    if (path.endsWith('/analyses/a1')) return json(analysis);
    if (path.endsWith('/questions')) return json({ items: [question], totalElements: 1, totalPages: 1 });
    return json(question);
  });
  await page.goto('/#/workspace');
  await page.getByRole('button', { name: /Учебный вопрос/ }).click();
  await page.getByRole('button', { name: 'Создать разбор' }).click();
  await page.getByLabel('Название разбора').fill('Первый разбор');
  const text = 'Посылка 🧪\nВывод <script>это текст</script>.';
  await page.getByLabel('Подготовленный текст').fill(text);
  await page.getByLabel('Происхождение и разрешённое использование').fill('Собственный синтетический пример.');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Сохранить разбор' }).click();
  await expect(page.getByRole('article', { name: 'Сохранённый разбор' })).toContainText('Первый разбор');
  await page.reload();
  await page.getByRole('button', { name: /Учебный вопрос/ }).click();
  await page.getByRole('button', { name: /Первый разбор/ }).click();
  await expect(page.locator('.source-text')).toHaveText(text);
  await expect(page.locator('.source-text script')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await page.screenshot({ path: `test-results/analysis-${test.info().project.name}.png`, fullPage: true });
});

test('public landing, session login, create, edit and logout', async ({ page }) => {
  let loggedIn = false;
  let question: Record<string, unknown> | null = null;
  await page.route('**/api/v1/**', async route => {
    const request = route.request(); const path = new URL(request.url()).pathname;
    const json = (body: unknown, status = 200) => route.fulfill({ status, json: body });
    if (path.endsWith('/csrf')) return json({ headerName: 'X-CSRF-TOKEN', token: 'fixture-token' });
    if (path.endsWith('/login')) {
      expect(request.headers()['x-csrf-token']).toBe('fixture-token');
      expect(request.headers().accept).toBe('application/json');
      loggedIn = true; return route.fulfill({ status: 204 });
    }
    if (!loggedIn) return json({}, 401);
    if (path.endsWith('/me')) return json({ username: 'editor' });
    if (path.endsWith('/logout')) { loggedIn = false; return route.fulfill({ status: 204 }); }
    if (request.method() === 'POST') {
      expect(request.headers()['x-csrf-token']).toBe('fixture-token');
      question = { ...request.postDataJSON(), id: 'test-id', version: 0, updatedAt: '2026-12-05T12:00:00Z' }; return json(question, 201);
    }
    if (request.method() === 'PATCH') {
      expect(request.postDataJSON().version).toBe(0);
      question = { ...question, ...request.postDataJSON(), version: 1 }; return json(question);
    }
    if (path.endsWith('/questions')) return json({ items: question ? [question] : [], totalElements: question ? 1 : 0, totalPages: question ? 1 : 0, page: 0 });
    return json(question);
  });
  await page.goto('/#/workspace');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('вопроса');
  await page.getByRole('button', { name: 'Вход редактора ↗' }).click();
  await page.getByLabel('Пароль').fill('synthetic-test-only');
  await page.getByRole('button', { name: 'Войти в teza →' }).click();
  await expect(page.getByRole('heading', { name: 'Первый вопрос — за вами' })).toBeVisible();
  await page.getByRole('button', { name: '＋ Новый вопрос' }).click();
  await page.getByLabel('Название', { exact: false }).fill('Как проверять аргументы?');
  await page.getByLabel('Тип вопроса').selectOption('practical');
  await page.getByLabel('Описание', { exact: false }).fill('Синтетический контекст');
  await page.getByRole('button', { name: 'Сохранить вопрос' }).click();
  await page.getByRole('button', { name: /Как проверять аргументы/ }).click();
  await page.getByLabel('Название', { exact: false }).fill('Как уточнять аргументы?');
  await page.getByRole('button', { name: 'Сохранить вопрос' }).click();
  await expect(page.getByRole('button', { name: /Как уточнять аргументы/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: /Как уточнять аргументы/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await page.getByRole('button', { name: 'Выйти ↗' }).click();
  await expect(page.getByRole('button', { name: 'Вход редактора ↗' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Как уточнять аргументы/ })).toHaveCount(0);
});

test('landing supports keyboard navigation and narrow screens', async ({ page }) => {
  await page.route('**/api/v1/auth/me', route => route.fulfill({ status: 401, json: {} }));
  await page.goto('/#/workspace');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'К содержимому', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await page.screenshot({ path: `test-results/landing-${test.info().project.name}.png`, fullPage: true });
});
