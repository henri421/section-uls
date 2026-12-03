import type {
  SectionModel,
  RestraintReferentialModel,
  CrackingModeModel,
} from './model-format';
import type { Section, RebarLayer, Action } from 'beton-ec2';
import type { NormProfile } from 'beton-ec2';
import type { ConcreteMaterial } from 'beton-ec2';
import type { SteelDuctility, SteelMaterial } from 'beton-ec2';
import type { BiaxialAction } from 'beton-ec2';
import type { ShearAction } from 'beton-ec2';
import type { ShearReinforcement } from 'beton-ec2';
import type { ElementType } from 'beton-ec2';
import type { RestraintType, RestraintOptions } from 'beton-ec2';
import type { MeyerParams } from 'beton-ec2';
import { createConcrete } from 'beton-ec2';
import { createSteel } from 'beton-ec2';
import { rectangularSection } from 'beton-ec2';
import { polygonSection } from 'beton-ec2';
import { circularSection, circularRebarCage } from 'beton-ec2';
import { rectangularRebarLayout, rebarRow } from 'beton-ec2';

/**
 * Sollicitations de service resolues, sous la forme `Action` (`{N, M}`) du
 * noyau : elles se passent telles quelles a `verifyServiceUniaxial`,
 * `verifyCrackWidth` et `sectionCurvature`, sans conversion a la charge de
 * l'appelant. Chacune est optionnelle, et l'absence n'est pas remplacee par
 * un zero : `{N: 0, M: 0}` donnerait des contraintes et une courbure nulles,
 * affichables et fausses.
 */
export interface ResolvedServiceActions {
  /** Combinaison caracteristique — limitation des contraintes (§7.2). */
  characteristic?: Action;
  /** Combinaison quasi-permanente — fissuration (§7.3) et courbure (§7.4.3). */
  quasiPermanent?: Action;
}

/**
 * Effort tranchant resolu, decoupe selon la signature de `verifyShear` :
 *
 *     verifyShear(r.section, r.shear.action, r.norm, r.shear.options)
 *
 * `action.N_Ed` vient de l'effort normal de l'ELU, `model.action.N` : la
 * verification du §6.2 est une verification a l'ELU, et le modele ne porte
 * volontairement pas un second effort normal qui pourrait le contredire.
 */
export interface ResolvedShear {
  action: ShearAction;
  options: {
    /** Cadres declares ; absents, la verification se limite au §6.2.2. */
    links?: ShearReinforcement;
    /** Absent : le defaut du §6.2.3(2) applique par `shearWithLinks`, soit 2,5. */
    cotTheta?: number;
  };
}

/**
 * Deformation genee resolue, decoupee selon la signature de
 * `minimumRestraintArea(section, type, options)`.
 *
 * `options.NEd` n'est JAMAIS renseigne, deliberement : le §7.3.2 se verifie
 * sous la seule deformation genee, et y injecter l'effort normal de l'ELU
 * reduirait `k_c` — donc l'armature exigee — au titre d'une compression qui
 * n'est pas concomitante de la fissuration au jeune age.
 */
export interface ResolvedRestraint {
  type: RestraintType;
  options: RestraintOptions;
}

export interface ResolvedModel {
  section: Section;
  action: BiaxialAction;
  norm: NormProfile;
  /** Rendu explicitement : non deductible de `section`, et utile a l'affichage (fcd). */
  concrete: ConcreteMaterial;
  /** Idem (fyd). */
  steel: SteelMaterial;
  /** Ductilite de la branche inclinee (k, eps_uk, eps_ud) ; null pour le palier horizontal. */
  ductilite: SteelDuctility | null;
  /** Absentes du modele, absentes ici : `resolveModel` ne les invente pas. */
  serviceActions?: ResolvedServiceActions;
  /** Type d'element du §9, tel quel : `verifyDetailing` le prend ainsi. */
  elementType?: ElementType;
  /** Voir `ResolvedShear`. */
  shear?: ResolvedShear;
  /** Voir `ResolvedRestraint`. */
  restraint?: ResolvedRestraint;
  /** Parametres de la methode Meyer, prets pour `meyerRestraintReinforcement`. */
  meyer?: MeyerParams;
  /** Verifications retenues, defauts appliques. Voir `ResolvedChecks`. */
  checks: ResolvedChecks;
}

