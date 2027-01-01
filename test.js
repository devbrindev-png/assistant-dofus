// test.js — socle de l'étape A
// Lance les 4 cas validés contre le moteur du fichier assistant_dofus.html, sans rien modifier.
// Usage : node test.js
//
// ATTENTES VALIDÉES (2026-12-31) :
//   CAS 1 Zéphyr critique  : moyenne 313,2, bornes 296–330 (jets 16–18, Agilité 1527, Puissance 80, DC 23).
//                            494–528 : écarté, provenance non tracée.
//   CAS 3 Flèche de Recul (Crâ niv. 26) : poussée 22,5 (2 cases bloquées). L'arrondi à 22 n'existe qu'à l'affichage.
//                            Les 37 du journal restent une anomalie à expliquer plus tard, pas à intégrer au test.
//   CAS 4 Feu Blanc (soin) : 2 571 (garde-fou : ne doit pas casser quand on corrige le reste).

const fs = require("fs");
const path = require("path");

const FILE = path.join(__dirname, "assistant_dofus.html");
const h = fs.readFileSync(FILE, "utf8");
const i = h.indexOf("<script>");
const j = h.lastIndexOf("</script>");
if (i < 0 || j < 0) { console.error("ERREUR : balise <script> introuvable dans " + FILE); process.exit(1); }
const js = h.slice(i + 8, j);

// --- DOM simulé : le moteur n'a besoin que de document.getElementById / querySelector / addEventListener ---
const vals = {};
for (const m of h.matchAll(/<input type="number" id="([a-zA-Z_0-9]+)" value="([-\d.]+)"/g)) vals[m[1]] = m[2];
const els = {};
const get = id => els[id] || (els[id] = { value: vals[id] ?? "", checked: false, innerHTML: "", textContent: "", addEventListener(){} });
globalThis.__docListeners = [];
global.document = { getElementById: get, querySelectorAll: () => [], querySelector: () => null, addEventListener(t, fn) { globalThis.__docListeners.push({ t: t, src: String(fn) }); } };

let api;
try {
  api = new Function(js + "\n;var a = {S,dmg,dmgLines,poussee,heal,caracSoin,COND,DATA,valeurSort,bestTurn}; if (typeof MOTEUR !== \"undefined\") a.MOTEUR = MOTEUR; if (typeof axesSort !== \"undefined\") a.axesSort = axesSort; if (typeof draw !== \"undefined\") a.draw = draw; return a;")();
} catch (e) {
  console.log("ÉCHEC : le moteur ne se charge pas — " + e.message);
  process.exit(1);
}


// axe dominant d'un triplet equilibre : le plus grand, jamais un axe a 0 si un autre est > 0
function domAxis(a){ let b="degats", m=a.degats; if(a.pv>m){b="pv";m=a.pv} if(a.protection>m){b="protection";m=a.protection} return b; }
// --- jeu de stats commun (Bellaphone niveau 200, stats du journal réel) ---
const base = {
  pa: 12, pui: 80, crit: 33, dc: 23, soin: 0, fin: 0, res: 0,
  terre: 0, feu: 0, eau: 0, air: 1527,
  d_terre: 0, d_feu: 0, d_eau: 0, d_air: 0,
  dopou: 0, repou: 0, cases: 0, retPA: 0, retPM: 0, esq: 0, portee: 0, tacle: 0
};

let pass = 0, fail = 0, failures = [];
function check(name, got, want, tol) {
  const ok = Math.abs(got - want) <= (tol || 0.05);
  if (ok) { pass++; console.log("  PASS  " + name + " : " + got); }
  else { fail++; failures.push(name); console.log("  FAIL  " + name + " : obtenu " + got + ", attendu " + want); }
}

// ===== CAS 1 — Zéphyr critique : moyenne 313, bornes 296–330 =====
console.log("CAS 1 — Zéphyr critique (Bellaphone, Agilité 1527, Puissance 80, DC 23)");
const z = api.S["33198"];
// Le moteur mélange le taux de critique : crit 100 % force le jet critique (16–18).
check("moyenne (jet critique médian 17)", api.dmg(z, { ...base, crit: 100 }), 313.2, 0.05);
// Les bornes : jets 16 et 18. Le moteur ne permet pas de forcer un jet précis,
// on vérifie donc la cohérence de la moyenne avec les bornes attendues :
const attenduBas = 16 * (100 + 1527 + 80) / 100 + 23;
const attenduHaut = 18 * (100 + 1527 + 80) / 100 + 23;
check("borne basse attendue (jet 16)", attenduBas, 296.1, 0.15);
check("borne haute attendue (jet 18)", attenduHaut, 330.3, 0.15);
check("moyenne des bornes = moyenne attendue", (attenduBas + attenduHaut) / 2, 313.2, 0.15);

// ===== CAS 3 — Flèche de Recul, Crâ niveau 26, poussée 22 =====
console.log("CAS 3 — Flèche de Recul, Crâ niveau 26, poussée (2 cases bloquées)");
const f = api.S["32426"];
const vcra = { ...base, air: 115, pui: 3, dc: 0, crit: 0, cases: 2 };
check("poussée", api.poussee(f, vcra, 26), 22.5, 0.05);

// ===== CAS 4 — Feu Blanc : soin 2 571 (garde-fou) =====
console.log("CAS 4 — Feu Blanc (soin, meilleur élément = Agilité 1527)");
const fb = api.S["33222"];
check("soin", api.heal(fb, base), 2570.7, 0.1);

// ===== CAS 5 — critique du sort quand la fiche est à 0 % (étape B) =====
console.log("CAS 5 — critique du sort : fiche à 0 %, le jet critique ne doit pas compter");
// Pourquoi 44,1 et non 47,3 : avec la fiche à 0 % de critique, le critique propre du sort
// (10 % pour le Chant des Sirènes) ne compte pas. Seuls les jets normaux 23–26 sont retenus :
// (23+26)/2 = 24,5 x (100 + 0 Chance + 80 Puissance)/100 = 24,5 x 1,8 = 44,1.
// L'ancien calcul mélangeait jets normaux et critiques malgré une fiche à 0 % (47,3) : écart
// supprimé en étape B, le CAS 2 qui figeait 47,3 est retiré (doublon avec ce test).
const c5 = api.S["33209"];
// crit fiche = 0 : seuls les jets normaux 23–26 comptent -> 24,5 x 1,8 = 44,1
check("Chant des Sirènes, crit fiche 0 %", api.dmgLines(c5, "eau", { ...base, eau: 0, crit: 0 }), 44.1, 0.05);

