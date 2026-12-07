/*
 * Classeur Excel de toutes les données du serveur, pour les analyser chez soi.
 * On choisit les activités : sports (matchs et tournois), Demi-fond, Test VMA, PhotoFinish, Arts du cirque.
 * Couleurs : vert = réussi, vert foncé = très bien, orange = fragile ou proche, rouge = insuffisant ou raté,
 * or / argent / bronze = podium, gris = pas de donnée.
 */
import { feuillesStats } from './export.js';
import { aCouru, bilanCoureur } from '../../demifond/calculs.js';
import { ETAPES, EVALUATIONS, FAMILLES_CIRQUE } from '../../cirque/contenu.js';
import { meilleurNiveau } from '../../cirque/calculs.js';

export const DEMI_FOND = 'Demi-fond';
export const TEST_VMA = 'Test VMA';
export const PHOTOFINISH = 'PhotoFinish';
export const CIRQUE = 'Arts du cirque';

/* Activités présentes sur le serveur, avec le nombre de données de chacune. */
export function activitesDisponibles(etat) {
  const compte = {};
  const ajouter = (nom, n = 1) => {
    if (nom && n) compte[nom] = (compte[nom] || 0) + n;
  };
  (etat.matchs || []).filter((m) => m.evenements?.length).forEach((m) => ajouter(m.apsa));
  (etat.resTournois || []).forEach((r) => ajouter(r.apsa));
  ajouter(DEMI_FOND, (etat.courses || []).filter((c) => c.finLe && c.coureurs.some(aCouru)).length);
  ajouter(TEST_VMA, (etat.testsVma || []).length);
  ajouter(PHOTOFINISH, (etat.tempsPf || []).length);
  ajouter(CIRQUE, (etat.cirque?.troupes || []).length + Object.keys(etat.cirque?.carnets || {}).length);
  return Object.entries(compte)
    .map(([nom, nombre]) => ({ nom, nombre }))
    .sort((a, b) => a.nom.localeCompare(b.nom));
}

const T = (v, style) => ({ v, style });
const titre = (texte) => [T(texte, 'titre')];
const entete = (...cases) => cases.map((v) => T(v, 'entete'));
const section = (texte, largeur) => [T(texte, 'section'), ...Array(largeur - 1).fill(T('', 'section'))];
const vide = (texte = '—') => T(texte, 'neutre');
const date = (t) => (t ? new Date(t).toLocaleDateString('fr-FR') : '');
const un = (n) => (n == null || !Number.isFinite(n) ? '' : Math.round(n * 10) / 10);
const virgule = (n) => `${n > 0 ? '+' : ''}${String(n).replace('.', ',')}`;
const chrono = (s) => (s ? `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')} s` : '');
const podium = (rang) => (rang === 1 ? 'or' : rang === 2 ? 'argent' : rang === 3 ? 'bronze' : 'case');
const parNom = (a, b) => (a.classe || '').localeCompare(b.classe || '') || (a.nom || '').localeCompare(b.nom || '');
const STYLE_EVAL = { 1: 'faible', 2: 'moyen', 3: 'bon', 4: 'top' };
const evaluation = (n) => (n ? T(EVALUATIONS[n].replace(/^\S+\s/, ''), STYLE_EVAL[n]) : vide('Non évalué'));
const niveau = (n) => (n ? T(`Niveau ${n}`, ['', 'moyen', 'bon', 'top'][n]) : vide());
const reussite = (faits, total) => (total ? T(`${faits} / ${total}`, faits / total >= 2 / 3 ? 'bon' : faits / total >= 1 / 3 ? 'moyen' : 'faible') : vide());

/* ---------- Feuilles par activité ---------- */
function lignesDemifond(etat) {
  const classeDe = (c) => c.classe || etat.eleves.find((e) => e.id === c.eleveId)?.classe || '';
  return (etat.courses || [])
    .filter((c) => c.finLe)
    .sort((a, b) => a.finLe - b.finLe)
    .flatMap((course) =>
      course.coureurs.filter(aCouru).map((c) => ({ course, c, classe: classeDe(c), b: bilanCoureur(course, c) })),
    );
}

