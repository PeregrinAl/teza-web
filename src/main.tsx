import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import KnowledgeApp from './KnowledgeApp';
import { demoStore } from './knowledge';
import { realStore } from './knowledgeApi';
import './styles.css';
function Root() {
  const [demo, setDemo] = useState(window.location.hash.startsWith('#/demo'));
  useEffect(() => { const change = () => setDemo(window.location.hash.startsWith('#/demo')); window.addEventListener('hashchange', change); return () => window.removeEventListener('hashchange', change); }, []);
  return <KnowledgeApp key={String(demo)} demo={demo} store={demo ? demoStore : realStore} />;
}
createRoot(document.getElementById('root')!).render(<StrictMode><Root /></StrictMode>);
