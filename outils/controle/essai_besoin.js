// Cotes & Routes – quels gros fichiers chaque rubrique lit-elle vraiment ? (31/12/2026)
// Téléphone (Pixel 7), ?lourd=0 : les gros fichiers (LOURD de design/charge-vite.js) sont retenus ; on les envoie UN PAR UN
// et on note ceux après lesquels la rubrique change (observateur des modifications de la page). Résultat : essai-besoin.json
// = { rubrique: [fichiers] } à reporter dans BESOIN de charge-vite.js. Usage : node essai_besoin.js liste.txt
const { chromium, devices } = require('playwright'); const fs = require('fs');
const vues = fs.readFileSync(process.argv[2] || 'vues.txt', 'utf8').trim().split('\n');
(async () => {
  const b = await chromium.launch(); const out = {}; let i = 0;
  async function un(v) {
    const ctx = await b.newContext({ ...devices['Pixel 7'] });
    await ctx.route(/goatcounter|gc\.zgo|relais-ia|wikipedia|wikimedia|unpkg|jsdelivr|googleapis|workers\.dev|open-meteo|overpass/, x => x.abort());
    const p = await ctx.newPage(); const L = [];
    try {
      await p.goto('http://localhost:8765/index.html?lourd=0#' + v, { timeout: 60000 }); await p.waitForTimeout(9000);
      const liste = await p.evaluate(() => window.CRVite && CRVite.lourdsListe ? CRVite.lourdsListe() : []);
      for (const u of [...new Set(liste)]) {
        const avant = await p.evaluate(v => { const s = document.querySelector('section[data-view="' + v + '"]'); return s ? s.innerText.replace(/\s+/g, ' ').length : 0; }, v);
        await p.evaluate(u => CRVite.lancerUn(u), u); await p.waitForTimeout(2200);
        const apres = await p.evaluate(v => { const s = document.querySelector('section[data-view="' + v + '"]'); return s ? s.innerText.replace(/\s+/g, ' ').length : 0; }, v);
        if (Math.abs(apres - avant) > 20) L.push(u.replace(/^.*?(data\/)/, '$1').replace(/\?.*$/, ''));
      }
    } catch (e) { L.push('ERREUR ' + e.message.slice(0, 60)); }
    await ctx.close(); out[v] = L; console.log(v, JSON.stringify(L));
  }
  async function w() { while (i < vues.length) await un(vues[i++]); }
  await Promise.all([w(), w(), w(), w(), w(), w()]);
  fs.writeFileSync('essai-besoin.json', JSON.stringify(out, null, 1)); await b.close();
})();
