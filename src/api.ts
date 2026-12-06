import type { components } from './generated/api';

type Schema = components['schemas'];
export type Question = Schema['QuestionResponse'];
export type QuestionPage = Schema['QuestionPageResponse'];
export type QuestionInput = Schema['CreateQuestionRequest'];
export type QuestionPatch = Schema['UpdateQuestionRequest'];
export type Editor = Schema['EditorResponse'];
export type Analysis = Schema['AnalysisResponse'];
export type AnalysisPage = Schema['AnalysisPageResponse'];
export type AnalysisInput = Schema['CreateAnalysisRequest'];
type Csrf = Schema['CsrfResponse'];

export class ApiError extends Error {
  constructor(public status: number) { super(`HTTP ${status}`); }
}

export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Не удалось связаться с сервером. Проверьте соединение и повторите.';
  switch (error.status) {
    case 400: return 'Проверьте обязательные поля и указанные ограничения длины.';
    case 401: return 'Сессия завершилась. Войдите снова — введённый текст сохранён на этой странице.';
    case 403: return 'Не удалось подтвердить действие. Обновите сессию и повторите.';
    case 404: return 'Материал не найден или недоступен. Обновите список.';
    case 409: return 'Данные уже изменены в другом окне. Ваш текст сохранён. Откройте актуальную версию для сравнения.';
    case 429: return 'Слишком много попыток. Подождите минуту и повторите.';
    default: return 'Сервер временно недоступен. Попробуйте ещё раз.';
  }
}

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api/v1${path}`, {
    ...init, credentials: 'same-origin', cache: 'no-store',
    headers: { Accept: 'application/json', 'ngrok-skip-browser-warning': '1', ...init.headers },
  });
  if (!response.ok) throw new ApiError(response.status);
  return response.status === 204 ? undefined as T : response.json();
}

// Fetch on every mutation: tokens rotate on login/logout and may expire.
// Never retry writes automatically (including potentially successful creates).
export async function write<T>(path: string, method: string, body?: BodyInit, contentType?: string): Promise<T> {
  const csrf = await request<Csrf>('/auth/csrf');
  if (!csrf.headerName || !csrf.token) throw new Error('Missing CSRF token');
  return request<T>(path, { method, body, headers: {
    [csrf.headerName]: csrf.token,
    ...(contentType ? { 'Content-Type': contentType } : {}),
  } });
}

export const api = {
  me: () => request<Editor>('/auth/me'),
  login: async (username: string, password: string) => {
    await write<void>('/auth/login', 'POST', new URLSearchParams({ username, password }), 'application/x-www-form-urlencoded');
    await request<Csrf>('/auth/csrf');
    return request<Editor>('/auth/me');
  },
  logout: () => write<void>('/auth/logout', 'POST'),
  list: (page = 0) => request<QuestionPage>(`/questions?page=${page}&size=20`),
  get: (id: string) => request<Question>(`/questions/${encodeURIComponent(id)}`),
  create: (input: QuestionInput) => write<Question>('/questions', 'POST', JSON.stringify(input), 'application/json'),
  update: (id: string, input: QuestionPatch) => write<Question>(`/questions/${encodeURIComponent(id)}`, 'PATCH', JSON.stringify(input), 'application/json'),
  analyses: (questionId: string, page = 0) => request<AnalysisPage>(`/questions/${encodeURIComponent(questionId)}/analyses?page=${page}&size=20`),
  analysis: (questionId: string, id: string) => request<Analysis>(`/questions/${encodeURIComponent(questionId)}/analyses/${encodeURIComponent(id)}`),
  createAnalysis: (questionId: string, input: AnalysisInput) => write<Analysis>(`/questions/${encodeURIComponent(questionId)}/analyses`, 'POST', JSON.stringify(input), 'application/json'),
};
