import { beforeEach, expect, it, vi } from 'vitest';
import { api, ApiError } from './api';

const fetchMock = vi.fn<typeof fetch>();
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
beforeEach(() => { vi.stubGlobal('fetch', fetchMock); fetchMock.mockReset(); });

it('logs in with form data and CSRF, then obtains a rotated token', async () => {
  fetchMock.mockResolvedValueOnce(json({ headerName: 'X-CSRF-TOKEN', token: 'before' }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(json({ headerName: 'X-CSRF-TOKEN', token: 'after' }))
    .mockResolvedValueOnce(json({ username: 'editor' }));
  await expect(api.login('editor', 'test-password')).resolves.toEqual({ username: 'editor' });
  expect(fetchMock.mock.calls.map(([path]) => path)).toEqual(['/api/v1/auth/csrf', '/api/v1/auth/login', '/api/v1/auth/csrf', '/api/v1/auth/me']);
  const options = fetchMock.mock.calls[1][1]!;
  expect(options.credentials).toBe('same-origin');
  expect(options.headers).toMatchObject({ Accept: 'application/json', 'X-CSRF-TOKEN': 'before' });
  expect(String(options.body)).toBe('username=editor&password=test-password');
  expect(localStorage.length).toBe(0);
});

it('sends the original version and fresh CSRF on edits without replaying conflicts', async () => {
  fetchMock.mockResolvedValueOnce(json({ headerName: 'X-CSRF-TOKEN', token: 'fresh' })).mockResolvedValueOnce(json({}, 409));
  await expect(api.update('some-id', { title: 'Исправление', version: 7 })).rejects.toMatchObject({ status: 409 });
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toMatchObject({ title: 'Исправление', version: 7 });
});

it('never replays a create after an ambiguous network failure', async () => {
  fetchMock.mockResolvedValueOnce(json({ headerName: 'X-CSRF-TOKEN', token: 'fresh' })).mockRejectedValueOnce(new TypeError('offline'));
  await expect(api.create({ title: 'Вопрос', type: 'causal' })).rejects.toThrow('offline');
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it('does not send a mutation if CSRF retrieval failed', async () => {
  fetchMock.mockResolvedValueOnce(json({}, 503));
  await expect(api.logout()).rejects.toBeInstanceOf(ApiError);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
