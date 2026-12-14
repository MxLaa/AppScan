import { mergeProducts } from "./logic.js";

const KEY = "appscan";
const empty = () => ({ store: null, comparisons: {} });

export function createStorage(backend = globalThis.localStorage) {
  const load = () => {
    try {
      const d = JSON.parse(backend.getItem(KEY));
      return d && typeof d === "object" ? { ...empty(), ...d } : empty();
    } catch {
      return empty();
    }
  };
  const save = d => backend.setItem(KEY, JSON.stringify(d));
  const norm = s => s.trim().toLowerCase();

  return {
    getStore: () => load().store,
    setStore(name) {
      const d = load();
      d.store = name;
      save(d);
    },
    listComparisons: store => load().comparisons[store] || [],
    saveComparison(store, name, products, { replace = false, unit = "100g" } = {}) {
      const d = load();
      const list = d.comparisons[store] || (d.comparisons[store] = []);
      let c = list.find(x => norm(x.name) === norm(name));
      if (c) {
        c.products = replace ? products : mergeProducts(c.products, products);
        c.unit = unit;
      } else list.push((c = { name: name.trim(), products, unit }));
      save(d);
      return c;
    },
  };
}
