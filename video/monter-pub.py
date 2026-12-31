# Monte le son de la publicité : la voix d'Elisa (ElevenLabs, une phrase par fichier) et la musique sous la voix.
#   PAGE=publicite node video/rendre-video.mjs   → video/publicite.mp4 (les images)
#   python video/monter-pub.py                   → video/publicite-son.mp4
# Les moments de départ sont ceux sur lesquels les images de publicite.html sont calées.
import subprocess
from pathlib import Path

dossier = Path(__file__).resolve().parent
sons = dossier / 'voix-pub' / 'pub'
DUREE = 45

# (fichier, départ en secondes)
PHRASES = [
    ('p1.mp3', 0.5),   # Il est 21 heures. Le rideau descend…
    ('p2.mp3', 6.5),   # Et toujours la même question : combien j'ai vraiment gagné aujourd'hui ?
    ('p3.mp3', 11.2),  # Ce client qui a dit « demain »… c'était il y a trois semaines.
    ('p4.mp3', 16.1),  # Ce produit que tout le monde demande… fini depuis hier.
    ('p5.mp3', 21.2),  # Votre boutique, vous la portez dans votre tête.
    ('p6.mp3', 24.9),  # Et si elle tenait dans votre poche ?
    ('p7.mp3', 27.4),  # SamaBoutik. Votre argent, vos clients, votre stock. Tout est là. Tout est clair.
    ('p8.mp3', 35.2),  # Vous vendez. SamaBoutik se souvient.
    ('p9.mp3', 38.8),  # SamaBoutik. Plus de cahier, plus d'oubli. Commencez dès aujourd'hui.
]

entrees = ['-i', str(dossier / 'publicite.mp4'), '-i', str(sons / 'musique.mp3')]
filtres = []
for i, (fichier, debut) in enumerate(PHRASES):
    entrees += ['-i', str(sons / fichier)]
    filtres.append(f'[{i + 2}:a]adelay={int(debut * 1000)}:all=1[v{i}]')
n = len(PHRASES)
filtres.append(''.join(f'[v{i}]' for i in range(n)) + f'amix=inputs={n}:normalize=0,apad=whole_dur={DUREE},asplit=2[voix][cle]')
# La musique baisse quand la voix parle, et s'éteint doucement à la fin
filtres.append(f'[1:a]volume=0.35,afade=t=out:st={DUREE - 2}:d=2,apad=whole_dur={DUREE}[mus]')
filtres.append('[mus][cle]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=400[musb]')
filtres.append('[voix][musb]amix=inputs=2:normalize=0,alimiter=limit=0.95[son]')

sortie = dossier / 'publicite-son.mp4'
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *entrees, '-filter_complex', ';'.join(filtres),
                '-map', '0:v', '-map', '[son]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
                '-t', str(DUREE), '-movflags', '+faststart', str(sortie)], check=True)
print(f'Publicité avec la voix et la musique : {sortie}')
