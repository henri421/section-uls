// Tests d'acceptation (PLAN-acier-incline.md, T2 et T3).
// Option acier a branche inclinee (EN 1992-1-1 §3.2.7(2) a)), calculee par beton-ec2 v0.9.0.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  FORMAT_VERSION, SUPPORTED_FORMAT_VERSIONS, ENGINE_VERSION,
  capacityAtAngle, interactionDiagramNM, parseModel, resolveModel, serializeModel,
} from '../src/index';
import type { SectionModel } from '../src/index';
import { formToModel, modelToForm, FormError } from '../app/src/form';
import { calculerSorties } from '../app/src/sorties';
import { blocsDEntree } from '../app/src/note-view';
import { blocsFlexionUls } from '../app/src/uls-view';
import { etatUltime } from '../app/src/lever-arm';

const AIRE_HA16 = Math.PI * 64;
const CLASSE_B = { k: 1.08, epsUk: 0.05 };

/** Poteau B1 de la note SCIA : 300 x 400, 4 HA16 a 51 mm des faces, C30/37, B500B. */
function b1(inclinee: boolean, action: SectionModel['action'] = { N: 0, My: 0, Mz: 0 }): SectionModel {
  return {
    formatVersion: FORMAT_VERSION,
    engineVersion: ENGINE_VERSION,
    name: 'B1',
    norm: { name: 'EC2_recommended', gammaC: 1.5, gammaS: 1.15, alphaCc: 1, nBands: 200 },
    concrete: { fck: 30 },
    steel: { fyk: 500, Es: 200000, ...(inclinee ? { inclined: CLASSE_B } : {}) },
    geometry: { kind: 'rectangle', width: 300, height: 400 },
    reinforcement: {
      kind: 'bars',
      bars: [[-99, -149], [99, -149], [-99, 149], [99, 149]].map(([y, z]) => ({ y, z, area: AIRE_HA16 })),
    },
    action,
  };
}

type S = ReturnType<typeof calculerSorties>;
const etatDe = (s: S) =>
  s.resultat.neutralAxis === null ? null : capacityAtAngle(s.resolu.section, s.resultat.neutralAxis.angle, s.resolu.action.N, s.resolu.norm);

const PARAMETRES = { n: 15, wMax: 0.3, beta: 0.5, crackingMode: 'auto' as const, crackingFctEff: undefined };

