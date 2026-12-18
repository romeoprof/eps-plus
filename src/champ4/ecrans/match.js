import { etat, sauver } from '../../noyau/etat.js';
import { declarerActions, notifier, rafraichir } from '../../noyau/interface.js';
import { esc, formatChrono } from '../../noyau/outils.js';
import { observateur } from '../../noyau/espace.js';
import { APSA, NIVEAUX_PROJET } from '../contenu/apsa.js';
import { compte, coupPossible, libelleDe, score, tempsEcoule } from '../calculs/match.js';
import { contratDuMatch, membresDuCote } from '../calculs/progression.js';
import { projetPrecedent } from '../calculs/suivi.js';
import { nouveauMatch } from '../donnees/modele.js';
import { criteresDuMatch, decoupageDu, equipesActives, ficheApsa, matchCourant, nomCote, projetsApsa } from '../reglages.js';
import { estCible, NIVEAUX_ZONES, zonesParCote } from '../contenu/terrains.js';
import { terrain } from './terrain.js';

let zoneChoisie = null;
let panneauOuvert = false;
let matchDuPanneau = null;
let minuteurRetour;
let verrouEcran = null;

const COTES = [0, 1];
const idCote = (m, cote) => (cote ? m.b : m.a);

function garderEcranAllume() {
  try {
    if (navigator.wakeLock && !verrouEcran) {
      navigator.wakeLock
        .request('screen')
        .then((verrou) => {
          verrouEcran = verrou;
          verrou.addEventListener('release', () => {
            verrouEcran = null;
          });
        })
        .catch(() => {});
    }
  } catch {
    /* non disponible sur cet appareil */
  }
}

function retourAction(match, equipe, cle) {
  try {
    navigator.vibrate?.(35);
  } catch {
    /* non disponible (iPad) */
  }
  const bulle = document.querySelector('#retour-action');
  bulle.textContent = `✓ ${libelleDe(match, cle)} · ${nomCote(match, equipe)}`;
  bulle.classList.add('visible');
  clearTimeout(minuteurRetour);
  minuteurRetour = setTimeout(() => bulle.classList.remove('visible'), 1300);
}

/* Au premier événement, le contrat de chaque élève est enregistré dans le match. */
function figerContrats(m) {
  m.contrats = m.contrats || {};
  COTES.forEach((cote) =>
    membresDuCote(etat, m, cote).forEach((id) => {
      /* Un contrat supprimé entre-temps par l'enseignant n'est plus retenu. */
      const cle = contratDuMatch(etat, m, id);
      m.contrats[id] = criteresDuMatch(m).some((c) => c.cle === cle) ? cle : '';
    }),
  );
}

const clesContrat = (m, cote) => membresDuCote(etat, m, cote).map((id) => contratDuMatch(etat, m, id));

function arreterChrono(m) {
  if (m.departChrono) {
    m.duree += (Date.now() - m.departChrono) / 1000;
    m.departChrono = 0;
  }
}

