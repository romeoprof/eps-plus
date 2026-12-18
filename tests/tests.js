/* Vérifie les calculs, la reprise des données et la protection de la liste d'élèves.
   Ouvrir tests/index.html via le serveur local. */
import { APSA } from '../src/champ4/contenu/apsa.js';
import { classer } from '../src/champ4/calculs/classement.js';
import { coupPossible, possesseur, score, tempsDePossession } from '../src/champ4/calculs/match.js';
import { bonusContrat, contratDuMatch, elevesSuivis, observateurDuCote, observateursDuMatch, suiviEleve } from '../src/champ4/calculs/progression.js';
import { creerFichierResultats, fusionnerResultats, lireFichierResultats, paquetResultats } from '../src/champ4/donnees/fusion.js';
import { indicateurs } from '../src/champ4/calculs/stats.js';
import { profilJoueur, projetPrecedent } from '../src/champ4/calculs/suivi.js';
import { estCible, grille, nomZone, zonesParCote } from '../src/champ4/contenu/terrains.js';
import { lignesCsv, lireElevesProteges } from '../src/champ4/donnees/export.js';
import { activitesDisponibles, feuillesCompletes } from '../src/champ4/donnees/classeur-complet.js';
import { chiffrer } from '../src/noyau/chiffrement.js';
import { lireSauvegarde, migrerV3, rangerEquipesParApsa } from '../src/champ4/donnees/migration.js';
import { etatInitial, nouveauMatch } from '../src/champ4/donnees/modele.js';
import { effacerDonneesJeu, importerEleves, lireElevesCsv, reinitialiserBilans, supprimerEquipe } from '../src/champ4/donnees/operations.js';
import { erreurParametre, paliersDuTest, resultatTest, situationTest } from '../src/testvma/calculs.js';
import {
  ajouterTestVma,
  cooperEnDirect,
  DUREE_COOPER,
  enregistrementCooper,
  nouveauDemiCooper,
  reporterVmaDemifond,
  resultatCooper,
  testsVmaEleve,
} from '../src/testvma/cooper.js';
import { PCT_PAS, REGLAGES_DEFAUT } from '../src/demifond/contenu.js';
import {
  aCouru,
  allureFinale,
  annulerPassage,
  avanceeSegment,
  bilanCoureur,
  dureeSegmentPrevue,
  consigne,
  courseAvecDonnees,
  distanceFinaleValide,
  enregistrerPassage,
  estArrive,
  projetCoureur,
  suiviDemifond,
  vitesseCible,
  zoneDe,
} from '../src/demifond/calculs.js';
import { empreinte, normaliserAdresse } from '../src/noyau/outils.js';
import { attribuerCodes, changerCode, codeValide } from '../src/noyau/espace.js';
import { reparerDoublons, remplacerListe } from '../src/champ4/donnees/doublons.js';
import { cumulEquipe, rencontresObservees } from '../src/champ4/calculs/stats.js';
import { feuillesStats } from '../src/champ4/donnees/export.js';
import { crc32, creerClasseur } from '../src/noyau/classeur.js';
import { dossierEleve } from '../src/champ4/donnees/dossier.js';
import { masquer } from '../src/champ4/donnees/masques.js';
import {
  basculerAbsent as tnAbsent,
  classementGeneral as tnClassement,
  creerTournoi,
  enregistrerDansProgression as tnProgression,
  enregistrerResultat as tnResultat,
  etatLieu,
  lancerTableauFinal,
  ordreTableau,
  reporter as tnReporter,
  toutesLesRencontres,
  appeler as tnAppeler,
  choisirArbitre,
  choisirJoueurs,
  choisirRencontre,
  DEJA_JOUE,
  enJeuAilleurs,
  jouer as tnJouer,
  rencontresJouees,
  proposition as tnProposition,
  remplir as tnRemplir,
  changerPoule,
  placerDansTableau,
  deplacerJoueur,
  formerEquipes,
} from '../src/tournoi/calculs.js';
import { aRetirer, bornerEcart, rangAAfficher, remplissage } from '../src/utilitaires/differe.js';
import { angleDegres, brasPropose, deplacer, poigneeTouchee, traceTouche } from '../src/utilitaires/dessin.js';
import { arreter as arreterChrono, borner, chronoVide, demarrer as demarrerChrono, dureeTotale, ecoule, formatDuree, phaseIntervalles, resteSecondes } from '../src/utilitaires/minuteurs.js';
import {
  ajouterMembre,
  carnetVide,
  meilleurNiveau,
  niveauCumul,
  nomGroupe,
  nouvelleTroupe,
  paquetTroupe,
  reprendreTroupe,
  retirerMembre,
  troupesARecuperer,
  suiviCirque,
  tableauSuivant,
} from '../src/cirque/calculs.js';
import { assembler, decoderPaquet, decouper, encoderPaquet, envoiComplet, lireMorceau, nouvelleReception, recevoirMorceau } from '../src/transfert/qr.js';
import {
  ajouterPassage,
  analyserImage,
  analyseSon,
  enregistrerTempsCourse,
  estSifflet,
  tempsPfEleve,
  formatTemps,
  lignesCsvCourse,
  luminositesLignes,
  nouveauDetecteur,
  nouvelleCourse,
  partEnMouvement,
  passagesTries,
  seuilMouvement,
} from '../src/photofinish/calculs.js';

const resultats = [];
function test(nom, fonction) {
  try {
    fonction();
    resultats.push([true, nom]);
  } catch (erreur) {
    resultats.push([false, `${nom} : ${erreur.message}`]);
  }
}
function egal(obtenu, attendu) {
  const a = JSON.stringify(obtenu);
  const b = JSON.stringify(attendu);
  if (a !== b) throw new Error(`obtenu ${a}, attendu ${b}`);
}
const vrai = (valeur, texte) => {
  if (!valeur) throw new Error(texte);
};

function match(apsa, evenements, autres = {}) {
  const m = nouveauMatch(apsa, 'A', 'B');
  m.criteres = APSA[apsa].criteres.map((c) => ({ ...c }));
  m.evenements = evenements.map(([equipe, critere, t]) => ({ equipe, critere, t }));
  return Object.assign(m, autres);
}
const valeur = (m, libelle) => indicateurs(m).find((l) => l[0] === libelle);

test('Zones : couloirs, carrés, cibles du bord et points de zone', () => {
  const couloirs = { forme: 'couloirs', nombre: 3, sens: 'cote', largeur: 20, points: true, valeur: 3 };
  egal(grille(couloirs), { profondeur: [100], travers: [20, 60, 20] });
  egal([0, 1, 2, 3, 4, 5].map((z) => estCible(couloirs, z)), [true, false, true, true, false, true]);
  egal(nomZone(couloirs, 2), 'couloir droite');
  egal(grille({ ...couloirs, nombre: 5, largeur: 45 }).travers[0], 38); // le milieu garde 8 % par couloir
  const carres = { forme: 'carres', nombre: 4, largeur: 30 };
  egal(zonesParCote(carres), 16);
  egal([0, 3, 5, 12, 15, 16].map((z) => estCible(carres, z)), [true, true, false, true, true, true]);
  egal(coupPossible(16, 0, 1, 16), true); // zone 16 : camp B, seul A peut y marquer
  egal(coupPossible(16, 1, 1, 16), false);
  /* Un ancien match sans découpage garde ses noms de zones 3 × 3. */
  const ancien = match('Badminton', [[0, 'gag', 1]]);
  ancien.evenements[0].zone = 9;
  egal(profilJoueur([[ancien, 0]]).zone, 'filet gauche');
  /* Le point dans une cible vaut sa valeur, gardée dans l'événement. */
  const m = match('Badminton', [[0, 'gag', 1], [0, 'gag', 2], [1, 'fil', 3]], { decoupage: couloirs });
  m.evenements[0].pts = 3;
  egal(score(m, 0), 5); // 3 (cible) + 1 + 1 (faute de B)
});

test('Handball : un but donne 1 point à la bonne équipe', () => {
  const m = match('Handball', [[0, 'but'], [0, 'but'], [1, 'but']]);
  egal([score(m, 0), score(m, 1)], [2, 1]);
});

test('Rugby : essai et transformation', () => {
  const m = match('Rugby', [[1, 'but'], [1, 'trf']]);
  egal(score(m, 1), 7);
});

test('Badminton : une faute donne le point à l\'adversaire', () => {
  const m = match('Badminton', [[0, 'fil'], [1, 'gag']]);
  egal([score(m, 0), score(m, 1)], [0, 2]);
});

test('BUG V3 corrigé : modifier les réglages ne change pas un score passé', () => {
  const m = match('Handball', [[0, 'but']]);
  const reglageModifie = APSA.Handball.criteres.map((c) => (c.cle === 'but' ? { ...c, points: 3 } : c));
  vrai(reglageModifie.find((c) => c.cle === 'but').points === 3, 'réglage non modifié');
  egal(score(m, 0), 1);
});

test('BUG V3 corrigé : Rugby sans « conversion tirs → buts »', () => {
  const m = match('Rugby', [[0, 'poss'], [0, 'but']]);
  egal(valeur(m, 'Conversion tirs → buts'), undefined);
  egal(valeur(m, 'Tirs (total)'), undefined);
  egal(valeur(m, 'Efficacité (actions de score / possessions)').slice(1), ['100 %', '–']);
});

test('BUG V3 corrigé : Ultimate sans « conversion tirs → buts »', () => {
  const m = match('Ultimate', [[0, 'poss'], [0, 'but']]);
  egal(valeur(m, 'Conversion tirs → buts'), undefined);
});

test('Rugby : essai + transformation sur une possession ne dépasse pas 100 %', () => {
  const m = match('Rugby', [[0, 'poss'], [0, 'but'], [0, 'trf']]);
  egal(valeur(m, 'Efficacité (actions de score / possessions)')[1], '100 %');
  egal(score(m, 0), 7);
});

test('Handball : conversion et densité', () => {
  const m = match('Handball', [[0, 'poss'], [0, 'poss'], [0, 'poss'], [0, 'poss'], [0, 'tir'], [0, 'but']]);
  egal(valeur(m, 'Conversion tirs → buts')[1], '50 %');
  egal(valeur(m, 'Densité (tirs / possessions)')[1], '50 %');
});

test('Possession : annuler une action corrige le temps', () => {
  const m = match('Handball', [[0, 'poss', 0], [1, 'poss', 30]], { duree: 90 });
  egal(tempsDePossession(m, 0), [30, 60]);
  m.evenements.pop();
  egal(tempsDePossession(m, 0), [90, 0]);
  egal(possesseur(m), 0);
});

test('Possession : une perte de balle la donne à l\'adversaire', () => {
  egal(possesseur(match('Handball', [[0, 'poss'], [0, 'perte']])), 1);
});

test('BUG V3 corrigé : supprimer une équipe qui a joué garde son nom', () => {
  const etat = etatInitial();
  etat.equipes = [{ id: 'A', nom: 'Les Aigles', classe: '', membres: [] }, { id: 'B', nom: 'Les Bleus', classe: '', membres: [] }, { id: 'C', nom: 'Les Cerfs', classe: '', membres: [] }];
  const joue = match('Handball', [[0, 'but']]);
  const nonJoue = nouveauMatch('Handball', 'A', 'C');
  etat.matchs = [joue, nonJoue];
  supprimerEquipe(etat, 'A');
  egal(etat.equipes.find((e) => e.id === 'A').archivee, true);
  egal(etat.matchs.length, 1);
  egal(lignesCsv(etat)[1][2], 'Les Aigles');
});

test('Effacer les données de jeu : tout part, élèves et réglages restent, rien ne revient à la synchro', () => {
  const etat = etatInitial();
  etat.eleves = [{ id: 'e1', nom: 'Léa M.', classe: '5A' }];
  etat.codesEleves = { e1: '1234' };
  etat.reglages.conseil = false;
  etat.adresseServeur = 'https://192.168.1.125:8443/';
  etat.equipes = [{ id: 'A', nom: 'Les Aigles', classe: '', membres: ['e1'] }, { id: 'B', nom: 'Les Bleus', classe: '', membres: [] }];
  etat.poules = [{ id: 'p', nom: 'P', apsa: 'Handball', equipes: ['A', 'B'] }];
  const joue = { ...match('Handball', [[0, 'but']]), pouleId: 'p' };
  etat.matchs = [joue];
  etat.testsVma = [{ id: 't1', eleveId: 'e1', vma: 12 }];
  etat.tempsPf = [{ id: 'pf1', courseId: 'c9', eleveId: 'e1', t: 10 }];
  etat.cirque.carnets = { e1: { majLe: 1000 } };
  const paquet = paquetResultats(etat, 0);
  paquet.cirque = { troupes: [], carnets: { e1: { majLe: 1000 } } };
  const nombre = effacerDonneesJeu(etat, 5000);
  egal(nombre, 4);
  egal([etat.matchs.length, etat.equipes.length, etat.poules.length, etat.testsVma.length, etat.tempsPf.length], [0, 0, 0, 0, 0]);
  egal(Object.keys(etat.cirque.carnets).length, 0);
  egal([etat.eleves.length, etat.codesEleves.e1, etat.reglages.conseil, etat.adresseServeur], [1, '1234', false, 'https://192.168.1.125:8443/']);
  /* Le serveur renvoie tout : rien de ce qui a été effacé ne revient. Un carnet modifié depuis, si. */
  fusionnerResultats(etat, paquet);
  egal([etat.matchs.length, etat.poules.length, etat.testsVma.length, etat.tempsPf.length, Object.keys(etat.cirque.carnets).length], [0, 0, 0, 0, 0]);
  fusionnerResultats(etat, { cirque: { troupes: [], carnets: { e1: { majLe: 9000 } } } });
  egal(Object.keys(etat.cirque.carnets), ['e1']);
});