describe('T2 format et resolution', () => {
  it('format 6, versions 1 a 6 lues', () => {
    expect(FORMAT_VERSION).toBe(6);
    expect(SUPPORTED_FORMAT_VERSIONS).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('aller-retour : branche inclinee et rapport eps_ud / eps_uk conserves', () => {
    const m = b1(true);
    m.norm = { ...m.norm, name: 'EC2_personnalise', epsUdRatio: 0.8 };
    const relu = parseModel(serializeModel(m));
    expect(relu.steel.inclined).toEqual(CLASSE_B);
    expect(relu.norm.epsUdRatio).toBe(0.8);
  });

  it('palier : rien d ecrit, un fichier ancien se relit sans branche inclinee', () => {
    const texte = serializeModel(b1(false));
    expect(texte).not.toMatch(/inclined|epsUdRatio/);
    const ancien = JSON.parse(texte);
    ancien.formatVersion = 5;
    const relu = parseModel(JSON.stringify(ancien));
    expect(relu.steel.inclined).toBeUndefined();
    expect(resolveModel(relu).ductilite).toBeNull();
  });

  it('refus a la lecture : k negatif, eps_uk nul, rapport hors ]0 ; 1]', () => {
    const base = JSON.parse(serializeModel(b1(true)));
    expect(() => parseModel(JSON.stringify({ ...base, steel: { ...base.steel, inclined: { k: -1, epsUk: 0.05 } } }))).toThrow();
    expect(() => parseModel(JSON.stringify({ ...base, steel: { ...base.steel, inclined: { k: 1.08, epsUk: 0 } } }))).toThrow();
    expect(() => parseModel(JSON.stringify({ ...base, norm: { ...base.norm, epsUdRatio: 1.2 } }))).toThrow();
  });

  it('ductilite : eps_ud = 0,9 eps_uk par defaut, rapport du profil sinon', () => {
    expect(resolveModel(b1(true)).ductilite).toEqual({ k: 1.08, epsUk: 0.05, epsUd: 0.045 });
    expect(resolveModel(b1(false)).ductilite).toBeNull();
    const m = b1(true);
    m.norm = { ...m.norm, epsUdRatio: 0.8 };
    expect(resolveModel(m).ductilite?.epsUd).toBeCloseTo(0.04, 12);
  });

  it('poteau B1, traction pure : 374,7 kN avec la branche inclinee (SCIA), 349,7 kN au palier', () => {
    const nMin = (m: SectionModel) => {
      const r = resolveModel(m);
      return Math.min(...interactionDiagramNM(r.section, r.norm, { steps: 120 }).map((p) => p.N));
    };
    expect(nMin(b1(true))).toBeCloseTo(-374.722, 2);
    expect(nMin(b1(false))).toBeCloseTo(-349.673, 2);
  });

  it('N_Ed = -370 kN : verifie avec la branche inclinee, hors domaine au palier', () => {
    const avec = calculerSorties(modelToForm(b1(true, { N: -370, My: 0.5, Mz: 0 })));
    expect(avec.resultat.M_Rd).not.toBeNull();
    const sans = calculerSorties(modelToForm(b1(false, { N: -370, My: 0.5, Mz: 0 })));
    expect(sans.resultat.M_Rd).toBeNull();
  });
});

describe('T3 saisie, note et vue', () => {
  it('saisie : palier par defaut, k = 1,08 et eps_uk = 50 permille preremplis', () => {
    const f = modelToForm(b1(false));
    expect(f.branche_acier).toBe('horizontale');
    expect(f.k_acier.replace(',', '.')).toBe('1.08');
    expect(f.eps_uk).toBe('50');
    expect(f.r_eps_ud.replace(',', '.')).toBe('0.9');
    const m = formToModel(f);
    expect(m.steel.inclined).toBeUndefined();
    expect(m.norm.epsUdRatio).toBeUndefined();
  });

  it('saisie : branche inclinee lue avec eps_uk en permille ; k exige', () => {
    const f = { ...modelToForm(b1(false)), branche_acier: 'inclinee' as const, k_acier: '1,15', eps_uk: '75' };
    expect(formToModel(f).steel.inclined).toEqual({ k: 1.15, epsUk: 0.075 });
    expect(formToModel(modelToForm(b1(true))).steel.inclined).toEqual(CLASSE_B);
    expect(() => formToModel({ ...f, k_acier: '' })).toThrow(FormError);
  });

  it('rapport r different de 0,9 avec la branche inclinee : profil personnalise', () => {
    const f = { ...modelToForm(b1(true)), r_eps_ud: '0,8' };
    const m = formToModel(f);
    expect(m.norm.epsUdRatio).toBe(0.8);
    expect(m.norm.name).toBe('EC2_personnalise');
    expect(formToModel(modelToForm(b1(true))).norm.name).toBe('EC2_recommended');
  });

  it('note : la loi de l acier est dite, avec sa clause', () => {
    const texte = (m: SectionModel) => JSON.stringify(blocsDEntree(m, resolveModel(m), PARAMETRES));
    expect(texte(b1(false))).toMatch(/3\.2\.7\(2\) b\)/);
    const incl = texte(b1(true));
    expect(incl).toMatch(/3\.2\.7\(2\) a\)/);
    expect(incl).toMatch(/1,08/);
    expect(incl).toMatch(/45 ‰|45,0 ‰/);
  });

  it('pivot A : x < x_AB donne eps_s = eps_ud ; palier inchange', () => {
    const beton = { epsC2: 0.002, epsCu2: 0.0035 };
    const a = etatUltime(10, 349, 400, beton, 0.045);
    expect(a.pivot).toBe('A');
    expect(a.epsS).toBeCloseTo(0.045, 12);
    expect(a.epsC).toBeCloseTo((0.045 * 10) / 339, 12);
    expect(etatUltime(10, 349, 400, beton)).toEqual({ pivot: 'B', epsC: 0.0035, epsS: (0.0035 * 339) / 10 });
    expect(etatUltime(30, 349, 400, beton, 0.045).pivot).toBe('B');
  });

  it('vue ELU au pivot A : pivot A dit, pas de z = d - 0,4x', () => {
    const s = calculerSorties(modelToForm(b1(true, { N: -300, My: 2, Mz: 0 })));
    const texte = JSON.stringify(blocsFlexionUls(s.resolu, s.resultat, etatDe(s)));
    expect(texte).toMatch(/A — acier à ε_ud/);
    expect(texte).not.toMatch(/z = d − 0,4x","valeur/);
    expect(texte).not.toMatch(/Pas de pivot A/);
    const palier = calculerSorties(modelToForm(b1(false, { N: 0, My: 2, Mz: 0 })));
    expect(JSON.stringify(blocsFlexionUls(palier.resolu, palier.resultat, etatDe(palier)))).toMatch(/Pas de pivot A/);
  });

  it('formulaire : champs de la loi de l acier et du rapport r', () => {
    const main = readFileSync(fileURLToPath(new URL('../app/src/main.ts', import.meta.url)), 'utf8');
    for (const champ of ['branche_acier', 'k_acier', 'eps_uk', 'r_eps_ud']) expect(main).toContain(`'${champ}'`);
  });
});