declarerActions({
  'match-demarrer': () => {
    const a = document.querySelector('#match-a').value;
    const b = document.querySelector('#match-b').value;
    if (!a || a === b) return notifier('Choisis deux équipes différentes.');
    const m = nouveauMatch(etat.apsa, a, b);
    etat.matchs.push(m);
    etat.matchCourant = m.id;
    sauver();
    rafraichir();
  },
  'match-marquer': ({ equipe, cle }) => {
    const m = matchCourant();
    if (!m || m.termine) return;
    const critere = criteresDuMatch(m).find((c) => c.cle === cle);
    const d = decoupageDu(m);
    if (!coupPossible(zoneChoisie, Number(equipe), critere?.points ?? 0, zonesParCote(d))) {
      return notifier('Ce coup ne correspond pas à la zone touchée.');
    }
    if (!m.evenements.length) {
      figerContrats(m);
      m.observePar = observateur(); // enseignant, élève identifié, ou personne
      panneauOuvert = false; // le terrain reprend sa place dès le premier point
    }
    if (!m.criteres) m.criteres = criteresDuMatch(m).map((c) => ({ ...c }));
    if (!m.decoupage && APSA[m.apsa].terrain) m.decoupage = d;
    const evenement = { equipe: Number(equipe), critere: cle, t: Math.round(tempsEcoule(m) * 10) / 10 };
    if (zoneChoisie != null) evenement.zone = zoneChoisie;
    /* Point gagnant dans une zone cible : il vaut la valeur choisie, gardée dans l'événement. */
    if (zoneChoisie != null && d.points && critere?.points > 0 && estCible(d, zoneChoisie)) evenement.pts = d.valeur;
    zoneChoisie = null;
    m.evenements.push(evenement);
    retourAction(m, evenement.equipe, cle);
    sauver();
    rafraichir();
  },
  'match-annuler': () => {
    const m = matchCourant();
    if (!m || m.termine) return;
    m.evenements.pop();
    sauver();
    rafraichir();
  },
  'match-chrono': () => {
    const m = matchCourant();
    if (m.departChrono) arreterChrono(m);
    else m.departChrono = Date.now();
    sauver();
    rafraichir();
  },
  'match-fin': () => {
    const m = matchCourant();
    arreterChrono(m);
    m.termine = !m.termine;
    if (m.termine) m.termineLe = Date.now();
    sauver();
    rafraichir();
  },
  'match-fermer': () => {
    etat.matchCourant = null;
    sauver();
    rafraichir();
  },
  'match-contrat': ({ eleve }, champ) => {
    const m = matchCourant();
    etat.contrats[eleve] = { ...etat.contrats[eleve], [m.apsa]: champ.value };
    m.contrats = { ...m.contrats, [eleve]: champ.value };
    sauver();
    rafraichir();
  },
  'match-panneau': () => {
    panneauOuvert = !panneauOuvert;
    rafraichir();
  },
  'match-niveau': (_, champ) => {
    const m = matchCourant();
    m.decoupage = { ...decoupageDu(m), largeur: Number(champ.value) };
    sauver();
    rafraichir();
  },
  'match-zone': ({ zone }) => {
    const z = Number(zone);
    zoneChoisie = zoneChoisie === z ? null : z;
    rafraichir();
  },
  'match-observateur': ({ cote }, champ) => {
    const m = matchCourant();
    if (!m) return;
    const eleve = etat.eleves.find((e) => e.id === champ.value);
    m.observateurs = m.observateurs || [null, null];
    m.observateurs[Number(cote)] = eleve ? { id: eleve.id, nom: eleve.nom } : null;
    sauver();
  },
  'match-fiche': ({ cote, rang, niveau }) => {
    const m = matchCourant();
    m.fiche[cote][ficheApsa(m.apsa)[rang]] = Number(niveau);
    sauver();
    rafraichir();
  },
  'match-bilan-projet': ({ cote, rang, niveau }) => {
    const m = matchCourant();
    const projet = projetPrecedent(etat.matchs, m, idCote(m, Number(cote)))[rang];
    m.bilanProjet[cote][projet] = Number(niveau);
    sauver();
    rafraichir();
  },
  'match-projet': ({ cote, rang }, champ) => {
    const m = matchCourant();
    const projet = projetsApsa(m.apsa)[rang];
    m.projets[cote] = m.projets[cote].filter((p) => p !== projet);
    if (champ.checked) m.projets[cote].push(projet);
    sauver();
  },
  'match-conseil': ({ cote }, champ) => {
    matchCourant().conseils[cote] = champ.value;
    sauver();
  },
});

/* Le chrono s'actualise sans redessiner tout l'écran. */
setInterval(() => {
  const m = matchCourant();
  const affichage = document.querySelector('#chrono');
  if (m?.departChrono && affichage) affichage.textContent = formatChrono(tempsEcoule(m));
}, 500);

function vueMatchLibre() {
  const equipes = equipesActives();
  const options = (rangDefaut) =>
    equipes
      .map(
        (t, rang) => `<option value="${esc(t.id)}" ${rang === rangDefaut ? 'selected' : ''}>${esc(t.nom)}${t.classe ? ` (${esc(t.classe)})` : ''}</option>`,
      )
      .join('');
  if (equipes.length < 2) {
    return `<div class="carte centre"><h2 class="carte-titre">⏱️ Match libre</h2>
      <p class="aide">Il faut au moins deux équipes pour démarrer un match.</p>
      <button class="btn" data-action="onglet" data-onglet="equipes">Créer les équipes</button></div>`;
  }
  return `<div class="carte"><h2 class="carte-titre">⏱️ Match libre</h2>
    <label class="etiquette" for="match-a">Équipe A</label><select id="match-a">${options(0)}</select>
    <label class="etiquette" for="match-b">Équipe B</label><select id="match-b">${options(1)}</select>
    <button class="btn" data-action="match-demarrer">Démarrer l'observation</button></div>
    <p class="aide centre">Pour un match de poule, ouvre l'onglet Poules.</p>`;
}

