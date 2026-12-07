/*
 * Lien avec le serveur local de l'établissement (dossier serveur/).
 * Quand l'application est ouverte depuis ce serveur :
 *  - les résultats de la tablette partent seuls dès qu'il y a du réseau (sinon ils attendent) ;
 *  - l'enseignant récupère tout et envoie la liste d'élèves et la configuration ;
 *  - un élève identifié récupère son dossier : tout ce qui le concerne, toutes tablettes confondues ;
 *  - chaque tablette garde une copie de toutes les troupes de cirque : un groupe reprend son projet
 *    sur n'importe quelle tablette, même au gymnase sans Wi-Fi.
 * Le serveur est trouvé de deux façons :
 *  - l'application est ouverte depuis le serveur (https://192.168.1.96:8443/) : il est à la même adresse ;
 *  - l'application est installée depuis GitHub (vraie app Android) : elle utilise l'adresse du serveur
 *    réglée une fois sur la tablette, dans l'espace enseignant (etat.adresseServeur).
 * Sans serveur joignable, l'application garde les échanges par QR code et fichier.
 */
import { etat, sauver } from '../noyau/etat.js';
import { notifier, rafraichir } from '../noyau/interface.js';
import { normaliserAdresse } from '../noyau/outils.js';
import { aDesResultats, fusionnerResultats, paquetResultats } from '../champ4/donnees/fusion.js';
import { reprendreTroupe, troupesARecuperer } from '../cirque/calculs.js';

export const serveur = {
  base: '', // '' : même adresse que l'application ; sinon l'adresse réglée, par ex. https://192.168.1.96:8443/
  disponible: false, // le serveur a répondu
  verifie: false, // on a déjà essayé de le joindre
  jeton: null,
  role: null,
  eleveId: null,
  envoiEnCours: false,
  dernierEnvoi: null, // heure du dernier envoi réussi
  derniereReception: null,
  erreur: '',
  enAttente: false, // recalculé toutes les 20 s et après chaque échange, pas à chaque appui
};

/* Empreinte simple des résultats : on ne renvoie que ce qui a changé. */
function signature(objet) {
  const texte = JSON.stringify(objet);
  let h = 0;
  for (let i = 0; i < texte.length; i += 1) h = (h * 31 + texte.charCodeAt(i)) | 0;
  return `${texte.length}-${h}`;
}

export const adresseApi = (chemin, base = serveur.base) => `${base}api/${chemin}`;

async function appel(chemin, { methode = 'GET', corps, jeton = serveur.jeton, delai = 8000, base = serveur.base } = {}) {
  const controle = new AbortController();
  const minuteur = setTimeout(() => controle.abort(), delai);
  try {
    const reponse = await fetch(adresseApi(chemin, base), {
      method: methode,
      cache: 'no-store',
      signal: controle.signal,
      headers: { 'Content-Type': 'application/json', ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}) },
      body: corps === undefined ? undefined : JSON.stringify(corps),
    });
    const donnees = await reponse.json().catch(() => ({}));
    if (!reponse.ok) throw Object.assign(new Error(donnees.erreur || `Erreur ${reponse.status}`), { statut: reponse.status });
    return donnees;
  } finally {
    clearTimeout(minuteur);
  }
}

/* Le serveur est-il là ? D'abord à la même adresse que l'application (sur GitHub, /api n'existe pas),
   puis à l'adresse réglée sur la tablette. */
export async function detecter() {
  const bases = [''];
  const reglee = normaliserAdresse(etat.adresseServeur);
  if (reglee && reglee !== `${location.origin}/`) bases.push(reglee);
  serveur.disponible = false;
  for (const base of bases) {
    try {
      const reponse = await appel('etat', { jeton: null, delai: 3000, base });
      if (reponse.serveur === 'EPS +') {
        if (base !== serveur.base) Object.assign(serveur, { jeton: null, role: null, eleveId: null }); // autre serveur : se reconnecter
        Object.assign(serveur, { base, disponible: true });
        break;
      }
    } catch {
      /* pas de serveur ici */
    }
  }
  serveur.verifie = true;
  return serveur.disponible;
}

