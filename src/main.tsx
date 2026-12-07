import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import KnowledgeApp from './KnowledgeApp';
import DuelDemo from './duel/DuelDemo';
import { demoStore } from './knowledge';
import { realStore } from './knowledgeApi';
import './styles.css';
function Root() {
  const [route, setRoute] = useState(window.location.hash);
  const demo = route.startsWith('#/demo');
  useEffect(() => { const change = () => setRoute(window.location.hash); window.addEventListener('hashchange', change); return () => window.removeEventListener('hashchange', change); }, []);
  if (route === '#/duel-demo') return <DuelDemo />;
  return <KnowledgeApp key={String(demo)} demo={demo} store={demo ? demoStore : realStore} />;
}
createRoot(document.getElementById('root')!).render(<StrictMode><Root /></StrictMode>);
