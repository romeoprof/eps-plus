# EPS + : installer le serveur de l'établissement

Le serveur est un PC Windows de l'établissement, allumé pendant les cours. Il donne l'application aux tablettes et garde toutes les données. Rien ne part sur internet.

## Ce que fait le serveur

- Les tablettes **envoient seules** leurs résultats dès qu'elles ont le Wi-Fi de l'établissement (toutes les 20 secondes). Sans Wi-Fi, elles gardent tout et envoient plus tard.
- L'enseignant, avec son code, **récupère tout** (Espace enseignant → Serveur et échanges → Synchroniser ; c'est aussi fait à chaque entrée dans l'espace enseignant).
- Un élève qui s'identifie (prénom + code à 4 chiffres) **reçoit son dossier** : tout ce qui le concerne, venant de toutes les tablettes. Jamais celui des autres.
- La liste d'élèves et la configuration se chargent sur les tablettes **sans mot de passe à saisir**.

## Installation (une seule fois)

1. **Copier le dossier de l'application** sur le PC serveur, par exemple dans `C:\EPS-plus` (tout le dossier `app`, avec le sous-dossier `serveur`).
2. **Installer Node.js** (gratuit) : https://nodejs.org → version « LTS » → installer avec les choix proposés.
3. **Demander une adresse IP fixe** pour ce PC au service informatique (sinon le certificat est à refaire quand l'adresse change).
4. **Créer le certificat https** : double-clic sur `serveur\creer-certificat.cmd`. Il fabrique :
   - `serveur\certificats\eps-plus-autorite.cer` : à installer sur chaque tablette (étape 7) ;
   - `serveur\certificats\serveur.pfx` et `mot-de-passe.txt` : restent sur le PC, ne jamais les copier ailleurs.
5. **Choisir le code enseignant du serveur** : double-clic sur `serveur\definir-code.cmd`, taper le **même code que dans l'application** (6 caractères au moins ; lettres et chiffres mélangés, c'est mieux). Il est gardé sous forme d'empreinte dans `serveur\donnees\code-enseignant.json`, jamais servie aux tablettes. Sans cette étape, l'espace enseignant ne peut pas se connecter au serveur.
6. **Démarrer le serveur** : double-clic sur `serveur\demarrer-serveur.cmd`. La fenêtre affiche les adresses, par exemple `https://192.168.1.20:8443/`. Si Windows demande l'accès au réseau, autoriser les **réseaux privés**. Laisser la fenêtre ouverte.
7. **Sur chaque tablette** (une seule fois) : copier `eps-plus-autorite.cer` (clé USB, Drive, e-mail) puis :
   - Android : Paramètres → Sécurité → Chiffrement et identifiants → Installer un certificat → **Certificat CA** → choisir le fichier.
   - iPad : ouvrir le fichier → Réglages → Profil téléchargé → Installer ; puis Réglages → Général → Informations → Réglages des certificats → activer « EPS Plus Autorite locale ».
8. **Sur chaque tablette, l'application installée depuis internet** (https://romeoprof.github.io/eps-plus/, menu → « Installer l'application ») : Espace enseignant → Serveur et échanges → « Adresse du serveur sur cette tablette » → taper l'adresse affichée par le serveur (par exemple `192.168.1.96`) → « Enregistrer et tester ». La pastille 🖥️ Serveur ✔ apparaît. Si Chrome demande l'accès aux appareils du réseau local, autoriser. À faire une fois par tablette.
   - Pourquoi pas directement l'adresse du serveur ? Android n'installe pas de vraie application depuis une adresse locale (seulement un raccourci). L'application d'internet, elle, s'installe, marche hors connexion, et envoie ses résultats au serveur dès qu'elle est sur le Wi-Fi de l'établissement.
   - L'adresse du serveur (`https://192.168.1.96:8443/`) reste utilisable dans Chrome, sans rien régler.

## Première mise en route