/* Réglage de l'adresse (espace enseignant), puis essai immédiat. */
export async function changerAdresse(texte) {
  const adresse = texte.trim() ? normaliserAdresse(texte) : '';
  if (adresse === null) return null;
  etat.adresseServeur = adresse;
  sauver();
  return detecter();
}

/* ---------- Envoi automatique des résultats de la tablette ---------- */
export const resultatsEnAttente = () => aDesResultats(etat) && signature(paquetResultats(etat, 0)) !== etat.synchro?.signature;
const majAttente = () => {
  serveur.enAttente = resultatsEnAttente();
};

export async function envoyerResultats({ silencieux = true } = {}) {
  if (serveur.envoiEnCours || !aDesResultats(etat)) return false;
  const paquet = paquetResultats(etat);
  const sig = signature(paquetResultats(etat, 0));
  if (sig === etat.synchro?.signature) return true;
  serveur.envoiEnCours = true;
  try {
    if (!serveur.disponible && !(await detecter())) throw new Error('Serveur injoignable');
    await appel('resultats', { methode: 'POST', corps: paquet, jeton: null });
    etat.synchro = { signature: sig, envoyeLe: Date.now() };
    serveur.dernierEnvoi = Date.now();
    serveur.erreur = '';
    sauver();
    if (!silencieux) notifier('Résultats envoyés au serveur ✔');
    return true;
  } catch (erreur) {
    serveur.disponible = false;
    serveur.erreur = erreur.message;
    if (!silencieux) notifier('Serveur injoignable : les résultats partiront dès le retour du Wi-Fi.');
    return false;
  } finally {
    serveur.envoiEnCours = false;
    majAttente();
    majPastille();
  }
}

/* ---------- Enseignant ---------- */
export async function connecterEnseignant(code) {
  if (!serveur.disponible && !(await detecter())) return false;
  try {
    const r = await appel('connexion', { methode: 'POST', corps: { role: 'enseignant', code }, jeton: null });
    Object.assign(serveur, { jeton: r.jeton, role: 'enseignant', eleveId: null });
    return true;
  } catch (erreur) {
    if (erreur.statut === 503 || erreur.statut === 401) notifier(`Serveur : ${erreur.message}`);
    return false;
  }
}

/* Tout ce que le serveur a reçu de toutes les tablettes. */
export async function recupererTout({ silencieux = false } = {}) {
  try {
    await envoyerResultats();
    const paquet = await appel('tout');
    const bilan = fusionnerResultats(etat, paquet);
    serveur.derniereReception = Date.now();
    etat.synchro = { ...(etat.synchro || {}), signature: signature(paquetResultats(etat, 0)) };
    sauver();
    if (!silencieux) notifier(`Synchronisé ✔ ${bilan.ajoutes} ajouté(s), ${bilan.misAJour} mis à jour`);
    return bilan;
  } catch (erreur) {
    if (!silencieux) notifier(erreur.statut === 401 ? 'Reconnecte-toi à l’espace enseignant.' : 'Serveur injoignable.');
    return null;
  } finally {
    majAttente();
    majPastille();
  }
}

export async function envoyerListe(eleves) {
  return appel('eleves', { methode: 'PUT', corps: { eleves: eleves.map(({ id, nom, classe, cle }) => ({ id, nom, classe, cle })) } });
}

export async function publierConfiguration(config) {
  return appel('config', { methode: 'PUT', corps: config });
}

export const lireConfiguration = () => appel('config', { jeton: null });

/* Cirque : les troupes gardées par le serveur, et le projet complet d'une troupe. */
export const listeTroupesServeur = () => appel('troupes', { jeton: null }).then((r) => r.troupes);
export const lireTroupe = (id) => appel(`troupe?id=${encodeURIComponent(id)}`, { jeton: null });