function feuilleDemifond(etat, sous) {
  const lignes = [
    titre('EPS + · Demi-fond'),
    [T(sous, 'sous')],
    [],
    entete('Date', 'Classe', 'Élève', 'Course', 'VMA', '% VMA visé', 'Zone', 'Vitesse visée', 'Vitesse moyenne', 'Écart (km/h)', 'Projet', 'Régularité (%)', 'Vitesse max', 'Distance (m)', 'Temps'),
  ];
  lignesDemifond(etat).forEach(({ course, c, classe, b }) => {
    const tolerance = course.tolerance ?? 0.5;
    const projet = b.ecart == null
      ? vide()
      : b.atteint
        ? T('Atteint', 'bon')
        : T(b.ecart > 0 ? 'Trop rapide' : 'Trop lent', Math.abs(b.ecart) <= 2 * tolerance ? 'moyen' : 'faible');
    const regul = b.regularite == null ? vide() : T(b.regularite, b.regularite >= 90 ? 'bon' : b.regularite >= 75 ? 'moyen' : 'faible');
    lignes.push([
      date(course.finLe),
      classe,
      c.nom,
      course.type === 'distance' ? `${course.distance} m` : chrono(course.duree),
      un(c.vma),
      c.pct ?? '',
      c.zone || '',
      un(c.cible),
      un(b.moyenne),
      un(b.ecart),
      projet,
      regul,
      un(b.vitesseMax),
      Math.round(b.distance || 0),
      chrono(b.temps),
    ]);
  });
  return { nom: 'Demi-fond', largeurs: [11, 9, 18, 13, 7, 11, 12, 13, 15, 12, 13, 14, 12, 13, 13], lignes, figer: 4, filtre: 3, onglet: '16A34A' };
}

function feuilleVma(etat, sous) {
  const tests = [...(etat.testsVma || [])]
    .map((t) => ({ ...t, nom: t.nom || etat.eleves.find((e) => e.id === t.eleveId)?.nom || '?', classe: t.classe || etat.eleves.find((e) => e.id === t.eleveId)?.classe || '' }))
    .sort((a, b) => parNom(a, b) || (a.date || 0) - (b.date || 0));
  const lignes = [titre('EPS + · Tests VMA'), [T(sous, 'sous')], [], entete('Classe', 'Élève', 'Date', 'Test', 'Distance (m)', 'VMA (km/h)', 'Évolution')];
  tests.forEach((t, i) => {
    const avant = i && tests[i - 1].nom === t.nom && tests[i - 1].classe === t.classe ? tests[i - 1] : null;
    const diff = avant && avant.vma != null && t.vma != null ? Math.round((t.vma - avant.vma) * 10) / 10 : null;
    const evolution = diff == null ? vide('1er test') : T(virgule(diff), diff > 0 ? 'bon' : diff < 0 ? 'faible' : 'neutre');
    lignes.push([t.classe, t.nom, date(t.date), t.type === 'demi-cooper' ? 'Demi-Cooper' : 'Test par paliers', t.distance ?? '', un(t.vma), evolution]);
  });
  return { nom: 'Tests VMA', largeurs: [9, 18, 11, 16, 13, 12, 12], lignes, figer: 4, filtre: 3, onglet: '0D9488' };
}

function feuillePhotofinish(etat, sous) {
  const temps = [...(etat.tempsPf || [])].sort((a, b) => (a.date || 0) - (b.date || 0) || (a.rang || 0) - (b.rang || 0));
  const lignes = [titre('EPS + · PhotoFinish'), [T(sous, 'sous')], [], entete('Date', 'Course', 'Classe', 'Élève', 'Temps (s)', 'Rang', 'Partants')];
  temps.forEach((t) =>
    lignes.push([date(t.date), t.libelle || 'Course', t.classe || '', t.nom, t.t == null ? '' : Math.round(t.t / 10) / 100, T(t.rang ?? '', podium(t.rang)), t.partants ?? '']),
  );
  return { nom: 'PhotoFinish', largeurs: [11, 20, 9, 18, 11, 8, 10], lignes, figer: 4, filtre: 3, onglet: '7C3AED' };
}

