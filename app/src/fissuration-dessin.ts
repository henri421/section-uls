import type { Section, EtatsDeFissuration, EtatHomogeneise } from '../../src/index';
import { outlineOf, boundingBox, barRadius } from './draw';
import { niceTicks } from './plot';
import { formatNumber } from './format';
import { notationSvg } from 'aedificium-ui';

/**
 * Dessin de la fissuration de la section : PUR, sans DOM, sans mecanique.
 *
 * Trois panneaux a la meme echelle verticale, de gauche a droite :
 *  - la section, ses barres et les axes neutres de l'etat I et de l'etat II ;
 *  - les deformations (‰) des deux etats, avec leurs valeurs aux fibres
 *    extremes et a l'armature la plus tendue ;
 *  - les contraintes (MPa) des deux etats : beton aux fibres, acier a la barre.
 *
 * Il ne recalcule rien : toutes les valeurs viennent de `etatsDeFissuration`.
 * La compression est a DROITE de l'axe des diagrammes, la traction a gauche.
 * La face comprimee est celle ou la contrainte du beton est la plus forte ;
 * la section est dessinee dans son propre repere (z vers le bas).
 *
 * Les couleurs viennent des variables de la palette de la suite (jamais de
 * fond sombre) ; elles passent par `style` parce qu'une variable CSS ne
 * s'applique pas dans un attribut de presentation.
 */

const LARGEUR = 860;
const HAUT_TITRES = 22;
const Y0 = 58;
const HAUTEUR_MAX = 190;
const LARGEUR_MAX_SECTION = 150;
const DEMI_LARGEUR_DIAGRAMME = 78;
const COULEUR_I = 'var(--compression)';
const COULEUR_II = 'var(--traction)';

const fin = (v: number): number => (Number.isFinite(v) ? v : 0);
const px = (v: number): string => String(Math.round(fin(v) * 100) / 100);

function texte(x: number, y: number, contenu: string, ancre: 'start' | 'middle' | 'end', couleur?: string): string {
  const fill = couleur === undefined ? '' : ` style="fill:${couleur}"`;
  return `<text class="repere-texte" x="${px(x)}" y="${px(y)}" font-size="11" text-anchor="${ancre}"${fill}>${contenu}</text>`;
}

function trait(x1: number, y1: number, x2: number, y2: number, couleur: string, epaisseur: number, tirets?: string): string {
  const dash = tirets === undefined ? '' : `;stroke-dasharray:${tirets}`;
  return (
    `<line x1="${px(x1)}" y1="${px(y1)}" x2="${px(x2)}" y2="${px(y2)}" ` +
    `style="stroke:${couleur};stroke-width:${epaisseur}${dash}" />`
  );
}

/** Contrainte maximale en compression du beton d'un etat. */
export function sigmaCDe(e: EtatHomogeneise): number {
  return Math.max(e.sigmaHaut, e.sigmaBas);
}

function mpa(v: number): string {
  return `${formatNumber(v, 1)} MPa`;
}
function pourMille(v: number): string {
  return `${formatNumber(v, 2)} ‰`;
}