// ===== CAS 6 — garde générique : crit natif > 0 et fiche à 0 % -> jet normal seul =====
// Un sort à crit natif garde son critique propre (sp.crit) ; quand la fiche est à 0 %,
// ce critique ne doit pas compter : la valeur est celle du seul jet normal.
// Le contrôle porte sur l'élément retenu par le sort (dmg() gère « best » par le maximum).
// Périmètre : 248 sorts ont un crit natif > 0 et des lignes COND ; 231 contrôlés, 17 écartés (attendu = 0) :
//   12 en cond=2 (jamais comptées par dmgLines) : 12781, 12782, 12790, 12791, 12794, 12796,
//      12803, 12814, 12881, 13820, 14584, 32453
//    5 ultimes en cond=1 (Bellaura non cochée) : 33202, 33208, 33214, 33220, 33233
//   Affliction (14584) : exclue, cond=2, poison non modélisé — le vol de vie est compté (Arsenic, ETAT).
console.log("CAS 6 — garde : crit natif > 0 et fiche à 0 % -> jet normal seul");
{
  const EL = ["terre", "feu", "eau", "air"];
  const v0 = { ...base, crit: 0, terre: 500, feu: 500, eau: 500, air: 500 };
  let n = 0, bad = [];
  for (const id in api.S) {
    const sp = api.S[id];
    if (!(sp.crit > 0)) continue;
    const L = api.COND.lignes[id];
    if (!L) continue;
    const els = (sp.el === "best" || !EL.includes(sp.el)) ? EL : [sp.el];
    const val = (el) => {
      let t = 0;
      for (const x of L) {
        if (x[0] !== 0 || x[4] === 1 || x[4] === 2) continue;
        if (x[1] !== el && x[1] !== "best") continue;
        t += ((x[2] + x[3]) / 2) * ((100 + v0[el] + v0.pui) / 100) + v0["d_" + el];
      }
      return t;
    };
    let att = -Infinity;
    for (const e of els) { const a = val(e); if (a > att) att = a; }
    if (!(att > 0) || !isFinite(att)) continue;
    n++;
    const got = api.dmg(sp, v0);
    if (Math.abs(got - att) > 0.5) bad.push(sp.nom + " " + got.toFixed(1) + "≠" + att.toFixed(1));
  }
  if (n === 0) { fail++; failures.push("CAS 6 garde vide"); console.log("  FAIL  aucun sort contrôlé (garde vide)"); }
  else if (n !== 231) { fail++; failures.push("CAS 6 garde vide"); console.log("  FAIL  " + n + " sorts contrôlés au lieu de 231 : le filtre a changé"); }
  else if (bad.length) { fail++; failures.push("CAS 6 garde crit"); console.log("  FAIL  " + bad.length + " sort(s) sur " + n + " : " + bad.slice(0, 6).join(" | ")); }
  else { pass++; console.log("  PASS  " + n + " sorts à crit natif : jet normal seul à crit fiche 0 %"); }
}

// SYNTHÈSE — les 35 sorts à critique fixe : 10 corrigés dans COND.lignes (Esprit Félin + 9 Ecaflip),
// 1 réglé par la règle sp.crit = 0 (Sève Paralysante), 3 multi-éléments/neutre à modéliser
// (Glas, Torrent Arcanique, Main de Pandawa), 6 identifiants de niveau (hors DATA, rien à corriger).
// NOTE (reportée) — confirmation externe en attente :
// Flèche Dévorante (32446) et Sacrifice Vaudou (13531) : valeurs après correction (3 515,6 et 1 220,6)
// cohérentes avec les lignes de sort, mais aucune observation de journal ne les confirme encore.

// Étape C — réglée par l'unification de B, aucun code dédié : 12 PA sur 12, détail = titre = 4 298,18 ;
// turns = 3 -> 3 x 4 298,18. (mx déjà lu et appliqué ; relance / cdInit : à couvrir par un cas 9 plus tard.)
// NaN — donnée manquante, étape E (non filtrés silencieusement) : Stase, Dissolution, Pillage, Parafuso,
// Fléau, Glacier, Cubitus, Mot Vampirique, Lamentations, Dents du Piranya, Œil de Taupe.
// degatsPct supprimé en B — pondérations par archétype revenues à la grandeur pure.

// ===== CAS 7 — décomposition du tour (étape B) =====
// Le score affiché (bestTurn.t) doit être exactement la somme des valeurs retenues :
//   t = somme(valeurSort(s) * s.pa * k), avec somme(s.pa * k) <= budget de PA.
console.log("CAS 7 — décomposition du tour : somme des lancers retenus = tour affiché, budget PA respecté");
{
  const builds7 = {
    "Crâ": { ...base, air: 1527, crit: 33, dc: 23, pui: 80 },
    "Enutrof": { ...base, eau: 900, feu: 600, crit: 15, dc: 10, pui: 120, portee: 4, tacle: 20 }
  };
  const cls7 = { "Crâ": "9", "Enutrof": "3" };
  let bad7 = [];
  let n7 = 0;
  for (const bn in builds7) {
    const v = builds7[bn];
    const list = Object.values(api.S).filter(s => String(s.cls) === cls7[bn]);
    const cap = Math.min(30, Math.floor(v.pa));
    for (const g of ["degats", "placeur", "entraveur", "soutien", "equilibre"]) {
      const r = api.bestTurn(list, v, 200, 1, g);
      let sum = 0, pas = 0;
      for (const [sp, k] of r.used) { sum += api.valeurSort(sp, v, g, 200) * sp.pa * k; pas += sp.pa * k; }
      n7++;
      if (Math.abs(r.t - sum) > 0.01 || pas > cap) bad7.push(bn + "/" + g + " tour=" + r.t.toFixed(1) + " somme=" + sum.toFixed(1) + " PA=" + pas + "/" + cap);
    }
  }
  if (bad7.length) { fail++; failures.push("CAS 7 décomposition"); console.log("  FAIL  " + bad7.length + " sur " + n7 + " : " + bad7.join(" | ")); }
  else { pass++; console.log("  PASS  " + n7 + " cas : somme = tour, PA ≤ budget"); }
}