function feuilleTournois(etat, sports, sous) {
  const res = (etat.resTournois || []).filter((r) => sports.includes(r.apsa)).sort((a, b) => (a.date || 0) - (b.date || 0) || (a.rang || 99) - (b.rang || 99));
  const lignes = [titre('EPS + · Tournois'), [T(sous, 'sous')], [], entete('Date', 'APSA', 'Tournoi', 'Classe', 'Élève', 'Équipe', 'Rang', 'Participants', 'V', 'N', 'D', 'Points pour', 'Points contre')];
  res.forEach((r) =>
    lignes.push([date(r.date), r.apsa, r.libelle || '', r.classe || '', r.nom, r.equipe || '', r.rang ? T(r.rang, podium(r.rang)) : vide('en cours'), r.participants ?? '', r.v, r.n, r.d, r.pour, r.contre]),
  );
  return { nom: 'Tournois', largeurs: [11, 14, 20, 9, 18, 14, 9, 12, 5, 5, 5, 12, 13], lignes, figer: 4, filtre: 3, onglet: 'CA8A04' };
}

function feuillesCirque(etat, sous) {
  const cirque = etat.cirque || { troupes: [], carnets: {} };
  const troupes = [...cirque.troupes].sort(parNom);
  const spectacle = [titre('EPS + · Arts du cirque : les spectacles'), [T(sous, 'sous')], []];
  troupes.forEach((t) => {
    const nomMembre = (id) => t.membres.find((m) => m.id === id)?.nom || '?';
    spectacle.push(section(`${t.classe || 'Sans classe'} · ${t.nom}${t.titre ? ` · « ${t.titre} »` : ''} · ${t.membres.length} artiste${t.membres.length > 1 ? 's' : ''}`, 7));
    spectacle.push(entete('Étape', 'Chorégraphe(s)', 'Émotions', 'Espace', 'Temps', 'Évaluation', 'Conseil'));
    t.etapes.forEach((e, i) =>
      spectacle.push([
        ETAPES[i]?.titre || `Étape ${i + 1}`,
        e.choregraphes.map(nomMembre).join(', ') || vide(),
        T(e.emotions.join(', '), 'long'),
        T(e.espace.join(', '), 'long'),
        T(e.temps.join(', '), 'long'),
        evaluation(e.evaluation),
        T(e.conseil || '', 'long'),
      ]),
    );
    spectacle.push([]);
  });

  /* Un carnet par artiste : membres des troupes, et carnets d'élèves sans troupe. */
  const artistes = new Map();
  troupes.forEach((t) => t.membres.forEach((m) => artistes.set(m.id, { id: m.id, nom: m.nom, classe: t.classe, troupe: t.nom })));
  Object.keys(cirque.carnets || {}).forEach((id) => {
    if (!artistes.has(id)) {
      const e = etat.eleves.find((x) => x.id === id);
      artistes.set(id, { id, nom: e?.nom || '?', classe: e?.classe || '', troupe: '' });
    }
  });
  const carnets = [titre('EPS + · Arts du cirque : les artistes'), [T(sous, 'sous')], [], entete('Classe', 'Élève', 'Troupe', ...FAMILLES_CIRQUE.map((f) => f.nom), 'Évaluation', 'Conseil')];
  [...artistes.values()].sort(parNom).forEach((a) => {
    const c = cirque.carnets?.[a.id];
    carnets.push([a.classe, a.nom, a.troupe, ...FAMILLES_CIRQUE.map((f) => niveau(meilleurNiveau(c, f.id))), evaluation(c?.evaluation), T(c?.conseil || '', 'long')]);
  });
  return [
    { nom: 'Cirque - spectacles', largeurs: [24, 22, 26, 22, 22, 14, 40], lignes: spectacle, figer: 2, onglet: 'DB2777' },
    { nom: 'Cirque - artistes', largeurs: [9, 18, 20, 15, 13, 13, 14, 40], lignes: carnets, figer: 4, filtre: 3, onglet: 'DB2777' },
  ];
}

