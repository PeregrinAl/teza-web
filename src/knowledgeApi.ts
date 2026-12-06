import { request, write } from './api';
import type { components } from './generated/api';
import type { Catalogue, MapSummary, MapView, KnowledgeStore } from './knowledge';
const base = '/knowledge';
const mapPath = (m: MapView) => `${base}/maps/${encodeURIComponent(m.id)}`;
const json = <T,>(path: string, method: string, data: unknown) => write<T>(path, method, JSON.stringify(data), 'application/json');
export const realStore: KnowledgeStore = {
  startAi: (m, input) => json(`${mapPath(m)}/ai-jobs`, 'POST', { ...input, version: m.version } satisfies components['schemas']['Start']),
  latestAi: id => request(`${base}/maps/${encodeURIComponent(id)}/ai-jobs`),
  aiJob: (id, jobId) => request(`${base}/maps/${encodeURIComponent(id)}/ai-jobs/${encodeURIComponent(jobId)}`),
  similar: id => request(`${base}/public/arguments/${encodeURIComponent(id)}/similar`),
  catalog: (q, page) => request<Catalogue[]>(`${base}/public/questions?q=${encodeURIComponent(q)}&page=${page}`),
  publicGraph: async id => {
    const graph = await request<components['schemas']['PublicGraph']>(`${base}/public/questions/${encodeURIComponent(id)}`);
    return { ...graph, id: graph.questionId, title: graph.questionTitle, visibility: 'public', version: 0 };
  },
  mine: page => request<MapSummary[]>(`${base}/maps?page=${page}`),
  map: id => request<MapView>(`${base}/maps/${encodeURIComponent(id)}`),
  create: (questionTitle, questionId) => json<MapView>(`${base}/maps`, 'POST', { questionTitle, questionId } satisfies components['schemas']['CreateMap']),
  visibility: (m, visibility) => json<MapView>(`${mapPath(m)}/visibility`, 'PATCH', { version: m.version, visibility } satisfies components['schemas']['VisibilityChange']),
  saveArgument: (m, input, id) => json<MapView>(`${mapPath(m)}/arguments${id ? `/${encodeURIComponent(id)}` : ''}`, id ? 'PATCH' : 'POST', { ...input, version: m.version } satisfies components['schemas']['ArgumentChange']),
  deleteArgument: (m, id) => write<MapView>(`${mapPath(m)}/arguments/${encodeURIComponent(id)}?version=${m.version}`, 'DELETE'),
  addRelation: (m, relation) => json<MapView>(`${mapPath(m)}/relations`, 'POST', { ...relation, version: m.version } satisfies components['schemas']['RelationChange']),
  deleteRelation: (m, id) => write<MapView>(`${mapPath(m)}/relations/${encodeURIComponent(id)}?version=${m.version}`, 'DELETE'),
};
