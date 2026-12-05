import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import App from './App';
import { api, ApiError } from './api';

vi.mock('./api', async importOriginal => ({ ...await importOriginal<typeof import('./api')>(), api: { me: vi.fn(), login: vi.fn(), logout: vi.fn(), list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn() } }));
const mocks = vi.mocked(api);
const question = { id: 'q1', title: 'Первый вопрос', description: 'Контекст', type: 'causal' as const, version: 3, updatedAt: '2026-12-05T12:00:00Z' };
beforeEach(() => {
  vi.resetAllMocks(); vi.spyOn(window, 'confirm').mockReturnValue(true);
  mocks.me.mockResolvedValue({ username: 'editor' });
  mocks.list.mockResolvedValue({ items: [question], totalElements: 1, totalPages: 1, page: 0 });
  mocks.get.mockResolvedValue(question);
});

it('shows a public landing and a failed login without exposing the password', async () => {
  mocks.me.mockRejectedValue(new ApiError(401)); mocks.login.mockRejectedValue(new ApiError(401));
  render(<App />); const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Вход редактора ↗' }));
  await user.type(screen.getByLabelText('Пароль'), 'incorrect');
  await user.click(screen.getByRole('button', { name: 'Войти в teza →' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Неверное имя пользователя или пароль');
  expect(screen.getByLabelText('Пароль')).toHaveValue('');
  expect(mocks.list).not.toHaveBeenCalled();
});

it('creates a question and refreshes the catalog', async () => {
  mocks.list.mockResolvedValue({ items: [], totalElements: 0, totalPages: 0 }); mocks.create.mockResolvedValue(question);
  render(<App />); const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: '＋ Новый вопрос' }));
  await user.type(screen.getByLabelText(/Название/), 'Новый вопрос');
  await user.selectOptions(screen.getByLabelText('Тип вопроса'), 'practical');
  await user.click(screen.getByRole('button', { name: 'Сохранить вопрос' }));
  await waitFor(() => expect(mocks.create).toHaveBeenCalledWith({ title: 'Новый вопрос', description: '', type: 'practical' }));
  expect(await screen.findByText('Вопрос сохранён.')).toBeVisible();
});

it('preserves the original version and draft on a conflict, showing the server text separately', async () => {
  mocks.update.mockRejectedValue(new ApiError(409));
  render(<App />); const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: /Первый вопрос/ }));
  await user.clear(screen.getByLabelText(/Название/)); await user.type(screen.getByLabelText(/Название/), 'Моя правка');
  await user.click(screen.getByRole('button', { name: 'Сохранить вопрос' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('уже изменён');
  expect(screen.getByLabelText(/Название/)).toHaveValue('Моя правка');
  expect(mocks.update).toHaveBeenCalledWith('q1', expect.objectContaining({ version: 3, title: 'Моя правка' }));
  mocks.get.mockResolvedValue({ ...question, title: 'Чужая правка', version: 4 });
  await user.click(screen.getByRole('button', { name: 'Загрузить актуальную версию' }));
  expect(await screen.findByText('Чужая правка')).toBeVisible();
  expect(screen.getByLabelText(/Название/)).toHaveValue('Моя правка');
  expect(screen.getByRole('button', { name: 'Сохранить вопрос' })).toBeDisabled();
});

it('keeps a draft through session expiry and login', async () => {
  mocks.create.mockRejectedValueOnce(new ApiError(401)).mockResolvedValueOnce(question);
  mocks.login.mockResolvedValue({ username: 'editor' });
  render(<App />); const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: '＋ Новый вопрос' }));
  await user.type(screen.getByLabelText(/Название/), 'Не потерять');
  await user.click(screen.getByRole('button', { name: 'Сохранить вопрос' }));
  await screen.findByRole('heading', { name: 'Вход редактора' });
  expect(screen.getByLabelText(/Название/)).toHaveValue('Не потерять');
  await user.type(screen.getByLabelText('Пароль'), 'test-password');
  await user.click(screen.getByRole('button', { name: 'Войти в teza →' }));
  await waitFor(() => expect(screen.queryByLabelText('Пароль')).not.toBeInTheDocument());
  expect(screen.getByLabelText(/Название/)).toHaveValue('Не потерять');
  await user.click(screen.getByRole('button', { name: 'Сохранить вопрос' }));
  expect(await screen.findByText('Вопрос сохранён.')).toBeVisible();
});

it('retains text and allows retry when CSRF/access is rejected', async () => {
  mocks.create.mockRejectedValueOnce(new ApiError(403)).mockResolvedValueOnce(question);
  render(<App />); const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: '＋ Новый вопрос' }));
  await user.type(screen.getByLabelText(/Название/), 'Сохранённый текст');
  await user.click(screen.getByRole('button', { name: 'Сохранить вопрос' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Обновите сессию');
  expect(screen.getByLabelText(/Название/)).toHaveValue('Сохранённый текст');
  await user.click(screen.getByRole('button', { name: 'Сохранить вопрос' }));
  expect(await screen.findByText('Вопрос сохранён.')).toBeVisible();
});

it('loads another page and retries an unavailable backend', async () => {
  mocks.list.mockRejectedValueOnce(new TypeError('offline')).mockResolvedValue({ items: [question], page: 0, totalPages: 2, totalElements: 21 });
  render(<App />); const user = userEvent.setup();
  expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось связаться');
  await user.click(screen.getByRole('button', { name: 'Обновить ↻' }));
  await user.click(await screen.findByRole('button', { name: 'Далее →' }));
  await waitFor(() => expect(mocks.list).toHaveBeenLastCalledWith(1));
});

it('does not discard a dirty draft when cancellation is declined', async () => {
  render(<App />); const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: '＋ Новый вопрос' }));
  await user.type(screen.getByLabelText(/Название/), 'Черновик');
  vi.mocked(window.confirm).mockReturnValue(false);
  await user.click(screen.getByRole('button', { name: 'Отмена' }));
  expect(screen.getByLabelText(/Название/)).toHaveValue('Черновик');
});