test('Supprimer une équipe qui n\'a pas joué l\'efface et retire ses matchs', () => {
  const etat = etatInitial();
  etat.equipes = [{ id: 'A', nom: 'x', classe: '', membres: [] }];
  etat.poules = [{ id: 'p', nom: 'P', apsa: 'Handball', equipes: ['A', 'B'] }];
  etat.matchs = [nouveauMatch('Handball', 'A', 'B', 'p')];
  supprimerEquipe(etat, 'A');
  egal(etat.equipes.length, 0);
  egal(etat.matchs.length, 0);
  egal(etat.poules[0].equipes, ['B']);
});

test('BUG V3 corrigé : réinitialiser efface fiches et possession', () => {
  const etat = etatInitial();
  const enPoule = match('Handball', [[0, 'poss', 5]], { pouleId: 'p', duree: 60, termine: true, termineLe: 5 });
  enPoule.fiche[0].x = 3;
  etat.matchs = [enPoule, match('Handball', [[0, 'but']]), match('Rugby', [[0, 'but']])];
  reinitialiserBilans(etat, 'Handball');
  egal(etat.matchs.length, 2);
  egal(enPoule.evenements, []);
  egal(enPoule.fiche, [{}, {}]);
  egal(enPoule.duree, 0);
  egal(enPoule.termine, false);
  egal(etat.matchs[1].evenements.length, 1);
});

test('Classement : victoires, puis différence de score', () => {
  const poule = { id: 'p', equipes: ['A', 'B', 'C'] };
  const m1 = match('Handball', [[0, 'but'], [0, 'but']], { pouleId: 'p', termine: true });
  const m2 = Object.assign(match('Handball', [[0, 'but']], { pouleId: 'p', termine: true }), { a: 'C', b: 'B' });
  const lignes = classer(poule, [m1, m2]);
  egal(lignes.map((l) => l.id), ['A', 'C', 'B']);
  egal(lignes[2].defaites, 2);
});

test('Projet de jeu : on retrouve celui de la rencontre précédente', () => {
  const avant = match('Handball', [], { termine: true, termineLe: 10, projets: [['Écarter le jeu'], []] });
  const apres = match('Handball', [], { termine: true, termineLe: 20 });
  egal(projetPrecedent([avant, apres], apres, 'A'), ['Écarter le jeu']);
  egal(projetPrecedent([avant, apres], apres, 'B'), []);
});

const SAUVEGARDE_V3 = {
  ap: 'Handball',
  teams: [{ id: 't1', n: 'Rouges', c: '5A', m: ['e1'] }, { id: 't2', n: 'Verts', c: '5A', m: [] }],
  poules: [{ id: 'p1', n: 'Poule A', ap: 'Handball', ids: ['t1', 't2'] }],
  matches: [
    { id: 'm1', ap: 'Handball', pid: 'p1', a: 't1', b: 't2', ev: [[0, 'poss'], [0, 'but'], [1, 'poss']], dur: 120, done: 1, ts: 1000, tl: [[10, 0], [50, 1]], c: ['Bien', ''], i: [['Écarter le jeu'], []], v: [{ x: 2 }, {}], q: [{ y: 4 }, {}] },
    { id: 'm2', ap: 'Handball', pid: null, a: 't1', b: 't2', ev: [], dur: 0, done: 0 },
    { id: 'old', ap: 'Tennis', a: 't1', b: 't2', ev: [], dur: 0, done: 0 },
  ],
  cur: 'm2',
  obs: { Handball: [['poss', 'Possession', 0], ['but', 'But', 2]] },
  eleves: [{ id: 'e1', n: 'Lea M', c: '5A' }],
  cfg: { conseil: false, int: { Handball: ['Mon projet'] }, fo: { Handball: ['Mon critère'] }, pubEl: true },
  ui: { dk: true },
};

test('Reprise V3 : équipes, élèves et réglages', () => {
  const etat = lireSauvegarde(SAUVEGARDE_V3);
  egal(etat.equipes[0].nom, 'Rouges');
  egal(etat.eleves[0].nom, 'Lea M');
  egal(etat.poules[0].equipes, ['t1', 't2']);
  egal(etat.reglages.conseil, false);
  egal(etat.reglages.projets.Handball, ['Mon projet']);
  egal(etat.affichage.sombre, true);
  egal(etat.reglages.pubEl, undefined);
});

test('Reprise V3 : le score est identique et la possession conservée', () => {
  const etat = migrerV3(SAUVEGARDE_V3);
  const m = etat.matchs[0];
  egal(etat.matchs.length, 2);
  egal(score(m, 0), 2); // la V3 comptait les points réglés (2), pas ceux par défaut (1)
  egal(tempsDePossession(m, 0), [40, 70]);
  egal(m.conseils, ['Bien', '']);
  egal(m.fiche[0].y, 4);
  egal(etat.matchs[1].criteres, null);
});

test('Une sauvegarde au nouveau format est relue à l\'identique', () => {
  const etat = etatInitial();
  etat.apsa = 'Rugby';
  egal(lireSauvegarde(JSON.parse(JSON.stringify(etat))).apsa, 'Rugby');
});

test('Un fichier inconnu est refusé', () => {
  let refuse = false;
  try {
    lireSauvegarde({ bonjour: 1 });
  } catch {
    refuse = true;
  }
  vrai(refuse, 'fichier accepté');
});

test('Import CSV : prénom + initiale, en-tête ignoré, doublons évités', () => {
  const etat = etatInitial();
  const ajout = () => importerEleves(etat, 'Nom;Prénom;Classe\nMartin;Léa;5A\nDupont;Tom;5A\n');
  egal(ajout(), 2);
  egal(ajout(), 0);
  egal(etat.eleves.map((e) => e.nom), ['Léa M.', 'Tom D.']);
  vrai(!JSON.stringify(etat.eleves).includes('Martin'), 'nom de famille conservé');
});

test('Import CSV : deux élèves identiques après réduction restent distincts', () => {
  const etat = etatInitial();
  const csv = 'Martin;Léa;5A\nMoreau;Léa;5A\nMartin;Léa;5B\n';
  egal(importerEleves(etat, csv), 3);
  egal(etat.eleves.map((e) => e.nom), ['Léa M.', 'Léa M. (2)', 'Léa M.']);
  egal(new Set(etat.eleves.map((e) => e.id)).size, 3);
  egal(importerEleves(etat, csv), 0);
});

test('Reprise V3 : les noms complets sont réduits, équipes individuelles comprises', () => {
  const etat = migrerV3({
    teams: [{ id: 't', n: 'Martin Léa', c: '5A', m: ['e'] }, { id: 'u', n: 'Les Bleus', c: '', m: [] }],
    eleves: [{ id: 'e', n: 'Martin Léa', c: '5A' }],
    matches: [],
  });
  egal(etat.eleves[0], { id: 'e', nom: 'Léa M.', classe: '5A' });
  egal(etat.equipes.map((t) => t.nom), ['Léa M.', 'Les Bleus']);
});

function etatSuivi() {
  const etat = etatInitial();
  etat.eleves = [{ id: 'e1', nom: 'Léa M.', classe: '5A' }, { id: 'e2', nom: 'Tom D.', classe: '5A' }, { id: 'e3', nom: 'Zoé B.', classe: '5B' }];
  etat.equipes = [
    { id: 'A', nom: 'Léa M.', classe: '5A', membres: ['e1'] },
    { id: 'B', nom: 'Saisi à la main', classe: '', membres: [] },
    { id: 'C', nom: 'Les Aigles', classe: '5A', membres: ['e1', 'e2'] },
  ];
  return etat;
}

test('Progression : seuls les élèves choisis dans une équipe sont suivis', () => {
  egal(elevesSuivis(etatSuivi()).map((e) => e.id), ['e1', 'e2']);
});

test('Progression : les événements de tous les sports sont comptés', () => {
  const etat = etatSuivi();
  etat.matchs = [
    match('Badminton', [[0, 'gag'], [0, 'gag'], [1, 'gag']], { termine: true, termineLe: 10 }),
    Object.assign(match('Handball', [[1, 'but'], [0, 'but']], { termine: true, termineLe: 20 }), { a: 'B', b: 'C' }),
    match('Handball', [], { termine: true, termineLe: 30 }),
  ];
  const suivi = suiviEleve(etat, 'e1');
  egal(suivi.sports.map((s) => s.apsa), ['Badminton', 'Handball']);
  egal(suivi.rencontres, 2);
  egal([suivi.victoires, suivi.nuls, suivi.defaites], [1, 1, 0]);
  egal(suivi.sports[0].criteres.find((c) => c.libelle === 'Coup gagnant').nombre, 2);
  egal(suiviEleve(etat, 'e2').sports.map((s) => s.apsa), ['Handball']);
  egal(suiviEleve(etat, 'e3').rencontres, 0);
});

test('Contrat : seuls les points de la manière choisie sont valorisés', () => {
  const etat = etatSuivi();
  etat.matchs = [match('Badminton', [[0, 'gag'], [0, 'serv'], [0, 'gag'], [1, 'fil']], { termine: true, termineLe: 10, contrats: { e1: 'gag' } })];
  const contrat = suiviEleve(etat, 'e1').sports[0].contrat;
  egal([contrat.points, contrat.gagnes], [2, 4]);
  egal(contrat.parts, [0.5]);
  egal(suiviEleve(etat, 'e1').pointsContrat, 2);
  egal(score(etat.matchs[0], 0), 4);
});

test('Contrat : changer de contrat ne réécrit pas les matchs déjà commencés', () => {
  const etat = etatSuivi();
  etat.contrats = { e1: { Badminton: 'serv' } };
  const ancienAvecContrat = match('Badminton', [[0, 'gag']], { contrats: { e1: 'gag' } });
  const ancienSansContrat = match('Badminton', [[0, 'serv']], { contrats: undefined });
  const nonCommence = match('Badminton', []);
  egal(contratDuMatch(etat, ancienAvecContrat, 'e1'), 'gag');
  egal(contratDuMatch(etat, ancienSansContrat, 'e1'), '');
  egal(contratDuMatch(etat, nonCommence, 'e1'), 'serv');
});

test('Contrat : un match réinitialisé oublie son contrat', () => {
  const etat = etatSuivi();
  const enPoule = match('Badminton', [[0, 'gag']], { pouleId: 'p', contrats: { e1: 'gag' } });
  etat.matchs = [enPoule];
  reinitialiserBilans(etat, 'Badminton');
  egal(enPoule.contrats, {});
});

/* Demi-fond */
function courseEssai(autres = {}) {
  return {
    id: 'course1',
    type: 'distance',
    distance: 300,
    duree: 720,
    plots: 100,
    tolerance: 0.5,
    depart: 1000000,
    finLe: null,
    journal: [],
    coureurs: [
      { coureurId: 'e1', eleveId: 'e1', nom: 'Léa M.', classe: '5A', vma: 14, pct: 80, cible: 11.2, zone: 'Endurance active', passages: [] },
      { coureurId: 'c9', eleveId: null, nom: 'Invité', classe: 'Sans classe', vma: 12, pct: 80, cible: 9.6, zone: '', passages: [] },
    ],
    ...autres,
  };
}
const aSeconde = (course, s) => course.depart + s * 1000;

test('Demi-fond : calcul du projet (VMA 14 à 80 %, 2 km, plots de 100 m)', () => {
  const v = vitesseCible(14, 80);
  egal(Math.round(v * 10) / 10, 11.2);
  const p = projetCoureur(v, { type: 'distance', distance: 2000, duree: 0, plots: 100 });
  egal(Math.round(p.temps), 643);
  egal(Math.round(p.parPlot), 32);
  const t = projetCoureur(v, { type: 'temps', distance: 0, duree: 720, plots: 100 });
  egal(Math.round(t.distance), 2240);
});

