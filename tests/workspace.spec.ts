import { test, expect } from '@playwright/test';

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
  await page.goto('/');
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
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'К содержимому', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await page.screenshot({ path: `test-results/landing-${test.info().project.name}.png`, fullPage: true });
});
