import { esc } from '../../noyau/outils.js';
import { grille, TERRAINS } from '../contenu/terrains.js';
import { decoupageDu, nomCote } from '../reglages.js';

/* Terrain horizontal : le côté A à gauche, le côté B à droite, le filet au milieu.
   Le dessin d'origine (100 × 160, vertical) est tourné d'un quart de tour.
   cellule(z, d) fournit le HTML de chaque zone, d étant le découpage du match. */
export function terrain(match, cellule) {
  const { svg, cadre } = TERRAINS[match.apsa];
  const d = decoupageDu(match);
  const { profondeur, travers } = grille(d);
  const [x, y, l, h] = cadre;
  const fr = (liste) => liste.map((t) => `${t}fr`).join(' ');
  const position = `left:${y / 1.6}%;top:${100 - x - l}%;width:${h / 1.6}%;height:${l}%;grid-template-columns:${fr([...profondeur, ...profondeur])};grid-template-rows:${fr(travers)}`;
  /* La grille se remplit colonne par colonne (du fond de A au fond de B), de haut en bas. */
  const zones = [];
  for (let rangee = 0; rangee < 2 * profondeur.length; rangee += 1) {
    for (let colonne = travers.length - 1; colonne >= 0; colonne -= 1) {
      zones.push(cellule(rangee * travers.length + colonne, d));
    }
  }
  const noms = match.a
    ? `<div class="terrain-nom gauche">${esc(nomCote(match, 0))}</div><div class="terrain-nom droite">${esc(nomCote(match, 1))}</div>`
    : '';
  return `<div class="terrain">
    <svg viewBox="0 0 160 100" aria-hidden="true"><g transform="translate(0,100) rotate(-90)">${svg}</g></svg>
    ${noms}
    <div class="terrain-zones" style="${position}">${zones.join('')}</div>
  </div>`;
}
