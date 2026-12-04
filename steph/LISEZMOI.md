# Agenda de Steph (onglet « Steph »)

Chaque fichier `.json` de ce dossier est un événement : tournoi de darts, semaine d'astreinte ou autre.

Le plus simple : dans l'application, onglet **Steph** → **Gérer mon agenda** → formulaire → **Enregistrer sur GitHub** → **Commit changes**. L'application est à jour une à deux minutes plus tard.

```json
{
  "type": "astreinte",
  "nom": "Astreinte",
  "debut": "2027-01-04",
  "fin": "2027-01-10",
  "heure_debut": "08:00",
  "heure_fin": "18:00",
  "infos": ""
}
```

- `type` : `darts`, `astreinte` ou `autre`.
- `nom` et `debut` (AAAA-MM-JJ) sont obligatoires ; `lieu` est obligatoire dans le formulaire pour un tournoi de darts.
- `fin`, `heure_debut`, `heure_fin` (HH:MM), `lieu` et `infos` sont facultatifs.
