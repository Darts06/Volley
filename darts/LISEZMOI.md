# Tournois et opens de darts

Chaque fichier `.json` de ce dossier est un événement affiché dans l'onglet **Darts** de l'application.

Le plus simple : dans l'application, onglet Darts, bouton **Gérer mes tournois** puis **Ajouter**. GitHub s'ouvre avec la fiche pré-remplie : il suffit de cliquer sur **Commit changes**. L'application est à jour une à deux minutes plus tard.

Format d'une fiche :

```json
{
  "nom": "Open de Cannes",
  "lieu": "Salle des fêtes, Cannes",
  "debut": "2027-01-16",
  "fin": "2027-01-17",
  "heure_debut": "09:00",
  "heure_fin": "19:00",
  "infos": "Inscriptions sur place jusqu'à 8h30"
}
```

- `debut` est obligatoire (AAAA-MM-JJ) ; `fin` est facultative (même jour si vide).
- `heure_debut` et `heure_fin` sont facultatives (HH:MM).
- `infos` est facultatif (format, lien, prix d'inscription…).

Pour modifier ou supprimer un tournoi : bouton **Modifier** ou **Supprimer** à côté de l'événement, en mode gestion.
