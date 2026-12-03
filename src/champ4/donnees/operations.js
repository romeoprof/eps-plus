/* Opérations sur les données (sans affichage, donc testables). */
import { masquer } from './masques.js';
import { etatInitial } from './modele.js';

/* Toutes les parties et données de jeu de cette tablette (matchs, équipes, poules, demi-fond,
   tests VMA, PhotoFinish, tournois, cirque). Gardés : élèves et codes, réglages, configuration,
   adresse du serveur, affichage. Ce qui est effacé est masqué : la synchronisation ne le renvoie pas
   (le serveur, lui, garde tout). Renvoie le nombre d'enregistrements effacés. */
export function effacerDonneesJeu(etat, maintenant = Date.now()) {
  const cirque = etat.cirque || {};
  const nombre =
    etat.matchs.length + (etat.courses || []).length + (etat.testsVma || []).length + (etat.tempsPf || []).length +
    (etat.tournois || []).length + (cirque.troupes || []).length + Object.keys(cirque.carnets || {}).length;
  masquer(etat, 'matchs', etat.matchs.map((m) => m.id));
  masquer(etat, 'poules', etat.poules.map((p) => p.id));
  masquer(etat, 'courses', (etat.courses || []).map((c) => c.id));
  masquer(etat, 'testsVma', (etat.testsVma || []).map((t) => t.id));
  masquer(etat, 'tempsPf', (etat.tempsPf || []).map((t) => t.courseId));
  masquer(etat, 'tournois', [...(etat.tournois || []).map((t) => t.id), ...(etat.resTournois || []).map((r) => r.tournoiId)]);
  masquer(etat, 'troupes', (cirque.troupes || []).map((t) => t.id));
  etat.masques.carnetsAvant = maintenant; // un carnet de cirque modifié ensuite pourra revenir
  const vide = etatInitial();
  [
    'equipes', 'poules', 'matchs', 'matchCourant', 'matchBilan', 'contrats', 'coureurs', 'courses', 'courseEnCours',
    'courseBilan', 'testsVma', 'cirque', 'tournois', 'tournoiCourant', 'tournoiPrep', 'resTournois', 'tempsPf', 'prepCourse',
  ].forEach((cle) => {
    etat[cle] = vide[cle];
  });
  /* Réglages du test VMA gardés, test en cours effacé. */
  etat.testVma = { ...etat.testVma, depart: null, arret: null, cooper: vide.testVma.cooper };
  delete etat.synchro;
  return nombre;
}

const estJoue = (m) => m.evenements.length > 0 || m.termine;

/* Supprime une équipe. Si elle a déjà joué, elle est seulement masquée :
   son nom reste lisible dans les bilans. Ses matchs non joués disparaissent. */
export function supprimerEquipe(etat, id) {
  const concerne = (m) => m.a === id || m.b === id;
  const joues = etat.matchs.filter((m) => concerne(m) && estJoue(m));
  etat.matchs = etat.matchs.filter((m) => !concerne(m) || estJoue(m));
  etat.poules.forEach((p) => {
    if (!joues.some((m) => m.pouleId === p.id)) p.equipes = p.equipes.filter((e) => e !== id);
  });
  if (joues.length) {
    const equipe = etat.equipes.find((e) => e.id === id);
    if (equipe) equipe.archivee = true;
  } else {
    etat.equipes = etat.equipes.filter((e) => e.id !== id);
  }
  if (!etat.matchs.some((m) => m.id === etat.matchCourant)) etat.matchCourant = null;
}

export const nombreDeMatchsJoues = (etat, id) =>
  etat.matchs.filter((m) => (m.a === id || m.b === id) && estJoue(m)).length;

/* Efface tous les résultats d'une APSA ; équipes, élèves et poules sont conservés. */
export function reinitialiserBilans(etat, apsa) {
  masquer(etat, 'matchs', etat.matchs.filter((m) => m.apsa === apsa && m.evenements.length).map((m) => m.id));
  etat.matchs = etat.matchs.filter((m) => m.pouleId || m.apsa !== apsa);
  etat.matchs
    .filter((m) => m.apsa === apsa)
    .forEach((m) => {
      Object.assign(m, {
        criteres: null,
        evenements: [],
        duree: 0,
        departChrono: 0,
        termine: false,
        termineLe: null,
        conseils: ['', ''],
        projets: [[], []],
        bilanProjet: [{}, {}],
        fiche: [{}, {}],
        contrats: {},
      });
    });
  etat.matchCourant = null;
  etat.matchBilan = null;
}

/* Pour protéger l'identité : « Léa M. ». Le nom de famille complet n'est jamais conservé. */
export function prenomInitiale(nomDeFamille, prenom) {
  const initiale = nomDeFamille.trim().charAt(0).toUpperCase();
  const debut = prenom.trim();
  if (!debut) return initiale ? `${nomDeFamille.trim()}` : '';
  return initiale ? `${debut} ${initiale}.` : debut;
}

export const identifiantEleve = (texte) => {
  let h = 0;
  for (const c of texte) h = (h * 31 + c.charCodeAt(0)) | 0;
  return `e${(h >>> 0).toString(36)}`;
};

/* Lit un CSV (Nom ; Prénom ; Classe ; autres colonnes éventuelles).
   Deux élèves d'une même classe qui donnent « Léa M. » deviennent « Léa M. » et « Léa M. (2) ». */
export function lireElevesCsv(texte) {
  const separateur = texte.includes(';') ? ';' : ',';
  const vus = {};
  const lignes = [];
  texte.split(/\r?\n/).forEach((ligne, rang) => {
    const colonnes = ligne.split(separateur).map((s) => s.trim().replace(/^"|"$/g, ''));
    if (!colonnes[0] || (rang === 0 && /^nom/i.test(colonnes[0]))) return;
    const base = prenomInitiale(colonnes[0], colonnes[1] || '');
    const classe = colonnes[2] || 'Sans classe';
    const repere = `${base}|${classe}`;
    vus[repere] = (vus[repere] || 0) + 1;
    const nom = vus[repere] > 1 ? `${base} (${vus[repere]})` : base;
    lignes.push({ eleve: { id: identifiantEleve(`${nom}|${classe}`), nom, classe }, colonnes });
  });
  return lignes;
}

/* Ajoute les élèves absents de la liste. Renvoie le nombre d'ajouts. */
export function importerEleves(etat, texte) {
  let ajoutes = 0;
  lireElevesCsv(texte).forEach(({ eleve }) => {
    if (!etat.eleves.some((e) => e.nom === eleve.nom && e.classe === eleve.classe)) {
      etat.eleves.push(eleve);
      ajoutes += 1;
    }
  });
  return ajoutes;
}