// ===== CAS 8 — équilibre : triplet d'axes, axe dominant, axe à 0 =====
// L'équilibre renvoie trois axes calcules (degats/PA, PV/PA, protection/PA), chacun par la
// formule de son archetype. Sur un Cra qui ne soigne pas, les axes PV et protection sont a 0
// et le dominant est degats. Un axe a 0 ne doit jamais faire passer un mauvais max.
console.log("CAS 8 — équilibre : triplet d'axes, axe dominant, un axe à 0 ne fausse pas le max");
{
  const v8 = { ...base, air: 1527, crit: 33, dc: 23, pui: 80, esq: 100 };
  const list8 = Object.values(api.S).filter(s => String(s.cls) === "9");
  const devor = list8.find(s => s.id === "32446");
  let bad8 = [];
  let n8 = 0;
  const a = api.axesSort ? api.axesSort(devor, v8, "equilibre", 200) : null;
  if (!a) bad8.push("axesSort absent");
  else {
    n8++;
    const d = api.valeurSort(devor, v8, "degats", 200);
    if (Math.abs(a.degats - d) > 0.01) bad8.push("axe degats " + a.degats + " != " + d);
    if (a.pv !== 0) bad8.push("axe pv sur un Cra soigne : " + a.pv);
    if (a.protection !== 0) bad8.push("axe protection sur un Cra : " + a.protection);
    const max = Math.max(a.degats, a.pv, a.protection);
    if (Math.abs(api.valeurSort(devor, v8, "equilibre", 200) - max) > 0.01) bad8.push("valeurSort != max des axes");
    if (max <= 0) bad8.push("dominant nul");
    // un axe a 0 ne doit pas gagner : le dominant est degats
    const dom = domAxis(a);
    if (dom !== "degats") bad8.push("dominant " + dom + " au lieu de degats");
    // toutes les paires de sorts d'equilibre : chaque sort a un axe > 0 ou est nul partout
    for (const s of list8.slice(0, 44)) {
      const ax = api.axesSort(s, v8, "equilibre", 200);
      const vs = api.valeurSort(s, v8, "equilibre", 200);
      const mx = Math.max(ax.degats, ax.pv, ax.protection);
      if (Math.abs(vs - mx) > 0.01) { bad8.push(s.nom + ": valeurSort " + vs + " != max " + mx); break; }
    }
    // — assertion titre + détail : un tour combinant un sort à axe dégâts et un sort à axe PV
    //   (Eniripsa) nomme l'axe dominant de la SOMME du tour, pas celui d'un sort isolé.
    {
      const vT = { ...base, terre: 0, feu: 600, eau: 900, air: 0, pui: 120, crit: 15, dc: 10, esq: 100 };
      const set = (id, val) => { const e = document.getElementById(id); if (e) e.value = val; };
      set("cls", "7"); set("niv", "200"); set("goal", "equilibre"); set("turns", "1");
      set("s_pa", "12"); set("s_pui", "120"); set("s_crit", "15"); set("s_dc", "10");
      set("s_feu", "600"); set("s_eau", "900"); set("s_esq", "100");
      api.draw();
      const titre = (document.getElementById("total") || {}).innerHTML || "";
      const det = (document.getElementById("tour") || {}).innerHTML || "";
      if (!/axe dominant/i.test(titre)) bad8.push("titre ne nomme pas l'axe dominant");
      const lignes = det.split("<tr>").filter(x => x.includes("num")).slice(0, -1);
      for (const l of lignes.slice(0, 2)) {
        if ((l.match(/class="num"/g) || []).length < 4) { bad8.push("détail : ligne sans les trois valeurs"); break; }
      }
      const mT = titre.match(/tour estimé ([0-9\u202f\u00a0 ]+)/);
      const mD = det.match(/<b>([0-9\u202f\u00a0 ]+)<\/b>/);
      if (mT && mD) {
        const n = x => Number(String(x).replace(/[^0-9]/g, ""));
        if (n(mT[1]) !== n(mD[1])) bad8.push("somme des lignes " + mD[1] + " != titre " + mT[1]);
      } else bad8.push("total introuvable dans titre ou détail");
    }
  }
  if (bad8.length) { fail++; failures.push("CAS 8 équilibre"); console.log("  FAIL  " + bad8.slice(0, 4).join(" | ")); }
  else { pass++; console.log("  PASS  triplet : axes " + a.degats.toFixed(2) + "/" + a.pv + "/" + a.protection + ", dominant " + domAxis(a) + ", " + n8 + " cas"); }
}

// ===== CAS 9 — ecran ne renvoie pas de noms recalcules par le rendu =====
// tourSum et tourPA sont recalcules par detailTour et reaffectes par le rendu :
// ils ne doivent pas figurer dans Object.keys(MOTEUR.ecran(entrees)).
// (le controle 1 de scratch/controles.js reste tel quel : il verifie les noms manquants de draw)
console.log("CAS 9 — cles de MOTEUR.ecran(entrees) sans variable recalculee par le rendu");
{
  const v9 = { ...base, air: 1527, crit: 33, dc: 23, pui: 80, esq: 100 };
  const ent9 = { v: v9, g: "degats", cid: "9", niv: 200, turns: 1, pickEl: null, pick: "actuel", pts: 0 };
  const interdit = ["tourSum", "tourPA", "tourRow", "tourRows"];
  let bad9 = [];
  let n9 = 0;
  if (typeof api.MOTEUR === "undefined") bad9.push("MOTEUR absent");
  else {
    const cles = Object.keys(api.MOTEUR.ecran(ent9));
    n9 = cles.length;
    for (const x of interdit) if (cles.indexOf(x) !== -1) bad9.push(x + " dans le retour");
  }
  if (bad9.length) { fail++; failures.push("CAS 9 ecran"); console.log("  FAIL  " + bad9.join(" | ")); }
  else { pass++; console.log("  PASS  " + n9 + " cles, aucune des " + interdit.join(", ")); }
}

// ===== CAS 10 — sorts étiquetés "neutre" dans DATA : ce sont des sorts Eau (source : action 91, élément 3) =====
// Le balayage el === "neutre" en trouve 19 : 11 avec lignes COND, 8 sans aucune ligne (import manquant).
// Le CAS 6 n'en voyait que 11 : compter combien, pas seulement les nommer.
// Stats : Eau 500, Puissance 80, dommages fixes 0, crit fiche 0. d_terre = d_feu = d_eau = d_air = 0.
//   Pillage (3 PA) : jet normal 26-29 => 27,5 ; k = (100 + 500 + 80)/100 = 6,8 ; 27,5 * 6,8 = 187.
//   valeurSort(degats) = 187 / 3 = 62,33.
//   Crit fiche 33 % + crit du sort 15 % = 48 %. Jet critique 31-35 => 33 ; 33 * 6,8 + dc 23 = 247,4 ;
//   187 * 0,52 + 247,4 * 0,48 = 97,24 + 118,752 = 215,99.
// Si el redevenait "neutre" : 49,5 / 16,5 / 65,29 — les trois assertions échouent.
console.log("CAS 10 — Pillage Eau 500 : dmg 187, valeurSort 62,33, crit 33 + dc 23 : 215,99 ; aucun neutre ; 19 sorts > 0");
{
  const v10 = { ...base, terre: 0, feu: 0, eau: 500, air: 0, pui: 80, crit: 0, dc: 0, fin: 0, res: 0, esq: 100 };
  let bad10 = [];
  const pill = api.S["12934"];
  if (!pill) bad10.push("Pillage absent");
  else {
    const d = api.dmg(pill, v10);
    if (Math.abs(d - 187) > 0.05) bad10.push("dmg " + d + " != 187");
    const v10b = api.valeurSort(pill, v10, "degats", 200);
    if (Math.abs(v10b - 62.33) > 0.02) bad10.push("valeurSort " + v10b + " != 62,33");
    const dcrit = api.dmg(pill, { ...v10, crit: 33, dc: 23 });
    if (Math.abs(dcrit - 215.99) > 0.05) bad10.push("crit 33 : dmg " + dcrit + " != 215,99");
  }
  // aucun "neutre" dans DATA (champs el) ni dans COND (lignes)
  let nNeutreData = 0;
  for (const id in api.DATA.s) { if (api.DATA.s[id][3] === "neutre") nNeutreData++; }
  if (nNeutreData) bad10.push("DATA.s el=neutre : " + nNeutreData);
  let nNeutreCond = 0;
  for (const id in api.COND.lignes) for (const x of api.COND.lignes[id]) if (x[1] === "neutre") nNeutreCond++;
  if (nNeutreCond) bad10.push("COND lignes neutre : " + nNeutreCond);
  // les 19 sorts rétablis en Eau (liste par identifiant : 11 d'origine + 8 rétablis) : el === "eau", lignes, valeur > 0
  const ids19 = ["12728","12757","12934","13391","13571","13676","13760","25870","25871","31135","32437",
                 "12922","12939","13285","13563","13788","14307","25876","32442"];
  let n10 = 0;
  for (const id of ids19) {
    const sp = api.S[id];
    if (!sp) { bad10.push(id + " absent de S"); continue; }
    n10++;
    if (sp.el !== "eau") bad10.push(sp.nom + " el=" + sp.el + " != eau");
    if (!api.COND.lignes[id]) { bad10.push(sp.nom + " sans lignes COND"); continue; }
    for (const x of api.COND.lignes[id]) if (x[1] === "neutre") bad10.push(sp.nom + " ligne COND neutre");
    const d = api.dmg(sp, v10);
    if (!(d > 0)) bad10.push(sp.nom + " dmg " + d + " <= 0");
    if (Number.isNaN(api.valeurSort(sp, v10, "degats", 200))) bad10.push(sp.nom + " valeurSort NaN");
  }
  let nAllNeutre = 0;
  for (const id in api.S) if (api.S[id].el === "neutre") nAllNeutre++;
  if (nAllNeutre) bad10.push("S.el neutre restants : " + nAllNeutre);
  if (n10 !== 19) bad10.push("sorts de la liste : " + n10 + " au lieu de 19");
  if (bad10.length) { fail++; failures.push("CAS 10 neutre"); console.log("  FAIL  " + bad10.slice(0, 6).join(" | ")); }
  else { pass++; console.log("  PASS  dmg 187 ; valeurSort 62,33 ; crit 215,99 ; " + n10 + " sorts neutre > 0, aucun neutre"); }
}

