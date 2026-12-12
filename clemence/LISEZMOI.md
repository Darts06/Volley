# Agenda de Clémence (onglet « Clémence »)

Chaque fichier `.json` de ce dossier est un événement affiché dans l'onglet **Clémence** de l'application.

Clémence ajoute un ou plusieurs événements à sa liste dans son onglet, puis envoie la liste à Steph en un seul message (WhatsApp, SMS ou e-mail). Le message contient un lien : Steph l'ouvre, puis clique sur **Commit changes**. Tous les événements apparaissent une à deux minutes plus tard.

Un fichier peut contenir un seul événement (objet `{ }`) ou une liste d'événements (`[ {…}, {…} ]`).

Les fiches envoyées par message sont des fichiers `.txt` qui commencent par `SEF1.` suivi du contenu encodé (lettres et chiffres seulement), pour qu'aucune messagerie ne coupe le lien. Le programme de mise à jour les décode automatiquement.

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
