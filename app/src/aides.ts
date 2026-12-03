/**
 * Textes des infobulles d'aide des champs (aedificium-ui, `brancherAides`). PUR.
 *
 * Cle : l'identifiant du champ (nom de propriete du formulaire), ou un prefixe pour
 * les champs qui partagent un nom avec un autre sens (`lit.`, `libre.`). Texte
 * [francais, anglais], lu au rendu dans la langue courante. Une clause n'est citee
 * que si elle figure deja dans la page ou le code.
 */

import { langueCourante } from 'aedificium-ui';

const AIDES: Record<string, [string, string]> = {
  // --- Identification ---
  name: ['Nom du modèle, repris dans les sorties et les noms de fichiers.', 'Model name, used in the outputs and file names.'],
  // --- Verifications ---
  checkSectionState: ['Calcule la contrainte réelle de chaque barre sous la sollicitation appliquée, au lieu de la supposer à la limite de calcul.', 'Computes the actual stress of each bar under the applied action, instead of assuming the design limit.'],
  checkService: ['Vérifie les contraintes (§7.2), la fissuration (§7.3) et la courbure (§7.4.3) en service.', 'Checks stresses (§7.2), cracking (§7.3) and curvature (§7.4.3) at serviceability.'],
  checkShear: ['Vérifie l’effort tranchant (§6.2). Sections rectangulaires seulement, sans précontrainte.', 'Checks shear (§6.2). Rectangular sections only, no prestressing.'],
  checkDetailing: ['Vérifie les dispositions constructives (§9), dont l’armature minimale contre la rupture fragile.', 'Checks the detailing rules (§9), including the minimum reinforcement against brittle failure.'],
  checkRestraint: ['Vérifie l’armature minimale sous déformation gênée (Zwang), selon le §7.3.2 ou la méthode Meyer.', 'Checks the minimum reinforcement under restrained deformation (Zwang), per §7.3.2 or the Meyer method.'],
  restraintReferential: ['Méthode du Zwang : §7.3.2 de l’EN 1992-1-1, méthode Meyer (DIN 1045), ou les deux côte à côte.', 'Restraint method: §7.3.2 of EN 1992-1-1, Meyer method (DIN 1045), or both side by side.'],
  // --- Materiaux ---
  fck: ['Résistance caractéristique du béton sur cylindre à 28 jours, en MPa. Par exemple 30 pour un C30/37.', 'Characteristic cylinder compressive strength of concrete at 28 days, in MPa. For example 30 for C30/37.'],
  fyk: ['Limite d’élasticité caractéristique de l’acier, en MPa. 500 en général.', 'Characteristic yield strength of the steel, in MPa. Generally 500.'],
  Es: ['Module d’élasticité de l’acier, en MPa. 200 000 en général.', 'Modulus of elasticity of the steel, in MPa. Generally 200 GPa.'],
  branche_acier: ['Loi de calcul de l’acier (§3.2.7(2)) : palier horizontal sans limite d’allongement, ou branche inclinée jusqu’à f<sub>t</sub> = k·f<sub>y</sub>, limitée à ε<sub>ud</sub> (pivot A).', 'Design law of the steel (§3.2.7(2)): horizontal plateau with no strain limit, or inclined branch up to f<sub>t</sub> = k·f<sub>y</sub>, limited to ε<sub>ud</sub> (pivot A).'],
  k_acier: ['Rapport k = f<sub>t</sub> / f<sub>y</sub> de l’acier, branche inclinée seulement. 1,08 pour un acier de classe B (annexe C).', 'Ratio k = f<sub>t</sub> / f<sub>y</sub> of the steel, inclined branch only. 1.08 for a class B steel (Annex C).'],
  eps_uk: ['Allongement caractéristique sous charge maximale ε<sub>uk</sub>, en ‰, branche inclinée seulement. 50 ‰ pour un acier de classe B (annexe C).', 'Characteristic strain at maximum load ε<sub>uk</sub>, in ‰, inclined branch only. 50 ‰ for a class B steel (Annex C).'],
  // --- Geometrie ---
  geometryKind: ['Forme de la section : rectangle, polygone à sommets saisis, ou cercle.', 'Section shape: rectangle, polygon with typed vertices, or circle.'],
  width: ['Largeur de la section, en mm.', 'Section width, in mm.'],
  height: ['Hauteur de la section, en mm.', 'Section height, in mm.'],
  diameter: ['Diamètre du cercle, en mm.', 'Circle diameter, in mm.'],
  segments: ['Nombre de côtés du polygone qui approche le cercle. Vide : 32.', 'Number of sides of the polygon approximating the circle. Empty: 32.'],
  vertices: ['Contour de la section, un sommet par ligne, au format « y ; z » en mm.', 'Section outline, one vertex per line, in the form “y; z” in mm.'],
  // --- Ferraillage ---
  reinforcementKind: ['Mode de saisie des armatures : lits par faces, cage circulaire, lits sur segments, ou barres libres posées une à une.', 'How the bars are entered: layers by face, circular cage, layers along segments, or individual bars.'],
  cover: ['Enrobage, en mm : distance entre la face du béton et les armatures.', 'Concrete cover, in mm: distance between the concrete face and the bars.'],
  stirrupDiameter: ['Diamètre des cadres ou de la spirale, en mm. Vide : 0.', 'Stirrup or spiral diameter, in mm. Empty: 0.'],
  cageBarDiameter: ['Diamètre des barres de la cage, en mm.', 'Diameter of the cage bars, in mm.'],
  cageCount: ['Nombre de barres réparties sur le cercle de la cage.', 'Number of bars spaced around the cage circle.'],
  cageRotationOffset: ['Décalage angulaire de la cage autour de son centre, en radians. Vide : 0.', 'Angular offset of the cage about its centre, in radians. Empty: 0.'],
  'lit.face': ['Face où le lit est posé. « Profondeur libre » place le lit à la distance d de la fibre supérieure.', 'Face where the layer sits. “Free depth” places the layer at distance d from the top fibre.'],
  'lit.d': ['Distance de l’axe des barres à la fibre supérieure, en mm.', 'Distance from the bar axis to the top fibre, in mm.'],
  'lit.diameter': ['Diamètre des barres du lit, en mm. HA20 s’écrit 20.', 'Bar diameter of the layer, in mm. HA20 is written 20.'],
  'lit.useSpacing': ['Définit le lit par un espacement maximal entre axes, au lieu d’un nombre de barres.', 'Defines the layer by a maximum spacing between bar axes, instead of a number of bars.'],
  'lit.maxSpacing': ['Espacement maximal entre axes des barres extrêmes, en mm. Le nombre de barres retenu est le plus petit qui le respecte.', 'Maximum spacing between the extreme bar axes, in mm. The bar count used is the smallest one that meets it.'],
  'lit.count': ['Nombre de barres du lit, réparties entre les axes extrêmes.', 'Number of bars in the layer, spread between the extreme bar axes.'],
  'lit.excludeEndpoints': ['Ne retient que les barres intermédiaires : pas de barre aux extrémités du lit.', 'Keeps only the intermediate bars: no bar at the ends of the layer.'],
  'lit.fromY': ['Coordonnée y du début du lit, en mm, origine au centre de gravité.', 'Start y coordinate of the layer, in mm, origin at the centroid.'],
  'lit.fromZ': ['Coordonnée z du début du lit, en mm, origine au centre de gravité, z vers le bas.', 'Start z coordinate of the layer, in mm, origin at the centroid, z downward.'],
  'lit.toY': ['Coordonnée y de la fin du lit, en mm, origine au centre de gravité.', 'End y coordinate of the layer, in mm, origin at the centroid.'],
  'lit.toZ': ['Coordonnée z de la fin du lit, en mm, origine au centre de gravité, z vers le bas.', 'End z coordinate of the layer, in mm, origin at the centroid, z downward.'],
  'barre.y': ['Abscisse y de la barre, en mm, depuis le centre de gravité de la section.', 'Abscissa y of the bar, in mm, from the centroid of the section.'],
  'barre.z': ['Ordonnée z de la barre, en mm, depuis le centre de gravité de la section.', 'Ordinate z of the bar, in mm, from the centroid of the section.'],
  'barre.diameter': ['Diamètre de la barre, en mm.', 'Bar diameter, in mm.'],
  // --- Sollicitation ---
  N: ['Effort normal de calcul, en kN, positif en compression.', 'Design normal force, in kN, positive in compression.'],
  My: ['Moment de flexion autour de l’axe y, en kN·m.', 'Bending moment about the y axis, in kN·m.'],
  Mz: ['Moment de flexion autour de l’axe z, en kN·m.', 'Bending moment about the z axis, in kN·m.'],
  // --- Effort tranchant ---
  elementType: ['Type d’élément, déclaré et non deviné : il change les règles du §9.', 'Element type, declared rather than inferred: it changes the §9 rules.'],
  V_Ed: ['Effort tranchant de calcul, en kN.', 'Design shear force, in kN.'],
  Asw: ['Aire des branches d’un cours de cadres, en mm². Un cadre Ø8 à deux branches : environ 100 mm².', 'Area of the legs in one stirrup set, in mm². A Ø8 two-leg stirrup: about 100 mm².'],
  sCadres: ['Espacement des cours de cadres, en mm.', 'Spacing of the stirrup sets, in mm.'],
  fywk: ['Limite d’élasticité caractéristique des cadres, en MPa. 500 en général.', 'Characteristic yield strength of the stirrups, in MPa. Generally 500.'],
  cotTheta: ['Inclinaison des bielles comprimées, entre 1 et 2,5. Un arbitrage : 2,5 réduit les cadres et sollicite davantage les bielles.', 'Inclination of the compression struts, between 1 and 2.5. A trade-off: 2.5 reduces the stirrups and loads the struts more.'],
  // --- Service ---
  serviceCarN: ['Effort normal de la combinaison caractéristique, en kN.', 'Normal force of the characteristic combination, in kN.'],
  serviceCarM: ['Moment de la combinaison caractéristique, en kN·m. Les deux champs d’une combinaison vides la désactivent.', 'Moment of the characteristic combination, in kN·m. Two empty fields disable a combination.'],
  serviceQpN: ['Effort normal de la combinaison quasi-permanente, en kN.', 'Normal force of the quasi-permanent combination, in kN.'],
  serviceQpM: ['Moment de la combinaison quasi-permanente, en kN·m. Les deux champs d’une combinaison vides la désactivent.', 'Moment of the quasi-permanent combination, in kN·m. Two empty fields disable a combination.'],
  serviceN: ['Coefficient d’équivalence n, 15 par convention. La norme ne le prescrit pas sous cette forme.', 'Equivalence coefficient n, 15 by convention. The standard does not prescribe it in this form.'],
  crackWMax: ['Ouverture de fissure limite, en mm : 0,4, 0,3 ou 0,2 selon la classe d’exposition (tableau 7.1N).', 'Limiting crack width, in mm: 0.4, 0.3 or 0.2 depending on the exposure class (table 7.1N).'],
  curvatureBeta: ['Coefficient β de durée de chargement : 0,5 en charge de longue durée ou répétée, 1 en charge courte.', 'Load duration coefficient β: 0.5 for long-term or repeated loading, 1 for short-term loading.'],
  crackingMode: ['Automatique selon le §7.1(2). Forcer un état sert à examiner le cas : l’état I garde le béton tendu actif, l’état II le néglige.', 'Automatic according to §7.1(2). Forcing a state is for examination: state I keeps the tensile concrete active, state II neglects it.'],
  crackingFctEff: ['Résistance en traction du critère de fissuration, en MPa. Vide : f<sub>ctm</sub> à 28 jours. Ne pas la confondre avec le f<sub>ct,eff</sub> du §7.3.2.', 'Tensile strength used in the cracking criterion, in MPa. Empty: f<sub>ctm</sub> at 28 days. Not to be confused with the f<sub>ct,eff</sub> of §7.3.2.'],
  // --- Zwang ---
  restraintType: ['Nature de la gêne : centrée (retrait ou refroidissement empêchés), ou de flexion (gradient thermique au jeune âge).', 'Type of restraint: centred (shrinkage or cooling prevented), or bending (early-age thermal gradient).'],
  fctEff: ['Résistance en traction du béton à la fissuration, en MPa. Vide : f<sub>ctm</sub> à 28 jours.', 'Concrete tensile strength at cracking, in MPa. Empty: f<sub>ctm</sub> at 28 days.'],
  sigmaSZwang: ['Contrainte de l’acier juste après fissuration, en MPa. Vide : f<sub>yk</sub>.', 'Steel stress just after cracking, in MPa. Empty: f<sub>yk</sub>.'],
  restraintMethod: ['Formule de h<sub>c,ef</sub> : texte de l’EN 1992-1-1 (2,5·d1), ou pratique allemande (branches selon h/d1).', 'Formula for h<sub>c,ef</sub>: EN 1992-1-1 text (2.5·d1), or German practice (branches according to h/d1).'],
  thicknessConvention: ['Convention du facteur k : valeurs recommandées de l’EC2 (1 vers 0,65), ou annexe allemande (0,8 vers 0,5).', 'Convention for factor k: EC2 recommended values (1 towards 0.65), or German annex (0.8 towards 0.5).'],
  impFctEff: ['f<sub>ct,eff</sub> imposé, en MPa. Vide : calculé. Une valeur imposée est marquée dans les résultats et la note.', 'Imposed f<sub>ct,eff</sub>, in MPa. Empty: calculated. An imposed value is flagged in the results and the note.'],
  impD1: ['d1 imposé, en mm. Il change h<sub>c,ef</sub>. Vide : calculé.', 'Imposed d1, in mm. It changes h<sub>c,ef</sub>. Empty: calculated.'],
  impHcEff: ['h<sub>c,ef</sub> imposé, en mm. Vide : calculé.', 'Imposed h<sub>c,ef</sub>, in mm. Empty: calculated.'],
  impK: ['Facteur k imposé. Vide : calculé selon la convention choisie.', 'Imposed factor k. Empty: calculated from the chosen convention.'],
  impKc: ['Facteur k<sub>c</sub> imposé. Vide : calculé.', 'Imposed factor k<sub>c</sub>. Empty: calculated.'],
  impAct: ['Aire de béton tendu A<sub>ct</sub> imposée, en mm². Vide : calculée.', 'Imposed tensile concrete area A<sub>ct</sub>, in mm². Empty: calculated.'],
  impAcEff: ['Aire de béton efficace A<sub>c,ef</sub> imposée, une face, en mm². Vide : calculée.', 'Imposed effective concrete area A<sub>c,ef</sub>, one face, in mm². Empty: calculated.'],
  impSigmaS: ['Contrainte d’acier σ<sub>s</sub> imposée, en MPa. Vide : calculée.', 'Imposed steel stress σ<sub>s</sub>, in MPa. Empty: calculated.'],
  // --- Meyer ---
  meyerH: ['Épaisseur de l’élément massif, en mm. Pré-remplie à partir de la section au chargement.', 'Thickness of the massive element, in mm. Pre-filled from the section when loaded.'],
  meyerD1: ['Enrobage mesuré à l’axe des barres, en mm, et non au nu du béton.', 'Cover measured to the bar axis, in mm, not to the concrete face.'],
  meyerDs: ['Diamètre des barres, en mm.', 'Bar diameter, in mm.'],
  meyerWk: ['Ouverture de fissure visée, en mm.', 'Target crack width, in mm.'],
  meyerFctm: ['Résistance moyenne en traction à 28 jours, en MPa. Pré-remplie au chargement.', 'Mean tensile strength at 28 days, in MPa. Pre-filled when loaded.'],
  meyerKzt: ['Rapport f<sub>ct,eff</sub> / f<sub>ctm</sub>, paramètre décisif. 1 correspond à 28 jours, mais le cas courant est plus faible. Valeurs usuelles : 0,4, 0,5 ou 0,6.', 'Ratio f<sub>ct,eff</sub> / f<sub>ctm</sub>, a decisive parameter. 1 corresponds to 28 days, but the usual case is lower. Usual values: 0.4, 0.5 or 0.6.'],
  meyerCas: ['Traction : gêne centrée, deux faces armées. Flexion : une seule face tendue. Seule la traction a été confrontée au diagramme de référence, à environ 3 % près.', 'Tension: centred restraint, two faces reinforced. Bending: one tensile face. Only the tension case was checked against the reference diagram, to about 3%.'],
  meyerBridage: ['Origine du bridage : extérieur (appuis, radier durci, reprise de bétonnage) ou intérieur (contraintes propres, gradient de peau).', 'Origin of the restraint: external (supports, hardened base, construction joint) or internal (self-equilibrating stresses, skin gradient).'],
  meyerKmode: ['Interpolation du facteur k entre 300 et 800 mm : linéaire, ou parabolique (proposition de Meyer).', 'Interpolation of factor k between 300 and 800 mm: linear, or parabolic (Meyer proposal).'],
  // --- Normatifs ---
  annexe: ['Valeurs recommandées de l’EN 1992-1-1, ou annexe nationale du Luxembourg (à vérifier).', 'Recommended values of EN 1992-1-1, or the Luxembourg national annex (to be checked).'],
  gammaC: ['Coefficient partiel de sécurité du béton, 1,5 en valeur recommandée.', 'Partial safety factor for concrete, 1.5 as recommended.'],
  gammaS: ['Coefficient partiel de sécurité de l’acier, 1,15 en valeur recommandée.', 'Partial safety factor for steel, 1.15 as recommended.'],
  alphaCc: ['Effet à long terme sur la résistance du béton : 1 en valeur recommandée, 0,85 dans certaines annexes.', 'Long-term effect on the concrete strength: 1 as recommended, 0.85 in some national annexes.'],
  r_eps_ud: ['Rapport ε<sub>ud</sub> / ε<sub>uk</sub> qui fixe l’allongement limite de calcul de la branche inclinée (§3.2.7(2) note 1), 0,9 en valeur recommandée. Sans effet sur le palier horizontal.', 'Ratio ε<sub>ud</sub> / ε<sub>uk</sub> that sets the design strain limit of the inclined branch (§3.2.7(2) note 1), 0.9 as recommended. No effect on the horizontal plateau.'],
  nBands: ['Nombre de bandes de l’intégration numérique de la section. Plus il est grand, plus le résultat est précis et plus le calcul est lent.', 'Number of strips used for the numerical integration of the section. More strips give a more accurate but slower calculation.'],
  // --- Disposition ---
  peauCount: ['Nombre de barres de peau par face.', 'Number of skin bars per face.'],
  peauDiameter: ['Diamètre des barres de peau, en mm.', 'Skin bar diameter, in mm.'],
  peauZFrom: ['Début de la zone des barres de peau, en mm, mesuré en z depuis le centre de gravité.', 'Start of the skin bar zone, in mm, measured in z from the centroid.'],
  peauZTo: ['Fin de la zone des barres de peau, en mm, mesurée en z depuis le centre de gravité.', 'End of the skin bar zone, in mm, measured in z from the centroid.'],
};

/** Texte de l'aide d'une cle, dans la langue courante ; `undefined` si la cle n'a pas d'aide. */
export function aide(cle: string): string | undefined {
  const a = AIDES[cle];
  return a ? a[langueCourante() === 'en' ? 1 : 0] : undefined;
}

/** Attribut `data-aide` a inserer dans une balise generee (vide si la cle n'a pas d'aide). */
export const attributAide = (cle: string): string => (AIDES[cle] ? ` data-aide="${cle}"` : '');

/** Toutes les cles qui ont une aide. */
export const CLES_AIDE: readonly string[] = Object.keys(AIDES);