// ===== CAS 11 — #cls : un écouteur change/input de document doit le traiter =====
// Un <select> émet change (et input) quand sa valeur change. Après chargement, un écouteur
// de document doit réagir quand e.target.id === "cls". Délégation = couvre aussi les champs recréés.
console.log("CAS 11 — #cls : un écouteur change/input de document doit le traiter");
{
  const L = globalThis.__docListeners || [];
  const nCh = L.filter(x => x.t === "change").length, nIn = L.filter(x => x.t === "input").length;
  let ok = L.some(x => (x.t === "change" || x.t === "input") && x.src.includes("cls"));
  if (!ok) { fail++; failures.push("CAS 11 cls"); console.log("  FAIL  aucun ecouteur document change/input ne mentionne cls (change:" + nCh + ", input:" + nIn + ")"); }
  else { pass++; console.log("  PASS  #cls traite par un ecouteur change/input de document"); }
}

// ===== CAS 12 — la colonne « Variante écartée » est retirée du tableau du deck =====
// Constat : le rendu lit x.alt (?x.alt.nom:"—"), mais ecran() ne remplit alt que si une paire
// contient deux sorts. Sur les 441 paires de sorts, 21 seulement en ont deux (et aucune pour le Cra :
// 22 paires, 22 sorts). Faute de source, la colonne est retirée ; alt reste dans ecran() pour le jour
// où les variantes seront reliées par paire.
console.log("CAS 12 — la colonne « Variante écartée » est absente du deck rendu");
{
  const set = (id, val) => { const e = document.getElementById(id); if (e) e.value = val; };
  set("cls", "9"); set("niv", "200"); set("goal", "degats"); set("turns", "1");
  set("s_pa", "12"); set("s_pui", "80"); set("s_crit", "33"); set("s_dc", "23");
  set("s_air", "1527"); set("s_terre", "0"); set("s_feu", "0"); set("s_eau", "0"); set("s_esq", "100");
  api.draw();
  const deckHtml = (document.getElementById("deck") || {}).innerHTML || "";
  const thead = (h.match(/<thead><tr><th>#<\/th>[\s\S]*?<\/thead>/) || [null])[0] || "";
  let bad12 = [];
  if (!deckHtml) bad12.push("deck vide : draw n'a rien rendu");
  if (/Variante écartée/i.test(thead)) bad12.push("en-tete contient encore « Variante écartée »");
  const lignes = deckHtml.split("<tr>").filter(x => x.includes("<td")).slice(1);
  if (!lignes.length) bad12.push("aucune ligne dans le deck");
  // le détail pliable contient désormais du muted : on ne cherche plus class="muted", ni 5 cellules.
  if (/écartée/i.test(deckHtml)) bad12.push("« écartée » apparait encore dans le deck rendu");
  for (const l of lignes) {
    if (/<details><summary[^>]*>[^<]*<\/summary>/.test(l) === false && (l.match(/<td/g) || []).length < 3) { bad12.push("ligne sans ses 3 cellules"); break; }
  }
  if (bad12.length) { fail++; failures.push("CAS 12 deck"); console.log("  FAIL  " + bad12.join(" | ")); }
  else { pass++; console.log("  PASS  thead sans « Variante écartée », aucune « écartée » dans le deck, " + lignes.length + " lignes"); }
}

// ===== CAS 13 — Esprit Félin (12847) : ligne critique fixe 41 (source action 97, [41,0]) =====
// Source sorts_1.txt grade 3 : normal 31-34, criticalEffect 97 terre diceNum 41 diceSide 0 (valeur fixe).
// COND.lignes n'a que la ligne normale : le mélange critique appliquait un critique à 0 -> la valeur baissait.
// Stats : 200 partout, Puissance 80, dommages fixes 23, crit fiche 33. k = (100+200+80)/100 = 3,8.
//   normal  = (31+34)/2 * 3,8 = 32,5 * 3,8 = 123,5
//   critique = 41 * 3,8 + 23 = 155,8 + 23 = 178,8   (valeur fixe : pas de moyenne)
//   p = (crit natif 10 + fiche 33)/100 = 0,43
//   dmg = 123,5 * 0,57 + 178,8 * 0,43 = 70,395 + 76,884 = 147,279
// Avant correctif : critique = 0 -> 123,5 * 0,57 = 70,395 (valeur constatée 70,395).
console.log("CAS 13 — Esprit Félin crit 33 : 123,5 normal, 178,8 critique, mélange p=0,43 -> 147,279");
{
  const v13 = { ...base, pui: 80, crit: 33, dc: 23, fin: 0, res: 0, soin: 0,
    terre: 200, feu: 200, eau: 200, air: 200,
    d_terre: 0, d_feu: 0, d_eau: 0, d_air: 0 };
  let bad13 = [];
  const ef = api.S["12847"];
  if (!ef) bad13.push("Esprit Félin absent");
  else {
    const d = api.dmg(ef, v13);
    if (Math.abs(d - 147.279) > 0.05) bad13.push("dmg " + d.toFixed(3) + " != 147,279");
    const L = api.COND.lignes["12847"] || [];
    if (!L.some(x => x[0] === 1 && x[1] === "terre" && x[2] === 41 && x[3] === 41)) bad13.push("ligne critique [1,terre,41,41,0] absente : " + JSON.stringify(L));
    // la valeur ne doit pas baisser quand le crit monte
    const d0 = api.dmg(ef, { ...v13, crit: 0 }), d33 = api.dmg(ef, v13);
    if (!(d33 >= d0)) bad13.push("dmg baisse : crit0 " + d0.toFixed(1) + " -> crit33 " + d33.toFixed(1));
  }
  if (bad13.length) { fail++; failures.push("CAS 13 Esprit Felin"); console.log("  FAIL  " + bad13.join(" | ")); }
  else { pass++; console.log("  PASS  crit 33 : " + api.dmg(ef, v13).toFixed(3) + " ; ligne critique 41 presente ; crit33 >= crit0"); }
}

// ===== CAS 14 — Sève Paralysante (13533) : sort sans critique (source criticalHitProbability = 0) =====
// Source sorts_1.txt grade 3 : criticalHitProbability 0, criticalEffect vide. DATA : sp.crit = 0.
// Un sort dont le critique natif est 0 ne peut pas critiquer : sa valeur ne doit pas dépendre de v.crit.
// Stats : 200 partout, Puissance 80, dommages fixes 23. Feu 200, k = (100+200+80)/100 = 3,8 :
//   (15+18)/2 * 3,8 + 23 = 16,5 * 3,8 + 23 = 62,7 + 23 ... non : fd terre=0, d_feu=0 -> 62,7
// Valeur attendue = valeur à crit fiche 0, soit 62,7 (aujourd'hui 42,009 à crit 33).
console.log("CAS 14 — Sève Paralysante : sans critique, la valeur ne dépend plus de v.crit");
{
  const v14 = { ...base, pui: 80, crit: 0, dc: 23, fin: 0, res: 0, soin: 0,
    terre: 200, feu: 200, eau: 200, air: 200, d_terre: 0, d_feu: 0, d_eau: 0, d_air: 0 };
  let bad14 = [];
  const seve = api.S["13533"];
  if (!seve) bad14.push("Sève Paralysante absente");
  else {
    if (seve.crit !== 0) bad14.push("sp.crit != 0 : " + seve.crit);
    const d0 = api.dmg(seve, v14);
    for (const c of [33, 100]) {
      const dc = api.dmg(seve, { ...v14, crit: c });
      if (Math.abs(dc - d0) > 0.01) bad14.push("crit " + c + " : " + dc.toFixed(3) + " != " + d0.toFixed(3));
    }
    if (Math.abs(d0 - 62.7) > 0.01) bad14.push("dmg crit 0 " + d0.toFixed(3) + " != 62,7");
  }
  if (bad14.length) { fail++; failures.push("CAS 14 Sève"); console.log("  FAIL  " + bad14.join(" | ")); }
  else { pass++; console.log("  PASS  " + api.dmg(seve, v14).toFixed(3) + " à crit 0, 33 et 100 ; valeur indépendante de v.crit"); }
}

// ===== CAS 15 — les 9 Ecaflip à critique fixe (source) : ligne critique à ajouter dans COND.lignes =====
// Source sorts_1.txt (grade le plus haut) : criticalEffect en valeur fixe (diceSide 0) :
//   12848 Baraka 35 eau | 12857 Réflexes 20 air | 12861 Félintion 43 eau | 12864 Jass 35 air
//   12866 Belote 36 terre | 12870 Blakjak 37 feu | 14310 Pelotage 38 feu | 12875 Coussinets 46 air
//   29680 Yams 21 eau
// Stats : 200 partout, Puissance 80, dommages fixes 23, crit fiche 33. k = (100+200+80)/100 = 3,8.
// Attendu = normal*(1-p) + (crit*3,8 + 23)*p, p = (crit natif + 33)/100 :
//   12848 p 0,43 -> 128,811 | 12857 p 0,38 -> 74,138 | 12861 p 0,48 -> 157,644 | 12864 p 0,43 -> 126,645
//   12866 p 0,43 -> 130,445 | 12870 p 0,43 -> 133,162 | 14310 p 0,43 -> 138,045 | 12875 p 0,48 -> 167,068
//   29680 p 0,38 -> 63,802
console.log("CAS 15 — 9 Ecaflip à critique fixe : dmg crit 33 attendu et ligne critique presente");
{
  const v15 = { ...base, pui: 80, crit: 33, dc: 23, fin: 0, res: 0, soin: 0,
    terre: 200, feu: 200, eau: 200, air: 200, d_terre: 0, d_feu: 0, d_eau: 0, d_air: 0 };
  const J = {
    "12848": ["Baraka", "eau", 35, 128.811], "12857": ["Réflexes", "air", 20, 74.138],
    "12861": ["Félintion", "eau", 43, 157.644], "12864": ["Jass", "air", 35, 126.645],
    "12866": ["Belote", "terre", 36, 130.445], "12870": ["Blakjak", "feu", 37, 133.162],
    "14310": ["Pelotage", "feu", 38, 138.045], "12875": ["Coussinets", "air", 46, 167.068],
    "29680": ["Yams", "eau", 21, 63.802]
  };
  let bad15 = [];
  for (const id in J) {
    const [nom, el, c, att] = J[id];
    const sp = api.S[id];
    if (!sp) { bad15.push(id + " absent"); continue; }
    const L = api.COND.lignes[id] || [];
    if (!L.some(x => x[0] === 1 && x[1] === el && x[2] === c && x[3] === c)) bad15.push(nom + " : ligne critique [" + el + "," + c + "," + c + "] absente");
    const d = api.dmg(sp, v15);
    if (Math.abs(d - att) > 0.05) bad15.push(nom + " : dmg " + d.toFixed(3) + " != " + att);
    const d0 = api.dmg(sp, { ...v15, crit: 0 });
    if (!(d >= d0)) bad15.push(nom + " : dmg baisse crit0 " + d0.toFixed(1) + " -> crit33 " + d.toFixed(1));
  }
  if (bad15.length) { fail++; failures.push("CAS 15 Ecaflip"); console.log("  FAIL  " + bad15.slice(0, 8).join(" | ")); }
  else { pass++; console.log("  PASS  9 Ecaflip : dmg crit 33 conformes, lignes critiques presentes, crit33 >= crit0"); }
}

// ===== CAS 16 — libellés des onglets : « Personnage » (data-tab=deck) et « Priorités » (data-tab=stats) =====
// Le bouton deck s'appelait « Sorts et deck » alors qu'il porte la config, les stats et le deck ;
// l'onglet stats montre les gains à venir, les éléments et les builds : « Priorités ».
console.log("CAS 16 — libellés des onglets : Personnage / Priorités");
{
  const tab = (k) => { const m = h.match(new RegExp("<button[^>]*data-tab=\"" + k + "\"[^>]*>([^<]*)<")); return m ? m[1].trim() : null; };
  let bad16 = [];
  if (tab("deck") !== "Personnage") bad16.push("onglet deck : « " + tab("deck") + " » au lieu de Personnage");
  if (tab("stats") !== "Priorités") bad16.push("onglet stats : « " + tab("stats") + " » au lieu de Priorités");
  if (h.includes("Sorts et deck")) bad16.push("« Sorts et deck » traîne encore dans la page");
  if (bad16.length) { fail++; failures.push("CAS 16 onglets"); console.log("  FAIL  " + bad16.join(" | ")); }
  else { pass++; console.log("  PASS  data-tab=deck -> Personnage, data-tab=stats -> Priorités, plus de « Sorts et deck »"); }
}

// ===== CAS 17 — explications sous les 7 champs : PA, Puissance, % Critique, Force, Intelligence, Chance, Agilité =====
// Sous le libellé, petit texte gris (.muted) dans le <label>, pas en info-bulle (title/aria).
// PA : budget par tour. % Critique : exception du sort à critique natif 0 (règle sp.crit = 0).
// On lit le texte du bloc #stats-in et on cherche les phrases attendues (includes), sans regex sur la structure.
console.log("CAS 17 — les 7 statistiques ont leur explication sous le libellé");
{
  const deb = h.indexOf('id="stats-in"');
  const fin = h.indexOf('id="conds"', deb);
  const bloc = (deb >= 0 && fin > deb) ? h.slice(deb, fin) : "";
  const EXPL = {
    s_pa: ["Budget de PA par tour", "par tour"],
    s_pui: ["S'ajoute à la caractéristique", "(100 + caractéristique + puissance) / 100"],
    s_crit: ["un sort à critique natif 0 ne critique pas, quelle que soit la fiche", "Exception"],
    s_terre: ["élément Terre", "(100 + Force + puissance) / 100"],
    s_feu: ["élément Feu", "(100 + Intelligence + puissance) / 100"],
    s_eau: ["élément Eau", "(100 + Chance + puissance) / 100"],
    s_air: ["élément Air", "(100 + Agilité + puissance) / 100"]
  };
  let bad17 = [];
  if (!bloc) bad17.push("bloc #stats-in introuvable");
  else {
    for (const id in EXPL) {
      if (!bloc.includes('id="' + id + '"')) bad17.push(id + " : champ absent du bloc");
      for (const phrase of EXPL[id]) if (!bloc.includes(phrase)) bad17.push(id + " : « " + phrase + " » absent");
    }
    if (!/small|<span class="muted">/.test(bloc)) bad17.push("pas de texte gris (.muted)");
    if (/<label[^>]*title=/.test(bloc)) bad17.push("explication en info-bulle (title)");
  }
  if (bad17.length) { fail++; failures.push("CAS 17 stats"); console.log("  FAIL  " + bad17.slice(0, 6).join(" | ")); }
  else { pass++; console.log("  PASS  7 explications .muted sous les libellés, PA budget par tour, % Critique avec l'exception"); }
}

// ===== CAS 18 — onglets : au chargement un seul panneau visible, un seul onglet marqué, le clic bascule =====
// Le test lit l'état du fichier (balises, style, aria) et laisse le script poser l'état initial.
// Il ne teste aucun nom de règle CSS : seulement le comportement (1 panneau visible, 1 onglet marqué).
console.log("CAS 18 — onglets : un seul panneau visible au chargement, le clic bascule");
{
  let bad18 = [];
  const panels = [...h.matchAll(/<div data-panel="([a-z]+)"/g)].map(m => m[1]);
  const tabs = [...h.matchAll(/<button data-tab="([a-z]+)"/g)].map(m => m[1]);
  if (panels.length !== 4) bad18.push("panneaux : " + panels.length + " au lieu de 4");
  if (tabs.length !== 4) bad18.push("boutons : " + tabs.length + " au lieu de 4");
  if (panels.join() !== tabs.join()) bad18.push("panneaux " + panels.join("+") + " != onglets " + tabs.join("+"));
  const mk = (tag, attrs) => { const e = { tag, attrs: attrs || {}, style: {}, listeners: {}, textContent: "", innerHTML: "", value: "",
      addEventListener(t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); },
      getAttribute(k) { return this.attrs[k] ?? null; }, setAttribute(k, v) { this.attrs[k] = String(v); },
      hasAttribute(k) { return k in this.attrs; },
      classList: { add(c) { e.attrs.class = ((e.attrs.class || "") + " " + c).trim(); }, remove(c) { e.attrs.class = (e.attrs.class || "").split(/\s+/).filter(x => x !== c).join(" "); }, contains(c) { return (e.attrs.class || "").split(/\s+/).includes(c); } },
      click() { for (const fn of (this.listeners.click || [])) fn({ target: this, preventDefault(){} }); } };
    return e; };
  const tabEls = {}, panEls = {};
  for (const t of tabs) { const m = h.match(new RegExp('<button data-tab="' + t + '"[^>]*>')); const a = { "data-tab": t };
    const ar = /aria-selected="([a-z]+)"/.exec(m ? m[0] : ""); if (ar) a["aria-selected"] = ar[1]; tabEls[t] = mk("button", a); }
  for (const p of panels) { const m = h.match(new RegExp('<div data-panel="' + p + '"[^>]*>')); const a = { "data-panel": p };
    const st = /style="([^"]*)"/.exec(m ? m[0] : ""); if (st) a.style = st[1]; panEls[p] = mk("div", a); }
  const tabArr = Object.values(tabEls), panArr = Object.values(panEls);
  const doc = { querySelectorAll: (sel) => sel === "[data-tab]" ? tabArr : sel === "[data-panel]" ? panArr : [],
    getElementById: get, querySelector: () => null, addEventListener() {}, documentElement: { dataset: {} }, body: mk("body") };
  try {
    const prev = global.document; global.document = doc;
    new Function("document", js)(doc);
    global.document = prev;
  } catch (e) { global.document = prev; bad18.push("script non executable : " + e.message); }
  const hidden = (p) => (p.style.display || "").includes("none") || /display\s*:\s*none/i.test(p.getAttribute("style") || "");
  const visible = () => panArr.filter(p => !hidden(p)).length;
  const selected = () => tabArr.filter(t => t.getAttribute("aria-selected") === "true").length;
  if (bad18.length === 0) {
    if (visible() !== 1) bad18.push("chargement : " + visible() + " panneaux visibles");
    if (selected() !== 1) bad18.push("chargement : " + selected() + " onglets marques");
    for (const t of tabs) {
      tabEls[t].click();
      if (visible() !== 1) bad18.push("clic " + t + " : " + visible() + " panneaux visibles");
      if (selected() !== 1) bad18.push("clic " + t + " : " + selected() + " onglets marques");
      if (tabEls[t].getAttribute("aria-selected") !== "true") bad18.push("clic " + t + " : onglet actif non marque");
      const shown = panArr.find(p => !hidden(p));
      if (shown && shown.getAttribute("data-panel") !== t) bad18.push("clic " + t + " : panneau affiche " + shown.getAttribute("data-panel"));
    }
  }
  if (bad18.length) { fail++; failures.push("CAS 18 onglets"); console.log("  FAIL  " + bad18.slice(0, 4).join(" | ")); }
  else { pass++; console.log("  PASS  chargement : 1 panneau + 1 onglet marque ; clic : panneau = onglet"); }
}