test('Demi-fond : zones modifiables et consigne selon la tolérance de 0,5 km/h', () => {
  const zones = [{ nom: 'Seuil', min: 85, max: 94 }];
  egal(zoneDe(90, zones), 'Seuil');
  egal(zoneDe(70, zones), '');
  egal(consigne(11.7, 11.2, 0.5), 'super');
  egal(consigne(10.7, 11.2, 0.5), 'super');
  egal(consigne(11.8, 11.2, 0.5), 'ralentis');
  egal(consigne(10.6, 11.2, 0.5), 'accelere');
  egal(consigne(null, 11.2, 0.5), 'attente');
});

test('Demi-fond : un double appui est ignoré, un passage normal est gardé', () => {
  const c = courseEssai();
  egal(enregistrerPassage(c, 0, aSeconde(c, 32)).accepte, true);
  egal(enregistrerPassage(c, 0, aSeconde(c, 32.4)), { accepte: false, raison: 'double' });
  egal(enregistrerPassage(c, 0, aSeconde(c, 40)), { accepte: false, raison: 'double' }); // 100 m en 8 s = 45 km/h
  egal(c.coureurs[0].passages, [32]);
  egal(enregistrerPassage(c, 0, aSeconde(c, 64)).accepte, true);
  egal(c.coureurs[0].passages, [32, 64]);
});

test('Demi-fond : deux coureurs au même instant sont notés tous les deux', () => {
  const c = courseEssai();
  egal(enregistrerPassage(c, 0, aSeconde(c, 32)).accepte, true);
  egal(enregistrerPassage(c, 1, aSeconde(c, 32)).accepte, true);
  egal(c.journal, [0, 1]);
});

test('Demi-fond : annuler retire le dernier passage, tous coureurs confondus', () => {
  const c = courseEssai();
  enregistrerPassage(c, 0, aSeconde(c, 32));
  enregistrerPassage(c, 1, aSeconde(c, 37));
  egal(annulerPassage(c).nom, 'Invité');
  egal(c.coureurs[1].passages, []);
  egal(c.coureurs[0].passages, [32]);
  annulerPassage(c);
  egal(annulerPassage(c), null);
});

test('Demi-fond : arrivée et dernier segment plus court', () => {
  const c = courseEssai({ distance: 250 });
  [30, 60, 75].forEach((s) => enregistrerPassage(c, 0, aSeconde(c, s)));
  egal(estArrive(c, c.coureurs[0]), true);
  egal(enregistrerPassage(c, 0, aSeconde(c, 120)), { accepte: false, raison: 'arrive' });
  const b = bilanCoureur(c, c.coureurs[0]);
  egal(b.distance, 250);
  egal(Math.round(b.vitesses[2]), 12); // 50 m en 15 s
});

test('Demi-fond : la course sur temps refuse les passages après la fin', () => {
  const c = courseEssai({ type: 'temps', duree: 60 });
  egal(enregistrerPassage(c, 0, aSeconde(c, 30)).accepte, true);
  egal(enregistrerPassage(c, 0, aSeconde(c, 61)), { accepte: false, raison: 'temps' });
});

test('Demi-fond : la tolérance est appliquée à l\'appui', () => {
  egal(consigne(10.9, 11.2, 0.5), 'super'); // 0,3 km/h en dessous
  egal(consigne(11.5, 11.2, 0.5), 'super'); // 0,3 km/h au-dessus
  egal(consigne(10.66, 11.2, 0.5), 'super'); // affiché -0,5 : respecte la tolérance
  egal(consigne(10.64, 11.2, 0.5), 'accelere'); // affiché -0,6
  egal(consigne(11.76, 11.2, 0.5), 'ralentis'); // affiché +0,6
  egal(consigne(11.5, 11.2, 0.2), 'ralentis'); // une autre tolérance s'applique
});

test('Demi-fond : l\'objectif du bilan suit le même arrondi', () => {
  const c = courseEssai({ tolerance: 0.5 });
  enregistrerPassage(c, 0, aSeconde(c, 33.8)); // 100 m en 33,8 s = 10,65 km/h, écart affiché -0,5 ou -0,6
  const b = bilanCoureur(c, c.coureurs[0]);
  const ecart = Math.round((b.moyenne - 11.2) * 10) / 10;
  egal(b.atteint, Math.abs(ecart) <= 0.5);
});

test('Demi-fond : la limite de double appui suit le réglage de la course', () => {
  const c = courseEssai({ vitesseMax: 50 });
  egal(enregistrerPassage(c, 0, aSeconde(c, 8)).accepte, true); // 45 km/h accepté
  const d = courseEssai({ vitesseMax: 20 });
  egal(enregistrerPassage(d, 0, aSeconde(d, 15)), { accepte: false, raison: 'double' }); // 24 km/h refusé
  const ancienne = courseEssai();
  egal(enregistrerPassage(ancienne, 0, aSeconde(ancienne, 8)), { accepte: false, raison: 'double' }); // 30 km/h par défaut
});

test('Demi-fond : la barre avance à la vitesse du projet entre deux plots', () => {
  // Plots de 120 m à 12 km/h : 36 s par plot
  const c = courseEssai({ plots: 120, distance: 300 });
  const coureur = c.coureurs[0];
  coureur.cible = 12;
  egal(Math.round(dureeSegmentPrevue(c, coureur)), 36);
  egal(avanceeSegment(c, coureur, 0), 0);
  egal(avanceeSegment(c, coureur, 18), 0.5); // mi-chemin : petit trait
  egal(Math.round(avanceeSegment(c, coureur, 36) * 100), 100); // grand trait à l'heure du plot
  // Après l'appui, la barre repart de zéro depuis ce plot
  enregistrerPassage(c, 0, aSeconde(c, 40));
  egal(avanceeSegment(c, coureur, 40), 0);
  egal(avanceeSegment(c, coureur, 58), 0.5);
  // Dernier segment de 60 m (240 m → 300 m) : deux fois plus court
  enregistrerPassage(c, 0, aSeconde(c, 76));
  egal(Math.round(dureeSegmentPrevue(c, coureur)), 18);
  // Un élève en retard dépasse 1, un élève en avance ne reste pas à zéro
  egal(avanceeSegment(c, coureur, 76 + 27), 1.5);
});

test('Demi-fond : la zone par défaut s\'appelle VMA et les % vont de 5 en 5', () => {
  egal(REGLAGES_DEFAUT.zones.map((z) => z.nom).includes('VMA'), true);
  egal(REGLAGES_DEFAUT.zones.map((z) => z.nom).includes('PMA'), false);
  egal(PCT_PAS, 5);
});

test('Demi-fond : course sur temps, allure et distance après le dernier plot', () => {
  const c = courseEssai({ type: 'temps', duree: 100 });
  [32, 64].forEach((s) => enregistrerPassage(c, 0, aSeconde(c, s)));
  const coureur = c.coureurs[0];
  // 36 s après le dernier plot, 90 m : 9 km/h
  egal(allureFinale(c, coureur, 90), 9);
  egal(distanceFinaleValide(c, coureur, 90), true);
  egal(distanceFinaleValide(c, coureur, 0), true);
  egal(distanceFinaleValide(c, coureur, -5), false);
  egal(distanceFinaleValide(c, coureur, 400), false); // 40 km/h : impossible
  coureur.distanceFinale = 90;
  const b = bilanCoureur(c, coureur);
  egal(b.distance, 290);
  egal(b.temps, 100);
  egal(b.moyenne.toFixed(2), '10.44');
  egal(b.allureFinale, 9);
  egal(b.vitesses.length, 3);
  egal(b.vitesses[2], 9);
  egal(b.vitesseMax.toFixed(2), '11.25'); // le dernier morceau ne compte pas ici
});

test('Demi-fond : coureur sans plot, seule la distance finale compte', () => {
  const c = courseEssai({ type: 'temps', duree: 60 });
  const coureur = c.coureurs[1];
  coureur.distanceFinale = 150;
  const b = bilanCoureur(c, coureur);
  egal([b.distance, b.plots, b.temps], [150, 0, 60]);
  egal(b.moyenne, 9);
  egal(b.allureFinale, 9);
  egal(aCouru(coureur), true);
  c.finLe = 5000;
  egal(courseAvecDonnees(c), true);
});

test('Demi-fond : la fusion garde la version avec les distances finales', () => {
  const local = etatInitial();
  const c = courseEssai({ type: 'temps', duree: 100 });
  enregistrerPassage(c, 0, aSeconde(c, 32));
  c.finLe = 5000;
  const avant = JSON.parse(JSON.stringify(c));
  fusionnerResultats(local, { courses: [avant] });
  const apres = JSON.parse(JSON.stringify(c));
  apres.coureurs[0].distanceFinale = 50;
  egal(fusionnerResultats(local, { courses: [apres] }), { ajoutes: 0, misAJour: 1, dejaPresents: 0 });
  egal(fusionnerResultats(local, { courses: [avant] }), { ajoutes: 0, misAJour: 0, dejaPresents: 1 });
  egal(local.courses[0].coureurs[0].distanceFinale, 50);
});

test('Demi-fond : bilan (moyenne, écart, objectif, vitesse max, régularité)', () => {
  const c = courseEssai();
  [32, 64, 96].forEach((s) => enregistrerPassage(c, 0, aSeconde(c, s)));
  const b = bilanCoureur(c, c.coureurs[0]);
  egal(b.moyenne.toFixed(2), '11.25');
  egal(b.ecart, 0.05);
  egal(b.atteint, true);
  egal(b.regularite, 100);
  egal(b.vitesseMax.toFixed(2), '11.25');
  const lent = courseEssai();
  [40, 90, 150].forEach((s) => enregistrerPassage(lent, 0, aSeconde(lent, s)));
  const bl = bilanCoureur(lent, lent.coureurs[0]);
  egal(bl.atteint, false);
  vrai(bl.regularite < 100, 'régularité attendue sous 100');
});

test('Demi-fond : suivi de l\'élève, coureur hors liste exclu', () => {
  const etat = etatSuivi();
  const c1 = courseEssai({ id: 'a' });
  const c2 = courseEssai({ id: 'b' });
  const enCours = courseEssai({ id: 'c' });
  [c1, c2, enCours].forEach((c) => {
    [32, 64].forEach((s) => enregistrerPassage(c, 0, aSeconde(c, s)));
    enregistrerPassage(c, 1, aSeconde(c, 40));
  });
  c1.finLe = 2000;
  c2.finLe = 1000;
  etat.courses = [c1, c2, enCours];
  etat.eleves.push({ id: 'e9', nom: 'Sans course', classe: '5A' });
  const suivi = suiviDemifond(etat, 'e1');
  egal(suivi.courses, 2);
  egal(suivi.lignes.map((l) => l.course.id), ['b', 'a']);
  egal(suivi.atteints, 2);
  egal(suiviDemifond(etat, 'c9').courses, 0);
  vrai(elevesSuivis(etat).some((e) => e.id === 'e1'), 'coureur de la liste suivi');
  vrai(!elevesSuivis(etat).some((e) => e.id === 'e9'), 'élève sans équipe ni course non suivi');
});

test('Demi-fond : le regroupement des tablettes ajoute les courses, sans doublon', () => {
  const autre = etatSuivi();
  const c = courseEssai();
  enregistrerPassage(c, 0, aSeconde(c, 32));
  c.finLe = 5000;
  autre.courses = [c, courseEssai({ id: 'vide' })];
  const local = etatInitial();
  const paquet = JSON.parse(JSON.stringify(paquetResultats(autre)));
  egal(fusionnerResultats(local, paquet), { ajoutes: 1, misAJour: 0, dejaPresents: 0 });
  egal(local.courses.map((x) => x.id), ['course1']);
  egal(local.eleves.some((e) => e.id === 'e1'), true);
  egal(fusionnerResultats(local, paquet), { ajoutes: 0, misAJour: 0, dejaPresents: 1 });
  egal(suiviDemifond(local, 'e1').courses, 1);
});

test('Demi-fond : une course reçue alors qu\'elle tournait encore est close', () => {
  const local = etatInitial();
  const c = courseEssai();
  enregistrerPassage(c, 0, aSeconde(c, 32));
  fusionnerResultats(local, { exporteLe: 9000, courses: [c] });
  egal(local.courses[0].finLe, 9000);
  egal(local.courseEnCours, null);
});

test('Import de VMA : prénom + initiale, VMA en 4e colonne', () => {
  const lignes = lireElevesCsv('Nom;Prénom;Classe;VMA\nMartin;Léa;5A;14,5\n');
  egal(lignes[0].eleve.nom, 'Léa M.');
  egal(lignes[0].colonnes[3], '14,5');
});

/* Raquette : zones et contrats créés par l'enseignant */
test('Raquette : un coup gagnant n\'arrive que dans le camp adverse', () => {
  egal(coupPossible(4, 1, 1), true); // zone côté A, joueur B marque
  egal(coupPossible(4, 0, 1), false); // zone côté A, joueur A ne peut pas y marquer
  egal(coupPossible(13, 0, 1), true);
  egal(coupPossible(13, 1, 1), false);
  egal(coupPossible(8, 0, 1), false); // dernière zone du côté A
  egal(coupPossible(9, 0, 1), true); // première zone du côté B
});

