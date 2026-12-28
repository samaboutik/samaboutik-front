# Ajoute une voix off à la vidéo, lue par la voix française de Windows (Hortense), à partir des sous-titres.
#   python video/ajouter-voix.py                        → video/presentation-gerants-voix.mp4
#   python video/ajouter-voix.py presentation-courte    → video/presentation-courte-voix.mp4
# Chaque sous-titre est lu à son moment ; s'il est trop long pour sa place, il est un peu accéléré.
import html
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

dossier = Path(__file__).resolve().parent
nom = sys.argv[1] if len(sys.argv) > 1 else 'presentation-gerants'
page = (dossier / f'{nom}.html').read_text(encoding='utf-8')

# Mots que la voix lit mal
PRONONCIATION = [
    (r'(\d)\s?F\b', r'\1 francs'),
    (r'SamaBoutik', 'Sama Boutik'),
    (r'\bWave\b', 'Ouève'),
    (r'«|»', ''),
]

# Ce que la voix dit à la place du sous-titre quand il est trop long pour sa place (clé : début du sous-titre).
# Une chaîne vide : rien n'est dit, la réplique d'avant couvre aussi ce sous-titre.
VOIX = {
    '55.0': 'Espèces, Ouève ou Orange Money. On valide : la caisse est à jour.',
    '56.5': '',
    '76.6': 'Un client tarde ? Touchez Relancer sur WhatsApp.',
    '105.0': 'À chaque vente, le stock baisse tout seul.',
    '109.0': 'Un produit va manquer ? Il est signalé.',
    '112.6': 'Une livraison ? Ajoutez avec le bouton plus.',
    '173.6': 'Changez d’offre quand vous voulez : vos données restent gardées.',
}

repliques = []
for a, b, texte in re.findall(r'<p class="st" style="--a:([\d.]+)s; --b:([\d.]+)s">(.*?)</p>', page):
    texte = VOIX.get(a, texte)
    if not texte:
        continue
    texte = html.unescape(re.sub(r'<[^>]+>', '', texte)).replace(' ', ' ').replace(' ', ' ')
    for motif, remplacement in PRONONCIATION:
        texte = re.sub(motif, remplacement, texte)
    repliques.append({'debut': float(a), 'fin': float(b), 'texte': ' '.join(texte.split())})

travail = Path(tempfile.mkdtemp(prefix='samaboutik-voix-'))
(travail / 'repliques.json').write_text(json.dumps([r['texte'] for r in repliques], ensure_ascii=False), encoding='utf-8')
subprocess.run(['powershell', '-NoProfile', '-Command', f'''
Add-Type -AssemblyName System.Speech
$voix = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voix.SelectVoice('Microsoft Hortense Desktop')
$voix.Rate = 1
$textes = Get-Content -Raw -Encoding UTF8 '{travail}\\repliques.json' | ConvertFrom-Json
for ($i = 0; $i -lt $textes.Count; $i++) {{
  $voix.SetOutputToWaveFile('{travail}\\r' + $i + '.wav')
  $voix.Speak($textes[$i])
}}
$voix.SetOutputToNull()
'''], check=True)

# Une réplique peut déborder sur le silence qui suit, jamais sur la suivante
DUREE = float(re.search(r'const DUREE = (\d+)', page).group(1))
entrees, filtres = [], []
for i, r in enumerate(repliques):
    wav = travail / f'r{i}.wav'
    duree = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(wav)],
                                 capture_output=True, text=True, check=True).stdout)
    place = (repliques[i + 1]['debut'] if i + 1 < len(repliques) else DUREE) - r['debut'] - 0.15
    vitesse = max(duree / place, 1.0)
    if vitesse > 1.3:
        print(f'Accéléré x{vitesse:.2f} ({duree:.1f} s pour {place:.1f} s) : {r["texte"]}')
    entrees += ['-i', str(wav)]
    filtres.append(f'[{i + 1}:a]atempo={vitesse:.3f},adelay={int(r["debut"] * 1000)}:all=1[v{i}]')
filtres.append(''.join(f'[v{i}]' for i in range(len(repliques))) + f'amix=inputs={len(repliques)}:normalize=0,volume=1.2,apad=whole_dur={DUREE}[voix]')

script = travail / 'filtres.txt'
script.write_text(';\n'.join(filtres), encoding='utf-8')
sortie = dossier / f'{nom}-voix.mp4'
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(dossier / f'{nom}.mp4'), *entrees,
                '-/filter_complex', str(script), '-map', '0:v', '-map', '[voix]',
                '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', str(sortie)], check=True)
print(f'{len(repliques)} répliques. Vidéo avec la voix : {sortie}')
