# Agenda de Clémence (onglet « Clémence »)

Chaque fichier `.json` de ce dossier est un événement affiché dans l'onglet **Clémence** de l'application.

Clémence remplit le formulaire de son onglet et envoie le message à Steph (WhatsApp, SMS ou e-mail). Le message contient un lien : Steph l'ouvre, puis clique sur **Commit changes**. L'événement apparaît une à deux minutes plus tard.

```json
{
  "nom": "Gala de danse",
  "lieu": "Palais des Festivals, Cannes",
  "debut": "2027-06-12",
  "fin": "2027-06-12",
  "heure_debut": "20:00",
  "heure_fin": "22:30",
  "infos": ""
}
```

- `nom` et `debut` (AAAA-MM-JJ) sont obligatoires ; le reste est facultatif.