test('Raquette : une faute ne se note pas sur une zone', () => {
  egal(coupPossible(4, 0, -1), false);
  egal(coupPossible(13, 0, -1), false);
  egal(coupPossible(null, 0, -1), true);
  egal(coupPossible(null, 0, 1), true); // la zone reste facultative
  egal(coupPossible(4, 0, 0), true); // un critère sans point n'est pas concerné
});

test('Contrat créé : compte au score et n\'apparaît au bilan que s\'il a servi', () => {
  const m = match('Badminton', [[0, 'gag'], [0, 'ctr1']]);
  m.criteres.push({ cle: 'ctr1', libelle: 'Smash gagnant', points: 2, contrat: true }, { cle: 'ctr2', libelle: 'Amorti', points: 1, contrat: true });
  m.contrats = { e1: 'ctr1' };
  egal(score(m, 0), 3);
  const lignes = indicateurs(m).map((l) => l[0]);
  egal(lignes.includes('Smash gagnant'), true);
  egal(lignes.includes('Amorti'), false);
  const etat = etatSuivi();
  etat.matchs = [Object.assign(m, { termine: true, termineLe: 5 })];
  const contrat = suiviEleve(etat, 'e1').sports[0].contrat;
  egal([contrat.points, contrat.gagnes], [2, 3]);
  egal(contrat.lignes[0].libelle, 'Smash gagnant');
});

/* Test VMA */
const PROTOCOLE_LEGER = { vitesse: 8, increment: 0.5, duree: 60, distance: 20 };
const chronoArrondi = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

test('Test VMA : mêmes temps de passage que le tableau de référence', () => {
  const paliers = paliersDuTest(PROTOCOLE_LEGER);
  egal(paliers[0].vitesse, 8);
  egal(paliers[0].passages.map(chronoArrondi), ['0:09', '0:18', '0:27', '0:36', '0:45', '0:54']);
  egal(paliers[1].vitesse, 8.5);
  egal(paliers[1].passages.slice(0, 5).map(chronoArrondi), ['1:02', '1:10', '1:19', '1:27', '1:36']);
  egal(paliers[2].passages.slice(0, 5).map(chronoArrondi), ['2:01', '2:09', '2:17', '2:25', '2:33']);
  egal(paliers[paliers.length - 1].vitesse, 25);
});

test('Test VMA : les incréments sans erreur d\'arrondi (10, 10,1, 10,2…)', () => {
  const paliers = paliersDuTest({ vitesse: 10, increment: 0.1, duree: 60, distance: 20 });
  egal(paliers.slice(0, 4).map((p) => p.vitesse), [10, 10.1, 10.2, 10.3]);
});

test('Test VMA : position dans le test', () => {
  const paliers = paliersDuTest(PROTOCOLE_LEGER);
  const avant = situationTest(paliers, 0);
  egal(avant.dernier, null);
  egal(chronoArrondi(avant.suivant.t), '0:09');
  const ensuite = situationTest(paliers, 9.1);
  egal(ensuite.dernier.colonne, 1);
  egal(ensuite.dernier.palier.numero, 1);
  egal(chronoArrondi(ensuite.suivant.t), '0:18');
  const palier2 = situationTest(paliers, 63);
  egal(palier2.dernier.palier.numero, 2);
  egal(palier2.dernier.colonne, 1);
});

test('Test VMA : VMA avec part du palier réalisée, et VO₂max', () => {
  const paliers = paliersDuTest(PROTOCOLE_LEGER);
  const debut = resultatTest(paliers, 0, PROTOCOLE_LEGER);
  egal([debut.vma, debut.palier, debut.reperes, debut.distance], [8, 1, 0, 0]);
  const moitie = resultatTest(paliers, 27.1, PROTOCOLE_LEGER); // 3 repères sur 6 au palier 1
  egal(moitie.vma, 8.25);
  egal(moitie.vo2, 8.25 * 3.5);
  egal(moitie.distance, 60);
});

test('Test VMA : paramètres impossibles refusés', () => {
  egal(erreurParametre('vitesse', 10), null);
  vrai(erreurParametre('vitesse', 40) != null, 'vitesse trop haute acceptée');
  vrai(erreurParametre('increment', 0) != null, 'incrément nul accepté');
  vrai(erreurParametre('increment', NaN) != null, 'incrément vide accepté');
  vrai(erreurParametre('duree', 2) != null, 'durée trop courte acceptée');
  vrai(erreurParametre('distance', 1) != null, 'distance trop courte acceptée');
});

/* Demi-Cooper */
test('Demi-Cooper : VMA = distance ÷ 100, avec les mètres après le dernier repère', () => {
  const t = nouveauDemiCooper({ plots: 50, nom: 'Léa M.' }, 1000000);
  [15, 30, 45, 60].forEach((s) => enregistrerPassage(t, 0, 1000000 + s * 1000)); // 50 m en 15 s = 12 km/h
  const direct = cooperEnDirect(t);
  egal([direct.distance, direct.reperes, Math.round(direct.vitesse), Math.round(direct.vmaEstimee)], [200, 4, 12, 12]);
  egal(direct.distancePrevue, 1200); // 12 km/h pendant 6 min
  t.finLe = 1000000 + DUREE_COOPER * 1000;
  t.coureurs[0].distanceFinale = 0;
  egal(resultatCooper(t).vma, 2); // 200 m ÷ 100
  t.coureurs[0].distanceFinale = 30;
  const r = resultatCooper(t);
  egal([r.distance, r.vma], [230, 2.3]);
});

test('Demi-Cooper : un double appui est ignoré, les repères suivent les réglages', () => {
  const depart = 1000000;
  const t = nouveauDemiCooper({ plots: 100, nom: '' }, depart);
  egal(enregistrerPassage(t, 0, depart + 30000).accepte, true);
  egal(enregistrerPassage(t, 0, depart + 30500), { accepte: false, raison: 'double' });
  egal(cooperEnDirect(t).distance, 100);
  egal(enregistrerPassage(t, 0, depart + (DUREE_COOPER + 1) * 1000), { accepte: false, raison: 'temps' });
});

test('Demi-Cooper : le résultat d\'un élève de la liste va dans ses progrès, pas celui d\'un nom libre', () => {
  const depart = 2000000;
  const fini = (reglage) => {
    const t = nouveauDemiCooper(reglage, depart);
    [15, 30].forEach((s) => enregistrerPassage(t, 0, depart + s * 1000));
    t.finLe = depart + DUREE_COOPER * 1000;
    t.coureurs[0].distanceFinale = 20;
    return t;
  };
  const libre = fini({ plots: 50, nom: 'Invité' });
  egal(enregistrementCooper(libre), null);
  const eleve = fini({ plots: 50, nom: 'Léa M.', eleveId: 'e1', classe: '5A' });
  const e = enregistrementCooper(eleve);
  egal([e.eleveId, e.distance, e.vma, e.type], ['e1', 120, 1.2, 'demi-cooper']);
  const etat = etatSuivi();
  egal(ajouterTestVma(etat, e), true);
  egal(ajouterTestVma(etat, e), false); // pas de doublon
  egal(testsVmaEleve(etat, 'e1').length, 1);
  egal(elevesSuivis(etat).some((x) => x.id === 'e1'), true);
});

test('Demi-Cooper : le résultat part vers la tablette enseignant, sans doublon', () => {
  const autre = etatSuivi();
  autre.testsVma = [{ id: 'cooper1', type: 'demi-cooper', eleveId: 'e2', nom: 'Tom D.', classe: '5A', date: 5, distance: 1300, vma: 13 }];
  const local = etatInitial();
  const paquet = JSON.parse(JSON.stringify(paquetResultats(autre)));
  egal(fusionnerResultats(local, paquet), { ajoutes: 1, misAJour: 0, dejaPresents: 0 });
  egal(fusionnerResultats(local, paquet), { ajoutes: 0, misAJour: 0, dejaPresents: 1 });
  egal(testsVmaEleve(local, 'e2')[0].vma, 13);
  egal(local.eleves.some((x) => x.id === 'e2'), true);
});

test('Demi-Cooper : la VMA du test le plus récent passe dans la fiche Demi-fond', () => {
  const etat = etatSuivi();
  etat.coureurs = [{ id: 'e1', eleveId: 'e1', nom: 'Léa M.', classe: '5A', vma: 11, archive: false }];
  etat.testsVma = [
    { id: 'a', type: 'demi-cooper', eleveId: 'e1', date: 20, distance: 1300, vma: 13 },
    { id: 'b', type: 'demi-cooper', eleveId: 'e1', date: 10, distance: 1200, vma: 12 },
  ];
  egal(reporterVmaDemifond(etat, 'e1'), true);
  egal(etat.coureurs[0].vma, 13);
  // Un élève sans fiche de coureur en reçoit une
  etat.testsVma.push({ id: 'c', type: 'demi-cooper', eleveId: 'e2', date: 5, distance: 1250, vma: 12.5 });
  reporterVmaDemifond(etat, 'e2');
  egal(etat.coureurs.find((c) => c.id === 'e2').vma, 12.5);
  // Récupéré sur la tablette enseignant : la VMA suit aussi
  const local = etatInitial();
  fusionnerResultats(local, JSON.parse(JSON.stringify(paquetResultats(etat))));
  egal(local.coureurs.find((c) => c.id === 'e1').vma, 13);
});

test('PhotoFinish : temps au centième, tronqué comme un chrono', () => {
  egal(formatTemps(9876), '9,87');
  egal(formatTemps(62345), '1:02,34');
  egal(formatTemps(0), '0,00');
  egal(formatTemps(null), '–');
});

test('PhotoFinish : mouvement sur la ligne, sans compter un changement de lumière', () => {
  const bande = (valeurs) => {
    const pixels = new Uint8ClampedArray(valeurs.length * 2 * 4);
    valeurs.forEach((v, y) => [0, 1].forEach((x) => pixels.set([v, v, v, 255], (y * 2 + x) * 4)));
    return luminositesLignes(pixels, 2, valeurs.length);
  };
  const fond = bande(Array(10).fill(100));
  egal(partEnMouvement(bande(Array(10).fill(160)), fond), 0); // toute l'image s'éclaire
  egal(partEnMouvement(bande([100, 100, 100, 30, 30, 30, 30, 100, 100, 100]), fond), 0.4); // un coureur
  egal(partEnMouvement(fond, null), 0);
});

test('PhotoFinish : un passage par coureur, puis réarmement quand la ligne est calme', () => {
  const det = nouveauDetecteur();
  const seuil = seuilMouvement(60);
  const parts = [0, 0.5, 0.6, 0.4, 0, 0, 0.5, 0.5, 0];
  const passages = parts.map((p, i) => analyserImage(det, p, i * 33, seuil)).map((v, i) => (v ? i : null)).filter((v) => v != null);
  egal(passages, [1, 6]);
  vrai(seuilMouvement(100) < seuilMouvement(5), 'plus sensible = seuil plus bas');
});

test('PhotoFinish : le sifflet est un son fort et aigu, pas un bruit général', () => {
  const hz = 48000 / 1024;
  const spectre = (fond, pic) => {
    const o = new Uint8Array(512).fill(fond);
    for (let i = Math.round(2900 / hz); i <= Math.round(3100 / hz); i += 1) o[i] = pic;
    return o;
  };
  vrai(estSifflet(analyseSon(spectre(80, 220), hz), 50), 'sifflet reconnu');
  vrai(!estSifflet(analyseSon(spectre(200, 220), hz), 50), 'bruit large refusé');
  vrai(!estSifflet(analyseSon(spectre(40, 110), hz), 50), 'sifflet trop lointain');
});

test('PhotoFinish : plusieurs passages classés et exportés', () => {
  const course = nouvelleCourse({ methode: 'sifflet', classe: '5A' }, 1000);
  ajouterPassage(course, 8120.4, 'camera').eleveId = 'e1';
  ajouterPassage(course, 7950, 'camera').nom = 'Dossard 4';
  ajouterPassage(course, 8120, 'toucher');
  egal(passagesTries(course).map((p) => p.t), [7950, 8120, 8120]);
  egal(new Set(course.passages.map((p) => p.id)).size, 3);
  const lignes = lignesCsvCourse(course, [{ id: 'e1', nom: 'Léa M.', classe: '5A' }]);
  egal(lignes[1], ['1', '7,95', 'Dossard 4', '5A']);
  egal(lignes[2], ['2', '8,12', 'Léa M.', '5A']);
});