/* ---------- Synthèse par élève ---------- */
function feuilleEleves(etat, choix, sports, sous) {
  const colonnes = [];
  const parEleve = new Map();
  const fiche = (id, nom, classe) => {
    const cle = id || `${classe}|${nom}`;
    if (!parEleve.has(cle)) parEleve.set(cle, { nom, classe, valeurs: {} });
    const f = parEleve.get(cle);
    if (!f.classe && classe) f.classe = classe;
    return f.valeurs;
  };
  const eleve = (id) => etat.eleves.find((e) => e.id === id);

  if (sports.length && (etat.resTournois || []).some((r) => sports.includes(r.apsa))) {
    colonnes.push(['Tournois joués', 'tournois'], ['Meilleur rang', 'rang'], ['Rencontres V / N / D', 'vnd']);
    (etat.resTournois || []).filter((r) => sports.includes(r.apsa)).forEach((r) => {
      const v = fiche(r.eleveId, r.nom, r.classe);
      v.tournois = (v.tournois || 0) + 1;
      if (r.rang && (!v.rangN || r.rang < v.rangN)) v.rangN = r.rang;
      v.V = (v.V || 0) + r.v;
      v.N = (v.N || 0) + r.n;
      v.D = (v.D || 0) + r.d;
    });
    parEleve.forEach((f) => {
      if (f.valeurs.tournois) {
        f.valeurs.rang = f.valeurs.rangN ? T(f.valeurs.rangN, podium(f.valeurs.rangN)) : vide();
        f.valeurs.vnd = `${f.valeurs.V} / ${f.valeurs.N} / ${f.valeurs.D}`;
      }
    });
  }
  if (choix.includes(DEMI_FOND)) {
    colonnes.push(['Courses', 'courses'], ['Projets atteints', 'atteints'], ['Régularité moyenne (%)', 'regul']);
    lignesDemifond(etat).forEach(({ c, classe, b }) => {
      const v = fiche(c.eleveId, c.nom, classe);
      v.courses = (v.courses || 0) + 1;
      v.ok = (v.ok || 0) + (b.atteint ? 1 : 0);
      if (b.regularite != null) (v.regs = v.regs || []).push(b.regularite);
    });
    parEleve.forEach(({ valeurs: v }) => {
      if (!v.courses) return;
      v.atteints = reussite(v.ok, v.courses);
      const r = v.regs ? Math.round(v.regs.reduce((s, x) => s + x, 0) / v.regs.length) : null;
      v.regul = r == null ? vide() : T(r, r >= 90 ? 'bon' : r >= 75 ? 'moyen' : 'faible');
    });
  }
  if (choix.includes(TEST_VMA)) {
    colonnes.push(['Dernière VMA', 'vma'], ['Évolution VMA', 'evol']);
    [...(etat.testsVma || [])].sort((a, b) => (a.date || 0) - (b.date || 0)).forEach((t) => {
      const v = fiche(t.eleveId, t.nom || eleve(t.eleveId)?.nom || '?', t.classe || eleve(t.eleveId)?.classe);
      if (v.premiere == null) v.premiere = t.vma;
      v.vma = un(t.vma);
    });
    parEleve.forEach(({ valeurs: v }) => {
      if (v.premiere == null) return;
      const d = Math.round((v.vma - v.premiere) * 10) / 10;
      v.evol = d ? T(virgule(d), d > 0 ? 'bon' : 'faible') : vide('=');
    });
  }
  if (choix.includes(PHOTOFINISH)) {
    colonnes.push(['Meilleur temps (s)', 'temps'], ['Meilleur rang PF', 'rangPf']);
    (etat.tempsPf || []).forEach((t) => {
      const v = fiche(t.eleveId, t.nom, t.classe);
      if (t.t != null && (v.temps == null || t.t / 1000 < v.temps)) v.temps = Math.round(t.t / 10) / 100;
      if (t.rang && (!v.rangPfN || t.rang < v.rangPfN)) v.rangPfN = t.rang;
    });
    parEleve.forEach(({ valeurs: v }) => {
      if (v.rangPfN) v.rangPf = T(v.rangPfN, podium(v.rangPfN));
    });
  }
  if (choix.includes(CIRQUE)) {
    colonnes.push(['Troupe', 'troupe'], ['Évaluation artiste', 'evalCirque']);
    (etat.cirque?.troupes || []).forEach((t) =>
      t.membres.filter((m) => m.eleveId).forEach((m) => {
        fiche(m.eleveId, m.nom, t.classe).troupe = t.nom;
      }),
    );
    Object.entries(etat.cirque?.carnets || {}).forEach(([id, c]) => {
      const e = eleve(id);
      if (e) fiche(id, e.nom, e.classe).evalCirque = evaluation(c.evaluation);
    });
  }

  const lignes = [
    titre('EPS + · Synthèse par élève'),
    [T(`${sous} · une ligne par élève, toutes activités choisies réunies`, 'sous')],
    [],
    entete('Classe', 'Élève', ...colonnes.map(([t]) => t)),
  ];
  [...parEleve.values()]
    .sort(parNom)
    .forEach((f) => lignes.push([f.classe || '', f.nom, ...colonnes.map(([, cle]) => (f.valeurs[cle] == null || f.valeurs[cle] === '' ? vide() : f.valeurs[cle]))]));
  return { nom: 'Élèves', largeurs: [9, 18, ...colonnes.map(([t]) => Math.max(12, t.length + 3))], lignes, figer: 4, filtre: 3, onglet: '1E3A8A' };
}