/**
 * Verifications retenues, TOUS LES CHAMPS RENSEIGNES.
 *
 * Contrairement aux autres blocs resolus, celui-ci n'est jamais absent : il
 * y a toujours une reponse a « qu'est-ce qu'on verifie », et la rendre
 * optionnelle obligerait chaque appelant a rejouer les defauts — donc a les
 * dupliquer, donc a les faire diverger.
 */
export interface ResolvedChecks {
  service: boolean;
  shear: boolean;
  detailing: boolean;
  restraint: boolean;
  sectionState: boolean;
  restraintReferential: RestraintReferentialModel;
  cracking: { mode: CrackingModeModel; fctEff?: number };
}

/**
 * Applique les defauts des verifications retenues.
 *
 * REGLE DE RETROCOMPATIBILITE, et c'est tout l'enjeu de la fonction : un
 * fichier anterieur a la version 4 ne porte aucun drapeau. Les inventer a
 * `false` effacerait des verifications que l'utilisateur avait sous les yeux
 * la veille ; les inventer a `true` en ferait apparaitre qu'il n'a jamais
 * demandees. On deduit donc de ce que le fichier CONTIENT : des
 * sollicitations de service veulent dire qu'on verifiait le service, un bloc
 * `shear` qu'on verifiait le tranchant. Un fichier ancien se rouvre ainsi
 * identique a lui-meme.
 *
 * `sectionState` fait exception et part a `true` : la verification est
 * nouvelle, aucun fichier ancien ne peut en porter la trace, et elle ne
 * reclame aucune saisie supplementaire — elle lit la sollicitation ELU deja
 * presente.
 */
export function resolveChecks(model: SectionModel): ResolvedChecks {
  const c = model.checks;

  const parDefaut = {
    service: model.serviceActions !== undefined,
    shear: model.shear !== undefined,
    detailing: model.elementType !== undefined,
    restraint: model.restraint !== undefined || model.meyer !== undefined,
    sectionState: true,
  };

  return {
    service: c?.service ?? parDefaut.service,
    shear: c?.shear ?? parDefaut.shear,
    detailing: c?.detailing ?? parDefaut.detailing,
    restraint: c?.restraint ?? parDefaut.restraint,
    sectionState: c?.sectionState ?? parDefaut.sectionState,
    // Le comparatif par defaut : c'est lui qui montre laquelle des deux
    // methodes surarme, et c'est la question qui a motive leur coexistence.
    restraintReferential: c?.restraintReferential ?? 'both',
    cracking: {
      mode: c?.cracking?.mode ?? 'auto',
      ...(c?.cracking?.fctEff !== undefined ? { fctEff: c.cracking.fctEff } : {}),
    },
  };
}

/**
 * Construit les objets de calcul a partir d'un modele.
 *
 * Tout ce qui se derive est recalcule ici : materiaux, positions de barres,
 * sommets d'un cercle. Le modele ne porte que des entrees.
 *
 * Il n'existe volontairement PAS de conversion inverse `Section ->
 * SectionModel` : le modele est la source de verite, la section en est le
 * produit. L'inverse serait lossy — l'intention de saisie a disparu de la
 * section — et inviterait a un aller-retour qui degraderait le fichier a
 * chaque enregistrement.
 */
