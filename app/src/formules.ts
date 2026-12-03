/**
 * Description du calcul pour le classeur Excel commun (fiche 11.3, T5) :
 * les saisies, les formules en syntaxe Excel avec noms definis, et les
 * valeurs du noyau a mettre en cache. La mise en page est celle
 * d'aedificium-ui (`classeurDeCalcul`) ; ce module ne fournit que des donnees.
 *
 * MODE VALEURS. La flexion ELU se resout par iteration (axe neutre, equilibre
 * des fibres) : l'axe neutre, la capacite et les resultantes sont des valeurs
 * figees du noyau. Les formules ne servent qu'aux calculs fermes autour
 * d'elles : resistances de calcul, moment sollicitant, module de la
 * resistance, bras de levier des abaques, taux d'armature. La verification
 * renvoie aux noms.
 *
 * PIVOT A (acier a branche inclinee) : le beton n'y est pas plastifie, le bloc
 * rectangulaire ne s'applique pas, et `z = d − 0,4x` serait faux. La ligne
 * `z_abaque` devient alors la distance entre resultantes du noyau, valeur
 * figee, et son libelle le dit ; `x_AB` est ecrit en formule pour que le
 * lecteur voie de quel cote de la frontiere A/B se trouve `x_u`.
 *
 * PERIMETRE : la flexion ELU seule (l'objet de l'outil). Les verifications
 * optionnelles (service, tranchant, dispositions, deformation genee, Meyer)
 * ne sont pas dans le classeur.
 *
 * Module PUR : pas de DOM. Unites : kN, mm, MPa.
 */

import type { CartoucheXlsx, ClasseurCalcul, GroupeXlsx, LigneCalculXlsx, LigneDonneeXlsx, VerificationXlsx } from 'aedificium-ui';
import { capacityAtAngle, polygonArea } from 'beton-ec2';
import type { VerificationResult } from 'beton-ec2';
import type { ResolvedModel, SectionModel } from '../../src/index';
import { annexeDuNom, coefsDeLAnnexe, type Coef } from './annexe';
import { outlineOf, zetaOf } from './draw';
import { brasAbaque, effectiveDepth, etatUltime, profondeurPivotA } from './lever-arm';

/** Masse volumique de l'acier (kg/m3), comme dans le bloc de ferraillage de la note. */
const MASSE_VOLUMIQUE_ACIER = 7850;

/** Plus petit nombre de decimales (0 a 3) qui ecrit la valeur sans la deformer. */
function decimalesDe(v: number): number {
  for (let d = 0; d < 3; d++) if (Math.abs(Number(v.toFixed(d)) - v) < 1e-9) return d;
  return 3;
}

const donnee = (grandeur: string, symbole: string, nom: string, valeur: number, unite: string, source?: string, decimales?: number): LigneDonneeXlsx => ({
  grandeur, symbole, nom, valeur, unite, decimales: decimales ?? decimalesDe(valeur), source,
});
const texte = (grandeur: string, valeur: string, source?: string): LigneDonneeXlsx => ({ grandeur, symbole: '', valeur, unite: '', source });
const calcule = (grandeur: string, symbole: string, nom: string, formule: string, valeur: number, unite: string, clause?: string, decimales?: number): LigneCalculXlsx => ({
  grandeur, symbole, nom, formule, valeur, unite, clause, decimales,
});
/** Valeur figee du noyau : pas de formule. */
const figee = (grandeur: string, symbole: string, nom: string, valeur: number, unite: string, clause?: string, decimales?: number): LigneCalculXlsx => ({
  grandeur, symbole, nom, valeur, unite, clause, decimales,
});

/** Source d'un coefficient, abregee a sa clause : celle de l'annexe choisie, ou « imposee ». */
function sourceDuCoef(resolu: ResolvedModel, k: Coef): string {
  const deLAnnexe = coefsDeLAnnexe(annexeDuNom(resolu.norm.name))[k];
  if (resolu.norm[k] !== deLAnnexe.valeur) return 'valeur imposée par l’utilisateur';
  const parties = deLAnnexe.source.split(', ');
  return parties[parties.length - 1];
}

