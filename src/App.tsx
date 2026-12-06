import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError, errorMessage, type Editor, type Question, type QuestionInput, type QuestionPage } from './api';
import AnalysisPanel from './AnalysisPanel';

const kinds = {
  empirical: 'Эмпирический', causal: 'Причинный', normative: 'Нормативный',
  predictive: 'Прогностический', practical: 'Практический',
} satisfies Record<NonNullable<QuestionInput['type']>, string>;
const kindHints = {
  empirical: 'Что происходит и что об этом известно?', causal: 'Почему это происходит?',
  normative: 'Что считать правильным или допустимым?', predictive: 'Что может произойти дальше?',
  practical: 'Как действовать и какое решение выбрать?',
};
type Draft = { original?: Question; title: string; description: string; type: NonNullable<QuestionInput['type']> };
const emptyDraft = (): Draft => ({ title: '', description: '', type: 'empirical' });
function isDirty(draft: Draft | null) {
  return !!draft && (draft.title !== (draft.original?.title ?? '') || draft.description !== (draft.original?.description ?? '') || draft.type !== (draft.original?.type ?? 'empirical'));
}
function formatDate(date?: string) {
  return date ? new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(date)) : '';
}

export function Login({ onLogin }: { onLogin: (editor: Editor) => void }) {
  const [username, setUsername] = useState('editor');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try { onLogin(await api.login(username.trim(), password)); }
    catch (cause) { setError(cause instanceof ApiError && cause.status === 401 ? 'Неверное имя пользователя или пароль.' : errorMessage(cause)); }
    finally { setBusy(false); setPassword(''); }
  }
  return <section className="login-card" aria-labelledby="login-title">
    <span className="eyebrow">РАБОЧЕЕ ПРОСТРАНСТВО</span>
    <h2 id="login-title">Вход в teza</h2>
    <p className="muted">Продолжите работу со своими вопросами.</p>
    <form onSubmit={submit}>
      <label htmlFor="username">Имя пользователя</label>
      <input id="username" autoComplete="username" required maxLength={255} value={username} onChange={e => setUsername(e.target.value)} disabled={busy} />
      <label htmlFor="password">Пароль</label>
      <input id="password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} disabled={busy} aria-describedby={error ? 'login-error' : undefined} />
      {error && <p id="login-error" className="notice error" role="alert">{error}</p>}
      <button className="primary full" disabled={busy}>{busy ? 'Входим…' : 'Войти в teza →'}</button>
    </form>
    <p className="small muted">Для входа используйте выданную учётную запись. Самостоятельная регистрация пока недоступна.</p>
  </section>;
}

