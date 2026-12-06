import { useEffect, useState, type FormEvent } from 'react';
import { api, errorMessage, type Analysis, type AnalysisInput, type AnalysisPage } from './api';
import './analyses.css';

type Draft = { title: string; text: string; sourceType: NonNullable<AnalysisInput['sourceType']>; preparationNote: string; preparedTextConfirmed: boolean };
const empty = (): Draft => ({ title: '', text: '', sourceType: 'synthetic', preparationNote: '', preparedTextConfirmed: false });
const changed = (draft: Draft | null) => !!draft && !!(draft.title || draft.text || draft.preparationNote || draft.preparedTextConfirmed || draft.sourceType !== 'synthetic');
const date = (value?: string) => value ? new Intl.DateTimeFormat('ru', { dateStyle: 'medium' }).format(new Date(value)) : '';
const sourceNames = { synthetic: 'Синтетический пример', prepared: 'Подготовленный обезличенный текст' };

export default function AnalysisPanel({ questionId, authenticated, onSession, onDirtyChange, onBusyChange }: {
  questionId: string; authenticated: boolean; onSession: (error: unknown) => void;
  onDirtyChange: (dirty: boolean) => void; onBusyChange: (busy: boolean) => void;
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [selected, setSelected] = useState<Analysis | null>(null);
  const [result, setResult] = useState<AnalysisPage | null>(null);
  const [page, setPage] = useState(0);
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [listError, setListError] = useState('');
  const dirty = changed(draft);

  useEffect(() => { onDirtyChange(dirty); return () => onDirtyChange(false); }, [dirty, onDirtyChange]);
  useEffect(() => { onBusyChange(busy); return () => onBusyChange(false); }, [busy, onBusyChange]);
  useEffect(() => {
    if (!authenticated) { setResult(null); setSelected(null); return; }
    let active = true;
    setLoading(true); setListError('');
    api.analyses(questionId, page).then(data => { if (active) setResult(data); })
      .catch(cause => { if (active) { setListError(errorMessage(cause)); onSession(cause); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [questionId, authenticated, page, reload, onSession]);

  function replaceDraft(next: Draft | null) {
    if (dirty && !window.confirm('Отменить несохранённый разбор?')) return;
    setDraft(next); setSelected(null); setError('');
  }
  async function open(id: string) {
    if (busy || (dirty && !window.confirm('Отменить несохранённый разбор и открыть другой?'))) return;
    setBusy(true); setListError('');
    try { setSelected(await api.analysis(questionId, id)); setDraft(null); setError(''); }
    catch (cause) { setListError(errorMessage(cause)); onSession(cause); }
    finally { setBusy(false); }
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!draft || !authenticated || busy) return;
    if (!draft.title.trim() || !draft.text.trim() || !draft.preparationNote.trim() || !draft.preparedTextConfirmed) {
      setError('Заполните поля и подтвердите подготовку текста.'); return;
    }
    setBusy(true); setError('');
    try {
      const created = await api.createAnalysis(questionId, { ...draft, title: draft.title.trim(), preparationNote: draft.preparationNote.trim() });
      setSelected(created); setDraft(null); setPage(0); setReload(n => n + 1);
    } catch (cause) { setError(errorMessage(cause)); onSession(cause); }
    finally { setBusy(false); }
  }

  return <section className="analyses" aria-labelledby="analyses-heading">
    <div className="section-bar"><h3 id="analyses-heading">Разборы</h3><button type="button" className="outline" disabled={!authenticated || busy} onClick={() => replaceDraft(empty())}>Создать разбор</button></div>
    <p className="small muted">Закрытые черновики этого вопроса. Их видите только вы.</p>
    {listError && <p className="notice error" role="alert">{listError}</p>}
    {loading ? <p role="status">Загружаем разборы…</p> : authenticated && result && <>
      {result.items?.length ? <ul className="analysis-list">{result.items.map(item => <li key={item.id}><button className="analysis-row" type="button" disabled={busy} onClick={() => open(item.id!)}>
        <strong>{item.title}</strong><span className="small muted">Черновик · {date(item.createdAt)} ↗</span>
      </button></li>)}</ul> : <p className="muted">Разборов пока нет. Сохраните первый подготовленный текст.</p>}
      {(result.totalPages ?? 0) > 1 && <nav className="pagination" aria-label="Страницы разборов">
        <button className="outline" type="button" disabled={busy || page === 0} onClick={() => setPage(p => p - 1)}>Предыдущие разборы</button>
        <span>{page + 1} / {result.totalPages}</span>
        <button className="outline" type="button" disabled={busy || page + 1 >= (result.totalPages ?? 0)} onClick={() => setPage(p => p + 1)}>Следующие разборы</button>
      </nav>}
    </>}
    <button className="text-button" type="button" disabled={!authenticated || busy || loading} onClick={() => setReload(n => n + 1)}>Обновить разборы ↻</button>
    {draft && <form className="analysis-form" onSubmit={save} aria-label="Новый разбор">
      <h3>Новый разбор</h3>
      <label htmlFor="analysis-title">Название разбора</label>
      <input id="analysis-title" required maxLength={300} value={draft.title} disabled={busy} onChange={e => setDraft({ ...draft, title: e.target.value })} />
      <label htmlFor="source-type">Материал</label>
      <select id="source-type" value={draft.sourceType} disabled={busy} onChange={e => setDraft({ ...draft, sourceType: e.target.value as Draft['sourceType'] })}>
        {Object.entries(sourceNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <label htmlFor="analysis-text">Подготовленный текст</label>
      <textarea id="analysis-text" required rows={10} maxLength={20000} value={draft.text} disabled={busy} onChange={e => setDraft({ ...draft, text: e.target.value })} aria-describedby="source-hint" />
      <span id="source-hint" className="field-hint">{draft.text.length.toLocaleString('ru')}/20 000 · Без имён, контактов, ссылок на участников и узнаваемых личных подробностей.</span>
      <label htmlFor="preparation-note">Происхождение и разрешённое использование</label>
      <textarea id="preparation-note" required rows={3} maxLength={1000} value={draft.preparationNote} disabled={busy} onChange={e => setDraft({ ...draft, preparationNote: e.target.value })} placeholder="Например: собственный синтетический пример для проверки рассуждения." />
      <label className="confirmation"><input type="checkbox" required checked={draft.preparedTextConfirmed} disabled={busy} onChange={e => setDraft({ ...draft, preparedTextConfirmed: e.target.checked })} />
        <span>Текст подготовлен, не содержит идентифицирующих сведений; его использование разрешено.</span></label>
      <p className="small muted">Рабочий текст хранится 30 дней. После этого останутся метаданные разбора. Принятый текст в этом этапе нельзя перезаписать.</p>
      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="form-actions"><button className="primary" disabled={!authenticated || busy}>{busy ? 'Сохраняем разбор…' : 'Сохранить разбор'}</button>
        <button className="text-button" type="button" disabled={busy} onClick={() => replaceDraft(null)}>Отмена разбора</button></div>
      {!authenticated && <p className="small muted">Войдите выше — текст сохранён в этой форме.</p>}
    </form>}
    {selected && authenticated && <article className="analysis-detail" aria-label="Сохранённый разбор">
      <span className="tag">Закрытый черновик</span><h3>{selected.title}</h3>
      <p className="small muted">{selected.source?.type && sourceNames[selected.source.type]} · {date(selected.createdAt)}</p>
      {!selected.source ? <p className="notice">Это ручная карта без рабочего текста. Доводы доступны в разделе «Мои карты».</p> : selected.source.expired ? <p className="notice">Срок хранения рабочего текста истёк. Метаданные разбора сохранены.</p> : <>
        <h4>Подготовленный текст</h4><p className="preserve-lines source-text">{selected.source?.text}</p>
        <p className="small muted">Доступен до {date(selected.source?.expiresAt)}.</p>
      </>}
      {selected.source && <><h4>Происхождение и разрешённое использование</h4><p className="preserve-lines">{selected.source.preparationNote}</p></>}
    </article>}
  </section>;
}