test('PhotoFinish : les temps attribués vont dans le dossier des élèves et partent à la tablette enseignant', () => {
  const etat = etatInitial();
  etat.eleves = [{ id: 'e1', nom: 'Léa M.', classe: '5A' }, { id: 'e2', nom: 'Tom B.', classe: '5A' }];
  const course = nouvelleCourse({ methode: 'sifflet', libelle: '50 m', classe: '5A' }, 5000);
  course.fin = 15000;
  ajouterPassage(course, 8200, 'camera').eleveId = 'e1';
  ajouterPassage(course, 7900, 'camera').eleveId = 'e2';
  ajouterPassage(course, 9000, 'camera').nom = 'Dossard 9'; // nom libre : pas de dossier
  egal(enregistrerTempsCourse(etat, course), 2);
  egal(tempsPfEleve(etat, 'e1').map((t) => [t.t, t.rang, t.partants, t.libelle]), [[8200, 2, 3, '50 m']]);
  vrai(elevesSuivis(etat).some((e) => e.id === 'e2'), 'élève suivi dans la Progression');
  // Correction après coup : le temps change de propriétaire, sans doublon
  course.passages[0].eleveId = 'e2';
  course.passages[1].eleveId = '';
  enregistrerTempsCourse(etat, course);
  egal(etat.tempsPf.map((t) => [t.eleveId, t.t]), [['e2', 8200]]);
  // Tablette enseignant : la version reçue de la course remplace l'ancienne
  const enseignant = etatInitial();
  enseignant.tempsPf = [{ id: 'vieux', courseId: course.id, eleveId: 'e1', t: 1 }];
  fusionnerResultats(enseignant, JSON.parse(JSON.stringify(paquetResultats(etat))));
  egal(enseignant.tempsPf.map((t) => [t.eleveId, t.t]), [['e2', 8200]]);
  vrai(enseignant.eleves.some((e) => e.id === 'e2'), 'élève transmis');
  // Serveur : un envoi ne contenant qu'un temps de la course n'efface pas les autres
  const serveur = etatInitial();
  serveur.tempsPf = [{ id: 'autre', courseId: course.id, eleveId: 'e1', t: 1 }, ...JSON.parse(JSON.stringify(etat.tempsPf))];
  const pirate = { type: 'eps-resultats', tempsPf: [{ ...etat.tempsPf[0], t: 1 }], resTournois: [{ id: 'x', tournoiId: 'T' }] };
  serveur.resTournois = [{ id: 'T-e1', tournoiId: 'T', eleveId: 'e1' }];
  fusionnerResultats(serveur, pirate, { garderTout: true });
  egal(serveur.tempsPf.map((t) => [t.id, t.t]).sort(), [[etat.tempsPf[0].id, 1], ['autre', 1]].sort());
  egal(serveur.resTournois.map((r) => r.id).sort(), ['T-e1', 'x']);
});

test('Codes élèves : un code à 4 chiffres par élève, seule son empreinte voyage', () => {
  const etat = etatInitial();
  etat.eleves = [{ id: 'e1', nom: 'Léa M.', classe: '5A' }, { id: 'e2', nom: 'Tom B.', classe: '5A' }];
  egal(attribuerCodes(etat), 2);
  egal(attribuerCodes(etat), 0); // les codes déjà donnés ne changent pas
  const code = etat.codesEleves.e1;
  vrai(/^\d{4}$/.test(code), 'code à 4 chiffres');
  vrai(codeValide(etat.eleves[0], code), 'bon code accepté');
  vrai(!codeValide(etat.eleves[0], code === '0000' ? '1111' : '0000'), 'mauvais code refusé');
  vrai(!codeValide(etat.eleves[1], code) || etat.codesEleves.e2 === code, 'le code de Léa ne vaut pas pour Tom');
  vrai(!JSON.stringify(etat.eleves).includes(`"${code}"`), 'code lisible dans la liste');
  const ancien = etat.eleves[0].cle;
  changerCode(etat, 'e1');
  vrai(etat.eleves[0].cle !== ancien && !codeValide(etat.eleves[0], code), 'ancien code refusé');
  // Le paquet de résultats (QR code) ne contient même pas l'empreinte
  etat.testsVma = [{ id: 't', eleveId: 'e1', date: 1, distance: 1200, vma: 12 }];
  vrai(!paquetResultats(etat).eleves.some((e) => 'cle' in e), 'empreinte dans le paquet');
});

test('Doublons : un élève reçu sous un autre identifiant n’est pas ajouté deux fois', () => {
  const etat = etatInitial();
  etat.eleves = [{ id: 'nouveau', nom: 'Léa M.', classe: '5A' }];
  etat.codesEleves = { nouveau: '1234' };
  const autre = etatInitial();
  autre.eleves = [{ id: 'ancien', nom: 'Léa M.', classe: '5A' }];
  autre.testsVma = [{ id: 't1', type: 'demi-cooper', eleveId: 'ancien', nom: 'Léa M.', classe: '5A', date: 1, distance: 1200, vma: 12 }];
  fusionnerResultats(etat, JSON.parse(JSON.stringify(paquetResultats(autre))));
  egal(etat.eleves.map((e) => e.id), ['nouveau']);
  egal(etat.testsVma[0].eleveId, 'nouveau');
});

test('Doublons déjà présents : regroupés, avec toutes leurs données, sans perdre le code', () => {
  const etat = etatInitial();
  etat.eleves = [
    { id: 'a', nom: 'Léa M.', classe: '5A' },
    { id: 'b', nom: 'Tom B.', classe: '5A' },
    { id: 'a2', nom: 'Léa M.', classe: '5A' },
    { id: 'c', nom: 'Léa M. (2)', classe: '5A' },
  ];
  etat.codesEleves = { a2: '4321' };
  etat.equipes = [{ id: 'eq', nom: 'Bleus', membres: ['a', 'a2', 'b'] }];
  etat.coureurs = [{ id: 'a', eleveId: 'a', vma: null }, { id: 'a2', eleveId: 'a2', vma: 12 }];
  etat.tempsPf = [{ id: 'x', courseId: 'pf', eleveId: 'a', t: 8000 }];
  etat.contrats = { a: { Badminton: 'ctr1' } };
  egal(reparerDoublons(etat), 1);
  egal(etat.eleves.map((e) => e.id), ['b', 'a2', 'c']); // « Léa M. (2) » est une autre élève
  egal(etat.equipes[0].membres, ['a2', 'b']);
  egal(etat.coureurs, [{ id: 'a2', eleveId: 'a2', vma: 12 }]);
  egal(etat.tempsPf[0].eleveId, 'a2');
  egal(etat.contrats, { a2: { Badminton: 'ctr1' } });
  egal(etat.codesEleves, { a2: '4321' });
  egal(reparerDoublons(etat), 0);
});

test('Nouvelle liste protégée : les observations suivent les nouveaux identifiants', () => {
  const etat = etatInitial();
  etat.eleves = [{ id: 'vieux', nom: 'Léa M.', classe: '5A' }, { id: 'parti', nom: 'Max K.', classe: '5A' }];
  etat.testsVma = [{ id: 't', eleveId: 'vieux', date: 1, vma: 12 }];
  remplacerListe(etat, [{ id: 'neuf', nom: 'Léa M.', classe: '5A', cle: 'xyz' }]);
  egal(etat.eleves.map((e) => e.id), ['neuf', 'parti']);
  egal(etat.testsVma[0].eleveId, 'neuf');
});

test('Cirque : niveau par cumul de difficultés, acrobatie par niveau choisi', () => {
  egal([0, 1, 2, 3, 5].map(niveauCumul), [0, 1, 2, 3, 3]);
  const carnet = carnetVide();
  carnet.manipulation[0].criteres = ['Sauter', 'Lancer haut'];
  carnet.manipulation.push({ titre: 'Massues', criteres: ['Sauter'], perso: [], desc: '' });
  carnet.acrobatie[0].niveau = 3;
  egal(meilleurNiveau(carnet, 'manipulation'), 2);
  egal(meilleurNiveau(carnet, 'equilibre'), 0);
  egal(meilleurNiveau(carnet, 'acrobatie'), 3);
});

test('Cirque : la troupe, les tableaux et la progression de l’élève', () => {
  const etat = etatInitial();
  etat.eleves = [{ id: 'e1', nom: 'Léa M.', classe: '5A' }, { id: 'e2', nom: 'Tom B.', classe: '5A' }];
  const troupe = nouvelleTroupe({ classe: '5A', nom: 'Groupe 1' }, 1000);
  ajouterMembre(troupe, { id: 'e1', nom: 'Léa M.', eleveId: 'e1' });
  ajouterMembre(troupe, { id: 'e2', nom: 'Tom B.', eleveId: 'e2' });
  vrai(!ajouterMembre(troupe, { id: 'e1', nom: 'Léa M.', eleveId: 'e1' }), 'artiste en double');
  const t2 = tableauSuivant(troupe.etapes[0].tableaux[0]);
  t2.positions.e1.x = 80;
  vrai(troupe.etapes[0].tableaux[0].positions.e1.x !== 80, 'le tableau suivant est une copie');
  troupe.etapes[1].choregraphes = ['e2'];
  troupe.etapes[1].evaluation = '4';
  etat.cirque.troupes.push(troupe);
  egal(suiviCirque(etat, 'e1'), null); // carnet vide, pas chorégraphe
  etat.cirque.carnets.e1 = { ...carnetVide(), majLe: 5 };
  etat.cirque.carnets.e1.acrobatie[0].niveau = 2;
  egal(suiviCirque(etat, 'e1').carnet.acrobatie[0].niveau, 2);
  egal(suiviCirque(etat, 'e2').troupes[0].etapes.map((x) => x.rang), [1]);
  vrai(elevesSuivis(etat).some((e) => e.id === 'e2'), 'membre de troupe suivi');
  retirerMembre(troupe, 'e2');
  egal(troupe.etapes[1].choregraphes, []);
});

test('Cirque : échange entre tablettes, la version la plus récente l’emporte', () => {
  const tablette = etatInitial();
  tablette.eleves = [{ id: 'e1', nom: 'Léa M.', classe: '5A' }];
  tablette.cirque.carnets.e1 = { ...carnetVide(), majLe: 10, evaluation: '2' };
  const enseignant = etatInitial();
  enseignant.eleves = [{ id: 'neuf', nom: 'Léa M.', classe: '5A' }];
  enseignant.cirque.carnets.neuf = { ...carnetVide(), majLe: 5, evaluation: '1' };
  fusionnerResultats(enseignant, JSON.parse(JSON.stringify(paquetResultats(tablette))));
  egal(enseignant.cirque.carnets.neuf.evaluation, '2'); // même élève reconnu, version plus récente
  egal(Object.keys(enseignant.cirque.carnets), ['neuf']);
});

test('Cirque : un groupe reprend son projet sur une autre tablette', () => {
  const serveurEtat = etatInitial();
  const t = nouvelleTroupe({ classe: '5A', nom: 'Groupe 1' }, 100);
  ajouterMembre(t, { id: 'e1', nom: 'Léa M.', eleveId: 'e1' });
  ajouterMembre(t, { id: 'e2', nom: 'Jean-Paul D.', eleveId: 'e2' });
  egal(nomGroupe(t.membres), 'Léa, Jean-Paul');
  t.titre = 'Sous l’orage';
  serveurEtat.cirque.troupes.push(t);
  serveurEtat.cirque.carnets = { e1: { ...carnetVide(), majLe: 50 }, autre: { ...carnetVide(), majLe: 50 } };
  egal(paquetTroupe(serveurEtat, 'inconnue'), null);
  const paquet = JSON.parse(JSON.stringify(paquetTroupe(serveurEtat, t.id)));
  egal(Object.keys(paquet.carnets), ['e1']); // seulement les carnets du groupe
  /* Tablette qui avait effacé ses données : la troupe revient quand même. */
  const tablette = etatInitial();
  tablette.masques = { troupes: [t.id] };
  egal(reprendreTroupe(tablette, paquet), true);
  egal(tablette.cirque.troupes[0].titre, 'Sous l’orage');
  egal(tablette.masques.troupes, []);
  /* Une version locale plus récente n'est pas écrasée. */
  tablette.cirque.troupes[0].titre = 'Plus récent';
  tablette.cirque.troupes[0].majLe = 999;
  reprendreTroupe(tablette, paquet);
  egal(tablette.cirque.troupes[0].titre, 'Plus récent');
  /* Copie automatique : seulement le nouveau ou le plus récent, jamais une troupe supprimée ici. */
  const liste = [{ id: t.id, majLe: 500 }, { id: 'neuve', majLe: 1 }, { id: 'effacee', majLe: 1 }, ];
  tablette.masques.troupes = ['effacee'];
  egal(troupesARecuperer(tablette, liste).map((x) => x.id), ['neuve']);
  tablette.cirque.troupes[0].majLe = 400;
  egal(troupesARecuperer(tablette, liste).map((x) => x.id), [t.id, 'neuve']);
});

