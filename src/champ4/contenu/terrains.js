/* Dessins des terrains à zones (sports de raquette), sur une grille de 100 × 160. */
const LIGNES = '<g fill="none" stroke="#fff" stroke-width="1.1">';
const FILET = '<path d="M4 80H96" stroke="#111" stroke-width="2.4"/><path d="M4 80H96" stroke="#fff" stroke-width="1" stroke-dasharray="1.5 1.5"/>';

const dessin = (fond, couleur, [x, y, l, h], interieur) =>
  `<rect width="100" height="160" fill="${fond}"/><rect x="${x}" y="${y}" width="${l}" height="${h}" fill="${couleur}"/>${LIGNES}<rect x="${x}" y="${y}" width="${l}" height="${h}"/>${interieur}</g>`;

const TABLE = [12, 8, 76, 144];
const COURT = [18, 10, 64, 140];

export const TERRAINS = {
  'Tennis de table': {
    cadre: TABLE,
    svg: dessin('#d9e2e8', '#1b5fa6', TABLE, `<path d="M50 8V152"/>${FILET}`),
  },
  Badminton: {
    cadre: COURT,
    svg: dessin('#cfe3d8', '#2e8b6e', COURT, `<path d="M23 10V150M77 10V150M18 59H82M18 101H82M50 10V59M50 101V150M18 18H82M18 142H82"/>${FILET}`),
  },
};

/* Découpage du terrain en zones, réglé par l'enseignant pour chaque APSA puis gardé par chaque match.
   forme 'carres' : nombre × nombre cases par demi-terrain ; forme 'couloirs' : nombre bandes,
   sens 'cote' (gauche → droite) ou 'profondeur' (fond → filet).
   largeur : taille des zones du bord, en % du demi-terrain ; ce sont les zones cibles
   (couloirs extérieurs, ou les 4 coins en carrés). Les zones du milieu se partagent le reste. */
export const DECOUPAGE_DEFAUT = { forme: 'carres', nombre: 3, sens: 'cote', largeur: 33, points: false, valeur: 3 };
export const NIVEAUX_ZONES = [
  { nom: 'Niveau 1 · cibles très larges', largeur: 40 },
  { nom: 'Niveau 2 · cibles larges', largeur: 33 },
  { nom: 'Niveau 3 · cibles moyennes', largeur: 25 },
  { nom: 'Niveau 4 · cibles étroites', largeur: 18 },
  { nom: 'Niveau 5 · expert', largeur: 12 },
];
/* Découpage d'un match déjà commencé ; un ancien match sans découpage était en 3 × 3 cases égales, sans points de zone. */
export const decoupageNote = (match) => match.decoupage || { ...DECOUPAGE_DEFAUT, largeur: 100 / 3 };
/* Les zones du milieu gardent au moins 8 % chacune, pour rester faciles à toucher. */
export const largeurMax = (nombre) => (nombre < 3 ? 50 : (100 - 8 * (nombre - 2)) / 2);
const tailles = (n, largeur) => {
  if (n < 3) return Array(n).fill(100 / n);
  const l = Math.max(5, Math.min(largeur, largeurMax(n)));
  return [l, ...Array(n - 2).fill((100 - 2 * l) / (n - 2)), l];
};

/* Tailles des zones d'un demi-terrain : en profondeur (fond → filet) et en travers. */
export function grille(d) {
  const t = tailles(d.nombre, d.largeur);
  if (d.forme === 'carres') return { profondeur: t, travers: t };
  return d.sens === 'profondeur' ? { profondeur: t, travers: [100] } : { profondeur: [100], travers: t };
}
export const zonesParCote = (d) => {
  const g = grille(d);
  return g.profondeur.length * g.travers.length;
};

/* Zone z (côté A : 0 à k − 1, côté B : k à 2k − 1) → rang en profondeur depuis le fond, et rang en travers. */
function position(d, z) {
  const { profondeur, travers } = grille(d);
  const k = profondeur.length * travers.length;
  const r = Math.floor((z % k) / travers.length);
  return { r: z < k ? r : profondeur.length - 1 - r, c: z % travers.length, np: profondeur.length, nt: travers.length };
}

/* Zone du bord : couloir extérieur, ou coin pour les carrés. */
export function estCible(d, z) {
  const { r, c, np, nt } = position(d, z);
  return (r === 0 || r === np - 1) && (c === 0 || c === nt - 1);
}

const NOMS_PROFONDEUR = { 2: ['fond', 'filet'], 3: ['fond', 'milieu', 'filet'], 4: ['fond', 'mi-fond', 'mi-court', 'filet'], 5: ['fond', 'mi-fond', 'milieu', 'mi-court', 'filet'] };
const NOMS_TRAVERS = { 2: ['gauche', 'droite'], 3: ['gauche', 'centre', 'droite'], 4: ['gauche', 'centre gauche', 'centre droit', 'droite'], 5: ['gauche', 'centre gauche', 'centre', 'centre droit', 'droite'] };

/* Nom lisible d'une zone. */
export function nomZone(d, z) {
  const { r, c, np, nt } = position(d, z);
  const nom = [NOMS_PROFONDEUR[np]?.[r], NOMS_TRAVERS[nt]?.[c]].filter(Boolean).join(' ');
  return d.forme === 'couloirs' ? `couloir ${nom}` : nom;
}