/** Le classeur du calcul de flexion ELU (donnees, calcul, verification). */
export function classeurSection(modele: SectionModel, resolu: ResolvedModel, resultat: VerificationResult, cartouche: CartoucheXlsx): ClasseurCalcul {
  const aireBeton = polygonArea(outlineOf(resolu.section));
  const barres = resolu.section.rebars;
  const aire = (l: typeof barres): number => l.reduce((s, r) => s + r.area, 0);
  const inferieures = barres.filter((r) => r.z > 0);
  const superieures = barres.filter((r) => r.z <= 0);
  const aireInf = aire(inferieures);
  const aireSup = aire(superieures);
  const g = modele.geometry;

  const geometrie: LigneDonneeXlsx[] =
    g.kind === 'rectangle'
      ? [texte('Forme', 'Rectangle'), donnee('Largeur', 'b', 'b', g.width, 'mm'), donnee('Hauteur', 'h', 'h', g.height, 'mm')]
      : g.kind === 'circle'
        ? [texte('Forme', 'Cercle'), donnee('Diamètre', 'D', 'D', g.diameter, 'mm')]
        : [texte('Forme', 'Polygone'), donnee('Nombre de sommets', 'n_v', 'n_v', g.vertices.length, '-')];
  geometrie.push(donnee('Aire de béton', 'A_c', 'A_c', aireBeton, 'mm²', undefined, 0));

  const ductilite = resolu.ductilite;
  const loiDeLAcier: LigneDonneeXlsx[] =
    ductilite === null
      ? [texte('Loi de l’acier', 'Palier horizontal', '3.2.7(2) b)')]
      : [
          texte('Loi de l’acier', 'Branche inclinée', '3.2.7(2) a)'),
          donnee('Rapport f_t / f_y', 'k', 'k_s', ductilite.k, '-', '3.2.7(2) a)', 2),
          donnee('Allongement sous charge maximale', 'ε_uk', 'eps_uk', ductilite.epsUk * 1000, '‰', 'annexe C', 1),
          donnee('Rapport ε_ud / ε_uk', 'r', 'r_eps_ud', ductilite.epsUd / ductilite.epsUk, '-', '3.2.7(2) note 1', 2),
        ];

  const donnees: GroupeXlsx<LigneDonneeXlsx>[] = [
    {
      titre: 'Identification et profil normatif',
      lignes: [
        donnee('Coefficient partiel du béton', 'γ_C', 'gamma_C', resolu.norm.gammaC, '-', sourceDuCoef(resolu, 'gammaC'), 2),
        donnee('Coefficient partiel de l’acier', 'γ_S', 'gamma_S', resolu.norm.gammaS, '-', sourceDuCoef(resolu, 'gammaS'), 2),
        donnee('Coefficient de résistance en compression', 'α_cc', 'alpha_cc', resolu.norm.alphaCc, '-', sourceDuCoef(resolu, 'alphaCc'), 2),
      ],
    },
    { titre: 'Géométrie', lignes: geometrie },
    {
      titre: 'Matériaux',
      lignes: [
        donnee('Résistance caractéristique du béton', 'f_ck', 'f_ck', modele.concrete.fck, 'MPa'),
        donnee('Limite d’élasticité des armatures', 'f_yk', 'f_yk', modele.steel.fyk, 'MPa'),
        donnee('Module d’élasticité de l’acier', 'E_s', 'E_s', modele.steel.Es, 'MPa'),
        ...loiDeLAcier,
      ],
    },
    {
      titre: 'Armatures',
      lignes: [
        donnee('Nombre de barres', 'n_s', 'n_s', barres.length, '-'),
        donnee('Aire des armatures inférieures', 'A_s,inf', 'A_s_inf', aireInf, 'mm²', undefined, 0),
        donnee('Aire des armatures supérieures', 'A_s,sup', 'A_s_sup', aireSup, 'mm²', undefined, 0),
      ],
    },
    {
      titre: 'Sollicitation ELU',
      lignes: [
        donnee('Effort normal de calcul (compression +)', 'N_Ed', 'N_Ed', resolu.action.N, 'kN', undefined, 1),
        donnee('Moment de calcul autour de y', 'M_y', 'M_y', resolu.action.My, 'kN·m', undefined, 1),
        donnee('Moment de calcul autour de z', 'M_z', 'M_z', resolu.action.Mz, 'kN·m', undefined, 1),
      ],
    },
  ];

  const MRd = resultat.M_Rd;
  const resistanceM = MRd === null ? 0 : Math.hypot(MRd.y, MRd.z);
  // Hors domaine ou capacite nulle : pas de verification, la saisie seule.
  if (MRd === null || !(resistanceM > 0) || resultat.neutralAxis === null) return { cartouche, donnees, calcul: [], verifications: [] };

  const sollicitant = Math.hypot(resolu.action.My, resolu.action.Mz);
  const etatAxe = capacityAtAngle(resolu.section, resultat.neutralAxis.angle, resolu.action.N, resolu.norm);

  const equilibre: LigneCalculXlsx[] = [
    figee('Inclinaison de l’axe neutre', 'θ', 'theta_n', (resultat.neutralAxis.angle * 180) / Math.PI, '°', undefined, 2),
    figee('Position de l’axe neutre', 'e_n', 'e_n', resultat.neutralAxis.offset, 'mm', undefined, 1),
  ];
  if (etatAxe?.compression) {
    equilibre.push(figee('Résultante de compression', 'F_c', 'F_c', etatAxe.compression.force, 'kN', undefined, 0), figee('Position de la résultante de compression', 'z_c', 'z_c', etatAxe.compression.z, 'mm', undefined, 1));
  }
  if (etatAxe?.tension) {
    equilibre.push(figee('Résultante de traction', 'F_t', 'F_t', etatAxe.tension.force, 'kN', undefined, 0), figee('Position de la résultante de traction', 'z_t', 'z_t', etatAxe.tension.z, 'mm', undefined, 1));
  }
  if (resultat.leverArm !== null) equilibre.push(figee('Distance entre résultantes', 'z_r', 'z_r', resultat.leverArm, 'mm', undefined, 1));

  const hauteurUtile = effectiveDepth(resolu.section, resultat.neutralAxis.angle, resultat.neutralAxis.offset);
  const deformations: LigneCalculXlsx[] = [];
  if (etatAxe !== null && hauteurUtile !== null) {
    equilibre.push(figee('Hauteur utile', 'd', 'd_u', hauteurUtile, 'mm', undefined, 1), figee('Profondeur d’axe neutre', 'x', 'x_u', etatAxe.x, 'mm', undefined, 1));
    const epsUd = ductilite?.epsUd ?? null;
    const epsCu2 = resolu.section.concrete.epsCu2;
    const zAbaque = brasAbaque(hauteurUtile, etatAxe.x, epsCu2, epsUd);
    if (zAbaque !== null) {
      equilibre.push(calcule('Bras de levier z = d − 0,4x', 'z', 'z_abaque', 'd_u-0.4*x_u', zAbaque, 'mm', undefined, 1));
    } else if (resultat.leverArm !== null) {
      // Pivot A : valeur figee du noyau, jamais d − 0,4x (beton non plastifie).
      equilibre.push(figee('Bras de levier, pivot A : distance entre résultantes (z = d − 0,4x inapplicable)', 'z', 'z_abaque', resultat.leverArm, 'mm', '6.1(3)', 1));
    }
    const zetas = outlineOf(resolu.section).map((p) => zetaOf(p, resultat.neutralAxis!.angle));
    const h = Math.max(...zetas) - Math.min(...zetas);
    const e = etatUltime(etatAxe.x, hauteurUtile, h, resolu.section.concrete, epsUd);
    if (epsUd !== null) {
      deformations.push(
        figee('Raccourcissement ultime du béton', 'ε_cu2', 'eps_cu2', epsCu2 * 1000, '‰', '3.1.7', 2),
        calcule('Profondeur limite des pivots A et B', 'x_AB', 'x_AB', 'd_u*eps_cu2/(eps_cu2+eps_ud)', profondeurPivotA(hauteurUtile, epsCu2, epsUd), 'mm', '6.1(3)', 1)
      );
    }
    deformations.push(
      calcule('Rapport x / d', 'x/d', 'xd', 'x_u/d_u', etatAxe.x / hauteurUtile, '-', undefined, 3),
      figee('Déformation de la fibre la plus comprimée', 'ε_c', 'eps_c', e.epsC * 1000, '‰', undefined, 2),
      figee('Déformation de l’armature la plus tendue', 'ε_s', 'eps_s', e.epsS * 1000, '‰', undefined, 2)
    );
  }

  const aireTendue =
    etatAxe === null
      ? null
      : aire(barres.filter((r) => zetaOf({ y: r.y, z: r.z }, resultat.neutralAxis!.angle) > resultat.neutralAxis!.offset));
  const aireTotale = aireInf + aireSup;
  const ferraillage: LigneCalculXlsx[] = [
    calcule('Aire totale des armatures', 'A_s', 'A_s', 'A_s_inf+A_s_sup', aireTotale, 'mm²', undefined, 0),
    ...(aireBeton > 0 ? [calcule('Taux d’armature total', 'ρ_s', 'rho_s', '100*A_s/A_c', (100 * aireTotale) / aireBeton, '%', undefined, 2)] : []),
    ...(aireTendue !== null
      ? [
          figee('Aire des armatures tendues', 'A_s,t', 'A_s_t', aireTendue, 'mm²', undefined, 0),
          ...(aireBeton > 0 ? [calcule('Ratio d’acier tendu', 'ρ_t', 'rho_t', `A_s_t/A_c*${MASSE_VOLUMIQUE_ACIER}`, (aireTendue / aireBeton) * MASSE_VOLUMIQUE_ACIER, 'kg/m³', undefined, 1)] : []),
        ]
      : []),
  ];

  const calcul: GroupeXlsx<LigneCalculXlsx>[] = [
    {
      titre: 'Sollicitation',
      lignes: [calcule('Moment sollicitant', 'M_Ed', 'M_Ed', 'SQRT(POWER(M_y,2)+POWER(M_z,2))', sollicitant, 'kN·m', undefined, 1)],
    },
    {
      titre: 'Résistance',
      lignes: [
        figee('Composante du moment résistant autour de y', 'M_Rd,y', 'M_Rdy', MRd.y, 'kN·m', undefined, 1),
        figee('Composante du moment résistant autour de z', 'M_Rd,z', 'M_Rdz', MRd.z, 'kN·m', undefined, 1),
        calcule('Moment résistant', 'M_Rd', 'M_Rd', 'SQRT(POWER(M_Rdy,2)+POWER(M_Rdz,2))', resistanceM, 'kN·m', '§6.1', 1),
        calcule('Marge disponible', '', 'marge', 'M_Rd-M_Ed', resistanceM - sollicitant, 'kN·m', undefined, 1),
      ],
    },
    { titre: 'Équilibre de la section', lignes: equilibre },
    ...(deformations.length > 0 ? [{ titre: 'Déformations et pivot', lignes: deformations }] : []),
    {
      titre: 'Matériaux',
      lignes: [
        calcule('Résistance de calcul du béton', 'f_cd', 'f_cd', 'alpha_cc*f_ck/gamma_C', resolu.concrete.fcd, 'MPa', '3.1.6', 2),
        calcule('Limite d’élasticité de calcul', 'f_yd', 'f_yd', 'f_yk/gamma_S', resolu.steel.fyd, 'MPa', '3.2.7', 1),
        ...(ductilite !== null
          ? [calcule('Allongement limite de calcul', 'ε_ud', 'eps_ud', 'r_eps_ud*eps_uk', ductilite.epsUd * 1000, '‰', '3.2.7(2)', 1)]
          : []),
      ],
    },
    { titre: 'Ferraillage', lignes: ferraillage },
  ];

  const principale: VerificationXlsx = {
    nom: 'Flexion ELU',
    sollicitation: 'M_Ed',
    resistance: 'M_Rd',
    unite: 'kN·m',
    valeurSollicitation: sollicitant,
    valeurResistance: resistanceM,
    clause: '§6.1',
    decimales: 1,
  };
  return { cartouche, donnees, calcul, verifications: [principale] };
}