function carteContrats(m) {
  const manieres = criteresDuMatch(m).filter((c) => c.points > 0);
  const lignes = COTES.flatMap((cote) => membresDuCote(etat, m, cote)).map((id) => {
    const eleve = etat.eleves.find((e) => e.id === id);
    const choix = contratDuMatch(etat, m, id);
    return `<div class="rangee ligne-contrat">
      <label class="etire" for="contrat-${esc(id)}"><b>${esc(eleve.nom)}</b></label>
      <select id="contrat-${esc(id)}" data-choix="match-contrat" data-eleve="${esc(id)}">
        <option value="">Aucun contrat</option>
        ${manieres.map((c) => `<option value="${esc(c.cle)}" ${c.cle === choix ? 'selected' : ''}>${esc(c.libelle)}</option>`).join('')}
      </select>
    </div>`;
  });
  const contenu = lignes.length
    ? lignes.join('')
    : `<p class="aide">Le contrat est disponible pour les joueurs créés depuis la liste d'élèves.</p>`;
  return `<div class="carte"><h2 class="carte-titre">⭐ Contrat <small>la manière de marquer que chaque élève veut valoriser</small></h2>${contenu}</div>`;
}

function colonneEquipe(m, cote) {
  const contrats = clesContrat(m, cote);
  const zone = APSA[m.apsa].terrain ? zoneChoisie : null;
  const boutons = criteresDuMatch(m)
    /* Le bouton d'un contrat créé par l'enseignant n'apparaît que du côté de l'élève qui l'a choisi. */
    .filter((c) => !c.contrat || contrats.includes(c.cle))
    .map((c) => {
      const couleur = c.points > 0 ? 'vert' : c.points < 0 ? 'rouge' : c.cle === 'perte' || c.cle === 'faute' ? 'orange' : '';
      const contrat = contrats.includes(c.cle);
      const inactif = m.termine || !coupPossible(zone, cote, c.points, zonesParCote(decoupageDu(m)));
      return `<button class="critere ${couleur} ${contrat ? 'contrat' : ''}" ${inactif ? 'disabled' : ''} data-action="match-marquer" data-equipe="${cote}" data-cle="${esc(c.cle)}">
        <span>${contrat ? '⭐ ' : ''}${esc(c.libelle)}</span><b>${compte(m, cote, c.cle)}</b></button>`;
    })
    .join('');
  /* Un grand cadre par équipe : son nom (et ses élèves) en tête, son score, et ses boutons dedans. */
  const nom = nomCote(m, cote);
  const eleves = membresDuCote(etat, m, cote)
    .map((id) => etat.eleves.find((e) => e.id === id)?.nom)
    .filter(Boolean);
  const membres = eleves.length && !(eleves.length === 1 && eleves[0] === nom) ? eleves.join(' · ') : '';
  return `<section class="colonne-equipe cote-${cote}" aria-label="${esc(nom)}">
      <header class="entete-equipe">
        <h3 class="nom-equipe">${esc(nom)}</h3>
        <span class="score-equipe" aria-label="Score">${score(m, cote)}</span>
        ${membres ? `<small>${esc(membres)}</small>` : ''}
      </header>
      ${choixObservateur(m, cote)}
      <div class="boutons-equipe">${boutons}</div>
    </section>`;
}

/* Un observateur par équipe (ou par joueur), choisi dans la liste sans avoir à s'identifier.
   On propose d'abord les élèves des classes du match. */
function choixObservateur(m, cote) {
  if (!etat.eleves.length) return '';
  const actuel = m.observateurs?.[cote]?.id || '';
  const joueurs = new Set([...membresDuCote(etat, m, 0), ...membresDuCote(etat, m, 1)]);
  const classesDuMatch = new Set([idCote(m, 0), idCote(m, 1)].map((id) => etat.equipes.find((t) => t.id === id)?.classe).filter(Boolean));
  const classes = [...new Set(etat.eleves.map((e) => e.classe))].sort((a, b) => (classesDuMatch.has(b) - classesDuMatch.has(a)) || a.localeCompare(b));
  const groupes = classes
    .map((classe) => {
      const eleves = etat.eleves.filter((e) => e.classe === classe).sort((a, b) => a.nom.localeCompare(b.nom));
      return `<optgroup label="${esc(classe)}">${eleves
        .map((e) => `<option value="${esc(e.id)}" ${e.id === actuel ? 'selected' : ''}>${esc(e.nom)}${joueurs.has(e.id) ? ' (joue)' : ''}</option>`)
        .join('')}</optgroup>`;
    })
    .join('');
  return `<label class="observateur-equipe">👁 Observateur
      <select data-choix="match-observateur" data-cote="${cote}" aria-label="Observateur de ${esc(nomCote(m, cote))}">
        <option value="">— choisir —</option>${groupes}
      </select></label>`;
}

