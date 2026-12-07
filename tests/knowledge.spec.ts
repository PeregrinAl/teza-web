import { test, expect } from '@playwright/test';
import type { MapView } from '../src/knowledge';
test('demo: navigation, real graph movement, related question and transient notices', async ({ page }) => {
  await page.goto('/#/demo/catalog');
  await page.getByRole('button', { name: /Стоит ли ограничивать автомобили/ }).click();
  const handle = page.getByRole('button', { name: 'Переместить довод 1' });
  const node = page.locator('.graph-node').first(); const before = await node.getAttribute('style');
  await handle.focus(); await page.keyboard.press('ArrowRight');
  expect(await node.getAttribute('style')).not.toBe(before);
  const box = await handle.boundingBox();
  if (box) { await page.mouse.move(box.x + 20, box.y + 15); await page.mouse.down(); await page.mouse.move(box.x + 50, box.y + 60, { steps: 6 }); await page.mouse.up(); }
  const afterHeader = await node.getAttribute('style');
  const body = node.locator('.graph-node-open h3');
  await body.scrollIntoViewIfNeeded();
  const bodyBox = await body.boundingBox(); expect(bodyBox).not.toBeNull();
  await page.mouse.move(bodyBox!.x + 25, bodyBox!.y + 12);
  await page.mouse.down(); await page.mouse.move(bodyBox!.x + 65, bodyBox!.y + 42, { steps: 6 }); await page.mouse.up();
  expect(await node.getAttribute('style')).not.toBe(afterHeader);
  await expect(page.locator('.detail-card')).toHaveCount(0);
  if (test.info().project.name === 'mobile') {
    const touchBox = (await body.boundingBox())!;
    const initialLeft = await node.evaluate(el => parseFloat((el as HTMLElement).style.left));
    const input = await page.context().newCDPSession(page);
    const x = touchBox.x + 25, y = touchBox.y + 12;
    await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let step = 1; step <= 5; step++) await input.send('Input.dispatchTouchEvent', {
      type: 'touchMove', touchPoints: [{ x: x + step * 10, y: y + step * 6 }],
    });
    await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(() => node.evaluate(el => parseFloat((el as HTMLElement).style.left))).toBeCloseTo(initialLeft + 50, 0);
    await expect(page.locator('.detail-card')).toHaveCount(0);
    await input.detach();
  }
  const afterBody = await node.getAttribute('style');
  await node.getByRole('button', { name: 'Свернуть основания' }).click();
  expect(await node.getAttribute('style')).toBe(afterBody);
  await expect(node.getByRole('button', { name: 'Развернуть основания' })).toBeVisible();
  await page.screenshot({ path: `test-results/knowledge-graph-${test.info().project.name}.png`, fullPage: true });
  await page.getByRole('button', { name: /Изменения лучше начать.*Открыть довод/ }).click();
  await page.getByRole('button', { name: /Сначала стоит проверить временное ограничение.*Вопрос/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Как сделать школьный двор безопаснее?');
  await page.getByRole('button', { name: 'Мои карты', exact: true }).click();
  await page.getByRole('button', { name: /Нужна ли четырёхдневная/ }).click();
  await page.getByRole('button', { name: '＋ Добавить довод' }).click();
  await page.getByLabel('Довод обязательно').fill('Синтетический тестовый довод');
  await page.getByRole('button', { name: 'Сохранить довод' }).click();
  await expect(page.getByRole('status')).toHaveText('Довод сохранён.');
  page.on('dialog', d => d.accept());
  await page.getByLabel('Кто видит карту').selectOption('public');
  await expect(page.getByRole('status')).toHaveText('Карта открыта для всех.');
  await page.getByRole('button', { name: 'Мои карты', exact: true }).click();
  await expect(page.getByText('Карта открыта для всех.')).toHaveCount(0);
  await expect(page.locator('.visibility-tag.public')).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/knowledge-mine-${test.info().project.name}.png`, fullPage: true });
});
test('real adapter: private create, failed save retained, persistence, links, visibility and deletion', async ({ page }) => {
  let map: MapView | null = null, fail = true;
  await page.route('**/api/v1/**', async route => {
    const r = route.request(), url = new URL(r.url()), path = url.pathname, method = r.method();
    const send = (body: unknown, status = 200) => route.fulfill({ status, json: body });
    if (path.endsWith('/auth/me')) return send({ username: 'editor' });
    if (path.endsWith('/auth/csrf')) return send({ token: 'fixture', headerName: 'X-CSRF-TOKEN' });
    if (method !== 'GET') expect(r.headers()['x-csrf-token']).toBe('fixture');
    if (path.endsWith('/ai-jobs') || path.endsWith('/similar')) return send([]);
    if (path.endsWith('/public/questions')) return send([]);
    if (path.endsWith('/maps') && method === 'GET') return send(map ? [{ ...map, argumentCount: map.arguments.length }] : []);
    if (path.endsWith('/maps') && method === 'POST') { const input = r.postDataJSON(); map = { id: 'm', questionId: 'q', questionTitle: input.questionTitle, title: input.questionTitle, visibility: 'private', version: 0, arguments: [], relations: [] }; return send(map, 201); }
    if (!map) return send({}, 404);
    if (method === 'GET') return send(map);
    if (method === 'DELETE') {
      expect(Number(url.searchParams.get('version'))).toBe(map.version);
      if (path.includes('/relations/')) map.relations = [];
      else { map.arguments = map.arguments.filter(a => a.id !== path.split('/').pop()); map.relations = []; }
    } else {
      const input = r.postDataJSON(); expect(input.version).toBe(map.version);
      if (path.endsWith('/arguments') && fail) { fail = false; return send({}, 503); }
      if (path.endsWith('/arguments')) map.arguments.push({ id: `a${map.arguments.length}`, origin: 'manual', conclusion: input.conclusion, premises: input.premises, conditions: input.conditions });
      else if (path.includes('/arguments/')) map.arguments = map.arguments.map(a => a.id === path.split('/').pop() ? { ...a, ...input } : a);
      else if (path.endsWith('/relations')) map.relations.push({ id: 'r', fromId: input.fromId, toId: input.toId, type: input.type });
      else if (path.endsWith('/visibility')) map.visibility = input.visibility;
    }
    map.version++; return send(map);
  });
  await page.goto('/#/mine'); await page.getByRole('button', { name: '＋ Новая карта' }).click();
  await page.getByLabel('Вопрос', { exact: true }).fill('Синтетический вопрос'); await page.getByRole('button', { name: 'Создать карту' }).click();
  await expect(page.getByLabel('Кто видит карту')).toHaveValue('private');
  await page.getByRole('button', { name: '＋ Добавить довод' }).click(); await page.getByLabel('Довод обязательно').fill('Первая мысль <script>текст</script>');
  await page.getByRole('button', { name: 'Сохранить довод' }).click();
  await expect(page.getByRole('alert')).toContainText('Сервер временно недоступен'); await expect(page.getByLabel('Довод обязательно')).toHaveValue('Первая мысль <script>текст</script>');
  await page.getByRole('button', { name: 'Сохранить довод' }).click(); await expect(page.locator('.graph-node')).toHaveCount(1);
  await page.reload(); await expect(page.locator('.graph-node')).toHaveCount(1); await expect(page.locator('.graph-node script')).toHaveCount(0);
  await page.getByRole('button', { name: '＋ Добавить довод' }).click(); await page.getByLabel('Довод обязательно').fill('Ответ'); await page.getByRole('button', { name: 'Сохранить довод' }).click();
  await page.getByRole('button', { name: '＋ Связать доводы' }).click(); await page.getByLabel('Связь', { exact: true }).selectOption('undercuts'); await page.getByRole('button', { name: 'Сохранить связь' }).click();
  await expect(page.locator('.graph-edge')).toHaveCount(1);
  page.on('dialog', d => d.accept());
  await page.getByLabel('Кто видит карту').selectOption('public'); await expect(page.getByLabel('Кто видит карту')).toHaveValue('public');
  await page.getByRole('button', { name: /Первая мысль.*Открыть довод/ }).click(); await page.getByRole('button', { name: 'Изменить', exact: true }).click();
  await page.getByLabel('Довод обязательно').fill('Уточнённая мысль'); await page.getByRole('button', { name: 'Сохранить довод' }).click();
  await page.getByRole('button', { name: /Уточнённая мысль.*Открыть довод/ }).click(); await page.getByRole('button', { name: 'Удалить', exact: true }).click();
  await expect(page.locator('.graph-node')).toHaveCount(1); await expect(page.locator('.graph-edge')).toHaveCount(0);
  await page.getByLabel('Кто видит карту').selectOption('private'); await page.reload(); await expect(page.getByLabel('Кто видит карту')).toHaveValue('private');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/knowledge-real-${test.info().project.name}.png`, fullPage: true });
});
test('public catalog error and inaccessible map do not promise AI', async ({ page }) => {
  await page.route('**/api/v1/auth/me', r => r.fulfill({ status: 401, json: {} }));
  await page.route('**/api/v1/knowledge/public/**', r => r.fulfill({ status: 404, json: {} }));
  await page.goto('/#/questions/missing'); await expect(page.getByRole('alert')).toContainText('Материал не найден или недоступен');
  await expect(page.getByRole('button', { name: /Попросить AI/ })).toHaveCount(0);
});
test('public map with 100 arguments remains navigable', async ({ page }) => {
  const arguments100 = Array.from({ length: 100 }, (_, i) => ({ id: `a${i}`, conclusion: `Учебный довод ${i + 1}`, premises: '', conditions: '', origin: 'manual' }));
  await page.route('**/api/v1/auth/me', r => r.fulfill({ status: 401, json: {} }));
  await page.route('**/api/v1/knowledge/public/questions/scale', r => r.fulfill({ json: { questionId: 'scale', questionTitle: 'Учебная карта из 100 доводов', arguments: arguments100, relations: [] } }));
  await page.goto('/#/questions/scale'); await expect(page.locator('.graph-node')).toHaveCount(100);
  await page.getByRole('button', { name: 'Список', exact: true }).click();
  await page.getByRole('button', { name: /ДОВОД 100 .*Учебный довод 100/ }).click();
  await expect(page.locator('.detail-card')).toContainText('Учебный довод 100');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
