# Monte le son d'une vidéo avec la voix d'Elisa (ElevenLabs, une phrase par fichier), et la musique s'il y en a une.
#   PAGE=publicite node video/rendre-video.mjs             → video/publicite.mp4 (les images)
#   python video/monter-pub.py                             → video/publicite-son.mp4
#   python video/monter-pub.py presentation-courte         → video/presentation-courte-son.mp4
#   python video/monter-pub.py statut-whatsapp             → video/statut-whatsapp-son.mp4 (vertical)
#   python video/monter-pub.py statut-whatsapp-wolof       → video/statut-whatsapp-wolof-son.mp4 (vertical, en wolof)
# Les moments de départ sont ceux sur lesquels les images de la page sont calées.
import subprocess
import sys
from pathlib import Path

dossier = Path(__file__).resolve().parent

# Pour chaque vidéo : le dossier des sons, la durée, la musique (ou rien) et les phrases (fichier, départ en secondes)
MONTAGES = {
    'publicite': ('pub', 45, 'musique.mp3', [
        ('p1.mp3', 0.5),   # Il est 21 heures. Le rideau descend…
        ('p2.mp3', 6.5),   # Et toujours la même question : combien j'ai vraiment gagné aujourd'hui ?
        ('p3.mp3', 11.2),  # Ce client qui a dit « demain »… c'était il y a trois semaines.
        ('p4.mp3', 16.1),  # Ce produit que tout le monde demande… fini depuis hier.
        ('p5.mp3', 21.2),  # Votre boutique, vous la portez dans votre tête.
        ('p6.mp3', 24.9),  # Et si elle tenait dans votre poche ?
        ('p7.mp3', 27.4),  # SamaBoutik. Votre argent, vos clients, votre stock. Tout est là. Tout est clair.
        ('p8.mp3', 35.2),  # Vous vendez. SamaBoutik se souvient.
        ('p9.mp3', 38.8),  # SamaBoutik. Plus de cahier, plus d'oubli. Commencez dès aujourd'hui.
    ]),
    'presentation-courte': ('courte', 40, None, [
        ('c1.mp3', 0.4),   # Le soir : combien j'ai encaissé ? Et qui me doit encore ?
        ('c2.mp3', 6.2),   # Voici SamaBoutik : toute votre boutique dans votre téléphone.
        ('c3.mp3', 10.8),  # Dès l'ouverture : la caisse du jour, et ce qu'on vous doit.
        ('c4.mp3', 16.3),  # Une vente ? Le montant, Wave ou Espèces, et c'est enregistré.
        ('c5.mp3', 22.3),  # Les dettes, client par client, avec la relance WhatsApp.
        ('c6.mp3', 27.3),  # Un produit va manquer ? L'app vous prévient.
        ('c7.mp3', 31.3),  # L'assistant vous donne vos vrais chiffres.
        ('c8.mp3', 35.4),  # SamaBoutik : plus de cahier, plus d'oubli. Commencez dès aujourd'hui !
    ]),
    # Enregistrée d'une seule traite, pour garder le même ton du début à la fin
    # La voix enregistrée dans ElevenLabs et fournie telle quelle
    'statut-whatsapp': ('statut', 17, 'musique-vive.mp3', [
        ('statut-utilisateur.mp3', 0.2),
    ]),
    # La même vidéo en wolof, avec la voix enregistrée en wolof et la musique du statut
    'statut-whatsapp-wolof': ('statut-wolof', 16.5, '../statut/musique-vive.mp3', [
        ('statut-wolof.mp3', 0.2),
    ]),
}

nom = sys.argv[1] if len(sys.argv) > 1 else 'publicite'
sous_dossier, DUREE, musique, PHRASES = MONTAGES[nom]
sons = dossier / 'voix-pub' / sous_dossier

entrees = ['-i', str(dossier / f'{nom}.mp4')] + (['-i', str(sons / musique)] if musique else [])
premier = 2 if musique else 1
filtres = []
for i, (fichier, debut) in enumerate(PHRASES):
    entrees += ['-i', str(sons / fichier)]
    filtres.append(f'[{i + premier}:a]adelay={int(debut * 1000)}:all=1[v{i}]')
n = len(PHRASES)
voix = ''.join(f'[v{i}]' for i in range(n)) + f'amix=inputs={n}:normalize=0,apad=whole_dur={DUREE}'
if musique:
    filtres.append(voix + ',asplit=2[voix][cle]')
    # La musique baisse quand la voix parle, et s'éteint doucement à la fin
    filtres.append(f'[1:a]volume=0.35,afade=t=out:st={DUREE - 2}:d=2,apad=whole_dur={DUREE}[mus]')
    filtres.append('[mus][cle]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=400[musb]')
    filtres.append('[voix][musb]amix=inputs=2:normalize=0,alimiter=limit=0.95[son]')
else:
    filtres.append(voix + ',alimiter=limit=0.95[son]')

sortie = dossier / f'{nom}-son.mp4'
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *entrees, '-filter_complex', ';'.join(filtres),
                '-map', '0:v', '-map', '[son]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
                '-t', str(DUREE), '-movflags', '+faststart', str(sortie)], check=True)
print(f'Vidéo avec la voix : {sortie}')
