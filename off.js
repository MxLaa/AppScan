import { kcalFrom, num } from "./logic.js";

const FIELDS = "product_name_fr,product_name,brands,nutriments,categories_hierarchy,categories_tags_fr,image_front_small_url,serving_size,serving_quantity";

export function unknownProduct(code) {
  return { code, name: code, brand: "", kcal: null, portion: null, portionLabel: "", image: null, categories: [], found: false };
}

export function parseProduct(code, json) {
  if (!json || json.status !== 1 || !json.product) return unknownProduct(code);
  const p = json.product;
  const ids = p.categories_hierarchy || [];
  const names = p.categories_tags_fr || [];
  return {
    code,
    name: p.product_name_fr || p.product_name || code,
    brand: (p.brands || "").split(",")[0].trim(),
    kcal: kcalFrom(p.nutriments),
    portion: num(p.serving_quantity) > 0 ? num(p.serving_quantity) : null,
    portionLabel: p.serving_size || "",
    image: p.image_front_small_url || null,
    categories: ids.map((id, i) => ({ id, name: names[i] || id })),
    found: true,
  };
}

export async function fetchProduct(code, fetchFn = url => fetch(url)) {
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}&lc=fr`;
  const res = await fetchFn(url);
  if (res.status === 404) return unknownProduct(code);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseProduct(code, await res.json());
}