export function resolveModel(model: SectionModel): ResolvedModel {
  const norm: NormProfile = { ...model.norm };
  const concrete = createConcrete(model.concrete.fck, norm);
  // Branche inclinee : eps_ud = norm.epsUdRatio x eps_uk (0,9 si absent), refus du moteur.
  const steel = createSteel(model.steel.fyk, model.steel.Es, norm, model.steel.inclined);

  const geometry = model.geometry;
  const reinforcement = model.reinforcement;

  let rebars: RebarLayer[];

  switch (reinforcement.kind) {
    case 'rectangular-layout':
      // Le retrecissement de type sert aussi de garde-fou : `resolveModel`
      // peut recevoir un modele construit a la main, jamais passe par
      // `parseModel`, donc la coherence ne peut pas etre presumee acquise.
      if (geometry.kind !== 'rectangle') {
        throw new Error(
          `resolveModel : un ferraillage rectangular-layout exige une geometrie rectangle, recu ${geometry.kind}`
        );
      }
      rebars = rectangularRebarLayout({
        width: geometry.width,
        height: geometry.height,
        cover: reinforcement.cover,
        stirrupDiameter: reinforcement.stirrupDiameter,
        steel,
        rows: reinforcement.rows,
      }).bars;
      break;

    case 'circular-cage':
      if (geometry.kind !== 'circle') {
        throw new Error(
          `resolveModel : un ferraillage circular-cage exige une geometrie circle, recu ${geometry.kind}`
        );
      }
      rebars = circularRebarCage({
        diameter: geometry.diameter,
        cover: reinforcement.cover,
        stirrupDiameter: reinforcement.stirrupDiameter,
        barDiameter: reinforcement.barDiameter,
        count: reinforcement.count,
        rotationOffset: reinforcement.rotationOffset,
        steel,
      });
      break;

    case 'rows':
      rebars = reinforcement.rows.flatMap(
        (row) =>
          rebarRow({
            from: row.from,
            to: row.to,
            bars: row.bars,
            steel,
            endpoints: row.endpoints,
          }).bars
      );
      break;

    case 'bars':
      rebars = reinforcement.bars.map((b) => ({ y: b.y, z: b.z, area: b.area, steel }));
      break;
  }

  let section: Section;
  switch (geometry.kind) {
    case 'rectangle':
      section = rectangularSection({
        width: geometry.width,
        height: geometry.height,
        concrete,
        rebars,
      });
      break;
    case 'polygon':
      section = polygonSection({ vertices: geometry.vertices, concrete, rebars });
      break;
    case 'circle':
      section = circularSection({
        diameter: geometry.diameter,
        segments: geometry.segments,
        concrete,
        rebars,
      });
      break;
  }

  const service = model.serviceActions;
  const serviceActions: ResolvedServiceActions | undefined =
    service === undefined
      ? undefined
      : {
          ...(service.characteristic !== undefined
            ? { characteristic: { N: service.characteristic.N, M: service.characteristic.M } }
            : {}),
          ...(service.quasiPermanent !== undefined
            ? { quasiPermanent: { N: service.quasiPermanent.N, M: service.quasiPermanent.M } }
            : {}),
        };

  // Blocs de la version 3. Chacun est rendu dans le type qu'attend son module
  // de calcul, pour qu'aucune conversion ne reste a la charge de l'appelant —
  // c'est la meme regle que pour les sollicitations de service. Absent du
  // modele, absent ici : rien n'est complete par un defaut.
  const shear: ResolvedShear | undefined =
    model.shear === undefined
      ? undefined
      : {
          action: { V_Ed: model.shear.V_Ed, N_Ed: model.action.N },
          options: {
            ...(model.shear.links !== undefined
              ? {
                  links: {
                    Asw: model.shear.links.Asw,
                    s: model.shear.links.s,
                    fywk: model.shear.links.fywk,
                  },
                }
              : {}),
            ...(model.shear.cotTheta !== undefined ? { cotTheta: model.shear.cotTheta } : {}),
          },
        };

  const restraint: ResolvedRestraint | undefined =
    model.restraint === undefined
      ? undefined
      : {
          type: model.restraint.type,
          options: {
            ...(model.restraint.fctEff !== undefined ? { fctEff: model.restraint.fctEff } : {}),
            ...(model.restraint.sigmaS !== undefined ? { sigmaS: model.restraint.sigmaS } : {}),
            ...(model.restraint.thicknessConvention !== undefined
              ? { thicknessConvention: model.restraint.thicknessConvention }
              : {}),
            ...(model.restraint.method !== undefined ? { method: model.restraint.method } : {}),
          },
        };

  const meyer: MeyerParams | undefined =
    model.meyer === undefined
      ? undefined
      : {
          h: model.meyer.h,
          d1: model.meyer.d1,
          ds: model.meyer.ds,
          wk: model.meyer.wk,
          fctm: model.meyer.fctm,
          kzt: model.meyer.kzt,
          cas: model.meyer.cas,
          bridage: model.meyer.bridage,
          ...(model.meyer.kmode !== undefined ? { kmode: model.meyer.kmode } : {}),
        };

  return {
    section,
    action: { N: model.action.N, My: model.action.My, Mz: model.action.Mz },
    norm,
    concrete,
    steel,
    ductilite: steel.ductility ?? null,
    ...(serviceActions !== undefined ? { serviceActions } : {}),
    ...(model.elementType !== undefined ? { elementType: model.elementType } : {}),
    ...(shear !== undefined ? { shear } : {}),
    ...(restraint !== undefined ? { restraint } : {}),
    ...(meyer !== undefined ? { meyer } : {}),
    checks: resolveChecks(model),
  };
}
