import { test } from "node:test";
import assert from "node:assert/strict";
import { kcalFrom, valueOf, sortProducts, addProduct, mergeProducts, suggestName } from "../logic.js";

const p = (code, kcal, categories = [], portion = null) =>
  ({ code, name: code, brand: "", kcal, portion, portionLabel: "", image: null, categories, found: true });
const cat = (id, name) => ({ id, name });

test("kcalFrom lit energy-kcal_100g, arrondi", () => {
  assert.equal(kcalFrom({ "energy-kcal_100g": 245.6 }), 246);
});
test("kcalFrom convertit les kJ si pas de kcal", () => {
  assert.equal(kcalFrom({ "energy-kj_100g": 1046 }), 250);
});
test("kcalFrom utilise energy_100g (kJ) en dernier recours", () => {
  assert.equal(kcalFrom({ energy_100g: 2252 }), 538);
});
test("kcalFrom renvoie null sans donnée", () => {
  assert.equal(kcalFrom({}), null);
  assert.equal(kcalFrom(undefined), null);
  assert.equal(kcalFrom({ "energy-kcal_100g": "" }), null);
});

test("sortProducts trie croissant, inconnus en bas", () => {
  const list = [p("a", 300), p("b", null), p("c", 120), p("d", null), p("e", 250)];
  assert.deepEqual(sortProducts(list).map(x => x.code), ["c", "e", "a", "b", "d"]);
});
test("sortProducts ne modifie pas la liste d'origine", () => {
  const list = [p("a", 300), p("c", 120)];
  sortProducts(list);
  assert.deepEqual(list.map(x => x.code), ["a", "c"]);
});

test("valueOf pour 100 g et par portion", () => {
  assert.equal(valueOf(p("a", 250, [], 25), "100g"), 250);
  assert.equal(valueOf(p("a", 250, [], 25), "portion"), 63);
  assert.equal(valueOf(p("a", 250), "portion"), null);
  assert.equal(valueOf(p("a", null, [], 25), "portion"), null);
});
test("sortProducts par portion : un pot plus gros peut perdre", () => {
  const petit = p("petit", 100, [], 100); // 100 kcal le pot
  const gros = p("gros", 60, [], 200);    // 120 kcal le pot
  const sansPortion = p("x", 10);
  assert.deepEqual(sortProducts([gros, sansPortion, petit], "portion").map(x => x.code), ["petit", "gros", "x"]);
  assert.deepEqual(sortProducts([gros, sansPortion, petit], "100g").map(x => x.code), ["x", "gros", "petit"]);
});

test("addProduct ajoute un nouveau code", () => {
  assert.deepEqual(addProduct([p("a", 1)], p("b", 2)).map(x => x.code), ["a", "b"]);
});
test("addProduct ignore un code déjà présent", () => {
  const list = [p("a", 1)];
  assert.equal(addProduct(list, p("a", 99)), list);
});
test("mergeProducts ajoute sans doublon", () => {
  const merged = mergeProducts([p("a", 1), p("b", 2)], [p("b", 5), p("c", 3)]);
  assert.deepEqual(merged.map(x => x.code), ["a", "b", "c"]);
  assert.equal(merged[1].kcal, 2);
});

const BREAD = [
  cat("en:plant-based-foods-and-beverages", "Aliments et boissons à base de végétaux"),
  cat("en:plant-based-foods", "Aliments d'origine végétale"),
  cat("en:cereals-and-potatoes", "Céréales et pommes de terre"),
  cat("en:breads", "Pains"),
  cat("en:sandwich-breads", "Pains de mie"),
];
const nature = p("1", 250, BREAD);
const seigle = p("2", 240, [...BREAD, cat("en:rye-sandwich-breads", "Pains de mie au seigle")]);

test("suggestName prend la catégorie commune la plus précise", () => {
  assert.equal(suggestName([nature, seigle]), "Pains de mie");
});
test("suggestName avec un seul produit prend sa catégorie la plus précise", () => {
  assert.equal(suggestName([seigle]), "Pains de mie au seigle");
});
test("suggestName ignore les produits sans catégorie", () => {
  assert.equal(suggestName([nature, p("3", null, [])]), "Pains de mie");
});
test("suggestName renvoie vide si seules des catégories vagues sont communes", () => {
  const a = p("1", 1, [BREAD[0], cat("en:breads", "Pains")]);
  const b = p("2", 1, [BREAD[0], cat("en:yogurts", "Yaourts")]);
  assert.equal(suggestName([a, b]), "");
});
test("suggestName ignore les noms non traduits", () => {
  assert.equal(suggestName([p("1", 1, [cat("en:breads", "Pains"), cat("en:foo", "en:Foo")])]), "Pains");
});
test("suggestName renvoie vide pour une liste vide", () => {
  assert.equal(suggestName([]), "");
});
