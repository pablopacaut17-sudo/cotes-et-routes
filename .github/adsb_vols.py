"""Cotes & Routes : vols observés par aéroport à partir de l'archive ADSB.lol (dépôt cotes-et-routes-vols, ODbL 1.0).
Remplace les relèves OpenSky (crédits limités à environ 4 000 par jour pour un compte gratuit) depuis le 01/12/2026.
Renvoie le même format que l'ancienne relève OpenSky : (ok, detail, arrivees, res), aéroports en codes OACI,
heures en secondes depuis 1970 (UTC)."""
import json, gzip, pathlib, datetime, urllib.request

BASE = 'https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes-vols/main/jours/'


def iata_vers_oaci():
    ap = json.loads(pathlib.Path('data/airports.json').read_text(encoding='utf-8'))['airports']
    return {a[0]: a[1] for a in ap if a[0] and a[1] and len(a[1]) == 4}


def charger(day):
    """Vols de la journée (date) : None si la journée n'est pas (ou plus) dans l'archive ADSB.lol."""
    try:
        with urllib.request.urlopen(BASE + f'{day}.json.gz', timeout=120) as r:
            return json.loads(gzip.decompress(r.read()))
    except Exception as e:
        print(f'Journée {day} absente de l’archive ADSB.lol ({e}).')
        return None


def relever(day, aeroports=None):
    J = charger(day)
    if not J:
        return (0, {}, {}, {})
    oaci = iata_vers_oaci()
    base = int(datetime.datetime(day.year, day.month, day.day, tzinfo=datetime.timezone.utc).timestamp())

    def t(hm, plus=0):
        try:
            h, m = hm.split(':')
            return base + int(h) * 3600 + int(m) * 60 + plus
        except Exception:
            return 0
    detail, arrivees = ({}, {})
    for v in J.get('vols', []):
        icao24, immat, typ, cs, deb, fin, dep, arr = v[:8]
        d, a = (oaci.get(dep, ''), oaci.get(arr, ''))
        if not d and not a:
            continue
        t1, t2 = (t(deb), t(fin))
        if t2 and t1 and t2 < t1:
            t2 += 86400
        # 31/12/2026 (robot de contrôle cohérence : ≈ 75 vols par jour de 21 à 24 h, « deux vols collés ») : l'archive ne
        # donne que HH:MM ; au-delà de 20 h (plus long vol commercial ≈ 19 h), l'heure d'arrivée est inconnue (0)
        if t2 and t1 and t2 - t1 > 20 * 3600:
            t2 = 0
        if d and (aeroports is None or d in aeroports):
            detail.setdefault(d, []).append([icao24, cs, a, t1, t2])
        if a and (aeroports is None or a in aeroports):
            arrivees.setdefault(a, []).append([icao24, cs, d, t1, t2])
    res = {}
    for icao, fl in detail.items():
        dest, airl = ({}, {})
        for f in fl:
            if f[2]:
                dest[f[2]] = dest.get(f[2], 0) + 1
            if len(f[1]) >= 4 and f[1][:3].isalpha():
                airl[f[1][:3]] = airl.get(f[1][:3], 0) + 1
        res[icao] = {'dep': len(fl), 'dest': dict(sorted(dest.items(), key=lambda x: -x[1])[:40]),
                     'airl': dict(sorted(airl.items(), key=lambda x: -x[1])[:15])}
    for icao, fl in arrivees.items():
        res.setdefault(icao, {'dep': 0, 'dest': {}, 'airl': {}})['arr'] = len(fl)
    print(f'ADSB.lol {day} : {len(res)} aéroports, {sum(len(x) for x in detail.values())} départs, '
          f'{sum(len(x) for x in arrivees.values())} arrivées')
    return (len(res), detail, arrivees, res)
