import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import LegacyApp, { Login } from './App';
import { api, ApiError, errorMessage, type Editor } from './api';
import { demoStore, demoFill, demoSimilar, type AiJob, type SimilarArgument, type KnowledgeStore, type MapView, type MapSummary, type Catalogue, type Argument, type ArgumentInput, type Relation } from './knowledge';
import './knowledge.css';
import ArgumentGraph from './ArgumentGraph';
const origins = { manual: 'Вручную', social: 'Из комментариев', ai: 'Создан AI' };
const labels = { supports: 'Поддерживает', rebuts: 'Возражает выводу', undercuts: 'Оспаривает переход' };
const blank = (): ArgumentInput => ({ conclusion: '', premises: '', conditions: '' });
const failure = (e: unknown) => e instanceof Error && !(e instanceof ApiError) ? e.message : errorMessage(e);
export default function KnowledgeApp({ store = demoStore, demo = true }: { store?: KnowledgeStore; demo?: boolean }) {
  const routeValue = () => window.location.hash.replace(/^#\/?(?:demo\/)?/, '') || 'catalog';
  const [route, setRoute] = useState(routeValue);
  const [editor, setEditor] = useState<Editor | null>(demo ? { username: 'demo' } : null);
  const [login, setLogin] = useState(false);
  const [checkingSession, setCheckingSession] = useState(!demo);
  const [query, setQuery] = useState(''); const [searchInput, setSearchInput] = useState(''); const [page, setPage] = useState(0);
  const [items, setItems] = useState<Catalogue[]>([]); const [mine, setMine] = useState<MapSummary[]>([]);
  const [map, setMap] = useState<MapView | null>(null); const [selected, setSelected] = useState<Argument | null>(null);
  const [draft, setDraft] = useState<ArgumentInput | null>(null); const [editId, setEditId] = useState<string>();
  const [create, setCreate] = useState(false); const [question, setQuestion] = useState('');
  const [fill, setFill] = useState<'social' | 'ai' | null>(null); const [comments, setComments] = useState('');
  const [prepared, setPrepared] = useState(false);
  const [sourceType, setSourceType] = useState<'synthetic' | 'prepared'>('synthetic');
  const [preparationNote, setPreparationNote] = useState('');
  const [job, setJob] = useState<AiJob | null>(null);
  const [similar, setSimilar] = useState<SimilarArgument[]>([]);
  const [similarLoading, setSimilarLoading] = useState(false);
  const [similarError, setSimilarError] = useState('');
  const aiActive = job?.status === 'queued' || job?.status === 'running';
  const [link, setLink] = useState(false); const [fromId, setFromId] = useState(''); const [toId, setToId] = useState('');
  const [relationType, setRelationType] = useState<Relation['type']>('supports');
  const [view, setView] = useState<'map' | 'list'>('map'); const [zoom, setZoom] = useState(1);
  const [busy, setBusy] = useState(false); const [loading, setLoading] = useState(false);
  const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [reload, setReload] = useState(0);
  const personal = route.startsWith('maps/'); const listMine = route === 'mine';
  const hasDraft = !!draft || create || !!fill || link;
  function clearForms() { setDraft(null); setCreate(false); setFill(null); setLink(false); }
  function go(next: string) {
    if (busy || (hasDraft && !window.confirm('Отменить несохранённые изменения?'))) return;
    window.location.hash = `/${demo ? 'demo/' : ''}${next}`;
  }
  useEffect(() => { const listener = () => { setRoute(routeValue()); clearForms(); setPage(0); setNotice(''); }; window.addEventListener('hashchange', listener); return () => window.removeEventListener('hashchange', listener); }, []);
  useEffect(() => { const timer = window.setTimeout(() => { setQuery(searchInput); setPage(0); }, 350); return () => clearTimeout(timer); }, [searchInput]);
  useEffect(() => { let active = true; if (!demo) api.me().then(u => { if (active) setEditor(u); }).catch(() => {}).finally(() => { if (active) setCheckingSession(false); }); return () => { active = false; }; }, [demo]);
  useEffect(() => { if (!hasDraft) return; const warn = (e: BeforeUnloadEvent) => e.preventDefault(); window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn); }, [hasDraft]);
  useEffect(() => {
    let active = true; setLoading(true); setError(''); setMap(null); setSelected(null); setZoom(1);
    const work = route === 'catalog' ? store.catalog(query, page).then(v => { if (active) setItems(v); })
      : listMine ? (editor ? store.mine(page).then(v => { if (active) setMine(v); }) : Promise.resolve())
      : route.startsWith('questions/') ? store.publicGraph(route.split('/')[1]).then(v => { if (active) setMap(v); })
      : personal ? (editor ? store.map(route.split('/')[1]).then(v => { if (active) setMap(v); }) : Promise.resolve()) : Promise.resolve();
    work.catch(e => { if (active) setError(failure(e)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [store, route, query, page, reload, editor]);
  useEffect(() => {
    let active = true; setJob(null);
    if (!demo && personal && map && store.latestAi) store.latestAi(map.id).then(jobs => { if (active) setJob(jobs[0] || null); }).catch(e => { if (active) setError(failure(e)); });
    return () => { active = false; };
  }, [demo, personal, map?.id, map?.version, store]);
  useEffect(() => {
    if (!job || !aiActive || !store.aiJob) return;
    let active = true;
    const timer = window.setTimeout(() => {
      store.aiJob!(job.mapId, job.id).then(async next => {
        if (!active) return;
        setJob(next);
        if (next.status !== 'queued' && next.status !== 'running') {
          const updated = await store.map(job.mapId);
          if (active) { setMap(updated); setSelected(null); }
        }
      }).catch(e => { if (active) { setError(failure(e)); setJob(current => current ? { ...current } : null); } });
    }, 2000);
    return () => { active = false; window.clearTimeout(timer); };
  }, [job, aiActive, store]);
  useEffect(() => {
    let active = true; setSimilar([]); setSimilarError(''); setSimilarLoading(false);
    if (!demo && selected && store.similar) {
      setSimilarLoading(true);
      store.similar(selected.id).then(items => { if (active) setSimilar(items); }).catch(e => { if (active) setSimilarError(failure(e)); }).finally(() => { if (active) setSimilarLoading(false); });
    }
    return () => { active = false; };
  }, [demo, selected?.id, job?.status, map?.version, store]);
  async function startAi(operation: 'generate' | 'extract' | 'embeddings') {
    if (!map || !store.startAi) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const started = await store.startAi(map, { operation, ...(operation === 'extract' ? { text: comments, sourceType, preparationNote, preparedTextConfirmed: prepared } : {}) });
      setJob(started);
      if (started.status !== 'queued' && started.status !== 'running') setMap(await store.map(map.id));
      clearForms(); setComments(''); setPrepared(false); setPreparationNote('');
    } catch (e) { setError(failure(e)); } finally { setBusy(false); }
  }
  async function change(work: () => Promise<MapView>, message: string) {
    setBusy(true); setError(''); setNotice('');
    try { setMap(await work()); setSelected(null); clearForms(); setComments(''); setNotice(message); }
    catch (e) { setError(failure(e)); if (e instanceof ApiError && e.status === 401) setLogin(true); } finally { setBusy(false); }
  }
  async function createMap(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try { const m = await store.create(map?.questionTitle || question.trim(), map?.questionId); clearForms(); window.location.hash = `/${demo ? 'demo/' : ''}maps/${m.id}`; setNotice('Карта создана. Пока её видите только вы.'); }
    catch (e) { setError(failure(e)); } finally { setBusy(false); }
  }
  function add() { setDraft(blank()); setEditId(undefined); setSelected(null); setError(''); }
  if (route === 'workspace') return <><LegacyApp /><div className="legacy-back"><button className="text-button" onClick={() => go('catalog')}>← Каталог и карты</button></div></>;
  return <>
    <a className="skip-link" href="#content" onClick={e => { e.preventDefault(); document.getElementById('content')?.focus(); }}>К содержимому</a>
    {demo && <div className="demo-bar"><strong>Деморежим</strong><span>Синтетические данные · изменения до перезагрузки · AI не подключён</span><a href="#/catalog">Настоящий сервис ↗</a></div>}
    <header className="site-header knowledge-header"><a className="brand" href={`#/${demo ? 'demo/' : ''}catalog`} onClick={e => { e.preventDefault(); go('catalog'); }}>teza<span className="brand-dot">✳</span></a><nav aria-label="Основная навигация"><button className={route === 'catalog' ? 'nav-active' : ''} onClick={() => go('catalog')}>Исследовать</button><button className={listMine || personal ? 'nav-active' : ''} onClick={() => go('mine')}>Мои карты</button></nav>
      {editor ? <button className="text-button account" disabled={busy} onClick={async () => { if (hasDraft && !window.confirm('Выйти и отменить ввод?')) return; try { if (!demo) await api.logout(); setEditor(null); clearForms(); window.location.hash = `/${demo ? 'demo/' : ''}catalog`; } catch (e) { setError(failure(e)); } }}>Выйти ↗</button> : <button className="outline account" disabled={checkingSession} onClick={() => setLogin(true)}>Войти ↗</button>}
    </header>
    <main id="content" tabIndex={-1} className="container knowledge-main">
      {login && <div className="modal-shade"><div className="dialog" role="dialog" aria-modal="true" aria-label="Вход"><button className="text-button close-dialog" onClick={() => setLogin(false)}>Закрыть ✕</button>{demo ? <button className="primary" onClick={() => { setEditor({ username: 'demo' }); setLogin(false); }}>Войти в деморежим</button> : <Login onLogin={u => { if (!editor || editor.username !== u.username) setEditor(u); setLogin(false); }} />}</div></div>}
      {error && <div className="notice error" role="alert">{error} <button className="text-button" disabled={busy} onClick={() => setReload(n => n + 1)}>Перечитать данные</button></div>}
      {notice && <p className="notice success" role="status">{notice}</p>}
      {route === 'catalog' && <>
        <section className="explore-hero"><div><span className="eyebrow">ОДИН ВОПРОС · РАЗНЫЕ ТОЧКИ ЗРЕНИЯ</span><h1>Разберитесь<br /><em>в доводах.</em></h1><p className="muted">Исследуйте, что поддерживает идею и что ей возражает.<br />Начните с вопроса, который вам интересен.</p><a className="primary duel-entry" href="#/duel-demo">Попробовать дуэль <span>↗</span></a></div><div className="hero-aside"><span className="eyebrow">НЕ СПЕШИТЕ С ВЫВОДОМ</span><p>За каждой позицией —<br />свои основания.</p><div className="mini-path"><span>Вопрос</span><b>→</b><span>Довод</span><b>→</b><span>Новый взгляд</span></div></div></section>
        <label className="search-box" htmlFor="search"><span aria-hidden="true">⌕</span><input id="search" type="search" placeholder="Какой вопрос вы хотите исследовать?" value={searchInput} onChange={e => setSearchInput(e.target.value)} /><span className="search-note">ПОИСК ПО ВОПРОСАМ</span></label>
        <div className="section-bar"><span>ОБЩАЯ БАЗА · ПУБЛИЧНЫЕ КАРТЫ</span><button className="text-button" onClick={() => { if (editor) { setQuestion(''); setCreate(true); } else setLogin(true); }}>＋ Свой вопрос</button></div>
        {!loading && !error && (items.length ? <div className="catalog-grid">{items.map((q, i) => <button className="catalog-card" key={q.id} onClick={() => go(`questions/${q.id}`)}><span className="card-number">{String(page * 20 + i + 1).padStart(2, '0')} / ВОПРОС</span><h2>{q.title}</h2><div><span>{q.argumentCount} доводов</span><span>Исследовать ↗</span></div></button>)}</div> : <Empty title={query ? 'Ничего не нашлось' : 'Здесь появятся публичные карты'} text={query ? 'Попробуйте другую формулировку.' : 'Создайте свою карту и откройте её для всех.'} />)}
      </>}
      {listMine && <><div className="workspace-heading"><div><span className="eyebrow">ВАШЕ ПРОСТРАНСТВО</span><h1>Мои карты</h1><p className="muted">Сохраняйте мысли. Делитесь ими, когда захотите.</p></div>{editor && <button className="primary" onClick={() => { setQuestion(''); setCreate(true); }}>＋ Новая карта</button>}</div>
        {!editor ? checkingSession ? <p className="loading" role="status">Проверяем сессию…</p> : <Empty title="Ваши карты доступны после входа" text="Публичную базу можно читать без учётной записи."><button className="primary" onClick={() => setLogin(true)}>Войти</button></Empty> : !loading && !error && (mine.length ? <ul className="question-list">{mine.map(m => <li key={m.id}><button className="question-row" onClick={() => go(`maps/${m.id}`)}><span className="row-body"><span className={`tag visibility-tag ${m.visibility}`}>{m.visibility === 'private' ? 'Только вы' : 'Для всех'}</span><strong>{m.questionTitle}</strong><span className="muted small">{m.argumentCount} доводов · {m.title}</span></span><span className="row-arrow">↗</span></button></li>)}</ul> : <Empty title="Первая карта — за вами" text="Достаточно одного вопроса. Доводы можно добавить позже." />)}
        {!demo && editor && <button className="text-button legacy-link" onClick={() => go('workspace')}>Вопросы и подготовленные тексты →</button>}
      </>}
      {loading && <p role="status" className="loading">Загружаем…</p>}
      {personal && !editor && checkingSession && <p className="loading" role="status">Проверяем сессию…</p>}
      {personal && !editor && !checkingSession && <Empty title="Карта недоступна без входа" text="Войдите в свою учётную запись."><button className="primary" onClick={() => setLogin(true)}>Войти</button></Empty>}
      {map && !loading && <>
        <button className="text-button" onClick={() => go(personal ? 'mine' : 'catalog')}>← {personal ? 'Мои карты' : 'Все вопросы'}</button>
        <div className="map-heading"><div><span className="eyebrow">{personal ? 'ЛИЧНАЯ КАРТА' : 'ОБЩАЯ КАРТА · ПУБЛИЧНЫЕ ВКЛАДЫ'}</span><h1>{map.questionTitle}</h1><p className="muted">{personal ? 'Добавляйте свои доводы и связывайте их между собой.' : 'Откройте довод, чтобы увидеть его основания и связи.'}</p></div>
          {personal ? <label className={`visibility-label visibility-${map.visibility}`} htmlFor="visibility">Кто видит карту<select id="visibility" value={map.visibility} disabled={busy} onChange={e => { const v = e.target.value as MapView['visibility']; if (v === 'public' && !window.confirm('Открыть доводы карты для всех? Рабочие исходники останутся закрытыми.')) return; void change(() => store.visibility(map, v), v === 'public' ? 'Карта открыта для всех.' : 'Карту снова видите только вы.'); }}><option value="private">Только я</option><option value="public">Все</option></select></label> : <button className="outline" onClick={() => editor ? setCreate(true) : setLogin(true)}>＋ Моя карта вопроса</button>}
        </div>
        <div className="map-toolbar"><div className="segmented" aria-label="Вид карты"><button aria-pressed={view === 'map'} onClick={() => setView('map')}>Карта</button><button aria-pressed={view === 'list'} onClick={() => setView('list')}>Список</button></div><span className="muted small">{map.arguments.length} доводов · {map.relations.length} связей</span>{personal && <button className="primary" disabled={busy || hasDraft} onClick={add}>＋ Добавить довод</button>}</div>
        {personal && <div className="fill-options"><span className="small muted">Ещё способы наполнения</span><button className="text-button" disabled={busy || hasDraft || aiActive} onClick={() => setFill('social')}>Из комментариев ↗</button><button className="text-button" disabled={busy || hasDraft || aiActive} onClick={() => setFill('ai')}>Сгенерировать доводы ✳</button></div>}
        {!demo && personal && <div className="fill-options"><button className="text-button" disabled={busy || aiActive || !map.arguments.length} onClick={() => void startAi('embeddings')}>Обновить похожесть</button><span className="small muted">До 12 доводов за запуск; просмотр не вызывает AI.</span></div>}
        {!demo && personal && job && <p role="status" className={`notice ${job.status === 'failed' ? 'error' : ''}`}>{aiActive ? 'AI обрабатывает задание… Можно обновить страницу: статус сохранён.' : job.message}</p>}
        <div className={selected || draft || fill || link ? 'map-workspace details-open' : 'map-workspace'}>
          <section className={`argument-canvas ${view === 'map' ? 'graph-view' : 'list-view'}`} aria-label="Карта доводов">
            {view === 'map' && !!map.arguments.length && <ArgumentGraph key={map.id} map={map} selectedId={selected?.id} zoom={zoom} setZoom={setZoom} editable={personal} busy={busy} removeRelation={r => { if (window.confirm('Удалить эту связь?')) void change(() => store.deleteRelation(map, r.id), 'Связь удалена.'); }} open={a => { if (hasDraft && !window.confirm('Отменить несохранённые изменения?')) return; clearForms(); setSelected(a); }} />}
            {map.arguments.length ? view === 'list' && <div className="argument-grid" >{map.arguments.map((a, i) => <button key={a.id} className={`argument-node ${selected?.id === a.id ? 'node-selected' : ''}`} onClick={() => { if (hasDraft && !window.confirm('Отменить несохранённые изменения?')) return; clearForms(); setSelected(a); }}><div className="node-top"><span>ДОВОД {String(i + 1).padStart(2, '0')}</span><span>{origins[a.origin]}</span></div><h3>{a.conclusion}</h3>{a.premises && <p>{a.premises}</p>}<div className="node-bottom">{map.relations.filter(r => r.fromId === a.id || r.toId === a.id).length} связей <span>Открыть ↗</span></div></button>)}</div> : <Empty title="Пока нет доводов" text={personal ? 'Запишите первую мысль — без анкет и сложной разметки.' : 'В этой публичной карте ещё нет доводов.'}>{personal && <button className="outline" onClick={add} disabled={hasDraft}>Добавить первый довод</button>}</Empty>}
            {view === 'list' && !!map.relations.length && <div className="relation-list" aria-label="Связи доводов">{map.relations.map(r => <div key={r.id}><button onClick={() => setSelected(map.arguments.find(a => a.id === r.fromId) || null)}>{map.arguments.find(a => a.id === r.fromId)?.conclusion}</button><strong>{labels[r.type]} →</strong><button onClick={() => setSelected(map.arguments.find(a => a.id === r.toId) || null)}>{map.arguments.find(a => a.id === r.toId)?.conclusion}</button>{personal && <button aria-label="Удалить связь" disabled={busy} onClick={() => { if (window.confirm('Удалить эту связь?')) void change(() => store.deleteRelation(map, r.id), 'Связь удалена.'); }}>✕</button>}</div>)}</div>}
            {personal && map.arguments.length > 1 && <button className="text-button canvas-add-link" disabled={busy || hasDraft} onClick={() => { setSelected(null); setFromId(map.arguments[0].id); setToId(map.arguments[1].id); setLink(true); }}>＋ Связать доводы</button>}
          </section>
          {selected && <aside className="detail-card"><PanelTop title="ДОВОД" close={() => setSelected(null)} /><span className="tag">{origins[selected.origin]}</span><h2>{selected.conclusion}</h2><h3>На чём основан</h3><p className="preserve-lines">{selected.premises || 'Основания пока не указаны.'}</p>{selected.conditions && <><h3>При каких условиях</h3><p className="preserve-lines">{selected.conditions}</p></>}<p className="small muted">Подтверждающие источники пока не добавлены.</p>
            {personal && <div className="detail-actions"><button className="outline" disabled={busy} onClick={() => { setDraft({ conclusion: selected.conclusion, premises: selected.premises, conditions: selected.conditions }); setEditId(selected.id); setSelected(null); }}>Изменить</button><button className="text-button danger" disabled={busy} onClick={() => { if (window.confirm('Удалить довод и все его связи?')) void change(() => store.deleteArgument(map, selected.id), 'Довод удалён.'); }}>Удалить</button></div>}
            {!demo && <div className="similar-section"><h3>Похожие аргументы</h3><p className="small muted">Близость содержания, не оценка истинности. Только публичные доводы.</p>{similarLoading ? <p role="status">Загружаем…</p> : similarError ? <p role="alert">{similarError}</p> : similar.length ? similar.map(s => <button className="similar-card" key={s.argumentId} onClick={() => go(`questions/${s.questionId}`)}><strong>{s.conclusion}</strong><span>Вопрос: {s.questionTitle} ↗</span><small>{s.type} · cosine {s.score.toFixed(3)} · {s.model}</small></button>) : <p className="small">Публичных похожих доводов пока нет. {personal && (map.visibility === 'private' ? 'Закрытая карта не участвует в публичной похожести.' : 'Обновите похожесть, если доводы ещё не обработаны.')}</p>}</div>}
            {demo && <div className="similar-section"><h3>Похожие доводы</h3><p className="small muted">Демонстрационные связи · без семантического сравнения</p>{demoSimilar(selected.id).length ? demoSimilar(selected.id).map(s => <button className="similar-card" key={s.argument.id} onClick={() => go(`questions/${s.question.questionId}`)}><strong>{s.argument.conclusion}</strong><span>Вопрос: {s.question.questionTitle} ↗</span><small>similar_to · demo-v1 · отдельный оригинал</small></button>) : <p className="small">В этом примере похожих доводов нет.</p>}</div>}
          </aside>}
          {draft && <aside className="detail-card"><PanelTop title={editId ? 'ИЗМЕНИТЬ ДОВОД' : 'НОВЫЙ ДОВОД'} close={() => { if (window.confirm('Отменить ввод довода?')) setDraft(null); }} /><h2>В чём ваша мысль?</h2><form onSubmit={e => { e.preventDefault(); void change(() => store.saveArgument(map, { ...draft, conclusion: draft.conclusion.trim() }, editId), 'Довод сохранён.'); }}><label htmlFor="conclusion">Довод <span className="required-note">обязательно</span></label><textarea autoFocus id="conclusion" required maxLength={2000} rows={4} value={draft.conclusion} onChange={e => setDraft({ ...draft, conclusion: e.target.value })} disabled={busy} placeholder="Сформулируйте мысль своими словами…" /><details open={!!editId || undefined}><summary>Добавить основания и условия</summary><label htmlFor="premises">Почему вы так считаете? <span className="optional-note">необязательно</span></label><textarea id="premises" rows={4} maxLength={8000} value={draft.premises} disabled={busy} onChange={e => setDraft({ ...draft, premises: e.target.value })} /><label htmlFor="conditions">При каких условиях? <span className="optional-note">необязательно</span></label><textarea id="conditions" rows={2} maxLength={2000} value={draft.conditions} disabled={busy} onChange={e => setDraft({ ...draft, conditions: e.target.value })} /></details><button className="primary full" disabled={busy || !draft.conclusion.trim()}>{busy ? 'Сохраняем…' : 'Сохранить довод'}</button></form></aside>}
          {link && <aside className="detail-card"><PanelTop title="НОВАЯ СВЯЗЬ" close={() => setLink(false)} /><h2>Как связаны доводы?</h2><form onSubmit={e => { e.preventDefault(); void change(() => store.addRelation(map, { fromId, toId, type: relationType }), 'Связь сохранена.'); }}><label htmlFor="from">Этот довод</label><select id="from" value={fromId} onChange={e => setFromId(e.target.value)}>{map.arguments.map(a => <option key={a.id} value={a.id}>{a.conclusion}</option>)}</select><label htmlFor="relation-type">Связь</label><select id="relation-type" value={relationType} onChange={e => setRelationType(e.target.value as Relation['type'])}>{Object.entries(labels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><label htmlFor="to">С этим доводом</label><select id="to" value={toId} onChange={e => setToId(e.target.value)}>{map.arguments.map(a => <option key={a.id} value={a.id}>{a.conclusion}</option>)}</select>{fromId === toId && <p className="small">Выберите два разных довода.</p>}<button className="primary full" disabled={busy || fromId === toId}>Сохранить связь</button></form></aside>}
          {fill && <aside className="detail-card"><PanelTop title={fill === 'ai' ? 'ДОПОЛНИТЬ КАРТУ' : 'ИЗ КОММЕНТАРИЕВ'} close={() => setFill(null)} /><h2>{fill === 'ai' ? 'Ещё одна точка зрения' : 'Доводы из обсуждения'}</h2>{demo ? <><p className="notice">Это демонстрация. Кнопка добавит синтетический довод. Введённый текст не обрабатывается и никуда не отправляется.</p>{fill === 'social' && <><label htmlFor="comments">Попробуйте вставку</label><textarea id="comments" maxLength={20000} rows={5} value={comments} onChange={e => setComments(e.target.value)} placeholder="Только синтетический пример, без личных данных" /></>}<button className="primary full" disabled={busy} onClick={() => void change(() => demoFill(map, fill), 'Демонстрационный довод добавлен в карту.')}>Добавить пример в карту</button></> : <><p className="small muted">AI добавит до шести доводов и связей. Проверьте смысл перед публикацией.</p>{fill === 'social' && <><label htmlFor="comments">Подготовленный текст</label><textarea id="comments" maxLength={20000} rows={7} value={comments} onChange={e => setComments(e.target.value)} placeholder="Без имён, контактов, ссылок на участников и узнаваемых подробностей" /><label htmlFor="source-type">Тип материала</label><select id="source-type" value={sourceType} onChange={e => setSourceType(e.target.value as 'synthetic' | 'prepared')}><option value="synthetic">Синтетический пример</option><option value="prepared">Разрешённый обезличенный материал</option></select><label htmlFor="preparation-note">Основание и подготовка</label><textarea id="preparation-note" maxLength={1000} rows={2} value={preparationNote} onChange={e => setPreparationNote(e.target.value)} placeholder="Без личных данных: почему материал допустим и как подготовлен" /><label><input type="checkbox" checked={prepared} onChange={e => setPrepared(e.target.checked)} /> Подтверждаю право передать материал AI, отсутствие идентифицирующих сведений и готовность к публикации обезличенного пересказа.</label><p className="small muted">Извлечение выполняет AI; происхождение доводов — комментарии. Исходный текст не сохраняется и не публикуется. Неявные основания не достраиваются.</p></>}<button className="primary full" disabled={busy || aiActive || (fill === 'social' && (!prepared || !comments.trim() || !preparationNote.trim()))} onClick={() => void startAi(fill === 'ai' ? 'generate' : 'extract')}>{fill === 'ai' ? 'Сгенерировать доводы' : 'Извлечь доводы'}</button></>}</aside>}
        </div>
      </>}
      {(route === 'catalog' || listMine) && <nav className="pagination" aria-label="Страницы"><button className="outline" disabled={page === 0 || loading} onClick={() => setPage(p => p - 1)}>← Назад</button><span>Страница {page + 1}</span><button className="outline" disabled={loading || (listMine ? mine.length : items.length) < 20} onClick={() => setPage(p => p + 1)}>Далее →</button></nav>}
      {create && <div className="modal-shade"><section className="dialog detail-card" role="dialog" aria-modal="true" aria-labelledby="create-title"><PanelTop title="НОВАЯ ЛИЧНАЯ КАРТА" close={() => setCreate(false)} /><h2 id="create-title">С какого вопроса начнём?</h2><form onSubmit={createMap}><label htmlFor="question-title">Вопрос</label><textarea autoFocus id="question-title" required maxLength={300} rows={3} disabled={busy || !!map} value={map?.questionTitle || question} onChange={e => setQuestion(e.target.value)} placeholder="Например: как сделать город удобнее?" /><p className="small muted">Карта будет закрытой. Открыть её для всех можно в любой момент.</p><button className="primary full" disabled={busy || !(map?.questionTitle || question.trim())}>{busy ? 'Создаём…' : 'Создать карту'}</button></form></section></div>}
    </main><footer className="site-footer"><span className="brand footer-brand">teza<span className="brand-dot">✳</span></span><span>Меньше поспешных выводов. Больше понимания.</span>{!demo && <a href="#/demo/catalog">Попробовать демо ↗</a>}</footer>
  </>;
}
function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) { return <div className="empty-state"><span className="empty-mark">✳</span><h2>{title}</h2><p className="muted">{text}</p>{children}</div>; }
function PanelTop({ title, close }: { title: string; close: () => void }) { return <div className="editor-top"><span className="eyebrow">{title}</span><button className="text-button" aria-label="Закрыть панель" onClick={close}>✕</button></div>; }
