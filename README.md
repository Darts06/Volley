# Volley en famille

Onglet **Steph** : tournois de darts, semaines d'astreinte et autres événements saisis à la main (dossier `steph/`, voir `steph/LISEZMOI.md`).

Calendriers, résultats et classements de nos équipes, lus automatiquement sur le site de gestion sportive de la FFVB.

- **Racing Club de Cannes, M15 féminines** : Régionale (ligue PACA), Départementale (comité 06), Coupe et Challenge de France, tournoi de qualification.
- **ASLM 1** : championnat loisirs Élite/Accession, poule A (comité 06).

## Comment ça marche

1. Le week-end toutes les heures de 10h à 23h, et en semaine à 8h, 13h et 23h, GitHub lance `scripts/update.py`. Le programme relit les pages FFVB décrites dans `config.json` et écrit `data.json`.
2. La même tâche republie le site. La page `index.html` lit `data.json` ; le bouton **Actualiser** recharge les dernières données.
3. Si une page FFVB ne répond pas, les données précédentes de cette compétition sont gardées et un avertissement s'affiche dans l'application.

## Forcer une mise à jour tout de suite

Onglet **Actions** → **Mise à jour FFVB et publication** → **Run workflow**. Ça marche aussi depuis l'application mobile GitHub.

## Ajouter ou modifier une équipe

Modifier `config.json` :
- `type: "poule"` : championnat (`codent` = entité, `poule` = code de poule) ;
- `type: "coupe"` : Coupe/Challenge de France jeunes (`division`, `tours`) : le programme cherche la poule de l'équipe à chaque tour ;
- `type: "tournoi"` : tournoi de qualification.

`nom_ffvb` doit être écrit exactement comme sur le site FFVB.

Codes utiles : `LICA` = Ligue PACA, `PTCA06` = Comité 06, `ACJEUNES` = compétitions nationales jeunes. La liste des poules d'une entité se trouve sur `https://www.ffvbbeach.org/ffvbapp/resu/vbspo_home.php?saison=2026/2027&codent=<CODE>`.

## Nouvelle saison

Changer `"saison"` dans `config.json` (par exemple `"2027/2028"`) et vérifier les codes de poule, qui peuvent changer d'une saison à l'autre.
