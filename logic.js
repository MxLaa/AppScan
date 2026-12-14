const GENERIC = new Set([
  "en:foods",
  "en:beverages",
  "en:plant-based-foods-and-beverages",
  "en:plant-based-foods",
  "en:snacks",
  "en:sweet-snacks",
  "en:salty-snacks",
  "en:breakfasts",
  "en:meals",
]);

export function num(v) {
  if (v === null || v === undefined || v === "") return null;
  const x = Number(v);
  return Number.isFinite(x) ? x : null;
}

export function valueOf(product, unit = "100g") {
  if (unit !== "portion") return product.kcal;
  if (product.kcal == null || !product.portion) return null;
  return Math.round((product.kcal * product.portion) / 100);
}

export function kcalFrom(n = {}) {
  n = n || {};
  const kcal = num(n["energy-kcal_100g"]);
  if (kcal !== null) return Math.round(kcal);
  const kj = num(n["energy-kj_100g"]) ?? num(n["energy_100g"]);
  return kj !== null ? Math.round(kj / 4.184) : null;
}

export function sortProducts(products, unit = "100g") {
  return [...products].sort((a, b) => {
    const va = valueOf(a, unit);
    const vb = valueOf(b, unit);
    if (va == null) return vb == null ? 0 : 1;
    if (vb == null) return -1;
    return va - vb;
  });
}

export function addProduct(list, product) {
  return list.some(x => x.code === product.code) ? list : [...list, product];
}

export function mergeProducts(existing, incoming) {
  return incoming.reduce((list, product) => addProduct(list, product), existing);
}

export function suggestName(products) {
  const withCats = products.filter(p => p.categories && p.categories.length);
  if (!withCats.length) return "";
  const [first, ...rest] = withCats;
  const common = first.categories.filter(c => rest.every(p => p.categories.some(d => d.id === c.id)));
  const usable = common.filter(c => !GENERIC.has(c.id) && !/^[a-z]{2}:/.test(c.name));
  return usable.length ? usable[usable.length - 1].name : "";
}
