import { sortProducts, valueOf, addProduct, suggestName } from "./logic.js";
import { fetchProduct, unknownProduct } from "./off.js";
import { createStorage } from "./storage.js";
import { scannerSupported, startScanner } from "./scanner.js";

const STORES = ["Super U", "Leclerc", "Auchan", "Autre"];
const storage = createStorage();
const app = document.getElementById("app");
const state = { screen: "home", products: [], editing: null, unit: "100g", dirty: false, lastCode: null };
const toNumber = v => parseFloat(String(v ?? "").replace(",", "."));
let stopScan = null;
let paused = false;

const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.hidden = true), 2000);
}

function ask({ title, fields, ok, cancel }) {
  return new Promise(resolve => {
    const dlg = document.createElement("dialog");
    dlg.innerHTML = `<form method="dialog">
      <p>${esc(title)}</p>
      ${fields.map(f => `<label>${esc(f.label)}
        <input name="${f.name}" type="${f.type}" inputmode="${f.inputmode || ""}" value="${esc(f.value || "")}" ${f.type === "number" ? 'step="any"' : ""}>
      </label>`).join("")}
      <div class="actions">
        <button value="ok" class="primary">${esc(ok)}</button>
        <button value="cancel" formnovalidate>${esc(cancel)}</button>
      </div>
    </form>`;
    document.body.append(dlg);
    dlg.addEventListener("close", () => {
      const values = dlg.returnValue === "ok" ? Object.fromEntries(new FormData(dlg.querySelector("form"))) : null;
      dlg.remove();
      resolve(values);
    });
    dlg.showModal();
    dlg.querySelector("input")?.focus();
  });
}

function render() {
  if (!storage.getStore()) return renderStorePicker();
  if (state.screen === "home") return renderHome();
  return renderCompare();
}

function renderStorePicker() {
  app.innerHTML = `<h1>Où fais-tu tes courses ?</h1>
    <div class="stores">${STORES.map(s => `<button class="big" data-store="${esc(s)}">${esc(s)}</button>`).join("")}</div>`;
  app.querySelectorAll("[data-store]").forEach(b => (b.onclick = () => {
    storage.setStore(b.dataset.store);
    state.screen = "home";
    render();
  }));
}

function winnerText(products, unit) {
  const best = sortProducts(products, unit)[0];
  const value = best && valueOf(best, unit);
  if (value == null) return "Pas encore de calories";
  return `${best.name}${best.brand ? " — " + best.brand : ""}, ${value} kcal${unit === "portion" ? " par portion" : " / 100 g"}`;
}

function renderHome() {
  const store = storage.getStore();
  const saved = storage.listComparisons(store);
  app.innerHTML = `<header><span>📍 ${esc(store)}</span><button id="change-store">Changer</button></header>
    <button class="primary big" id="new">Nouvelle comparaison</button>
    <h2>Mes comparaisons</h2>
    ${saved.length
      ? `<ul class="saved">${saved.map((c, i) => `<li><button data-i="${i}"><strong>${esc(c.name)}</strong><span>${esc(winnerText(c.products, c.unit || "100g"))}</span></button></li>`).join("")}</ul>`
      : `<p class="empty">Aucune comparaison enregistrée pour ${esc(store)}.</p>`}`;
  app.querySelector("#change-store").onclick = () => { storage.setStore(null); render(); };
  app.querySelector("#new").onclick = () => openCompare([], null, "100g");
  app.querySelectorAll("[data-i]").forEach(b => (b.onclick = () => {
    const c = saved[Number(b.dataset.i)];
    openCompare(c.products.map(p => ({ ...p })), c.name, c.unit || "100g");
  }));
}

function openCompare(products, editing, unit) {
  Object.assign(state, { screen: "compare", products, editing, unit, dirty: false, lastCode: null });
  render();
}

function renderCompare() {
  app.innerHTML = `<header><button id="back">← Accueil</button><span id="title"></span></header>
    <div class="camera"><video id="video" playsinline muted></video><p id="cam-msg" hidden></p></div>
    <button id="manual">Taper le code</button>
    <div class="unit">
      <button data-unit="100g">Pour 100 g</button>
      <button data-unit="portion">Par portion</button>
    </div>
    <ol class="results" id="results"></ol>
    <button class="primary big" id="save">Enregistrer</button>`;
  app.querySelector("#back").onclick = leaveCompare;
  app.querySelector("#manual").onclick = manualEntry;
  app.querySelector("#save").onclick = saveCurrent;
  app.querySelectorAll("[data-unit]").forEach(b => (b.onclick = () => {
    if (state.unit === b.dataset.unit) return;
    state.unit = b.dataset.unit;
    state.dirty = state.products.length > 0;
    renderList();
  }));
  renderList();
  startCamera();
}

async function startCamera() {
  const msg = app.querySelector("#cam-msg");
  const showMsg = text => { msg.textContent = text; msg.hidden = false; app.querySelector("#video").hidden = true; };
  if (!scannerSupported()) return showMsg("Scan automatique indisponible : tape le code à la main.");
  try {
    stopScan = await startScanner(app.querySelector("#video"), handleCode);
  } catch {
    showMsg("Caméra inaccessible : autorise-la dans Chrome, ou tape le code à la main.");
  }
}

