#!/usr/bin/env python3
"""La vie de chaque avion, année par année (chantier « Battre Flightradar », séance 3 du 29/12/2026).

Lit l'historique des vols rangé avion par avion (branches « historique-avions » = mois terminés et
« historique-avions-courant » = mois en cours, robot historique-avions.yml, ADSB.lol ODbL 1.0) et écrit, pour chaque
préfixe d'immatriculation, un petit fichier v/<préfixe>.json.gz :
  {"F-HRBB": {"p": "2023-02-18", "d": "2026-12-28", "a": {"2023": [vols, minutes de vol, jours, [[aéroport, mouvements], …5]], …},
              "ap": nombre d'aéroports différents, "top": [[aéroport, mouvements], …12]}}
Lu par spotting/fiche-vol.js (fiche d'un avion en direct) : heures de vol par an, aéroports visités.
Usage : python3 outils/vie-avions.py --ha /tmp/ha --hc /tmp/hc --sortie /tmp/vie
"""
import argparse, collections, gzip, json, pathlib, re, sys


def lire(f):
    try: return json.loads(gzip.decompress(f.read_bytes()))
    except Exception: return {}


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--ha', required=True); ap.add_argument('--hc', required=True); ap.add_argument('--sortie', required=True)
    a = ap.parse_args()
    HA, HC, S = pathlib.Path(a.ha), pathlib.Path(a.hc), pathlib.Path(a.sortie)
    (S / 'v').mkdir(parents=True, exist_ok=True)
    mois = {}  # AAAA-MM -> dossier (les mois terminés de « historique-avions » priment)
    for d in sorted((HC / 'courant').glob('????-??')): mois[d.name] = d
    for d in sorted(HA.glob('????-??')): mois[d.name] = d
    M = sorted(mois)
    print('Mois :', len(M), M[:1], M[-1:], flush=True)
    prefs = sorted({f.name for m in M for f in mois[m].glob('*.json.gz')})
    print('Préfixes :', len(prefs), flush=True)
    tot_av = 0
    for i, pf in enumerate(prefs):
        V = {}
        for m in M:
            f = mois[m] / pf
            if not f.exists(): continue
            an = m[:4]
            for im, val in lire(f).items():
                p = str(val).split(';'); s = ';'.join(p[2:]) if len(p) >= 3 else str(val)
                x = V.get(im)
                if x is None: x = V[im] = {'p': '', 'd': '', 'a': {}, 'c': collections.Counter()}
                y = x['a'].get(an)
                if y is None: y = x['a'][an] = [0, 0, set(), collections.Counter()]
                j, pa = 0, ''
                for e in s.split('|'):
                    g = e.split(' ')
                    if len(g) < 6: continue
                    if g[0] != '':
                        try: j = int(g[0])
                        except Exception: continue
                    dep = pa if g[3] == '' else ('' if g[3] == '?' else g[3]); arr = '' if g[4] == '?' else g[4]; pa = g[4]
                    try: du = int(g[2])
                    except Exception: du = 0
                    jour = f'{m}-{j:02d}'
                    y[0] += 1  # (un vol coupé à minuit UTC compte pour deux morceaux : léger excès accepté)
                    y[1] += max(0, min(du, 1440)); y[2].add(jour)
                    for c in (dep, arr):
                        if c and re.match(r'^[A-Z0-9]{3,4}$', c): y[3][c] += 1; x['c'][c] += 1
                    if not x['p'] or jour < x['p']: x['p'] = jour
                    if jour > x['d']: x['d'] = jour
        out = {}
        for im, x in V.items():
            if sum(y[0] for y in x['a'].values()) < 3: continue  # avion vu moins de 3 fois : pas de fiche (poids)
            out[im] = {'p': x['p'], 'd': x['d'], 'ap': len(x['c']), 'top': [[k, n] for k, n in x['c'].most_common(40)],  # 30/12 (séance 5) : 40 aéroports pour la carte de la fiche
                       'a': {an: [y[0], y[1], len(y[2]), [[k, n] for k, n in y[3].most_common(5)]] for an, y in sorted(x['a'].items())}}
        (S / 'v' / pf).write_bytes(gzip.compress(json.dumps(out, separators=(',', ':'), ensure_ascii=False).encode(), 9))
        tot_av += len(out)
        if i % 100 == 0: print(' ', i, '/', len(prefs), pf, len(out), flush=True)
    (S / 'etat.json').write_text(json.dumps({'mois': M, 'avions': tot_av, 'prefixes': len(prefs),
                                             'source': 'Historique des vols de chaque avion (archives ADS-B Cotes & Routes, ADSB.lol ODbL 1.0)'}))
    print('Avions :', tot_av)


if __name__ == '__main__':
    main()