test('Bilan : cumul de toutes les rencontres d’une équipe', () => {
  const m1 = match('Badminton', [[0, 'gag'], [0, 'gag'], [1, 'gag']], { id: 'r1', a: 'A', b: 'B' });
  const m2 = match('Badminton', [[1, 'gag'], [1, 'gag'], [0, 'gag']], { id: 'r2', a: 'C', b: 'A' });
  [m1, m2].forEach((m, i) => Object.assign(m, { termine: true, termineLe: 10 + i }));
  const rencontres = rencontresObservees([m1, m2], 'Badminton', 'A');
  egal(rencontres.map(([m, cote]) => [m.id, cote]), [['r1', 0], ['r2', 1]]);
  const c = cumulEquipe(rencontres);
  egal([c.rencontres, c.victoires, c.defaites, c.pour, c.contre], [2, 2, 0, 4, 2]);
  egal(c.lignes[0], ['Points', 4, 2, '2,0']);
});

test('Export Excel : un vrai fichier .xlsx, avec ses trois feuilles', () => {
  egal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const etat = etatSuivi();
  etat.matchs = [Object.assign(match('Badminton', [[0, 'gag']], { id: 'm1' }), { termine: true, termineLe: 5 })];
  const feuilles = feuillesStats(etat, 'Badminton', 0);
  egal(feuilles.map((f) => f.nom), ['Rencontres', 'Détail des rencontres', 'Cumul par équipe']);
  const fichier = creerClasseur(feuilles);
  egal([...fichier.slice(0, 4)], [0x50, 0x4b, 0x03, 0x04]);
  const texte = new TextDecoder().decode(fichier);
  vrai(texte.includes('xl/worksheets/sheet3.xml') && texte.includes('Cumul par équipe'), 'contenu du classeur');
});

test('Classeur du serveur : seulement les activités choisies, une synthèse par élève', () => {
  const etat = etatSuivi();
  etat.matchs = [
    Object.assign(match('Badminton', [[0, 'gag']], { id: 'm1' }), { termine: true, termineLe: 5 }),
    Object.assign(match('Handball', [[1, 'but']], { id: 'm2' }), { termine: true, termineLe: 6 }),
  ];
  etat.testsVma = [{ id: 't1', eleveId: 'e1', nom: 'Léa M.', classe: '5A', date: 1, vma: 11.5 }, { id: 't2', eleveId: 'e1', nom: 'Léa M.', classe: '5A', date: 2, vma: 12 }];
  egal(activitesDisponibles(etat).map((a) => a.nom), ['Badminton', 'Handball', 'Test VMA']);
  const feuilles = feuillesCompletes(etat, ['Badminton', 'Test VMA'], 0);
  egal(feuilles.map((f) => f.nom), ['Sommaire', 'Élèves', 'Rencontres', 'Détail des rencontres', 'Cumul par équipe', 'Tests VMA']);
  const rencontres = feuilles[2].lignes.slice(4);
  egal(rencontres.map((l) => l[1]), ['Badminton']); // pas de handball
  egal(rencontres[0][3].style, 'bon'); // le vainqueur en vert
  const lea = feuilles[1].lignes.find((l) => l[1] === 'Léa M.');
  egal([lea[2], lea[3].v, lea[3].style], [12, '+0,5', 'bon']);
  vrai(new TextDecoder().decode(creerClasseur(feuilles)).includes('autoFilter'), 'filtres dans le classeur');
});

test('Serveur : le dossier d’un élève ne contient que ce qui le concerne', () => {
  const etat = etatSuivi();
  etat.eleves[0].cle = 'empreinte-secrete';
  etat.matchs = [Object.assign(match('Badminton', [[0, 'gag']], { id: 'm1' }), { contrats: { e1: 'ctr', e2: 'autre' } })];
  etat.courses = [{ id: 'c1', finLe: 5, coureurs: [{ eleveId: 'e1', nom: 'Léa M.', passages: [1] }, { eleveId: 'e2', nom: 'Tom D.', passages: [2] }] }];
  etat.testsVma = [{ id: 't1', eleveId: 'e1', vma: 12 }, { id: 't2', eleveId: 'e2', vma: 13 }];
  etat.cirque.carnets = { e1: { ...carnetVide(), evaluation: '3' }, e2: { ...carnetVide(), evaluation: '4' } };
  const d = dossierEleve(etat, 'e1');
  egal(d.eleves, [{ id: 'e1', nom: 'Léa M.', classe: '5A' }]);
  egal(d.matchs[0].contrats, { e1: 'ctr' });
  egal(d.courses[0].coureurs.map((c) => c.eleveId), ['e1']);
  egal(d.testsVma.map((t) => t.id), ['t1']);
  egal(Object.keys(d.cirque.carnets), ['e1']);
  vrai(!JSON.stringify(d).includes('empreinte-secrete') && !JSON.stringify(d).includes('Tom'), 'données d’un autre élève');
  // Le dossier reçu s'ajoute à la tablette comme des résultats
  const tablette = etatInitial();
  fusionnerResultats(tablette, JSON.parse(JSON.stringify(d)));
  egal(suiviEleve(tablette, 'e1').rencontres, 1);
});

test('Vidéo laps : l’image montrée est celle filmée « écart » secondes plus tôt', () => {
  const images = [0, 1000, 2000, 3000, 4000, 5000].map((t) => ({ t }));
  egal(rangAAfficher(images, 5000, 3), 2); // à 5 s, avec 3 s d'écart : l'image de 2 s
  egal(rangAAfficher(images, 5000, 0), 5);
  egal(rangAAfficher(images, 2500, 3), -1); // pas encore assez filmé
  egal(remplissage(images, 3000, 6), 0.5);
  egal(aRetirer(images, 5000, 2, 1), 2); // on garde à partir de 2 s
  egal([bornerEcart(-3), bornerEcart(7.3), bornerEcart(99), bornerEcart('abc')], [0, 7.5, 30, 0]);
});

test('Serveur : l’adresse tapée par l’enseignant est complétée', () => {
  egal(normaliserAdresse('192.168.1.96'), 'https://192.168.1.96:8443/');
  egal(normaliserAdresse(' https://192.168.1.96:8443/ '), 'https://192.168.1.96:8443/');
  egal(normaliserAdresse('pc-prof-12:9000/eps'), 'https://pc-prof-12:9000/');
  egal(normaliserAdresse('http://192.168.1.96:8080'), 'http://192.168.1.96:8080/');
  egal([normaliserAdresse(''), normaliserAdresse('https://'), normaliserAdresse('a b')], [null, null, null]);
});

test('Multi-timer : chrono avec pause, affichage, intervalles et compte à rebours', () => {
  const c = chronoVide();
  demarrerChrono(c, 1000);
  arreterChrono(c, 4000); // 3 s
  demarrerChrono(c, 10000);
  egal(ecoule(c, 10500), 3500); // la pause n'est pas comptée
  egal([formatDuree(83456), formatDuree(3723400), formatDuree(59999, { dixiemes: false }), formatDuree(-5)], ['01:23,4', '1:02:03,4', '00:59', '00:00,0']);
  const cfg = { prepa: 10, travail: 20, repos: 10, series: 3 };
  egal(dureeTotale(cfg), 10000 + 3 * 20000 + 2 * 10000); // pas de repos après la dernière série
  const p = phaseIntervalles(cfg, 0);
  egal([p.phase, p.serie, p.reste], ['prepa', 0, 10000]);
  egal([phaseIntervalles(cfg, 10000).phase, phaseIntervalles(cfg, 10000).serie], ['travail', 1]);
  egal([phaseIntervalles(cfg, 35000).phase, phaseIntervalles(cfg, 35000).reste], ['repos', 5000]);
  egal([phaseIntervalles(cfg, 89999).phase, phaseIntervalles(cfg, 89999).serie], ['travail', 3]);
  egal(phaseIntervalles(cfg, 90000).fini, true);
  egal(phaseIntervalles({ travail: 30, repos: 0, series: 2 }, 30000).serie, 2); // sans préparation ni repos
  egal([resteSecondes(5000, 0), resteSecondes(5000, 2001), resteSecondes(5000, 6000)], [5, 3, 0]);
  egal([borner('45', 1, 3600, 30), borner('abc', 1, 3600, 30), borner('-4', 0, 120, 10), borner('7,6', 1, 99, 8)], [45, 30, 0, 8]);
});

test('Vidéo laps : ouverture d’un angle et modification des tracés', () => {
  const s = { x: 0, y: 0 };
  egal(angleDegres(s, { x: 10, y: 0 }, { x: 0, y: 10 }), 90);
  egal(angleDegres(s, { x: 10, y: 0 }, { x: -10, y: 0 }), 180);
  egal(angleDegres(s, { x: 10, y: 1 }, { x: 10, y: -1 }), 11);
  egal(angleDegres(s, { x: 10, y: 0 }, brasPropose(s, { x: 10, y: 0 })), 45);
  const traces = [
    { outil: 'trait', points: [{ x: 0, y: 0 }, { x: 100, y: 0 }] },
    { outil: 'crayon', points: [{ x: 0, y: 50 }, { x: 50, y: 50 }] },
    { outil: 'angle', points: [{ x: 200, y: 200 }, { x: 300, y: 200 }, { x: 200, y: 100 }] },
  ];
  egal(poigneeTouchee(traces, { x: 98, y: 3 }, 10), { trace: 0, point: 1, distance: Math.hypot(2, 3) });
  egal(poigneeTouchee(traces, { x: 202, y: 102 }, 10)?.point, 2);
  egal(poigneeTouchee(traces, { x: 25, y: 50 }, 10), null); // le crayon n'a pas de poignées
  egal(traceTouche(traces, { x: 25, y: 52 }, 10), 1);
  egal(traceTouche(traces, { x: 205, y: 150 }, 10), 2); // sur le 2e bras de l'angle
  deplacer(traces[1], 10, -5);
  egal(traces[1].points[0], { x: 10, y: 45 });
});

test('Lutte : les points d’un combat et la réussite', () => {
  const m = match('Lutte', [[0, 'amen'], [0, 'immo'], [1, 'ret'], [1, 'faute']]);
  egal([score(m, 0), score(m, 1)], [6, 2]); // 2 + 3 + la faute de B donne 1 point à A
  egal(valeur(m, 'Points'), ['Points', 6, 2]);
});

test('Équipes : chacune rangée dans son APSA, sans rien effacer', () => {
  const etat = etatInitial();
  etat.apsa = 'Lutte';
  etat.equipes = [
    { id: 'A', nom: 'A', membres: [] },
    { id: 'B', nom: 'B', membres: [] },
    { id: 'C', nom: 'C', membres: [] },
    { id: 'D', nom: 'D', apsa: 'Football', membres: [] },
  ];
  etat.matchs = [nouveauMatch('Badminton', 'A', 'X')];
  etat.poules = [{ id: 'p', nom: 'Poule', apsa: 'Handball', equipes: ['B'] }];
  rangerEquipesParApsa(etat);
  egal(etat.equipes.map((t) => t.apsa), ['Badminton', 'Handball', 'Lutte', 'Football']);
  egal(etat.equipes.length, 4);
});

test('Suppression sur une tablette : la synchronisation ne la fait pas revenir', () => {
  const serveurEtat = etatSuivi();
  serveurEtat.matchs = [match('Badminton', [[0, 'gag']], { id: 'm1' }), match('Badminton', [[1, 'gag']], { id: 'm2' })];
  serveurEtat.courses = [{ id: 'c1', finLe: 5, coureurs: [{ eleveId: 'e1', passages: [1] }] }];
  const tablette = etatSuivi();
  fusionnerResultats(tablette, JSON.parse(JSON.stringify(paquetResultats(serveurEtat))));
  egal(tablette.matchs.length, 2);
  reinitialiserBilans(tablette, 'Badminton'); // l'enseignant efface les bilans de badminton sur sa tablette
  masquer(tablette, 'courses', ['c1']);
  tablette.courses = [];
  fusionnerResultats(tablette, JSON.parse(JSON.stringify(paquetResultats(serveurEtat))));
  egal(tablette.matchs.length, 0);
  egal(tablette.courses.length, 0);
  // Le serveur, lui, garde tout : ce que la tablette envoie ne retire rien
  fusionnerResultats(serveurEtat, JSON.parse(JSON.stringify(paquetResultats(tablette))));
  egal([serveurEtat.matchs.length, serveurEtat.courses.length], [2, 1]);
});

test('Observateurs : un par équipe, choisi sans s’identifier', () => {
  const etat = etatSuivi();
  const m = Object.assign(match('Badminton', [[0, 'gag']], { id: 'm1', a: 'A', b: 'B' }), {
    termine: true,
    termineLe: 1,
    observateurs: [{ id: 'e2', nom: 'Tom D.' }, null],
    observePar: { id: 'enseignant', nom: 'Enseignant' },
  });
  etat.matchs = [m];
  egal(observateurDuCote(m, 0), 'Tom D.');
  egal(observateurDuCote(m, 1), 'Enseignant'); // pas d'observateur choisi : celui qui tenait la tablette
  egal(observateursDuMatch(m), 'Tom D. / Enseignant');
  egal(suiviEleve(etat, 'e1').sports[0].observateurs, ['Tom D.']); // Léa (équipe A) a été observée par Tom
});

