import { test } from "node:test";
import assert from "node:assert/strict";
import { createStorage } from "../storage.js";

const fakeBackend = () => {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};
const p = (code, kcal) => ({ code, name: code, brand: "", kcal, portion: null, portionLabel: "", image: null, categories: [], found: true });

test("enseigne : vide au départ, puis retenue", () => {
  const backend = fakeBackend();
  assert.equal(createStorage(backend).getStore(), null);
  createStorage(backend).setStore("Leclerc");
  assert.equal(createStorage(backend).getStore(), "Leclerc");
});

test("enregistre une nouvelle comparaison", () => {
  const s = createStorage(fakeBackend());
  assert.deepEqual(s.listComparisons("Leclerc"), []);
  s.saveComparison("Leclerc", " Pains de mie ", [p("a", 250)]);
  assert.deepEqual(s.listComparisons("Leclerc"), [{ name: "Pains de mie", products: [p("a", 250)], unit: "100g" }]);
});

test("même nom (casse différente) → fusion sans doublon", () => {
  const s = createStorage(fakeBackend());
  s.saveComparison("Leclerc", "Pains de mie", [p("a", 250), p("b", 260)]);
  const saved = s.saveComparison("Leclerc", "pains de mie", [p("b", 999), p("c", 230)]);
  assert.deepEqual(saved.products.map(x => x.code), ["a", "b", "c"]);
  assert.equal(s.listComparisons("Leclerc").length, 1);
});

test("replace remplace les produits et unit est mis à jour", () => {
  const s = createStorage(fakeBackend());
  s.saveComparison("Leclerc", "Skyr", [p("a", 60), p("b", 70)]);
  s.saveComparison("Leclerc", "Skyr", [p("b", 70)], { replace: true, unit: "portion" });
  const c = s.listComparisons("Leclerc")[0];
  assert.deepEqual(c.products.map(x => x.code), ["b"]);
  assert.equal(c.unit, "portion");
});

test("comparaisons séparées par enseigne", () => {
  const s = createStorage(fakeBackend());
  s.saveComparison("Leclerc", "Skyr", [p("a", 60)]);
  assert.deepEqual(s.listComparisons("Auchan"), []);
});

test("données corrompues → valeurs par défaut", () => {
  const backend = fakeBackend();
  backend.setItem("appscan", "{pas du json");
  const s = createStorage(backend);
  assert.equal(s.getStore(), null);
  assert.deepEqual(s.listComparisons("Leclerc"), []);
});
