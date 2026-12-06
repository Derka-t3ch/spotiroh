# Spotiroh — crée sur ce PC les versions sans voix (instrumentaux) des sons du site, avec Demucs (logiciel libre, gratuit).
# Les fichiers créés vont dans le dossier « instrumentaux ». Ensuite, sur le site (compte admin) :
#   Karaoké → « Importer des instrumentaux » → choisis les fichiers.
# Aucune clé secrète ici : la liste des sons est lue avec la clé publique du site (la même que dans le navigateur).
import argparse, json, os, pathlib, re, subprocess, sys, tempfile, time, urllib.parse, urllib.request

SITE = 'https://spotiroh.netlify.app/'
ICI = pathlib.Path(__file__).resolve().parent
SORTIE = ICI / 'instrumentaux'
CACHE = ICI / '.sons'
UUID = re.compile(r'^[0-9a-f-]{36}$', re.I)

try:
    sys.stdout.reconfigure(encoding='utf-8')
except Exception:
    pass


def lire(url, headers=None):
    req = urllib.request.Request(url, headers={'User-Agent': 'spotiroh-karaoke-pc', **(headers or {})})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def config():
    """Adresse Supabase et clé publique (anon), lues dans config.js du site."""
    try:
        js = lire(SITE + 'config.js').decode('utf-8')
    except Exception:
        local = ICI.parent.parent / 'config.js'  # dépôt : config.js à la racine
        js = local.read_text(encoding='utf-8')
    url = re.search(r"supabaseUrl:\s*'([^']+)'", js).group(1)
    anon = re.search(r"supabaseAnonKey:\s*'([^']+)'", js).group(1)
    return url.rstrip('/'), anon


def sons(url, anon):
    h = {'apikey': anon, 'Authorization': 'Bearer ' + anon}
    rows = json.loads(lire(url + '/rest/v1/tracks?select=id,title,artist,audio_url&order=title', h))
    deja = {}
    try:
        k = json.loads(lire(url + '/rest/v1/site_settings?select=value&key=eq.karaoke', h))
        deja = (k[0]['value'] or {}).get('ids', {}) if k else {}
    except Exception:
        pass
    return [r for r in rows if r.get('audio_url') and UUID.match(r['id'])], deja


def telecharger(t):
    CACHE.mkdir(exist_ok=True)
    src = urllib.parse.urljoin(SITE, t['audio_url'])
    ext = pathlib.Path(urllib.parse.urlparse(src).path).suffix or '.audio'
    f = CACHE / (t['id'] + ext)
    if not f.exists() or f.stat().st_size == 0:
        f.write_bytes(lire(urllib.parse.quote(src, safe=':/?&=%')))
    return f


def choisir(liste, deja, tout):
    if tout:
        return [t for t in liste if t['id'] not in deja and not (SORTIE / (t['id'] + '.mp3')).exists()]
    print('\nSons du site :')
    for i, t in enumerate(liste, 1):
        etat = ' [déjà sur le site]' if t['id'] in deja else ' [déjà créé ici]' if (SORTIE / (t['id'] + '.mp3')).exists() else ''
        print(f'  {i:2}. {t["title"]}{etat}')
    rep = input('\nNuméros à traiter (ex : 1 4 7), « tout » pour ceux qui manquent, Entrée pour quitter : ').strip().lower()
    if not rep:
        return []
    if rep in ('tout', 't', 'all'):
        return choisir(liste, deja, True)
    pris = []
    for n in re.findall(r'\d+', rep):
        if 1 <= int(n) <= len(liste):
            pris.append(liste[int(n) - 1])
    return pris


def main():
    ap = argparse.ArgumentParser(description='Instrumentaux karaoké Spotiroh')
    ap.add_argument('--tout', action='store_true', help='traiter tous les sons qui n’ont pas encore d’instrumental')
    ap.add_argument('--qualite', action='store_true', help='modèle plus fin (htdemucs_ft), environ 4 fois plus lent')
    a = ap.parse_args()

    url, anon = config()
    liste, deja = sons(url, anon)
    pris = choisir(liste, deja, a.tout)
    if not pris:
        print('Rien à faire.')
        return

    import numpy as np, soundfile as sf, torch, imageio_ffmpeg
    from demucs.pretrained import get_model
    from demucs.apply import apply_model
    from demucs.audio import save_audio

    dev = 'cuda' if torch.cuda.is_available() else 'cpu'
    nom = 'htdemucs_ft' if a.qualite else 'htdemucs'
    print(f'\nModèle {nom} sur {"la carte graphique" if dev == "cuda" else "le processeur (plus lent)"}…')
    model = get_model(nom)
    model.to(dev).eval()
    sr = model.samplerate
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    SORTIE.mkdir(exist_ok=True)
    noms = {}
    lst = SORTIE / 'liste.txt'
    if lst.exists():
        for l in lst.read_text(encoding='utf-8').splitlines():
            if '\t' in l:
                k, v = l.split('\t', 1); noms[k] = v

    for n, t in enumerate(pris, 1):
        d = time.time()
        print(f'\n[{n}/{len(pris)}] {t["title"]}')
        try:
            f = telecharger(t)
            with tempfile.TemporaryDirectory() as tmp:
                wav_path = os.path.join(tmp, 'in.wav')
                subprocess.run([ff, '-v', 'error', '-y', '-i', str(f), '-ac', '2', '-ar', str(sr), '-c:a', 'pcm_f32le', wav_path], check=True)
                data, _ = sf.read(wav_path, dtype='float32', always_2d=True)
            wav = torch.from_numpy(np.ascontiguousarray(data.T))
            ref = wav.mean(0)
            m, s = ref.mean(), ref.std() + 1e-8
            with torch.no_grad():
                out = apply_model(model, ((wav - m) / s)[None], device=dev, shifts=1, split=True, overlap=0.25, progress=True)[0]
            out = out * s + m
            vi = model.sources.index('vocals')
            inst = sum(out[i] for i in range(len(model.sources)) if i != vi)
            dest = SORTIE / (t['id'] + '.mp3')
            save_audio(inst.cpu(), str(dest), sr, bitrate=192, clip='rescale')
            noms[t['id']] = t['title']
            lst.write_text(''.join(f'{k}\t{v}\n' for k, v in noms.items()), encoding='utf-8')
            print(f'   OK en {time.time() - d:.0f} s -> instrumentaux\\{dest.name}')
        except Exception as e:
            print(f'   Échec : {e}')
    print('\nFini. Sur le site (compte admin) : Karaoké → « Importer des instrumentaux », puis choisis les fichiers du dossier « instrumentaux ».')
    try:
        if not os.environ.get('SPOTIROH_NO_OPEN'): os.startfile(SORTIE)
    except Exception:
        pass


if __name__ == '__main__':
    main()
