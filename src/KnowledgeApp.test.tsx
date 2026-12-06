import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, test, expect, beforeEach } from 'vitest';
import KnowledgeApp from './KnowledgeApp';
import { demoStore, type KnowledgeStore } from './knowledge';
import { ApiError } from './api';
beforeEach(() => { window.location.hash = '/demo/catalog'; });
test('catalog failure has retry and private material is never included in demo catalog', async () => {
  const catalog = vi.fn().mockRejectedValueOnce(new Error('Нет соединения')).mockResolvedValue([]);
  render(<KnowledgeApp store={{ ...demoStore, catalog }} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Нет соединения');
  await userEvent.click(screen.getByRole('button', { name: 'Перечитать данные' }));
  expect(await screen.findByRole('heading', { name: 'Здесь появятся публичные карты' })).toBeInTheDocument();
  const rows = await demoStore.catalog('', 0); expect(rows.some(q => q.id === 'q3')).toBe(false);
});
test('save failure retains typed argument, notification clears on navigation', async () => {
  window.location.hash = '/demo/maps/m1';
  const store: KnowledgeStore = { ...demoStore, saveArgument: vi.fn().mockRejectedValueOnce(new ApiError(409)).mockImplementation(demoStore.saveArgument) };
  render(<KnowledgeApp store={store} />); const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: '＋ Добавить довод' }));
  await user.type(screen.getByLabelText(/Довод обязательно/), 'Синтетическая мысль');
  await user.click(screen.getByRole('button', { name: 'Сохранить довод' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('изменены');
  expect(screen.getByLabelText(/Довод обязательно/)).toHaveValue('Синтетическая мысль');
  await user.click(screen.getByRole('button', { name: 'Сохранить довод' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Довод сохранён');
  await user.click(screen.getByRole('button', { name: 'Мои карты' }));
  await waitFor(() => expect(screen.queryByText('Довод сохранён.')).not.toBeInTheDocument());
});