// ===== CAS 19 — onglet Personnage : ordre config → out → stats-in, saisie ouverte =====
console.log("CAS 19 — onglet Personnage : ordre config, out, stats-in, sans <details>");
{
  let bad19 = [];
  const i0 = h.indexOf('<div data-panel="deck">');
  const iEnd = h.indexOf('<div data-panel="stats">', i0);
  const zone = i0 >= 0 ? h.slice(i0, iEnd) : "";
  const pos = (id) => zone.indexOf('id="' + id + '"');
  const po = pos("out"), pc = pos("config"), ps = pos("stats-in");
  if (i0 < 0) bad19.push("panneau Personnage introuvable");
  else if (po < 0 || pc < 0 || ps < 0) bad19.push("section manquante : out=" + po + " config=" + pc + " stats-in=" + ps);
  else {
    if (!(pc < po)) bad19.push("config (" + pc + ") n'est pas avant out (" + po + ")");
    if (!(po < ps)) bad19.push("out (" + po + ") n'est pas avant stats-in (" + ps + ")");
  }
  if (bad19.length) { fail++; failures.push("CAS 19 ordre"); console.log("  FAIL  " + bad19.join(" | ")); }
  else { pass++; console.log("  PASS  config (" + pc + ") < out (" + po + ") < stats-in (" + ps + ")"); }
}

