import { useSyncExternalStore } from 'react';
import { LIMITS, createScenario, readScenario, type Scenario } from '@/lib/river-training';

const KEY = 'riversight.river-training.scenarios.v1';

export interface ScenarioState {
  scenarios: Scenario[];
  activeId: string | null;
  /** Shown to the user when the browser refuses to save or stored data was damaged. */
  problem: string | null;
}

const EMPTY: ScenarioState = { scenarios: [], activeId: null, problem: null };
let state: ScenarioState = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load(): ScenarioState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const file = JSON.parse(raw) as { scenarios?: unknown; activeId?: unknown };
    const list = Array.isArray(file.scenarios) ? file.scenarios.slice(0, LIMITS.scenarios) : [];
    const scenarios = list.map(readScenario).filter((s): s is Scenario => s !== null);
    const activeId = scenarios.find((s) => s.id === file.activeId)?.id ?? scenarios[0]?.id ?? null;
    const lost = list.length - scenarios.length;
    return { scenarios, activeId, problem: lost > 0 ? `${lost} saved case(s) could not be read.` : null };
  } catch {
    return { ...EMPTY, problem: 'Saved cases could not be read in this browser.' };
  }
}

function commit(next: Omit<ScenarioState, 'problem'>) {
  let problem: string | null = null;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    problem = 'This browser could not save your changes. Export the case to keep it.';
  }
  state = { ...next, problem };
  listeners.forEach((l) => l());
}

const now = () => new Date().toISOString();

export const scenarioStore = {
  getSnapshot(): ScenarioState {
    if (!loaded) { state = load(); loaded = true; }
    return state;
  },
  getServerSnapshot: () => EMPTY,
  subscribe(listener: () => void) {
    // Keeps two open tabs in step.
    const onStorage = (e: StorageEvent) => {
      if (e.key !== KEY) return;
      state = load();
      listeners.forEach((l) => l());
    };
    listeners.add(listener);
    window.addEventListener('storage', onStorage);
    return () => { listeners.delete(listener); window.removeEventListener('storage', onStorage); };
  },
  /** Returns false when the scenario limit is reached. */
  add(s: Scenario): boolean {
    if (state.scenarios.length >= LIMITS.scenarios) return false;
    commit({ scenarios: [...state.scenarios, s], activeId: s.id });
    return true;
  },
  create(): boolean {
    return scenarioStore.add(createScenario(`Case ${state.scenarios.length + 1}`, crypto.randomUUID(), now()));
  },
  duplicate(s: Scenario): boolean {
    const t = now();
    return scenarioStore.add({ ...s, id: crypto.randomUUID(), name: `${s.name} copy`.slice(0, LIMITS.shortText), createdAt: t, updatedAt: t });
  },
  import(s: Scenario): boolean {
    return scenarioStore.add({ ...s, id: crypto.randomUUID() });
  },
  select(id: string) { commit({ scenarios: state.scenarios, activeId: id }); },
  update(id: string, change: Partial<Omit<Scenario, 'id' | 'createdAt' | 'updatedAt'>>) {
    commit({ scenarios: state.scenarios.map((s) => (s.id === id ? { ...s, ...change, updatedAt: now() } : s)), activeId: state.activeId });
  },
  remove(id: string) {
    const scenarios = state.scenarios.filter((s) => s.id !== id);
    commit({ scenarios, activeId: scenarios[0]?.id ?? null });
  },
};

const NO_CASES: Scenario[] = [];
/** Every saved engineering case. */
export const useCases = () => useSyncExternalStore(scenarioStore.subscribe, () => scenarioStore.getSnapshot().scenarios, () => NO_CASES);
