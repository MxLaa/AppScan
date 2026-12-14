# AppScan — Spécification

Date : 2026-12-14

## Objectif

Pendant les courses, scanner plusieurs produits du même type (ex. 4 à 8 pains de mie de marques différentes) et voir immédiatement lequel est le moins calorique pour 100 g. Garder les résultats par enseigne pour savoir directement quoi prendre la fois suivante.

## Contraintes

- Téléphone : Android, navigateur Chrome.
- Simple et rapide : utilisable d'une main, en rayon.
- Pas de compte, pas de serveur : les données restent sur le téléphone.
- Critère : kcal, soit pour 100 g, soit par portion (tranche, pot…), au choix.

## Fonctionnement

### 1. Enseigne
- Choix parmi : Super U, Leclerc, Auchan, Autre.
- Choisie une fois au début des courses ; l'app la retient (même après fermeture).
- Un bouton en haut de l'écran d'accueil permet d'en changer.

### 2. Écran d'accueil
- Affiche l'enseigne courante.
- Liste les comparaisons enregistrées pour cette enseigne, chacune avec son gagnant :
  « Pains de mie — Harrys Nature, 245 kcal ».
- Toucher une comparaison l'ouvre (pour la consulter ou y ajouter des produits).
- Bouton principal : « Nouvelle comparaison ».

### 3. Comparer
- La caméra s'ouvre ; chaque code-barres lu ajoute le produit à la liste.
- Un bouton « Taper le code » est toujours visible sous la caméra : il permet de saisir le code-barres à la main (code illisible, caméra en panne).
- Nombre de produits illimité.
- La liste est triée en continu du moins au plus calorique (kcal/100 g) ; le premier est surligné en vert.
- Chaque ligne : nom du produit, marque, kcal, petite photo si disponible.
- Interrupteur en haut de la liste : « Pour 100 g » (par défaut) / « Par portion ».
  - Par portion : kcal = kcal/100 g × poids de la portion ÷ 100 ; la ligne affiche aussi la portion (« 25 g (1 tranche) »).
  - Portion inconnue : la ligne affiche un bouton « Portion ? » pour saisir le poids en grammes (facultatif) ; sans poids, le produit est « inconnu » en bas.
  - Si on scanne en mode « Par portion » un produit sans portion, le dialogue propose aussi de saisir le poids (refus possible).
  - Le choix est enregistré avec la comparaison (ex. « Yaourts » par portion) et utilisé pour le gagnant affiché à l'accueil.
- Un même code-barres scanné deux fois n'est pas ajouté en double.
- Une ligne peut être supprimée (erreur de scan).

### 4. Produit sans kcal (ou introuvable)
- L'app propose : « Calories non trouvées. Saisir les kcal/100 g lues sur l'étiquette ? » avec un champ numérique, « OK » et « Non ».
- « Non » : le produit reste dans la liste, affiché « inconnu », en bas du classement.
- Produit introuvable dans la base : même proposition ; il apparaît sous son code-barres (nom modifiable).

### 5. Enregistrer
- Bouton « Enregistrer » : propose un nom déduit des catégories Open Food Facts (voir « Nom proposé »), modifiable.
- Si une comparaison du même nom existe déjà pour l'enseigne, les nouveaux produits y sont fusionnés (sans doublon).
- Sans enregistrement, la comparaison est perdue en quittant (pas d'historique implicite).

### Nom proposé
- Chaque produit fournit `categories_hierarchy` (identifiants) et `categories_tags_fr` (noms français, même ordre), du plus large au plus précis.
- On garde les catégories présentes chez **tous** les produits scannés ayant des catégories, et on prend la plus précise (la dernière dans l'ordre du premier produit).
- On ignore les noms non traduits (préfixe `en:`) et les catégories trop vagues (ex. « Aliments et boissons à base de végétaux », « Aliments d'origine végétale », « Snacks »).
- Aucune catégorie commune utilisable : le champ est vide, l'utilisateur tape le nom.
- La catégorie ne sert **qu'au nom** : elle ne filtre jamais la comparaison (pain nature et pain au seigle sont comparés ensemble).

## Technique

- Une seule page web (HTML + CSS + JavaScript, sans framework ni dépendance), installable sur l'écran d'accueil (manifeste PWA).
- Hébergement : GitHub Pages (HTTPS, nécessaire pour la caméra). Compte GitHub créé par l'utilisateur.
- Lecture des codes-barres : API `BarcodeDetector` intégrée à Chrome Android (formats EAN-13, EAN-8, UPC-A, UPC-E).
- Données produit : `GET https://world.openfoodfacts.org/api/v2/product/{code}.json?fields=product_name_fr,product_name,brands,nutriments,categories_hierarchy,categories_tags_fr,image_front_small_url,serving_size,serving_quantity&lc=fr`
  - Calories : `nutriments["energy-kcal_100g"]` ; à défaut, `nutriments["energy-kj_100g"] / 4.184` arrondi.
  - Portion : `serving_quantity` (grammes) et `serving_size` (libellé, ex. « 25 g (1 tranche) ») — vérifié sur des pains de mie, souvent absent (ex. Nutella).
- Stockage : `localStorage` (enseigne courante + comparaisons enregistrées par enseigne).
- Fichiers prévus : `index.html`, `style.css`, `app.js` (écrans et logique), `off.js` (appel Open Food Facts + nom proposé), `storage.js`, `manifest.json`.

## Erreurs

- Caméra refusée ou `BarcodeDetector` absent : message clair ; la saisie manuelle du code-barres reste disponible.
- Pas de réseau / erreur API : le produit est ajouté sous son code-barres, avec proposition de saisie manuelle des kcal.

## Tests

- Tests unitaires de la logique pure (tri pour 100 g et par portion avec « inconnu » en bas, dédoublonnage, nom proposé, conversion kJ → kcal, fusion à l'enregistrement), exécutables dans le navigateur ou avec Node.
- Test réel sur le téléphone avec quelques produits du placard avant les courses.

## Hors périmètre

- iPhone, comptes, partage, envoi de données à Open Food Facts, autres nutriments, prix.