function terrainZones(m) {
  const d = decoupageDu(m);
  const cellule = (z) => {
    const cible = d.points && estCible(d, z);
    const texte = zoneChoisie === z ? '●' : cible ? `${d.valeur} pts` : '';
    return `<button class="zone ${cible ? 'cible' : ''} ${zoneChoisie === z ? 'choisie' : ''}" data-action="match-zone" data-zone="${z}" aria-label="Zone ${z + 1}${cible ? `, cible à ${d.valeur} points` : ''}">${texte}</button>`;
  };
  const camp = zoneChoisie < zonesParCote(d) ? 0 : 1;
  const aide = zoneChoisie == null
    ? `Touche la zone (facultatif), puis le critère.${d.points ? ` Un point gagnant dans une zone cible vaut ${d.valeur} points.` : ''}`
    : `Zone côté ${esc(nomCote(m, camp))} : seul ${esc(nomCote(m, 1 - camp))} peut y marquer. Retouche la zone pour l'enlever.`;
  return `<div class="plateau-terrain">${terrain(m, cellule)}<p class="aide centre">${aide}</p>${choixNiveau(m, d)}</div>`;
}

/* Différenciation : chaque terrain peut changer la largeur des cibles, même en cours de match. */
function choixNiveau(m, d) {
  if (d.forme === 'carres' && d.nombre < 3) return '';
  const niveaux = NIVEAUX_ZONES.some((n) => n.largeur === d.largeur) ? NIVEAUX_ZONES : [...NIVEAUX_ZONES, { nom: 'Réglage de l\'enseignant', largeur: d.largeur }];
  return `<label class="niveau-zones">🎯 Cibles
    <select data-choix="match-niveau" aria-label="Largeur des zones cibles">${niveaux
      .map((n) => `<option value="${n.largeur}" ${n.largeur === d.largeur ? 'selected' : ''}>${esc(n.nom)} (${Math.round(n.largeur)} %)</option>`)
      .join('')}</select></label>`;
}

/* Badminton et tennis de table : le terrain au centre, chaque joueur de son côté. */
function vueRaquette(m) {
  /* Au début d'un match, le choix du contrat est ouvert pour que l'élève le voie. */
  if (matchDuPanneau !== m.id) {
    matchDuPanneau = m.id;
    panneauOuvert = !m.evenements.length;
  }
  const chrono = m.departChrono ? '⏸' : '▶';
  return `
    <div class="barre-raquette">
      <div class="br-score">
        <span class="br-nom cote-0">${esc(nomCote(m, 0))}</span>
        <b class="score-a">${score(m, 0)}</b><span class="score-tiret">–</span><b class="score-b">${score(m, 1)}</b>
        <span class="br-nom cote-1">${esc(nomCote(m, 1))}</span>
      </div>
      <div class="br-commandes">
        <button class="btn secondaire" data-action="match-chrono" aria-label="${m.departChrono ? 'Mettre le chrono en pause' : 'Lancer le chrono'}">${chrono} <span id="chrono">${formatChrono(tempsEcoule(m))}</span></button>
        <button class="btn secondaire" data-action="match-annuler" aria-label="Annuler le dernier" title="Annuler le dernier" ${m.evenements.length ? '' : 'disabled'}>↩</button>
        <button class="btn secondaire" aria-pressed="${panneauOuvert}" data-action="match-panneau">⭐ Contrat</button>
        <button class="btn contour-rouge" data-action="match-fin">Fin du match</button>
        <button class="btn secondaire" data-action="match-fermer" aria-label="Fermer le match" title="Fermer le match">✕</button>
      </div>
    </div>
    ${panneauOuvert ? `${carteContrats(m)}${carteProjetAObserver(m)}` : ''}
    <div class="plateau-raquette">
      ${colonneEquipe(m, 0)}
      ${terrainZones(m)}
      ${colonneEquipe(m, 1)}
    </div>
    ${carteJournal(m)}`;
}

function carteProjetAObserver(m) {
  const lignes = COTES.map((cote) => {
    const projet = projetPrecedent(etat.matchs, m, idCote(m, cote));
    return projet.length ? `<p><b>${esc(nomCote(m, cote))}</b> : ${projet.map(esc).join(' · ')}</p>` : '';
  }).join('');
  return lignes ? `<div class="carte"><h2 class="carte-titre">🎯 Projet de jeu à observer</h2>${lignes}</div>` : '';
}

