import { test } from "node:test";
import assert from "node:assert/strict";
import { parseProduct, fetchProduct, unknownProduct } from "../off.js";

const SAMPLE = {
  status: 1,
  product: {
    product_name_fr: "Nutella",
    brands: "Ferrero, Nutella",
    nutriments: { "energy-kcal_100g": 539 },
    categories_hierarchy: ["en:spreads", "fr:pates-a-tartiner"],
    categories_tags_fr: ["Produits à tartiner", "Pâtes à tartiner"],
    image_front_small_url: "https://img/x.jpg",
    serving_size: "15 g (1 cuillère)",
    serving_quantity: "15",
  },
};

const fakeFetch = (status, body, calls = []) => async url => {
  calls.push(url);
  return { ok: status >= 200 && status < 300, status, json: async () => body };
};

test("unknownProduct", () => {
  assert.deepEqual(unknownProduct("123"), {
    code: "123", name: "123", brand: "", kcal: null, portion: null, portionLabel: "", image: null, categories: [], found: false,
  });
});

test("parseProduct normalise un produit trouvé", () => {
  assert.deepEqual(parseProduct("301", SAMPLE), {
    code: "301",
    name: "Nutella",
    brand: "Ferrero",
    kcal: 539,
    portion: 15,
    portionLabel: "15 g (1 cuillère)",
    image: "https://img/x.jpg",
    categories: [
      { id: "en:spreads", name: "Produits à tartiner" },
      { id: "fr:pates-a-tartiner", name: "Pâtes à tartiner" },
    ],
    found: true,
  });
});

test("parseProduct utilise product_name et tolère les champs absents", () => {
  const r = parseProduct("9", { status: 1, product: { product_name: "Pain" } });
  assert.equal(r.name, "Pain");
  assert.equal(r.brand, "");
  assert.equal(r.kcal, null);
  assert.equal(r.portion, null);
  assert.equal(r.portionLabel, "");
  assert.equal(r.image, null);
  assert.deepEqual(r.categories, []);
});

test("parseProduct ignore une portion nulle", () => {
  assert.equal(parseProduct("9", { status: 1, product: { serving_quantity: 0 } }).portion, null);
});

test("parseProduct status 0 → produit inconnu", () => {
  assert.deepEqual(parseProduct("5", { status: 0 }), unknownProduct("5"));
});

test("fetchProduct appelle la bonne URL", async () => {
  const calls = [];
  const r = await fetchProduct("301", fakeFetch(200, SAMPLE, calls));
  assert.ok(calls[0].startsWith("https://world.openfoodfacts.org/api/v2/product/301.json?fields="));
  assert.ok(calls[0].includes("nutriments") && calls[0].includes("serving_quantity") && calls[0].includes("lc=fr"));
  assert.equal(r.kcal, 539);
});

test("fetchProduct 404 → produit inconnu", async () => {
  assert.deepEqual(await fetchProduct("7", fakeFetch(404, { status: 0 })), unknownProduct("7"));
});

test("fetchProduct erreur serveur → rejette", async () => {
  await assert.rejects(fetchProduct("7", fakeFetch(500, {})));
});