export function dessinerFissuration(section: Section, e: EtatsDeFissuration): string {
  const contour = outlineOf(section);
  const boite = boundingBox(contour);
  const largeurSection = boite.yMax - boite.yMin;
  const hauteurSection = boite.zMax - boite.zMin;
  const echelle = Math.min(HAUTEUR_MAX / hauteurSection, LARGEUR_MAX_SECTION / largeurSection);
  const zPx = (z: number): number => Y0 + (z - boite.zMin) * echelle;
  const yPx = (y: number, x0: number): number => x0 + (y - boite.yMin) * echelle;

  const haut = zPx(boite.zMin);
  const bas = zPx(boite.zMax);
  const hauteurTotale = bas + 72;

  // L'etat II n'est dessine que si la section fissure : sous M_cr il est
  // hypothetique, et le superposer a l'etat I brouillerait la figure.
  const etatII = e.fissure ? e.etatII : null;

  const hautComprime = e.etatI.sigmaHaut >= e.etatI.sigmaBas;
  const zAxe = (x: number | null): number | null =>
    x === null || !Number.isFinite(x) ? null : hautComprime ? boite.zMin + x : boite.zMax - x;
  const zNaI = zAxe(e.etatI.x);
  const zNaII = etatII === null ? null : zAxe(etatII.x);

  // Armature la plus tendue : la plus eloignee de la face comprimee.
  const barres = section.rebars;
  let barreTendue: (typeof barres)[number] | undefined;
  for (const b of barres) {
    if (barreTendue === undefined || (hautComprime ? b.z > barreTendue.z : b.z < barreTendue.z)) barreTendue = b;
  }
  const zS = barreTendue === undefined ? null : zPx(barreTendue.z);

  const morceaux: string[] = [];

  // --- Titres
  const x1 = 24; // section
  const xAxeEps = 385;
  const xAxeSig = 690;
  morceaux.push(
    texte(x1 + (largeurSection * echelle) / 2, HAUT_TITRES, 'Section', 'middle'),
    texte(xAxeEps, HAUT_TITRES, 'Déformations (‰)', 'middle'),
    texte(xAxeSig, HAUT_TITRES, 'Contraintes (MPa)', 'middle')
  );

  // --- Panneau 1 : section, barres, axes neutres
  const points = contour.map((p) => `${px(yPx(p.y, x1))},${px(zPx(p.z))}`).join(' ');
  morceaux.push(`<polygon points="${points}" class="contour" stroke-width="1.5" />`);
  for (const b of barres) {
    const r = Math.max(2.5, barRadius(b.area) * echelle);
    const milieu = boite.zMin + (boite.zMax - boite.zMin) / 2;
    const tendue = hautComprime ? b.z > milieu : b.z < milieu;
    const classe = tendue ? 'barre-tendue' : 'barre-comprimee';
    morceaux.push(`<circle cx="${px(yPx(b.y, x1))}" cy="${px(zPx(b.z))}" r="${px(r)}" class="${classe}" />`);
  }
  const xDroite = x1 + largeurSection * echelle;
  if (zNaI !== null) {
    morceaux.push(
      trait(x1 - 8, zPx(zNaI), xDroite + 8, zPx(zNaI), COULEUR_I, 1.6, '7 4'),
      texte(xDroite + 12, zPx(zNaI) + 4, 'I', 'start', COULEUR_I)
    );
  }
  if (zNaII !== null) {
    morceaux.push(
      trait(x1 - 8, zPx(zNaII), xDroite + 8, zPx(zNaII), COULEUR_II, 1.6, '2 3 8 3'),
      texte(xDroite + 12, zPx(zNaII) + 4, 'II', 'start', COULEUR_II)
    );
  }

  // --- Panneau 2 : deformations
  const epsValeurs = [e.etatI.epsHaut, e.etatI.epsBas, e.etatI.epsS];
  if (etatII !== null) epsValeurs.push(etatII.epsHaut, etatII.epsBas, etatII.epsS);
  const epsMax = Math.max(1e-9, ...epsValeurs.filter(Number.isFinite).map(Math.abs));
  const kEps = DEMI_LARGEUR_DIAGRAMME / epsMax;
  morceaux.push(trait(xAxeEps, haut - 6, xAxeEps, bas + 6, 'var(--neutre)', 1));
  // Quelques graduations de l'axe horizontal, lisibles sans compter.
  const grad = niceTicks(-epsMax, epsMax, 4).filter((t) => Math.abs(t) <= epsMax * 1.001);
  for (const t of grad) {
    morceaux.push(
      trait(xAxeEps + t * kEps, bas + 6, xAxeEps + t * kEps, bas + 10, 'var(--neutre)', 1),
      texte(xAxeEps + t * kEps, bas + 42, formatNumber(t, 2), 'middle')
    );
  }

  const diagrammeEps = (etat: EtatHomogeneise, couleur: string, tirets: string | undefined, decalage: number): string => {
    const xh = xAxeEps + fin(etat.epsHaut) * kEps;
    const xb = xAxeEps + fin(etat.epsBas) * kEps;
    let s =
      `<polygon points="${px(xAxeEps)},${px(haut)} ${px(xh)},${px(haut)} ${px(xb)},${px(bas)} ${px(xAxeEps)},${px(bas)}" ` +
      `style="fill:${couleur};fill-opacity:0.10;stroke:none" />` +
      trait(xh, haut, xb, bas, couleur, 1.8, tirets);
    const cote = (v: number): 'start' | 'end' => (v >= 0 ? 'start' : 'end');
    const dx = (v: number): number => (v >= 0 ? 5 : -5);
    s += texte(xh + dx(etat.epsHaut), haut - 4 - decalage, pourMille(etat.epsHaut), cote(etat.epsHaut), couleur);
    s += texte(xb + dx(etat.epsBas), bas + 13 + decalage, pourMille(etat.epsBas), cote(etat.epsBas), couleur);
    if (zS !== null) {
      const xs = xAxeEps + fin(etat.epsS) * -kEps;
      // epsS est un allongement : la traction se lit a gauche de l'axe.
      s +=
        `<circle cx="${px(xs)}" cy="${px(zS)}" r="3.5" style="fill:${couleur}" />` +
        texte(xs - 7, zS + 4 + decalage * 0.5, pourMille(-etat.epsS), 'end', couleur);
    }
    return s;
  };
  morceaux.push(diagrammeEps(e.etatI, COULEUR_I, undefined, 0));
  if (etatII !== null) morceaux.push(diagrammeEps(etatII, COULEUR_II, '7 4', 12));

  // --- Panneau 3 : contraintes
  const sigValeurs = [e.etatI.sigmaHaut, e.etatI.sigmaBas];
  if (etatII !== null) sigValeurs.push(etatII.sigmaHaut, etatII.sigmaBas);
  const sigMax = Math.max(1e-9, ...sigValeurs.filter(Number.isFinite).map(Math.abs));
  const kSig = DEMI_LARGEUR_DIAGRAMME / sigMax;
  morceaux.push(trait(xAxeSig, haut - 6, xAxeSig, bas + 6, 'var(--neutre)', 1));

  // Etat I : le beton tendu travaille, d'une fibre a l'autre.
  {
    const xh = xAxeSig + fin(e.etatI.sigmaHaut) * kSig;
    const xb = xAxeSig + fin(e.etatI.sigmaBas) * kSig;
    morceaux.push(
      `<polygon points="${px(xAxeSig)},${px(haut)} ${px(xh)},${px(haut)} ${px(xb)},${px(bas)} ${px(xAxeSig)},${px(bas)}" ` +
        `style="fill:${COULEUR_I};fill-opacity:0.10;stroke:none" />`,
      trait(xh, haut, xb, bas, COULEUR_I, 1.8)
    );
    const cote = (v: number): 'start' | 'end' => (v >= 0 ? 'start' : 'end');
    const dx = (v: number): number => (v >= 0 ? 5 : -5);
    morceaux.push(
      texte(xh + dx(e.etatI.sigmaHaut), haut - 4, mpa(e.etatI.sigmaHaut), cote(e.etatI.sigmaHaut), COULEUR_I),
      texte(xb + dx(e.etatI.sigmaBas), bas + 13, mpa(e.etatI.sigmaBas), cote(e.etatI.sigmaBas), COULEUR_I)
    );
  }
  // Etat II : beton tendu neglige, la contrainte s'annule a l'axe neutre.
  if (etatII !== null && zNaII !== null) {
    const faceZ = hautComprime ? haut : bas;
    const xf = xAxeSig + fin(sigmaCDe(etatII)) * kSig;
    morceaux.push(
      `<polygon points="${px(xAxeSig)},${px(faceZ)} ${px(xf)},${px(faceZ)} ${px(xAxeSig)},${px(zPx(zNaII))}" ` +
        `style="fill:${COULEUR_II};fill-opacity:0.10;stroke:none" />`,
      trait(xf, faceZ, xAxeSig, zPx(zNaII), COULEUR_II, 1.8, '7 4'),
      texte(xf + 5, hautComprime ? haut - 16 : bas + 25, mpa(sigmaCDe(etatII)), 'start', COULEUR_II)
    );
  }
  // Acier : une barre horizontale par etat, a gauche (traction).
  if (zS !== null) {
    const sigmaSMax = Math.max(1e-9, Math.abs(e.etatI.sigmaS), Math.abs(etatII?.sigmaS ?? 0));
    const kAcier = DEMI_LARGEUR_DIAGRAMME / sigmaSMax;
    const barreAcier = (etat: EtatHomogeneise, couleur: string, tirets: string | undefined, dy: number): string => {
      const xs = xAxeSig - Math.abs(fin(etat.sigmaS)) * kAcier;
      return (
        trait(xAxeSig, zS + dy, xs, zS + dy, couleur, 3, tirets) +
        texte(xs - 5, zS + dy + 4, `${notationSvg('σ_s')} = ${mpa(etat.sigmaS)}`, 'end', couleur)
      );
    };
    morceaux.push(barreAcier(e.etatI, COULEUR_I, undefined, -6));
    if (etatII !== null) morceaux.push(barreAcier(etatII, COULEUR_II, '7 4', 8));
  }

  // --- Legende
  const yLegende = hauteurTotale - 8;
  morceaux.push(
    trait(24, yLegende - 4, 54, yLegende - 4, COULEUR_I, 1.8),
    texte(60, yLegende, 'État I', 'start'),
    trait(130, yLegende - 4, 160, yLegende - 4, COULEUR_II, 1.8, '7 4'),
    texte(166, yLegende, 'État II', 'start')
  );

  return (
    `<svg viewBox="0 0 ${LARGEUR} ${px(hauteurTotale)}" preserveAspectRatio="xMidYMid meet" ` +
    `role="img" aria-label="Fissuration de la section : état I et état II">` +
    morceaux.join('') +
    '</svg>'
  );
}