1. Espace enseignant → **Gestion des élèves** : importer le CSV (les codes à 4 chiffres sont créés, à imprimer).
2. Espace enseignant → **Serveur et échanges** : « Envoyer la liste d'élèves », puis « Publier la configuration ».
3. Les tablettes chargent la liste seules (une tablette déjà remplie : Espace élève → Liste des élèves → « Charger la liste depuis le serveur ») ; les élèves peuvent s'identifier. Les tablettes prennent la configuration du serveur avec « ⟳ Mise à jour ».

**Données déjà notées** : avec l'application installée depuis internet et l'adresse du serveur réglée (étape 8), rien à faire : les résultats déjà sur la tablette partent seuls au serveur. Seules les données notées dans Chrome à l'adresse du serveur sont à part (une tablette garde ses données séparément pour chaque adresse) : pour les rapatrier, Échanger les données → QR codes ou fichier.

**Côté serveur**, seule l'application de `https://romeoprof.github.io` peut lui envoyer des données depuis une autre adresse (réglage `ORIGINES_AUTORISEES` dans `serveur.js`) ; la page de gestion reste réservée au PC serveur.

## Au quotidien

- Allumer le PC, double-clic sur `demarrer-serveur.cmd`.
- Pour qu'il démarre seul : Planificateur de tâches Windows → Créer une tâche de base → « À l'ouverture de session » → Démarrer un programme → `C:\EPS-plus\serveur\demarrer-serveur.cmd`.

## Gérer les données du serveur (sur le PC serveur uniquement)

Les tablettes ne font qu'**ajouter** des données au serveur. Quand on supprime sur une tablette (une course, les bilans d'une APSA, une poule, une troupe), cela disparaît de la tablette (et ne lui revient pas à la synchronisation), mais **reste sur le serveur**.

Pour effacer sur le serveur : sur le PC serveur, ouvrir **http://localhost:8080/admin** (l'adresse s'affiche dans la fenêtre du serveur). Cette page ne s'ouvre que sur ce PC : depuis une tablette, elle est introuvable.

- Une liste par type : matchs (filtre par APSA), courses de demi-fond, tests VMA, temps PhotoFinish, troupes et carnets de cirque, élèves (filtre par classe).
- Cocher, puis « 🗑 Supprimer la sélection ». Pour effacer les bilans d'une APSA : filtrer les matchs sur cette APSA, « Tout cocher », supprimer.
- « Télécharger une sauvegarde complète » et « Restaurer une sauvegarde ».
- Avant chaque suppression ou restauration, une copie est gardée dans `serveur\donnees\sauvegardes` (fichiers `avant-modification-…`).

## Sauvegardes et sécurité

- Toutes les données sont dans `serveur\donnees` (`etat.json`, `config.json`). Une copie par jour est gardée dans `serveur\donnees\sauvegardes`. Copier régulièrement ce dossier sur une clé ou un disque.
- L'enseignant peut aussi télécharger une sauvegarde : Serveur et échanges → « Sauvegarde du serveur ».
- Le serveur ne sert jamais les dossiers `serveur` et `outils` : les données et le certificat ne sont pas accessibles depuis les tablettes.
- Un code élève faux 5 fois de suite bloque les essais 5 minutes (20 erreurs depuis une même tablette aussi) : un code à 4 chiffres ne peut pas être deviné en essayant tout.
- Le code enseignant du serveur est choisi avec `serveur\definir-code.cmd` (le même que dans l'application). Pour le changer : changer le code dans l'application (Code d'accès, puis « Publier la configuration »), puis relancer `definir-code.cmd` avec le nouveau code. Le serveur n'accepte jamais l'empreinte de `config.json`, publique sur internet.
- La liste des élèves (prénom, initiale, classe) est visible des tablettes du réseau de l'établissement ; les codes ne le sont jamais (seulement leur empreinte, sur le serveur).

## Ports

https : 8443 (http : 8080, qui renvoie vers https). Pour les changer : variables d'environnement `EPS_PORT_HTTPS` et `EPS_PORT_HTTP`.