function renderList() {
  app.querySelector("#title").textContent = state.editing || "Nouvelle comparaison";
  app.querySelectorAll("[data-unit]").forEach(b => b.classList.toggle("active", b.dataset.unit === state.unit));
  const portionMode = state.unit === "portion";
  const sorted = sortProducts(state.products, state.unit);
  const ol = app.querySelector("#results");
  ol.innerHTML = sorted.map((p, i) => {
    const value = valueOf(p, state.unit);
    const detail = [p.brand, portionMode && p.portion ? p.portionLabel || `${p.portion} g` : ""].filter(Boolean).join(" · ");
    const cell = value != null
      ? `<span class="kcal">${value} kcal</span>`
      : portionMode && p.kcal != null
        ? `<button class="ask-portion" data-code="${esc(p.code)}">Portion ?</button>`
        : `<span class="kcal">inconnu</span>`;
    const isLast = p.code === state.lastCode;
    return `<li class="${i === 0 && value != null ? "winner" : ""}${isLast ? " last" : ""}">
      ${p.image ? `<img src="${esc(p.image)}" alt="">` : `<span class="noimg"></span>`}
      <div class="info">${isLast ? `<span class="badge">Dernier scan</span>` : ""}<strong>${esc(p.name)}</strong><small>${esc(detail)}</small></div>
      ${cell}
      <button class="del" data-code="${esc(p.code)}" aria-label="Retirer">×</button>
    </li>`;
  }).join("") || `<p class="empty">Scanne un premier produit.</p>`;
  ol.querySelectorAll(".del").forEach(b => (b.onclick = () => {
    state.products = state.products.filter(p => p.code !== b.dataset.code);
    state.dirty = true;
    renderList();
  }));
  ol.querySelectorAll(".ask-portion").forEach(b => (b.onclick = async () => {
    const product = state.products.find(p => p.code === b.dataset.code);
    paused = true;
    const v = await ask({
      title: `Poids d'une portion de « ${product.name} » (tranche, pot…) ?`,
      fields: [{ name: "portion", label: "grammes", type: "number", inputmode: "decimal" }],
      ok: "OK",
      cancel: "Non",
    });
    paused = false;
    if (setPortion(product, v?.portion)) {
      state.dirty = true;
      renderList();
    }
  }));
  app.querySelector("#save").disabled = state.products.length === 0;
}

function showLast(code) {
  state.lastCode = code;
  renderList();
  app.querySelector(".results .last")?.scrollIntoView({ block: "nearest" });
}

async function handleCode(code) {
  if (paused) return;
  if (state.products.some(p => p.code === code)) {
    showLast(code);
    return toast("Déjà dans la liste");
  }
  paused = true;
  navigator.vibrate?.(80);
  try {
    let product;
    try {
      product = await fetchProduct(code);
    } catch {
      product = unknownProduct(code);
      toast("Pas de réseau : produit ajouté sans données");
    }
    const needKcal = product.kcal == null;
    const needPortion = state.unit === "portion" && !product.portion;
    if (needKcal || needPortion) {
      const fields = [];
      if (!product.found) fields.push({ name: "name", label: "Nom du produit", type: "text" });
      if (needKcal) fields.push({ name: "kcal", label: "kcal pour 100 g", type: "number", inputmode: "decimal" });
      if (needPortion) fields.push({ name: "portion", label: "Poids d'une portion (g)", type: "number", inputmode: "decimal" });
      const what = needKcal && needPortion ? "les kcal/100 g et le poids d'une portion" : needKcal ? "les kcal/100 g" : "le poids d'une portion";
      const title = product.found
        ? `Données manquantes pour « ${product.name} ». Saisir ${what} lus sur l'étiquette ?`
        : `Produit introuvable (${code}). Saisir ${what} lus sur l'étiquette ?`;
      const v = await ask({ title, fields, ok: "OK", cancel: "Non" });
      if (v) {
        const k = toNumber(v.kcal);
        if (Number.isFinite(k) && k >= 0) product.kcal = Math.round(k);
        setPortion(product, v.portion);
        if (v.name?.trim()) product.name = v.name.trim();
      }
    }
    state.products = addProduct(state.products, product);
    state.dirty = true;
    if (state.screen === "compare") showLast(code);
  } finally {
    paused = false;
  }
}

function setPortion(product, raw) {
  const g = toNumber(raw);
  if (!Number.isFinite(g) || g <= 0) return false;
  product.portion = g;
  product.portionLabel = `${g} g`;
  return true;
}

async function manualEntry() {
  paused = true;
  const v = await ask({
    title: "Code-barres",
    fields: [{ name: "code", label: "Chiffres sous le code-barres", type: "text", inputmode: "numeric" }],
    ok: "Ajouter",
    cancel: "Annuler",
  });
  paused = false;
  const code = (v?.code || "").replace(/\D/g, "");
  if (!v) return;
  if (code.length < 8) return toast("Code trop court (8 chiffres minimum)");
  handleCode(code);
}

async function saveCurrent() {
  paused = true;
  const v = await ask({
    title: "Enregistrer la comparaison",
    fields: [{ name: "name", label: "Nom", type: "text", value: state.editing || suggestName(state.products) }],
    ok: "Enregistrer",
    cancel: "Annuler",
  });
  paused = false;
  const name = v?.name?.trim();
  if (!name) return;
  const sameAsOpened = state.editing && name.toLowerCase() === state.editing.toLowerCase();
  const saved = storage.saveComparison(storage.getStore(), name, state.products, { replace: !!sameAsOpened, unit: state.unit });
  Object.assign(state, { editing: saved.name, products: [...saved.products], dirty: false });
  renderList();
  toast("Enregistré");
}

function leaveCompare() {
  if (state.dirty && !confirm("Quitter sans enregistrer ?")) return;
  stopScan?.();
  stopScan = null;
  state.screen = "home";
  render();
}

render();