/* ---------- Le classeur ---------- */
export function feuillesCompletes(etat, choix, maintenant = Date.now()) {
  const speciales = [DEMI_FOND, TEST_VMA, PHOTOFINISH, CIRQUE];
  const sports = choix.filter((x) => !speciales.includes(x));
  const quand = new Date(maintenant).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' });
  const sous = `Exporté du serveur le ${quand}`;
  const feuilles = [feuilleEleves(etat, choix, sports, sous)];
  if (sports.length && (etat.matchs || []).some((m) => m.evenements?.length && sports.includes(m.apsa))) feuilles.push(...feuillesStats(etat, sports, maintenant));
  if (sports.length && (etat.resTournois || []).some((r) => sports.includes(r.apsa))) feuilles.push(feuilleTournois(etat, sports, sous));
  if (choix.includes(DEMI_FOND)) feuilles.push(feuilleDemifond(etat, sous));
  if (choix.includes(TEST_VMA)) feuilles.push(feuilleVma(etat, sous));
  if (choix.includes(PHOTOFINISH)) feuilles.push(feuillePhotofinish(etat, sous));
  if (choix.includes(CIRQUE)) feuilles.push(...feuillesCirque(etat, sous));

  const sommaire = [
    titre('EPS + · Données du serveur'),
    [T(sous, 'sous')],
    [T(`Activités : ${choix.join(', ') || 'aucune'}`, 'sous')],
    [],
    entete('Feuille', 'Lignes de données'),
    ...feuilles.map((f) => [f.nom, Math.max(0, f.lignes.filter((l) => l.length && !l[0]?.style).length)]),
    [],
    section('Légende des couleurs', 2),
    [T('Réussi, projet atteint, vainqueur', 'bon'), T('vert', 'bon')],
    [T('Très bien, niveau 3', 'top'), T('vert foncé', 'top')],
    [T('Fragile, proche du but, match nul', 'moyen'), T('orange', 'moyen')],
    [T('Insuffisant, raté, défaite', 'faible'), T('rouge', 'faible')],
    [T('1er', 'or'), T('2e', 'argent')],
    [T('3e', 'bronze'), ''],
    [T('Pas de donnée, non évalué', 'neutre'), ''],
    [],
    [T('Chaque tableau a des filtres dans sa ligne d’en-tête (flèches) : trier, ne garder qu’une classe…', 'sous')],
    [T('Élèves en prénom + initiale. Fichier personnel : ne pas le diffuser.', 'sous')],
  ];
  return [{ nom: 'Sommaire', largeurs: [44, 20], lignes: sommaire, onglet: '1E3A8A' }, ...feuilles];
}