export default function App() {
  const [editor, setEditor] = useState<Editor | null>(null);
  const [checking, setChecking] = useState(true);
  const [showLogin, setShowLogin] = useState(false);
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<QuestionPage | null>(null);
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState('');
  const [sessionError, setSessionError] = useState('');
  const [reload, setReload] = useState(0);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [message, setMessage] = useState('');
  const [conflict, setConflict] = useState(false);
  const [latest, setLatest] = useState<Question | null>(null);
  const [analysisDirty, setAnalysisDirty] = useState(false);
  const [analysisBusy, setAnalysisBusy] = useState(false);
  const dirty = isDirty(draft) || analysisDirty;
  const blocked = busy || analysisBusy;

  const handleSession = useCallback((cause: unknown) => {
    if (cause instanceof ApiError && cause.status === 401) {
      setEditor(null); setShowLogin(true); setSessionError(errorMessage(cause)); setResult(null);
    }
  }, []);
  useEffect(() => {
    let active = true;
    api.me().then(user => { if (active) setEditor(user); }).catch(cause => {
      if (active && (!(cause instanceof ApiError) || cause.status !== 401)) setSessionError(errorMessage(cause));
    }).finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!editor) return;
    let active = true;
    setLoading(true); setListError('');
    api.list(page).then(data => { if (active) setResult(data); }).catch(cause => {
      if (active) { setListError(errorMessage(cause)); handleSession(cause); }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [editor, page, reload]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function replaceDraft(next: Draft | null) {
    if (dirty && !window.confirm('Отменить несохранённые изменения?')) return;
    setDraft(next); setFormError(''); setConflict(false); setLatest(null); setMessage('');
  }
  async function open(question: Question) {
    if (blocked) return;
    if (dirty && !window.confirm('Отменить несохранённые изменения и открыть другой вопрос?')) return;
    setBusy(true); setListError('');
    try {
      const fresh = await api.get(question.id!);
      setDraft({ original: fresh, title: fresh.title ?? '', description: fresh.description ?? '', type: fresh.type ?? 'empirical' });
      setFormError(''); setConflict(false); setLatest(null); setMessage('');
    } catch (cause) { setListError(errorMessage(cause)); handleSession(cause); }
    finally { setBusy(false); }
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!draft || !editor || blocked || conflict) return;
    if (analysisDirty && !window.confirm('Сохранить вопрос и отменить несохранённый разбор?')) return;
    if (!draft.title.trim()) { setFormError('Введите название вопроса.'); return; }
    setBusy(true); setFormError(''); setMessage('');
    try {
      const input = { title: draft.title.trim(), description: draft.description, type: draft.type };
      if (draft.original) {
        if (!draft.original.id || typeof draft.original.version !== 'number') throw new Error('Incomplete question response');
        await api.update(draft.original.id, { ...input, version: draft.original.version });
      }
      else await api.create(input);
      setDraft(null); setMessage('Вопрос сохранён.'); setPage(0); setReload(n => n + 1);
    } catch (cause) {
      setFormError(errorMessage(cause));
      setConflict(cause instanceof ApiError && cause.status === 409);
      handleSession(cause);
    } finally { setBusy(false); }
  }
  async function loadLatest() {
    if (!draft?.original) return;
    setBusy(true);
    try { setLatest(await api.get(draft.original.id!)); }
    catch (cause) { setFormError(errorMessage(cause)); handleSession(cause); }
    finally { setBusy(false); }
  }
  async function logout() {
    if (dirty && !window.confirm('Выйти и отменить несохранённые изменения?')) return;
    setBusy(true); setSessionError('');
    try { await api.logout(); setEditor(null); setResult(null); setDraft(null); setShowLogin(false); setMessage('Вы вышли из аккаунта.'); }
    catch (cause) { setSessionError(errorMessage(cause)); handleSession(cause); }
    finally { setBusy(false); }
  }
  return <>
    <a href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.scrollIntoView(); }} className="skip-link">К содержимому</a>
    <header className="site-header">
      <a className="brand" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.scrollIntoView(); }} aria-label="teza — к содержимому">teza<span className="brand-dot">✳</span></a>
      <span className="header-note">МЕСТО ДЛЯ ВОПРОСОВ</span>
      {editor ? <div className="session"><span>{editor.username}</span><button className="text-button" onClick={logout} disabled={blocked}>Выйти ↗</button></div> :
        <button className="outline" onClick={() => setShowLogin(true)} disabled={checking}>Вход редактора ↗</button>}
    </header>
    <main id="main" className="container">
      {sessionError && <div className="notice error" role="alert">{sessionError}{!editor && !showLogin && <button className="text-button" onClick={() => setShowLogin(true)}>Повторить вход</button>}</div>}
      <div role="status" className={message ? 'notice success' : 'status-empty'}>{message}</div>
      {checking ? <p className="loading" role="status">Проверяем сессию…</p> : <>
        {!editor && !draft && <section className="hero">
          <div className="hero-copy"><span className="eyebrow"><span className="tiny-dot" /> ОТ ЛЮБОПЫТСТВА К ПОНИМАНИЮ</span>
            <h1>Начните<br />с хорошего<br /><em>вопроса.</em></h1>
            <p className="hero-description">teza — пространство для внимательного исследования. Сформулируйте вопрос, уточните его смысл и сохраните то, с чего начинается понимание.</p>
            <button className="primary" onClick={() => setShowLogin(true)}>Открыть рабочее пространство <span aria-hidden="true">↗</span></button>
            <p className="small muted">Сейчас доступно редакторам проекта</p>
          </div>
          {showLogin ? <Login onLogin={user => { setEditor(user); setSessionError(''); setShowLogin(false); }} /> :
            <div className="question-art" aria-label="Сначала вопрос, затем исследование">
              <div className="art-top"><span>ОТПРАВНАЯ ТОЧКА</span><span>01 /</span></div>
              <div className="art-mark" aria-hidden="true">?</div>
              <p>Что мы хотим<br /><em>понять?</em></p>
              <div className="art-bottom"><span className="tiny-dot" /> Каждый вопрос открывает направление</div>
            </div>}
        </section>}
        {!editor && draft && <Login onLogin={user => { setEditor(user); setSessionError(''); setShowLogin(false); }} />}
        {(editor || draft) && <>
          <div className="workspace-heading"><div><span className="eyebrow">РАБОЧЕЕ ПРОСТРАНСТВО</span><h1>Вопросы<span className="count">{result?.totalElements ?? '—'}</span></h1><p className="muted">Сформулируйте то, что хотите исследовать.</p></div>
            {editor && <button className="primary" onClick={() => replaceDraft(emptyDraft())} disabled={blocked}>＋ Новый вопрос</button>}
          </div>
          <div className={draft ? 'workspace with-editor' : 'workspace'}>
            <section aria-label="Список вопросов" aria-busy={loading}>
              <div className="section-bar"><span>ВАШИ ВОПРОСЫ</span><button className="text-button" disabled={!editor || loading || blocked} onClick={() => setReload(n => n + 1)}>Обновить ↻</button></div>
              {listError && <p className="notice error" role="alert">{listError}</p>}
              {loading ? <p className="loading" role="status">Загружаем вопросы…</p> : result?.items?.length ? <ul className="question-list">{result.items.map((question, index) => <li key={question.id}>
                <button className={`question-row ${draft?.original?.id === question.id ? 'selected' : ''}`} onClick={() => open(question)} disabled={!editor || busy}>
                  <span className="row-number">{String(page * 20 + index + 1).padStart(2, '0')}</span>
                  <span className="row-body"><span className="tag">{question.type ? kinds[question.type] : 'Вопрос'}</span><strong>{question.title}</strong>{question.description && <span className="row-description">{question.description}</span>}<span className="row-date">Обновлён {formatDate(question.updatedAt)}</span></span>
                  <span className="row-arrow" aria-hidden="true">↗</span>
                </button></li>)}</ul> : editor && !listError && <div className="empty-state"><span className="empty-mark" aria-hidden="true">?</span><h2>Первый вопрос — за вами</h2><p className="muted">Здесь появятся вопросы, которые вы сохраните.</p><button className="outline" onClick={() => replaceDraft(emptyDraft())} disabled={blocked}>Создать вопрос</button></div>}
              {editor && (result?.totalPages ?? 0) > 1 && <nav className="pagination" aria-label="Страницы вопросов"><button className="outline" disabled={page === 0 || loading || blocked} onClick={() => setPage(p => p - 1)}>← Назад</button><span>Страница {page + 1} из {result?.totalPages}</span><button className="outline" disabled={page + 1 >= (result?.totalPages ?? 0) || loading || blocked} onClick={() => setPage(p => p + 1)}>Далее →</button></nav>}
            </section>
            {draft && <section className="editor-card" aria-labelledby="form-title">
              <div className="editor-top"><span className="eyebrow">{draft.original ? 'РЕДАКТИРОВАНИЕ' : 'НОВОЕ НАПРАВЛЕНИЕ'}</span><button className="text-button" aria-label="Закрыть форму" disabled={blocked} onClick={() => replaceDraft(null)}>✕</button></div>
              <h2 id="form-title">{draft.original ? 'Уточните вопрос' : 'О чём ваш вопрос?'}</h2>
              <form onSubmit={save}>
                <label htmlFor="title">Название <span className="required-note">обязательно</span></label>
                <textarea id="title" className="title-input" rows={3} required maxLength={300} value={draft.title} disabled={blocked} onChange={e => setDraft({ ...draft, title: e.target.value })} aria-invalid={!!formError && !draft.title.trim()} aria-describedby={`title-hint${formError ? ' form-error' : ''}`} placeholder="Например: что делает обсуждение продуктивным?" />
                <span id="title-hint" className="field-hint">Сформулируйте один ясный вопрос · {draft.title.length}/300</span>
                <label htmlFor="type">Тип вопроса</label>
                <select id="type" value={draft.type} disabled={blocked} onChange={e => setDraft({ ...draft, type: e.target.value as Draft['type'] })} aria-describedby="type-hint">{Object.entries(kinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
                <span id="type-hint" className="field-hint">{kindHints[draft.type]}</span>
                <label htmlFor="description">Описание <span className="optional-note">необязательно</span></label>
                <textarea id="description" rows={6} maxLength={10000} value={draft.description} disabled={blocked} onChange={e => setDraft({ ...draft, description: e.target.value })} aria-describedby="description-hint" placeholder="Добавьте контекст, уточнения или границы вопроса…" />
                <span id="description-hint" className="field-hint">{draft.description.length.toLocaleString('ru')}/10 000 символов</span>
                {formError && <p id="form-error" className="notice error" role="alert">{formError}</p>}
                {conflict && <div className="conflict"><button className="outline" type="button" onClick={loadLatest} disabled={blocked || !editor}>Загрузить актуальную версию</button>{latest && <><h3>Сейчас на сервере</h3><p><strong>{latest.title}</strong></p><p className="preserve-lines">{latest.description || 'Без описания'}</p><p className="small muted">Тип: {latest.type && kinds[latest.type]}</p><button className="outline" type="button" onClick={() => replaceDraft({ original: latest, title: latest.title ?? '', description: latest.description ?? '', type: latest.type ?? 'empirical' })}>Начать с актуальной версии</button></>}</div>}
                <div className="form-actions"><button className="primary" disabled={blocked || !editor || conflict}>{busy ? 'Сохраняем…' : 'Сохранить вопрос'}</button><button className="text-button" type="button" onClick={() => replaceDraft(null)} disabled={blocked}>Отмена</button></div>
                {!editor && <p className="small muted">Войдите выше, чтобы сохранить текст.</p>}
              </form>
              {draft.original?.id && <AnalysisPanel key={draft.original.id} questionId={draft.original.id} authenticated={!!editor}
                onSession={handleSession} onDirtyChange={setAnalysisDirty} onBusyChange={setAnalysisBusy} />}
            </section>}
          </div>
        </>}
        {!editor && !draft && <section className="intro-strip"><span className="eyebrow">С ЧЕГО НАЧИНАЕТСЯ TEZA</span><p>Меньше поспешных выводов.<br /><strong>Больше точных вопросов.</strong></p><span className="strip-note">Сохраняйте вопросы и возвращайтесь<br />к ним с новым пониманием.</span></section>}
      </>}
    </main>
    <footer className="site-footer"><span className="brand footer-brand">teza<span className="brand-dot">✳</span></span><span>Пространство для внимательного исследования</span><a href="https://github.com/PeregrinAl/teza" target="_blank" rel="noreferrer">Открытый проект ↗</a></footer>
  </>;
}