function carteBilanProjet(m) {
  const lignes = COTES.map((cote) => {
    const projet = projetPrecedent(etat.matchs, m, idCote(m, cote));
    if (!projet.length) return '';
    return `<p><b>${esc(nomCote(m, cote))}</b></p>${projet
      .map(
        (p, rang) => `<div class="rangee"><span class="etire">${esc(p)}</span>${NIVEAUX_PROJET.map(
          (libelle, niveau) => `<button class="btn ${m.bilanProjet[cote][p] === niveau ? '' : 'secondaire'}" data-action="match-bilan-projet" data-cote="${cote}" data-rang="${rang}" data-niveau="${niveau}">${libelle}</button>`,
        ).join('')}</div>`,
      )
      .join('')}`;
  }).join('');
  return lignes ? `<div class="carte"><h2 class="carte-titre">Le projet de jeu précédent a-t-il été mis en œuvre ?</h2>${lignes}</div>` : '';
}

function carteFiche(m) {
  if (!ficheApsa(m.apsa).length) return '';
  const lignes = COTES.map(
    (cote) => `<p><b>${esc(nomCote(m, cote))}</b></p>${ficheApsa(m.apsa)
      .map(
        (x, rang) => `<div class="rangee"><span class="etire">${esc(x)}</span>${[1, 2, 3, 4]
          .map(
            (n) => `<button class="btn rond ${m.fiche[cote][x] === n ? '' : 'secondaire'}" data-action="match-fiche" data-cote="${cote}" data-rang="${rang}" data-niveau="${n}">${n}</button>`,
          )
          .join('')}</div>`,
      )
      .join('')}`,
  ).join('');
  return `<div class="carte"><h2 class="carte-titre">📋 Fiche d'observation <small>1 rarement · 2 parfois · 3 souvent · 4 toujours</small></h2>${lignes}</div>`;
}

function carteProjets(m) {
  const lignes = COTES.map(
    (cote) => `<p><b>${esc(nomCote(m, cote))}</b></p>
      <div class="pastilles">${projetsApsa(m.apsa)
        .map(
          (x, rang) => `<label class="pastille"><input type="checkbox" ${m.projets[cote].includes(x) ? 'checked' : ''} data-choix="match-projet" data-cote="${cote}" data-rang="${rang}">${esc(x)}</label>`,
        )
        .join('')}</div>
      <textarea rows="2" placeholder="Autre conseil (facultatif)" data-saisie="match-conseil" data-cote="${cote}">${esc(m.conseils[cote])}</textarea>`,
  ).join('');
  return `<div class="carte"><h2 class="carte-titre">🎯 Projet de jeu pour la prochaine rencontre <small>choisis 1 ou 2 projets</small></h2>${lignes}</div>`;
}

function carteJournal(m) {
  if (!m.evenements.length) return '';
  const lignes = m.evenements
    .slice(-5)
    .reverse()
    .map((e) => `<li>${esc(nomCote(m, e.equipe))} : ${esc(libelleDe(m, e.critere))}</li>`)
    .join('');
  return `<div class="carte"><h2 class="carte-titre">Journal du match</h2><ul class="journal">${lignes}</ul></div>`;
}

export function vueMatch() {
  const m = matchCourant();
  if (!m || m.apsa !== etat.apsa) return vueMatchLibre();
  garderEcranAllume();
  if (APSA[m.apsa].terrain && !m.termine) return vueRaquette(m);
  const apresMatch = m.termine
    ? carteBilanProjet(m) + (etat.reglages.ficheObservateurs !== false ? carteFiche(m) : '') + (etat.reglages.conseil ? carteProjets(m) : '')
    : carteProjetAObserver(m);
  return `
    <div class="carte tableau-score">
      <div class="score"><span class="score-a">${score(m, 0)}</span><span class="score-tiret">–</span><span class="score-b">${score(m, 1)}</span></div>
      <p class="chrono" id="chrono">${formatChrono(tempsEcoule(m))}</p>
      <div class="rangee centre-rangee">
        <button class="btn secondaire" data-action="match-chrono">${m.departChrono ? '⏸ Pause' : '▶ Chrono'}</button>
        <button class="btn secondaire" data-action="match-annuler" ${m.termine || !m.evenements.length ? 'disabled' : ''}>↩ Annuler le dernier</button>
        <button class="btn contour-rouge" data-action="match-fin">${m.termine ? 'Reprendre le match' : 'Fin du match'}</button>
        <button class="btn secondaire" data-action="match-fermer">Fermer</button>
      </div>
    </div>
    ${apresMatch}
    <div class="colonnes-equipes">${colonneEquipe(m, 0)}${colonneEquipe(m, 1)}</div>
    ${carteJournal(m)}`;
}
