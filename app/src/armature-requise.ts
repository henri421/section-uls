/**
 * Armature tendue requise en flexion droite, sur le lit le plus tendu (T6 de
 * beton-ec2/PLAN-verificateurs-partages.md).
 *
 * Le calcul est celui de beton-ec2 (`armatureRequise`, dichotomie sur M_Rd(A)).
 * Ce module choisit le lit tendu, construit la section par fabrique, et met
 * en forme le resultat en `BlocService`. L'outil constate : l'aire rendue est
 * celle qui donne M_Rd = M_Ed, pas une prescription de ferraillage.
 *
 * Convention : z positif vers le bas. Pour M_y < 0, la section est tournee de
 * pi (rotateSection de beton-ec2) afin que la compression soit en
 * haut, comme l'exige verifyUniaxial. Le lit tendu est alors toujours celui
 * de plus grand z de la section de travail.
 */
import type { ResolvedModel } from '../../src/index';
import { armatureRequise, polygonArea, rotateSection } from '../../src/index';
import type { BlocService, LigneAffichee } from './service-view';
import { outlineOf } from './draw';
import { formatNumber } from './format';

/** Titre du bloc d'armature tendue requise. */
export const TITRE_ARMATURE_REQUISE = 'Armature tendue requise';

/** Tolerance pour regrouper les barres d'un meme lit (mm). */
const TOLERANCE_LIT = 1e-6;

/** Borne haute de la recherche, en fraction de l'aire de beton. */
const FRACTION_AMAX = 0.08;

export interface LitTendu {
  /** Distance du lit a la fibre comprimee (mm). */
  profondeur: number;
  nBarres: number;
  /** Aire du lit en place (mm²). */
  aireEnPlace: number;
}

export interface ArmatureRequiseSection {
  statut: 'sans-objet' | 'sans-acier' | 'simple' | 'hors-domaine';
  /** Non null pour sans-objet : pourquoi rien n'est calcule. */
  motif: string | null;
  /** Null pour sans-objet et sans-acier. */
  lit: LitTendu | null;
  /** Aire requise du lit (mm²) ; Infinity hors domaine ; 0 sinon sans calcul. */
  As: number;
  /** Moment resistant de la section retenue (kN.m). */
  M_Rd: number;
}

function ligne(libelle: string, valeur: string): LigneAffichee {
  return { libelle, valeur };
}

export function armatureRequiseSection(resolu: ResolvedModel): ArmatureRequiseSection {
  const { My, Mz, N } = resolu.action;

  if (Mz !== 0) {
    return {
      statut: 'sans-objet',
      motif: `Sollicitation ELU déviée (Mz = ${formatNumber(Mz, 1)} kN·m) : A_s,requis non calculé, seule la flexion droite est traitée.`,
      lit: null,
      As: 0,
      M_Rd: 0,
    };
  }
  if (resolu.section.rebars.length === 0) {
    return {
      statut: 'sans-objet',
      motif: 'Aucune armature dans la section : rien à calculer.',
      lit: null,
      As: 0,
      M_Rd: 0,
    };
  }
  if (My === 0) {
    return { statut: 'sans-acier', motif: null, lit: null, As: 0, M_Rd: 0 };
  }

  const travail = My < 0 ? rotateSection(resolu.section, Math.PI) : resolu.section;
  const zTendu = Math.max(...travail.rebars.map((r) => r.z));
  const estDuLit = (z: number): boolean => Math.abs(z - zTendu) < TOLERANCE_LIT;
  const lit = travail.rebars.filter((r) => estDuLit(r.z));
  const zComprimee = Math.min(...outlineOf(travail).map((p) => p.z));
  const aireBeton = polygonArea(outlineOf(resolu.section));
  // armatureRequise refuse une borne A_max nulle : une section sans beton ne se calcule pas.
  if (!(aireBeton > 0)) {
    return {
      statut: 'sans-objet',
      motif: 'Section sans béton : A_s,requis non calculé.',
      lit: null,
      As: 0,
      M_Rd: 0,
    };
  }

  const resultat = armatureRequise(
    (As) => ({
      ...travail,
      rebars: travail.rebars.map((r) => (estDuLit(r.z) ? { ...r, area: As / lit.length } : r)),
    }),
    Math.abs(My),
    resolu.norm,
    { Amax: FRACTION_AMAX * aireBeton, N }
  );

  if (resultat.statut === 'sans-acier') {
    return { statut: 'sans-acier', motif: null, lit: null, As: 0, M_Rd: resultat.M_Rd };
  }

  return {
    statut: resultat.statut === 'hors-domaine' ? 'hors-domaine' : 'simple',
    motif: null,
    lit: {
      profondeur: zTendu - zComprimee,
      nBarres: lit.length,
      aireEnPlace: lit.reduce((somme, r) => somme + r.area, 0),
    },
    As: resultat.As,
    M_Rd: resultat.M_Rd,
  };
}

/** Bloc de presentation : ni verdict ni taux, le calcul ne conclut pas. */
export function blocArmatureRequise(a: ArmatureRequiseSection): BlocService {
  if (a.statut === 'sans-objet') {
    return { titre: TITRE_ARMATURE_REQUISE, lignes: [], verdict: null, note: a.motif };
  }

  const lignes: LigneAffichee[] = [];
  if (a.lit !== null) {
    const barres = a.lit.nBarres === 1 ? '1 barre' : `${a.lit.nBarres} barres`;
    lignes.push(
      ligne(
        'Lit le plus tendu',
        `${barres}, ${formatNumber(a.lit.aireEnPlace, 1)} mm² en place, d = ${formatNumber(a.lit.profondeur, 0)} mm`
      )
    );
  }

  if (a.statut === 'sans-acier') {
    lignes.push(ligne('A_s,requis', '0 mm² (moment nul)'));
    return { titre: TITRE_ARMATURE_REQUISE, lignes, verdict: null, note: null };
  }

  if (a.statut === 'hors-domaine') {
    lignes.push(ligne('A_s,requis', 'hors domaine (au-delà de 0,08 A_c)'));
    return {
      titre: TITRE_ARMATURE_REQUISE,
      lignes,
      verdict: null,
      note:
        'Le béton comprimé ne suffit pas à équilibrer ce moment : aucune aire tendue ne donne M_Rd = M_Ed. Il faut agrandir la section ou relever la résistance du béton.',
    };
  }

  lignes.push(ligne('A_s,requis', `${formatNumber(a.As, 1)} mm²`));
  if (a.lit !== null && a.lit.aireEnPlace > 0) {
    lignes.push(
      ligne('A_s,requis / A_s en place', formatNumber(a.As / a.lit.aireEnPlace, 2))
    );
  }
  return { titre: TITRE_ARMATURE_REQUISE, lignes, verdict: null, note: null };
}
