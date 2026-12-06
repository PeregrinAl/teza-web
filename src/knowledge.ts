import type { components } from './generated/api';
type Schema = components['schemas'];
export type Argument = Schema['ArgumentView'];
export type Origin = Argument['origin'];
export type Relation = Schema['RelationView'];
export type MapView = Schema['MapView'];
export type MapSummary = Schema['MapSummary'];
export type Catalogue = Schema['CatalogItem'];
export type AiJob = Schema['Job'];
export type AiStart = Schema['Start'];
export type SimilarArgument = Schema['Similar'];
export type ArgumentInput = Pick<Argument, 'conclusion' | 'premises' | 'conditions'>;
export interface KnowledgeStore {
  startAi?(map: MapView, input: Omit<AiStart, 'version'>): Promise<AiJob>;
  latestAi?(mapId: string): Promise<AiJob[]>;
  aiJob?(mapId: string, jobId: string): Promise<AiJob>;
  similar?(argumentId: string): Promise<SimilarArgument[]>;
  catalog(query: string, page: number): Promise<Catalogue[]>;
  publicGraph(id: string): Promise<MapView>;
  mine(page: number): Promise<MapSummary[]>;
  map(id: string): Promise<MapView>;
  create(questionTitle: string, questionId?: string): Promise<MapView>;
  visibility(map: MapView, visibility: MapView['visibility']): Promise<MapView>;
  saveArgument(map: MapView, input: ArgumentInput, id?: string): Promise<MapView>;
  deleteArgument(map: MapView, id: string): Promise<MapView>;
  addRelation(map: MapView, relation: Omit<Relation, 'id'>): Promise<MapView>;
  deleteRelation(map: MapView, id: string): Promise<MapView>;
}
const arg = (id: string, conclusion: string, premises: string, origin: Origin = 'manual', conditions = ''): Argument => ({ id, conclusion, premises, origin, conditions });
const seed: MapView[] = [
  { id: 'm1', questionId: 'q1', questionTitle: 'Стоит ли ограничивать автомобили в центре города?', title: 'Город, в котором удобно жить', visibility: 'public', version: 0, arguments: [
    arg('a1', 'Пешеходных улиц в центре должно быть больше', 'Меньше машин — меньше шума и больше места для прогулок.', 'manual', 'Если доступны общественный транспорт и маршруты для маломобильных людей.'),
    arg('a2', 'Ограничения могут осложнить доступ к центру', 'Не у всех жителей есть удобная альтернатива автомобилю.', 'social'),
    arg('a3', 'Изменения лучше начать с небольшого эксперимента', 'Временные ограничения позволяют проверить последствия до постоянных изменений.', 'ai'),
  ], relations: [{ id: 'r1', fromId: 'a2', toId: 'a1', type: 'rebuts' }, { id: 'r2', fromId: 'a3', toId: 'a1', type: 'supports' }] },
  { id: 'm2', questionId: 'q2', questionTitle: 'Как сделать школьный двор безопаснее?', title: 'Безопасная дорога в школу', visibility: 'public', version: 0, arguments: [arg('a4', 'Сначала стоит проверить временное ограничение движения', 'Пилот помогает обнаружить неудобства и скорректировать решение.')], relations: [] },
  { id: 'm3', questionId: 'q3', questionTitle: 'Нужна ли четырёхдневная рабочая неделя?', title: 'Мои заметки о работе', visibility: 'private', version: 0, arguments: [], relations: [] },
];
let maps = structuredClone(seed);
const own = new Set(['m1', 'm3']);
const copy = <T,>(v: T): T => structuredClone(v);
function update(m: MapView, change: (next: MapView) => void) {
  const next = copy(m); change(next); next.version++;
  maps = maps.map(x => x.id === m.id ? next : x); return Promise.resolve(copy(next));
}
export const demoStore: KnowledgeStore = {
  catalog: async (q, page) => {
    const questions = new Map<string, Catalogue>();
    maps.filter(m => m.visibility === 'public' && m.questionTitle.toLowerCase().includes(q.toLowerCase())).forEach(m => {
      const item = questions.get(m.questionId) || { id: m.questionId, title: m.questionTitle, argumentCount: 0 };
      item.argumentCount += m.arguments.length; questions.set(m.questionId, item);
    });
    return [...questions.values()].slice(page * 20, page * 20 + 20);
  },
  publicGraph: async id => { const found = maps.filter(m => m.questionId === id && m.visibility === 'public'); if (!found.length) throw new Error('Материал не найден или недоступен.'); return copy({ ...found[0], arguments: found.flatMap(m => m.arguments), relations: found.flatMap(m => m.relations) }); },
  mine: async page => maps.filter(m => own.has(m.id)).slice(page * 20, page * 20 + 20).map(m => ({ ...m, argumentCount: m.arguments.length })),
  map: async id => { const m = maps.find(m => m.id === id && own.has(id)); if (!m) throw new Error('Материал не найден или недоступен.'); return copy(m); },
  create: async (title, questionId) => { const m: MapView = { id: crypto.randomUUID(), questionId: questionId || crypto.randomUUID(), questionTitle: title, title, visibility: 'private', version: 0, arguments: [], relations: [] }; maps.push(m); own.add(m.id); return copy(m); },
  visibility: (m, visibility) => update(m, n => { n.visibility = visibility; }),
  saveArgument: (m, input, id) => update(m, n => { if (id) n.arguments = n.arguments.map(a => a.id === id ? { ...a, ...input } : a); else n.arguments.push({ ...input, id: crypto.randomUUID(), origin: 'manual' }); }),
  deleteArgument: (m, id) => update(m, n => { n.arguments = n.arguments.filter(a => a.id !== id); n.relations = n.relations.filter(r => r.fromId !== id && r.toId !== id); }),
  addRelation: (m, r) => update(m, n => { n.relations.push({ ...r, id: crypto.randomUUID() }); }),
  deleteRelation: (m, id) => update(m, n => { n.relations = n.relations.filter(r => r.id !== id); }),
};
export async function demoFill(m: MapView, origin: 'social' | 'ai') {
  return update(m, n => { n.arguments.push(arg(crypto.randomUUID(), origin === 'ai' ? 'Перед постоянным решением полезен небольшой эксперимент' : 'Важно учитывать людей, которым трудно менять привычный маршрут', origin === 'ai' ? 'Пробный период помогает увидеть последствия в реальных условиях.' : 'Альтернативные маршруты доступны не каждому.', origin)); });
}
export function demoSimilar(id: string) { return id === 'a3' ? [{ argument: seed[1].arguments[0], question: seed[1] }] : id === 'a4' ? [{ argument: seed[0].arguments[2], question: seed[0] }] : []; }