/* Tournois : hasard fixe pour des tests reproductibles. */
const sansHasard = () => 0.5;
const joueursTn = (n) => Array.from({ length: n }, (_, i) => ({ nom: `J${i + 1}`, membres: [`e${i + 1}`] }));
/* Pour les tests : appel automatique et lieux remplis au départ (dans l'app, rien ne démarre seul). */
const tournoi = (formule, n, lieux, autres = {}) => {
  const t = creerTournoi({ apsa: 'Tennis de table', formule, mode: 'simple', lieux, participants: joueursTn(n), auto: true, ...autres }, 1000, sansHasard);
  tnRemplir(t, 1000, true);
  return t;
};
const nomsSur = (t, table) => [table.a, table.b].map((id) => t.participants.find((p) => p.id === id)?.nom || null);

test('Tournoi qui perd reste : le perdant reste, le gagnant va au bout de la file', () => {
  const t = tournoi('qpr', 5, 2);
  egal(t.tables.map((x) => etatLieu(t, x)), ['enjeu', 'enjeu']);
  egal(t.file.length, 1);
  const [a, b] = [t.tables[0].a, t.tables[0].b];
  const attend = t.file[0];
  const appels = tnResultat(t, 0, { sa: 11, sb: 7 }, 2000);
  egal(appels.length, 1);
  egal(t.tables[0].a, b); // le perdant est resté
  egal(t.tables[0].b, attend); // le premier de la file l'a rejoint
  egal(t.file, [a]); // le gagnant attend son tour
  egal(tnClassement(t)[0].id, a);
});

test('Tournoi qui perd reste : il manque un joueur, puis les tables seules sont regroupées', () => {
  const t = tournoi('qpr', 4, 2);
  const gagnant = t.tables[0].a;
  tnResultat(t, 0, { gagnant: 'a' }, 2000);
  /* File : seulement le gagnant ; il ne rejoue pas tout de suite son adversaire pendant que la table 2 joue. */
  egal(etatLieu(t, t.tables[0]), 'manque');
  egal(t.file, [gagnant]);
  tnResultat(t, 1, { gagnant: 'b' }, 3000);
  /* Le gagnant de la table 2 sort : chacun retrouve un nouvel adversaire. */
  egal(t.tables.map((x) => etatLieu(t, x)), ['enjeu', 'enjeu']);
  egal(t.file, []);
  vrai(t.matchs.length === 2 && t.matchs.every((m) => m.etat === 'fini'), 'rencontres enregistrées');
  /* 3 joueurs, 2 tables : le gagnant va sur la table où un joueur attend, pas en revanche. */
  const u = tournoi('qpr', 3, 2);
  egal(u.tables.map((x) => etatLieu(u, x)), ['enjeu', 'manque']);
  const seul = u.tables[1].a;
  const g = u.tables[0].a;
  tnResultat(u, 0, { gagnant: 'a' }, 2000);
  egal(nomsSur(u, u.tables[1]), [seul, g].map((id) => u.participants.find((p) => p.id === id).nom));
  egal(etatLieu(u, u.tables[0]), 'manque');
  /* Un joueur seul quand son adversaire part : la table attend un joueur. */
  const v = tournoi('qpr', 2, 3);
  egal(v.tables.map((x) => etatLieu(v, x)), ['enjeu', 'libre', 'libre']);
  tnAbsent(v, v.tables[0].a, 2000);
  egal(etatLieu(v, v.tables[0]), 'manque');
});

test('Tournoi qui perd reste : un absent quitte sa table et revient au bout de la file', () => {
  const t = tournoi('qpr', 5, 2);
  const absent = t.tables[1].b;
  tnAbsent(t, absent, 1500);
  vrai(!t.tables.some((x) => x.a === absent || x.b === absent), 'absent encore sur une table');
  egal(etatLieu(t, t.tables[1]), 'enjeu'); // le joueur en attente l'a remplacé
  tnAbsent(t, absent, 1600);
  egal(t.file[t.file.length - 1], absent);
});

test('Tournoi championnat : tous contre tous, une rencontre par table libre, jamais deux à la fois', () => {
  egal(toutesLesRencontres(['a', 'b', 'c', 'd']).length, 6);
  egal(toutesLesRencontres(['a', 'b', 'c']).length, 3);
  const t = tournoi('championnat', 6, 4);
  egal(t.matchs.length, 15);
  const enJeu = t.matchs.filter((m) => m.etat === 'enjeu');
  egal(enJeu.length, 3); // 6 joueurs : 3 rencontres au plus, une table reste libre
  egal(new Set(enJeu.flatMap((m) => [m.a, m.b])).size, 6);
  egal(etatLieu(t, t.tables[3]), 'libre');
  /* Nul refusé au tennis de table. */
  egal(tnResultat(t, 0, { sa: 5, sb: 5 }, 2000), null);
  tnResultat(t, 0, { sa: 11, sb: 5 }, 2000);
  /* Les deux joueurs libérés viennent de jouer ensemble et les autres sont occupés : la table reste libre. */
  egal(t.matchs.filter((m) => m.etat === 'enjeu').length, 2);
  egal(t.matchs.filter((m) => m.etat === 'fini').length, 1);
});

test('Tournoi : un joueur absent bloque sa table, la rencontre peut être reportée', () => {
  const t = tournoi('championnat', 4, 2);
  const m = t.matchs.find((x) => x.table === 0);
  tnAbsent(t, m.a, 1500);
  egal(etatLieu(t, t.tables[0]), 'manque');
  tnReporter(t, 0, 1600);
  egal(m.etat, 'attente');
  vrai(t.matchs.filter((x) => x.etat === 'enjeu').every((x) => x.a !== m.a && x.b !== m.a), 'absent appelé');
});

test('Tournoi à élimination : têtes de série, exempts et classement final', () => {
  egal(ordreTableau(8), [1, 8, 4, 5, 2, 7, 3, 6]);
  const t = tournoi('elimination', 5, 4);
  const tour1 = t.matchs.filter((m) => m.phase === 'tableau' && m.tour === 0);
  egal(tour1.filter((m) => m.exempt).length, 3); // 5 joueurs dans un tableau de 8 : 3 exempts
  let garde = 0;
  while (t.matchs.some((m) => m.etat === 'enjeu') && garde < 10) {
    const i = t.tables.findIndex((x) => x.matchId);
    tnResultat(t, i, { gagnant: 'a', sa: 11, sb: 3 }, 2000 + garde);
    garde += 1;
  }
  egal(garde, 4); // 5 joueurs : 4 rencontres jouées
  const c = tnClassement(t);
  egal(c[0].rang, 1);
  egal(c[1].rang, 2);
  egal(c.filter((x) => x.rang === 3).length, 2);
});

test('Tournoi poules puis tableau : les premiers de poule passent au tableau final', () => {
  const t = tournoi('poules', 8, 4, { nbPoules: 2, qualifies: 2 });
  egal(t.poules.map((p) => p.length), [4, 4]);
  egal(lancerTableauFinal(t, 3000), false); // poules pas finies
  let garde = 0;
  while (t.matchs.some((m) => m.etat !== 'fini') && garde < 40) {
    const i = t.tables.findIndex((x) => x.matchId);
    if (i < 0) break;
    tnResultat(t, i, { gagnant: 'a' }, 2000 + garde);
    garde += 1;
  }
  egal(garde, 12);
  vrai(lancerTableauFinal(t, 5000), 'tableau non lancé');
  egal(t.matchs.filter((m) => m.phase === 'tableau').length, 3); // demies + finale
  const demies = t.matchs.filter((m) => m.phase === 'tableau' && m.tour === 0);
  demies.forEach((m) => vrai(t.poules.findIndex((p) => p.includes(m.a)) !== t.poules.findIndex((p) => p.includes(m.b)), 'deux joueurs de la même poule en demie'));
});

test('Tournoi : résultats dans la Progression, au choix, et dans le dossier de l’élève seulement', () => {
  const etat = etatInitial();
  etat.eleves = [{ id: 'e1', nom: 'Léa M.', classe: '5A' }, { id: 'e2', nom: 'Tom D.', classe: '5A' }];
  const t = creerTournoi({ apsa: 'Badminton', formule: 'qpr', mode: 'simple', lieux: 1, participants: [{ nom: 'Léa M.', membres: ['e1'] }, { nom: 'Tom D.', membres: ['e2'] }, { nom: 'Invité', membres: [] }] }, 1000, sansHasard);
  tnRemplir(t, 1000, true);
  tnResultat(t, 0, { gagnant: 'a', sa: 15, sb: 9 }, 2000);
  tnProgression(etat, t);
  egal(etat.resTournois.length, 2); // l'invité hors liste n'a pas de Progression
  vrai(elevesSuivis(etat).some((e) => e.id === 'e1'), 'élève non suivi');
  const d = dossierEleve(etat, 'e1');
  egal(d.resTournois.map((r) => r.eleveId), ['e1']);
  /* Sur une autre tablette : la fusion ajoute, sans doublon. */
  const autre = etatInitial();
  fusionnerResultats(autre, paquetResultats(etat));
  fusionnerResultats(autre, paquetResultats(etat));
  egal(autre.resTournois.length, 2);
  /* Option décochée : rien dans la Progression. */
  t.progression = false;
  tnProgression(etat, t);
  egal(etat.resTournois.length, 0);
});

test('Tournoi : arbitre par lieu, gardé d’une rencontre à l’autre et noté sur la rencontre', () => {
  const t = tournoi('championnat', 4, 2);
  choisirArbitre(t, 0, { id: 'e9', nom: 'Zoé V.' });
  tnResultat(t, 0, { gagnant: 'a' }, 2000);
  egal(t.matchs.find((m) => m.etat === 'fini').arbitre, 'Zoé V.');
  egal(t.tables[0].arbitre.nom, 'Zoé V.');
  choisirArbitre(t, 0, null);
  egal(t.tables[0].arbitre, null);
});

test('Tournoi : appel au choix, proposition et choix de la rencontre d’un lieu libre', () => {
  const t = tournoi('championnat', 6, 3, { auto: false });
  egal(t.matchs.filter((m) => m.etat === 'enjeu').length, 3); // au départ, chaque lieu est rempli
  tnResultat(t, 0, { gagnant: 'a' }, 2000);
  egal(etatLieu(t, t.tables[0]), 'libre'); // rien n'est appelé sans le demander
  egal(tnProposition(t, 0), null); // les deux joueurs libres viennent de jouer ensemble
  tnResultat(t, 1, { gagnant: 'a' }, 2100);
  const prop = tnProposition(t, 0);
  vrai(prop && prop.a && prop.b, 'pas de proposition');
  egal(etatLieu(t, t.tables[0]), 'libre'); // une proposition ne change rien
  const libres = t.matchs.filter((m) => m.etat === 'attente' && ![t.tables[2].matchId].includes(m.id));
  const choisie = libres.find((m) => (m.a !== prop.a || m.b !== prop.b) && t.matchs.filter((x) => x.etat === 'enjeu').every((x) => ![x.a, x.b].includes(m.a) && ![x.a, x.b].includes(m.b)));
  vrai(choisie, 'aucune autre rencontre possible');
  vrai(choisirRencontre(t, 0, choisie.id, 2200), 'choix refusé');
  egal(t.tables[0].matchId, choisie.id);
  /* « Lancer » sur un lieu : la rencontre proposée y est appelée. */
  const prop1 = tnProposition(t, 1);
  egal(tnAppeler(t, 1, 2300).length, prop1 ? 1 : 0);
});

test('Tournoi qui perd reste : le perdant reste affiché, on peut choisir son adversaire', () => {
  const t = tournoi('qpr', 5, 2, { auto: false });
  const [a, b] = [t.tables[0].a, t.tables[0].b];
  tnResultat(t, 0, { gagnant: 'b' }, 2000);
  egal(t.tables[0].a, a); // le perdant est toujours sur son lieu
  egal(t.tables[0].reste, a);
  egal(t.tables[0].b, null); // appel au choix : on attend
  egal(t.file, [t.file[0], b]);
  const autre = t.file[0];
  vrai(choisirJoueurs(t, 0, a, b, 2100), 'choix refusé'); // revanche choisie à la main
  egal([t.tables[0].a, t.tables[0].b], [a, b]);
  egal(t.file, [autre]);
  egal(choisirJoueurs(t, 0, a, a), false);
});

