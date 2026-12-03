// Tests d'acceptation (PLAN-acier-incline.md, T4) : classeur Excel juste au pivot A.
// z = d - 0,4x suppose le beton plastifie (bloc rectangulaire) : il ne vaut qu'aux pivots B et C.
// Au pivot A, le classeur reprend la distance entre resultantes du noyau, valeur figee, et le dit.
import { afterEach, describe, expect, it } from 'vitest';
import { classeurDeCalcul, definirLangue, ecartsDeConcordance, evaluerFormuleXlsx, verifierGabaritXlsx } from 'aedificium-ui';
import type { ClasseurCalcul } from 'aedificium-ui';
import { capacityAtAngle, FORMAT_VERSION, ENGINE_VERSION } from '../src/index';
import type { SectionModel } from '../src/index';
import { modelToForm } from '../app/src/form';
import { calculerSorties } from '../app/src/sorties';
import { classeurDuCalcul } from '../app/src/excel';
import { effectiveDepth, etatUltime, simplifiedLeverArm } from '../app/src/lever-arm';

const INFOS = { titre: 'Section ULS', projet: 'Essai', element: 'B1', date: '2026-12-03' };
const AIRE_HA16 = Math.PI * 64;

function b1(N: number, My: number): SectionModel {
  return {
    formatVersion: FORMAT_VERSION,
    engineVersion: ENGINE_VERSION,
    name: 'B1',
    norm: { name: 'EC2_recommended', gammaC: 1.5, gammaS: 1.15, alphaCc: 1, nBands: 200 },
    concrete: { fck: 30 },
    steel: { fyk: 500, Es: 200000, inclined: { k: 1.08, epsUk: 0.05 } },
    geometry: { kind: 'rectangle', width: 300, height: 400 },
    reinforcement: {
      kind: 'bars',
      bars: [[-99, -149], [99, -149], [-99, 149], [99, 149]].map(([y, z]) => ({ y, z, area: AIRE_HA16 })),
    },
    action: { N, My, Mz: 0 },
  };
}

/** Le calcul TypeScript de reference : x, d, x_AB, pivot, bras de levier attendu. */
function reference(m: SectionModel) {
  const s = calculerSorties(modelToForm(m));
  const axe = s.resultat.neutralAxis!;
  const etat = capacityAtAngle(s.resolu.section, axe.angle, s.resolu.action.N, s.resolu.norm)!;
  const d = effectiveDepth(s.resolu.section, axe.angle, axe.offset)!;
  const epsUd = s.resolu.ductilite!.epsUd;
  const epsCu2 = s.resolu.section.concrete.epsCu2;
  const xAB = (d * epsCu2) / (epsCu2 + epsUd);
  const e = etatUltime(etat.x, d, 400, s.resolu.section.concrete, epsUd);
  return { s, x: etat.x, d, xAB, e, c: classeurDuCalcul(s, INFOS) };
}

function ligne(c: ClasseurCalcul, nom: string) {
  return c.calcul.flatMap((g) => g.lignes).find((l) => l.nom === nom);
}

/** Valeur d'une ligne recalculee par le classeur (formule evaluee sur les noms definis). */
function recalcule(c: ClasseurCalcul, nom: string): number {
  const toutes = [...c.donnees.flatMap((g) => g.lignes), ...c.calcul.flatMap((g) => g.lignes)];
  const valeur = (n: string): number => {
    const l = toutes.find((t) => t.nom?.toLowerCase() === n.toLowerCase());
    if (l === undefined) throw new Error(`nom inconnu : ${n}`);
    const f = 'formule' in l ? l.formule : undefined;
    return f === undefined ? Number(l.valeur) : evaluerFormuleXlsx(f, valeur);
  };
  return valeur(nom);
}

afterEach(() => definirLangue('fr'));

describe('classeur Excel au pivot A et au pivot B', () => {
  it('pivot A (B1, N = -300 kN) : pas de d - 0,4x, bras de levier du noyau, eps_s = eps_ud', () => {
    const { s, x, d, xAB, e, c } = reference(b1(-300, 2));
    expect(x).toBeLessThan(xAB);
    expect(e.pivot).toBe('A');
    const toutes = c.calcul.flatMap((g) => g.lignes);
    expect(toutes.some((l) => (l.formule ?? '').includes('0.4'))).toBe(false);
    const z = ligne(c, 'z_abaque');
    if (s.resultat.leverArm !== null) {
      expect(z?.formule).toBeUndefined();
      expect(z?.valeur).toBeCloseTo(s.resultat.leverArm, 9);
      expect(z?.grandeur).toMatch(/pivot A/);
    } else {
      expect(z).toBeUndefined();
    }
    expect(recalcule(c, 'x_AB')).toBeCloseTo(xAB, 6);
    expect(ligne(c, 'x_AB')?.formule).toBeDefined();
    expect(recalcule(c, 'eps_s')).toBeCloseTo(45, 6);
    expect(recalcule(c, 'eps_ud')).toBeCloseTo(45, 9);
    expect(recalcule(c, 'd_u')).toBeCloseTo(d, 9);
    expect(ecartsDeConcordance(c)).toEqual([]);
    expect(verifierGabaritXlsx(classeurDeCalcul(c))).toEqual([]);
  });

  it('pivot B (B1, N = 0) : z = d - 0,4x en formule, egal au calcul TypeScript', () => {
    const { x, d, xAB, e, c } = reference(b1(0, 20));
    expect(x).toBeGreaterThanOrEqual(xAB);
    expect(e.pivot).toBe('B');
    const z = ligne(c, 'z_abaque');
    expect(z?.formule).toBe('d_u-0.4*x_u');
    expect(recalcule(c, 'z_abaque')).toBeCloseTo(simplifiedLeverArm(d, x), 6);
    expect(recalcule(c, 'eps_c')).toBeCloseTo(3.5, 6);
    expect(recalcule(c, 'eps_s')).toBeCloseTo(e.epsS * 1000, 6);
    expect(ecartsDeConcordance(c)).toEqual([]);
    expect(verifierGabaritXlsx(classeurDeCalcul(c))).toEqual([]);
  });

  it('traction quasi pure (N = -370 kN, axe hors section) : classeur conforme, sans bras de levier', () => {
    const { c } = reference(b1(-370, 0.5));
    expect(ligne(c, 'z_abaque')).toBeUndefined();
    expect(ecartsDeConcordance(c)).toEqual([]);
    expect(verifierGabaritXlsx(classeurDeCalcul(c))).toEqual([]);
  });

  it('donnees : la loi de l acier (k, eps_uk, r) figure dans le classeur', () => {
    const { c } = reference(b1(0, 20));
    const noms = c.donnees.flatMap((g) => g.lignes.map((l) => l.nom));
    for (const nom of ['k_s', 'eps_uk', 'r_eps_ud']) expect(noms).toContain(nom);
  });

  it('en anglais : concordance et gabarit au pivot A', () => {
    definirLangue('en');
    const { c } = reference(b1(-300, 2));
    expect(ecartsDeConcordance(c)).toEqual([]);
    expect(verifierGabaritXlsx(classeurDeCalcul(c))).toEqual([]);
  });
});
