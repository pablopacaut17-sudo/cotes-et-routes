// Cotes & Routes – essai « rubriques complètes sans les gros fichiers » (31/12/2026).
// Pour chaque rubrique, compare le texte affiché au bout de 16 s au téléphone (Pixel 7) :
//   ?lourd=0 : gros fichiers (LOURD de design/charge-vite.js) jamais envoyés d'office (à brancher dans charge-vite.js)
//   ?vite=0  : tout comme avant (référence).
// Une rubrique au texte identique peut se passer des gros fichiers ; sinon ses fichiers doivent aller dans BESOIN.
// Usage : copie du site servie sur http://localhost:8765 ; node essai_lourds.js vues.txt (une rubrique par ligne).
// 02/01/2027 : une ligne peut porter des paramètres (« trajet-vol?vol=AFR159&j=2024-06-15 ») : une rubrique vide sans
// paramètre paraît « complète » à tort (issue 130 : #trajet-vol sans aéroports). Lancer aussi vues-avec-parametres.txt.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const vues = fs.readFileSync(process.argv[2] || 'vues.txt', 'utf8').trim().split('\n');
(async () => {
  const b = await chromium.launch(); const out = {}; let i = 0;
  async function un(v) {
    const r = {};
    for (const mode of ['?lourd=0', '?vite=0']) {
      const ctx = await b.newContext({ ...devices['Pixel 7'] });
      await ctx.route(/goatcounter|gc\.zgo|relais-ia|wikipedia|wikimedia|unpkg|jsdelivr|googleapis/, x => x.abort());
      const p = await ctx.newPage();
      try {
        await p.goto('http://localhost:8765/index.html' + mode + '#' + v, { timeout: 60000 }); await p.waitForTimeout(16000);
        r[mode] = await p.evaluate(v => { const s = document.querySelector('section[data-view="' + v.split(/[?&=]/)[0] + '"]'); return s ? s.innerText.replace(/\s+/g, ' ').replace(/\d/g, '0').length : 0; }, v);
      } catch (e) { r[mode] = -1; }
      await ctx.close();
    }
    out[v] = r; console.log(v, JSON.stringify(r), r['?lourd=0'] >= r['?vite=0'] * 0.98 ? 'complète' : 'MANQUE');
  }
  async function w() { while (i < vues.length) await un(vues[i++]); }
  await Promise.all([w(), w(), w(), w()]);
  fs.writeFileSync('essai-lourds.json', JSON.stringify(out, null, 1)); await b.close();
})();