test('Tournoi : joueurs choisis un par un, « en jeu », match déjà joué refait ou revanche', () => {
  const t = creerTournoi({ apsa: 'Tennis de table', formule: 'championnat', mode: 'simple', lieux: 2, participants: joueursTn(4) }, 1000, sansHasard);
  const [a, b, c, d] = t.participants.map((p) => p.id);
  egal(tnJouer(t, 0, a, b, null, 1100), null); // rencontre prévue : jouée directement
  choisirArbitre(t, 1, { id: t.participants[2].membres[0], nom: 'J3' });
  const vu = enJeuAilleurs(t, 1);
  vrai(vu.ailleurs.has(a) && vu.ailleurs.has(b) && vu.arbitres.has(c) && !vu.ailleurs.has(d), 'en jeu mal repéré');
  vrai(tnJouer(t, 1, a, d) !== null, 'un joueur occupé ailleurs a été accepté');
  tnResultat(t, 0, { sa: 11, sb: 5 }, 1200);
  egal(tnJouer(t, 0, b, a), DEJA_JOUE);
  egal(tnJouer(t, 0, a, b, 'revanche', 1300), null);
  tnResultat(t, 0, { sa: 4, sb: 11 }, 1400);
  egal(rencontresJouees(t, a, b).length, 2); // la revanche compte en plus
  egal(tnJouer(t, 0, a, b, 'refaire', 1500), null);
  egal(rencontresJouees(t, a, b).length, 1); // l'ancien résultat est annulé
  tnResultat(t, 0, { sa: 11, sb: 9 }, 1600);
  egal(rencontresJouees(t, a, b).length, 2);
});

test('Tournoi : rien ne commence au lancement, appel au choix par défaut', () => {
  const t = creerTournoi({ apsa: 'Tennis de table', formule: 'championnat', mode: 'simple', lieux: 3, participants: joueursTn(6) }, 1000, sansHasard);
  egal(t.auto, false);
  egal(t.tables.map((x) => etatLieu(t, x)), ['libre', 'libre', 'libre']);
  egal(t.matchs.filter((m) => m.etat !== 'attente').length, 0);
  egal(tnAppeler(t, 1, 1100).length, 1); // « Lancer » sur la table 2 seulement
  egal(t.tables.map((x) => etatLieu(t, x)), ['libre', 'enjeu', 'libre']);
});

test('Tournoi : composer les poules et le premier tour avant de jouer', () => {
  const t = creerTournoi({ apsa: 'Badminton', formule: 'poules', mode: 'simple', lieux: 2, nbPoules: 2, participants: joueursTn(8) }, 1000, sansHasard);
  const id = t.poules[0][0];
  vrai(changerPoule(t, id, 1), 'changement refusé');
  egal(t.poules.map((p) => p.length), [3, 5]);
  egal(t.matchs.filter((m) => m.phase === 'poule').length, 3 + 10);
  tnAppeler(t, 0, 1100);
  egal(changerPoule(t, id, 0), false); // une rencontre a commencé
  const e = creerTournoi({ apsa: 'Badminton', formule: 'elimination', mode: 'simple', lieux: 2, participants: joueursTn(4) }, 1000, sansHasard);
  const premier = e.matchs.find((m) => m.tour === 0 && m.rang === 0);
  const autre = e.matchs.find((m) => m.tour === 0 && m.rang === 1).a;
  vrai(placerDansTableau(e, 1, autre), 'placement refusé'); // place 1 = côté B de la première rencontre
  egal(e.matchs.find((m) => m.tour === 0 && m.rang === 0).b, autre);
  egal(e.matchs.filter((m) => m.phase === 'tableau').length, 3);
  vrai(premier, 'premier tour');
});

test('Tournoi sports co : nombre d’équipes choisi et joueurs déplacés d’une équipe à l’autre', () => {
  const eleves = Array.from({ length: 14 }, (_, i) => ({ id: `e${i}`, nom: `E${i}` }));
  const groupes = formerEquipes(eleves, 4, sansHasard, 3);
  egal(groupes.length, 3);
  egal(groupes.map((g) => g.length).sort(), [4, 5, 5]);
  const t = creerTournoi({ apsa: 'Handball', formule: 'championnat', mode: 'equipes', lieux: 1, participants: groupes.map((g, i) => ({ nom: `Équipe ${i + 1}`, joueurs: g })) }, 1000, sansHasard);
  const [a, b] = t.participants;
  const [avantA, avantB] = [a.membres.length, b.membres.length];
  const deplace = a.joueurs[0].id;
  vrai(deplacerJoueur(t, a.id, 0, b.id), 'déplacement refusé');
  egal([a.membres.length, b.membres.length], [avantA - 1, avantB + 1]);
  vrai(b.membres.includes(deplace) && !a.membres.includes(deplace), 'joueur non arrivé');
});

test('QR codes : découpage, ordre quelconque et assemblage', () => {
  const texte = 'z'.padEnd(1500, 'abc');
  const morceaux = decouper(texte, 'id1', 600);
  egal(morceaux.length, 3);
  const reception = nouvelleReception();
  let envoi;
  [2, 0, 2, 1].forEach((i) => {
    envoi = recevoirMorceau(reception, morceaux[i]);
  });
  vrai(envoiComplet(envoi), 'envoi incomplet');
  egal(assembler(envoi), texte);
  egal(lireMorceau('autre chose'), null);
  egal(lireMorceau('EPS+|x|3|2|abc'), null);
});

test('Une ancienne sauvegarde reçoit bien les défauts vides', () => {
  const ancienne = etatInitial();
  delete ancienne.reglages.defauts;
  egal(lireSauvegarde(JSON.parse(JSON.stringify(ancienne))).reglages.defauts, { criteres: {}, fiche: {}, projets: {} });
});

test('Bonus de contrat : seulement si activé', () => {
  egal(bonusContrat(3, { contratBonus: false, contratValeur: 2 }), 0);
  egal(bonusContrat(3, { contratBonus: true, contratValeur: 2 }), 6);
  egal(bonusContrat(3, { contratBonus: true, contratValeur: 0.5 }), 1.5);
});

test('La fusion ajoute les matchs reçus sans toucher aux données locales', () => {
  const autre = etatSuivi();
  const recu = match('Badminton', [[0, 'gag']], { id: 'm-autre', termine: true, termineLe: 5 });
  autre.matchs = [recu, match('Rugby', [], { id: 'vide' })];
  const local = etatInitial();
  local.apsa = 'Rugby';
  local.eleves = [{ id: 'e2', nom: 'Tom D.', classe: '5A' }];
  local.equipes = [{ id: 'A', nom: 'Équipe locale', classe: '', membres: [] }];
  local.reglages.contratValeur = 4;
  const bilan = fusionnerResultats(local, paquetResultats(autre));
  egal(bilan, { ajoutes: 1, misAJour: 0, dejaPresents: 0 });
  egal(local.matchs.map((m) => m.id), ['m-autre']);
  egal(local.equipes.find((t) => t.id === 'A').nom, 'Équipe locale');
  egal(local.equipes.find((t) => t.id === 'B').archivee, true);
  egal(local.apsa, 'Rugby');
  egal(local.reglages.contratValeur, 4);
});

test('La fusion ne crée pas de doublon et garde la version la plus avancée', () => {
  const local = etatInitial();
  const paquet = (evenements) => ({ matchs: [match('Handball', evenements, { id: 'm1' })] });
  fusionnerResultats(local, paquet([[0, 'but']]));
  egal(fusionnerResultats(local, paquet([[0, 'but']])), { ajoutes: 0, misAJour: 0, dejaPresents: 1 });
  egal(fusionnerResultats(local, paquet([[0, 'but'], [1, 'but']])), { ajoutes: 0, misAJour: 1, dejaPresents: 0 });
  egal(fusionnerResultats(local, paquet([[0, 'but']])), { ajoutes: 0, misAJour: 0, dejaPresents: 1 });
  egal(local.matchs.length, 1);
  egal(local.matchs[0].evenements.length, 2);
});

test('La fusion arrête un chrono resté lancé', () => {
  const local = etatInitial();
  fusionnerResultats(local, { exporteLe: 10000, matchs: [match('Handball', [[0, 'but']], { departChrono: 4000, duree: 10 })] });
  egal([local.matchs[0].departChrono, local.matchs[0].duree], [0, 16]);
});

test('Après fusion, la progression compte les matchs des deux tablettes', () => {
  const local = etatSuivi();
  local.matchs = [match('Badminton', [[0, 'gag']], { id: 'm1' })];
  const autre = etatSuivi();
  autre.matchs = [Object.assign(match('Handball', [[1, 'but']], { id: 'm2' }), { a: 'B', b: 'C' })];
  fusionnerResultats(local, paquetResultats(autre));
  egal(suiviEleve(local, 'e1').rencontres, 2);
  egal(suiviEleve(local, 'e1').sports.map((s) => s.apsa).sort(), ['Badminton', 'Handball']);
});

async function testsAsynchrones() {
  const etatChiffre = etatSuivi();
  etatChiffre.matchs = [match('Badminton', [[0, 'gag']], { id: 'm1' })];
  const texte = await creerFichierResultats(etatChiffre, 'un-long-mot-de-passe');
  const champs = Object.keys(JSON.parse(texte)).sort().join();
  const clair = champs === 'donnees,iterations,iv,sel' && !/Léa|classe|nom|equipes|matchs/.test(texte.replace(/"donnees":"[^"]*"/, ''));
  resultats.push([clair && !texte.includes('Léa'), 'Fichier de résultats : seuls des champs chiffrés sont lisibles']);
  const relu = await lireFichierResultats(texte, 'un-long-mot-de-passe');
  resultats.push([relu.matchs.length === 1, 'Fichier de résultats : relu avec le bon mot de passe']);
  let refus = false;
  try {
    await lireFichierResultats(texte, 'mauvais-mot-de-passe');
  } catch {
    refus = true;
  }
  resultats.push([refus, 'Fichier de résultats : un mauvais mot de passe est refusé']);
  /* Une tablette pleine (≈ 40 matchs, plus de 300 Ko) : le fichier se crée et se relit. */
  try {
    const plein = etatSuivi();
    plein.matchs = Array.from({ length: 40 }, (_, i) =>
      match('Handball', Array.from({ length: 200 }, (__, k) => [k % 2, 'but', k]), { id: `gros${i}` }),
    );
    const gros = await creerFichierResultats(plein, 'un-long-mot-de-passe');
    vrai(gros.length > 300000, `fichier trop petit pour le test (${gros.length})`);
    egal((await lireFichierResultats(gros, 'un-long-mot-de-passe')).matchs.length, 40);
    resultats.push([true, 'Fichier de résultats : une tablette pleine (plus de 300 Ko) est envoyée et relue']);
  } catch (erreur) {
    resultats.push([false, `Fichier de résultats volumineux : ${erreur.message}`]);
  }
  const v3 = await lireFichierResultats(JSON.stringify(SAUVEGARDE_V3), '');
  resultats.push([v3.matchs.length === 2, 'Fichier de résultats : une sauvegarde V3 est acceptée']);

  const eleves = [{ id: 'e1', nom: 'Léa M.', classe: '5A' }];
  const paquet = await chiffrer(JSON.stringify(eleves), 'un-long-mot-de-passe');
  try {
    egal(await lireElevesProteges(paquet, 'un-long-mot-de-passe'), eleves);
    vrai(!JSON.stringify(paquet).includes('Léa'), 'prénom lisible dans le fichier');
    resultats.push([true, 'Liste protégée : relue avec le bon mot de passe, illisible sans lui']);
  } catch (erreur) {
    resultats.push([false, `Liste protégée : ${erreur.message}`]);
  }
  let refuse = false;
  try {
    await lireElevesProteges(paquet, 'mauvais-mot-de-passe');
  } catch {
    refuse = true;
  }
  resultats.push([refuse, 'Liste protégée : un mauvais mot de passe est refusé']);

  try {
    const envoi = { ...paquetResultats(etatChiffre), envoyePar: 'Léa M.' };
    const relu = await decoderPaquet(await encoderPaquet(envoi));
    egal(relu, JSON.parse(JSON.stringify(envoi)));
    resultats.push([true, 'QR codes : les résultats compressés sont relus à l’identique']);
  } catch (erreur) {
    resultats.push([false, `QR codes : ${erreur.message}`]);
  }
}

test('La configuration partagée ne peut pas contenir d\'élèves', () => {
  const etat = etatInitial();
  etat.eleves = [{ id: 'e', nom: 'Léa', classe: '5A' }];
  const { conseil, criteres, projets, fiche, codeEmpreinte } = etat.reglages;
  vrai(!JSON.stringify({ conseil, criteres, projets, fiche, codeEmpreinte }).includes('Léa'), 'élève présent');
});

test('L\'empreinte d\'un code est stable et ne contient pas le code', () => {
  egal(empreinte('code-exemple'), empreinte('code-exemple'));
  vrai(empreinte('code-exemple') !== empreinte('autre-exemple'), 'empreintes identiques');
  vrai(!empreinte('code-exemple').includes('code'), 'code lisible');
});

await testsAsynchrones();

const echecs = resultats.filter(([ok]) => !ok).length;
document.querySelector('#bilan').textContent = echecs ? `${echecs} test(s) en échec sur ${resultats.length}` : `${resultats.length} tests réussis`;
document.querySelector('#liste').innerHTML = resultats
  .map(([ok, nom]) => `<li class="${ok ? 'ok' : 'ko'}">${ok ? '✓' : '✗'} ${nom}</li>`)
  .join('');