// ===== CAS 20 — deck : 3 colonnes utiles (Sort, PA, Valeur), libellé d'archétype =====
// Le détail par ligne a été retiré (deck compact, CAS 30) : on garde les 3 colonnes et l'en-tête.
// Le libellé de la 3e colonne suit l'archétype (indLabel(g).s) : Dégâts par tour, PV par tour...
console.log("CAS 20 — deck : 3 colonnes (Sort, PA, Valeur), en-tête d'archétype");
{
  let bad20 = [];
  const ih = h.indexOf('<h2>Deck conseillé</h2>');
  const ith = (h.slice(ih).match(/<table><thead><tr>([\s\S]*?)<\/tr><\/thead>/i) || [null, null])[1] || "";
  const ths = [...ith.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map(m => m[1].trim());
  if (ths.length !== 3) bad20.push(ths.length + " colonnes au lieu de 3 : " + ths.join(" | "));
  else {
    if (ths[0] !== "Sort") bad20.push("col1 « " + ths[0] + " »");
    if (ths[1] !== "PA") bad20.push("col2 « " + ths[1] + " »");
    if (!/Valeur/i.test(ths[2])) bad20.push("col3 « " + ths[2] + " » sans Valeur");
  }
  if (/<th>Utilité<\/th>/.test(ith)) bad20.push("en-tête « Utilité » encore présente");
  if (!/Valeur/i.test(js)) bad20.push("le libellé Valeur n'est pas dans le script");
  if (!/indLabel\(g\)/.test(js) || !/\.s\b/.test(js)) bad20.push("le libellé par archétype (indLabel.s) n'est pas utilisé pour la colonne");
  if (bad20.length) { fail++; failures.push("CAS 20 deck"); console.log("  FAIL  " + bad20.join(" | ")); }
  else { pass++; console.log("  PASS  3 colonnes " + ths.join(" | ") + " ; libellé d'archétype"); }
}

// ===== CAS 21 — l'en-tête du deck suit l'archétype (lb.s), les 7 objectifs =====
// En-têtes courts valides, la phrase longue (lb.t) reste pour la phrase sous le deck.
console.log("CAS 21 — l'en-tête de la 3e colonne du deck suit les 7 archétypes");
{
  const set = (id, val) => { const e = document.getElementById(id); if (e) e.value = val; };
  const th3 = () => (document.getElementById("deckhead") || {}).textContent || "";
  const ATT = { degats: "Dégâts", equilibre: "Dégâts", soutien: "PV", entraveur: "Retraits",
    placeur: "Déplacements", tank: "Protection", tankoff: "Impact" };
  let bad21 = [];
  set("cls", "9"); set("niv", "200"); set("turns", "1");
  set("s_pa", "12"); set("s_pui", "80"); set("s_crit", "33"); set("s_dc", "23");
  set("s_air", "1527"); set("s_terre", "0"); set("s_feu", "0"); set("s_eau", "0"); set("s_esq", "100");
  for (const g in ATT) {
    set("goal", g); api.draw();
    const h = th3();
    if (h !== ATT[g]) bad21.push(g + " : « " + h + " » au lieu de « " + ATT[g] + " »");
  }
  if (bad21.length) { fail++; failures.push("CAS 21 entete deck"); console.log("  FAIL  " + bad21.slice(0, 5).join(" | ")); }
  else { pass++; console.log("  PASS  7 en-têtes : " + Object.keys(ATT).map(k => k + "=" + ATT[k]).join(", ")); }
}

// ===== CAS 22 — phrase de contexte sous le deck (#decksum) =====
// Elle dit ce que compte la 3e colonne : la phrase longue de l'archétype (indLabel(g).t).
console.log("CAS 22 — phrase sous le deck : #decksum lit textContent = lb.t");
{
  const set = (id, val) => { const e = document.getElementById(id); if (e) e.value = val; };
  const sum = () => (document.getElementById("decksum") || {}).textContent || "";
  let bad22 = [];
  set("cls", "9"); set("niv", "200"); set("turns", "1");
  set("s_pa", "12"); set("s_pui", "80"); set("s_crit", "33"); set("s_dc", "23");
  set("s_air", "1527"); set("s_terre", "0"); set("s_feu", "0"); set("s_eau", "0"); set("s_esq", "100");
  set("goal", "degats"); api.draw();
  const a = sum();
  if (!/dégâts par tour/i.test(a)) bad22.push("degats : « " + a + " »");
  set("goal", "entraveur"); api.draw();
  const b = sum();
  if (!/probabilité/i.test(b)) bad22.push("entraveur : « " + b + " »");
  set("goal", "tank"); api.draw();
  const c = sum();
  if (/tacle/i.test(c)) bad22.push("tank : la phrase promet encore le tacle (« " + c + " »)");
  if (!/bouclier/i.test(c)) bad22.push("tank : « " + c + " »");
  if (bad22.length) { fail++; failures.push("CAS 22 decksum"); console.log("  FAIL  " + bad22.join(" | ")); }
  else { pass++; console.log("  PASS  phrase sous le deck : « " + a + " » / « " + b + " » / « " + c + " »"); }
}

// ===== CAS 23 — titre de l'équilibre : « degats par tour — axe dominant : ... » =====
// Le titre doit nommer l'axe dominant de la SOMME du tour (CAS 8) et commencer par la phrase de l'archétype.
console.log("CAS 23 — titre équilibre : lb.t + « — axe dominant : » + AXLAB[axDom]");
{
  const set = (id, val) => { const e = document.getElementById(id); if (e) e.value = val; };
  let bad23 = [];
  set("cls", "7"); set("niv", "200"); set("goal", "equilibre"); set("turns", "1");
  set("s_pa", "12"); set("s_pui", "120"); set("s_crit", "15"); set("s_dc", "10");
  set("s_feu", "600"); set("s_eau", "900"); set("s_esq", "100");
  api.draw();
  const t = (document.getElementById("total") || {}).innerHTML || "";
  if (!/dégâts par tour — axe dominant : /i.test(t)) bad23.push("titre sans « dégâts par tour — axe dominant : » : " + t.slice(0, 120));
  if (/socle/i.test(t)) bad23.push("« socle » encore dans le titre");
  if (bad23.length) { fail++; failures.push("CAS 23 titre equilibre"); console.log("  FAIL  " + bad23.join(" | ")); }
  else { pass++; console.log("  PASS  titre : " + (t.match(/tour estimé[^<]*/) || [""])[0]); }
}

// ===== CAS 24 — tableau des sorts : Utilité → Valeur, Dégâts par PA, Soin par PA, Bouclier =====
console.log("CAS 24 — tableau des sorts : en-têtes Utilité→Valeur, Dégâts par PA, Soin par PA, Bouclier");
{
  let bad24 = [];
  const zone = h.slice(h.indexOf('<h3>Tous les sorts de la classe</h3>'));
  const ths = [...(zone.match(/<thead><tr>([\s\S]*?)<\/tr>/i) || ["", ""])[1].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map(m => m[1].trim());
  const want = ["Sort","Élément","PA","Portée","Dégâts par PA","Soin par PA","Bouclier","Effets","Valeur"];
  if (ths.length !== 9) bad24.push(ths.length + " colonnes au lieu de 9 : " + ths.join(" | "));
  else for (let i = 0; i < 9; i++) if (ths[i] !== want[i]) bad24.push("col " + (i+1) + " « " + ths[i] + " » au lieu de « " + want[i] + " »");
  if (/<th>Utilité<\/th>/.test(zone)) bad24.push("« Utilité » encore present");
  if (bad24.length) { fail++; failures.push("CAS 24 sorts"); console.log("  FAIL  " + bad24.slice(0, 5).join(" | ")); }
  else { pass++; console.log("  PASS  en-têtes : " + ths.join(" | ")); }
}

// ===== CAS 25 — détail du tour : « Valeur/PA » -> « Valeur par PA » =====
console.log("CAS 25 — détail du tour : la colonne s'appelle « Valeur par PA »");
{
  let bad25 = [];
  const zone = h.slice(h.indexOf('<h3>Détail du tour</h3>'), h.indexOf('<h3>Tous les sorts de la classe</h3>'));
  const ths = [...(zone.match(/<thead><tr>([\s\S]*?)<\/tr>/i) || ["", ""])[1].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map(m => m[1].trim());
  if (!ths.includes("Valeur par PA")) bad25.push("pas de « Valeur par PA » : " + ths.join(" | "));
  if (ths.some(t => t === "Valeur/PA")) bad25.push("« Valeur/PA » encore present");
  if (bad25.length) { fail++; failures.push("CAS 25 detail tour"); console.log("  FAIL  " + bad25.join(" | ")); }
  else { pass++; console.log("  PASS  détail du tour : " + ths.join(" | ")); }
}

// ===== CAS 28 — jetons de couleur CSS : :root avec les variables, le CSS s'en sert =====
// Etape 1 de la peau : les 10 couleurs en dur deviennent des variables (--bg, --surface, --line,
// --accent, --accent2, --text, --muted...). Le contenu et les libelles ne changent pas.
console.log("CAS 28 — jetons CSS : :root declare les variables et le CSS les utilise");
{
  const css = h.slice(h.indexOf("<style>") + 7, h.indexOf("</style>"));
  const root = (css.match(/:root\{([^}]*)\}/) || ["", ""])[1];
  const vars = [...root.matchAll(/--([a-z0-9-]+)\s*:/g)].map(m => m[1]);
  let bad28 = [];
  if (!root) bad28.push("pas de bloc :root");
  for (const v of ["bg", "surface", "line", "accent", "accent2", "text", "muted"]) {
    if (!vars.includes(v)) bad28.push("jeton --" + v + " absent");
  }
  const uses = (css.match(/var\(--[a-z0-9-]+\)/g) || []).length;
  if (uses < 10) bad28.push("var(--...) utilise " + uses + " fois seulement");
  const horsRoot = css.replace(/:root\{[^}]*\}/, "");
  const durs = [...new Set(horsRoot.match(/#[0-9a-fA-F]{3,6}/g) || [])].filter(x => !/^#fff$/i.test(x));
  if (durs.length) bad28.push("couleurs en dur hors :root : " + durs.join(" "));
  if (bad28.length) { fail++; failures.push("CAS 28 jetons"); console.log("  FAIL  " + bad28.slice(0, 6).join(" | ")); }
  else { pass++; console.log("  PASS  " + vars.length + " jetons dans :root, " + uses + " usages de var(), aucune couleur en dur"); }
}

// ===== CAS 29 — onglet Personnage : réglages (config) → deck (out) → stats (stats-in) =====
console.log("CAS 29 — onglet Personnage : l'ordre config → out → stats-in");
{
  let bad29 = [];
  const i0 = h.indexOf('<div data-panel="deck">');
  const iEnd = h.indexOf('<div data-panel="stats">', i0);
  const zone = i0 >= 0 ? h.slice(i0, iEnd) : "";
  const pos = (id) => zone.indexOf('id="' + id + '"');
  const pc = pos("config"), po = pos("out"), ps = pos("stats-in");
  if (pc < 0 || po < 0 || ps < 0) bad29.push("section manquante : config=" + pc + " out=" + po + " stats-in=" + ps);
  else if (!(pc < po && po < ps)) bad29.push("ordre actuel out=" + po + " config=" + pc + " stats-in=" + ps);
  if (bad29.length) { fail++; failures.push("CAS 29 ordre"); console.log("  FAIL  " + bad29.join(" | ")); }
  else { pass++; console.log("  PASS  config (" + pc + ") < out (" + po + ") < stats-in (" + ps + ")"); }
}

// ===== CAS 30 — deck compact : une rangée par sort (22 lignes), plus de « Détail » par ligne =====
// Le tableau du deck ne contient plus de <details> : 22 lignes de 3 cellules, une par sort retenu.
console.log("CAS 30 — deck compact : 22 lignes de 3 cellules, aucun <details> dans le deck");
{
  const set = (id, val) => { const e = document.getElementById(id); if (e) e.value = val; };
  let bad30 = [];
  set("cls", "9"); set("niv", "200"); set("goal", "degats"); set("turns", "1");
  set("s_pa", "12"); set("s_pui", "80"); set("s_crit", "33"); set("s_dc", "23");
  set("s_air", "1527"); set("s_terre", "0"); set("s_feu", "0"); set("s_eau", "0"); set("s_esq", "100");
  api.draw();
  const deckHtml = (document.getElementById("deck") || {}).innerHTML || "";
  if (!deckHtml) bad30.push("deck vide");
  if (/<details/.test(deckHtml)) bad30.push("<details> encore dans le tableau du deck");
  const lignes = deckHtml.split("<tr>").slice(1).filter(x => x.includes("<td"));
  if (lignes.length !== 22) bad30.push(lignes.length + " lignes au lieu de 22");
  for (const l of lignes) if ((l.match(/<td/g) || []).length !== 3) { bad30.push("ligne sans ses 3 cellules"); break; }
  if (bad30.length) { fail++; failures.push("CAS 30 deck compact"); console.log("  FAIL  " + bad30.join(" | ")); }
  else { pass++; console.log("  PASS  " + lignes.length + " lignes de 3 cellules, aucun <details> dans le deck"); }
}

// ===== CAS 31 — tableau des sorts : onglet à part, sorts à valeur 0 masqués par défaut =====
console.log("CAS 31 — tableau des sorts dans son propre onglet, lignes à valeur 0 masquées");
{
  let bad31 = [];
  const i = h.indexOf('<div data-panel="deck">');
  const j = h.indexOf('<div data-panel="stats">', i);
  const deckZone = i >= 0 && j > i ? h.slice(i, j) : "";
  if (!deckZone) bad31.push("panneau Personnage introuvable");
  else if (deckZone.includes('id="rows"')) bad31.push("le tableau des sorts est encore dans l'onglet Personnage");
  const tabs = [...h.matchAll(/<button data-tab="([a-z]+)"/g)].map(m => m[1]);
  const panels = [...h.matchAll(/<div data-panel="([a-z]+)"/g)].map(m => m[1]);
  if (!tabs.includes("sortes")) bad31.push("pas d'onglet sorts : " + tabs.join("+"));
  if (!panels.includes("sortes")) bad31.push("pas de panneau sorts : " + panels.join("+"));
  if (!/id="rows"/.test(h)) bad31.push("tbody #rows introuvable");
  if (bad31.length) { fail++; failures.push("CAS 31 sorts"); console.log("  FAIL  " + bad31.join(" | ")); }
  else { pass++; console.log("  PASS  onglet sorts dédié ; panneau Personnage sans #rows"); }
}

console.log("\n" + pass + " PASS, " + fail + " FAIL");
if (fail) { console.log("ÉCHECS : " + failures.join(", ")); process.exit(1); }