/* Copie sur la tablette des troupes nouvelles ou modifiées ailleurs (la plus récente l'emporte). */
let copieEnCours = false;
export async function recupererTroupes() {
  if (!serveur.disponible || copieEnCours) return 0;
  copieEnCours = true;
  try {
    const rienAEnvoyer = !resultatsEnAttente();
    const aCopier = troupesARecuperer(etat, await listeTroupesServeur());
    for (const x of aCopier) reprendreTroupe(etat, await lireTroupe(x.id));
    if (!aCopier.length) return 0;
    /* Ce qui vient du serveur n'a pas à y repartir. */
    if (rienAEnvoyer) etat.synchro = { ...(etat.synchro || {}), signature: signature(paquetResultats(etat, 0)) };
    sauver();
    return aCopier.length;
  } catch {
    return 0;
  } finally {
    copieEnCours = false;
    majAttente();
  }
}

/* Liste des élèves du serveur (prénom + initiale, classe). Les empreintes de code déjà connues sont gardées. */
export async function chargerListe() {
  const { eleves } = await appel('eleves', { jeton: null });
  return eleves.map((e) => ({ ...e, ...(etat.eleves.find((x) => x.id === e.id)?.cle ? { cle: etat.eleves.find((x) => x.id === e.id).cle } : {}) }));
}

/* ---------- Élève ---------- */
/* Le serveur vérifie le code et renvoie le dossier de l'élève, ajouté à la tablette. */
export async function connecterEleve(eleveId, code) {
  const r = await appel('connexion', { methode: 'POST', corps: { role: 'eleve', eleveId, code }, jeton: null });
  Object.assign(serveur, { jeton: r.jeton, role: 'eleve', eleveId });
  await recupererDossier();
  return r;
}

export async function recupererDossier() {
  if (serveur.role !== 'eleve' || !serveur.jeton) return null;
  const dossier = await appel('dossier');
  fusionnerResultats(etat, dossier);
  serveur.derniereReception = Date.now();
  sauver();
  return dossier;
}

export function deconnecterServeur() {
  Object.assign(serveur, { jeton: null, role: null, eleveId: null });
}

/* ---------- Pastille dans l'en-tête ---------- */
const heure = (t) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
export function pastilleServeur() {
  if (!serveur.verifie || (!serveur.disponible && !etat.synchro?.envoyeLe && !serveur.erreur)) return '';
  if (serveur.disponible) {
    const attente = serveur.enAttente;
    return `<span class="pastille-etat ${attente ? 'attente' : 'ok'}" title="Serveur de l'établissement">🖥️ ${attente ? 'Envoi en attente' : `Serveur ✔${etat.synchro?.envoyeLe ? ` ${heure(etat.synchro.envoyeLe)}` : ''}`}</span>`;
  }
  return `<span class="pastille-etat attente" title="Le serveur sera rejoint au retour du Wi-Fi">🖥️ Hors ligne${serveur.enAttente ? ' · envoi en attente' : ''}</span>`;
}
function majPastille() {
  const el = document.querySelector('#etat-serveur');
  if (el) el.innerHTML = pastilleServeur();
}

/* Toutes les 20 secondes, et au retour du réseau : on envoie ce qui a changé. */
export function demarrerSynchro() {
  detecter().then(() => {
    majAttente();
    majPastille();
    if (serveur.disponible) envoyerResultats().then(recupererTroupes);
  });
  setInterval(() => {
    majAttente();
    if (serveur.enAttente) envoyerResultats().then(recupererTroupes);
    else if (!serveur.disponible && etat.adresseServeur) {
      detecter().then(() => { // retour sur le Wi-Fi de l'établissement
        majPastille();
        if (serveur.disponible) envoyerResultats().then(recupererTroupes);
      });
    } else {
      if (serveur.disponible) recupererTroupes();
      majPastille();
    }
  }, 20000);
  window.addEventListener('online', () => detecter().then(() => envoyerResultats().then(recupererTroupes)));
}

export const actualiser = () => rafraichir();
