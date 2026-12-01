// Tests d'acceptation (beton-ec2/PLAN-verificateurs-partages.md, T6). A ne pas modifier par l'executant.
// A_s,requis du lit le plus tendu, en flexion droite, par armatureRequise de beton-ec2.
import { describe, expect, it } from 'vitest';
import { FORMAT_VERSION, ENGINE_VERSION, resolveModel, verifySection } from '../../src/index';
import type { SectionModel } from '../../src/index';
import { armatureRequiseSection, blocArmatureRequise, TITRE_ARMATURE_REQUISE } from '../../app/src/armature-requise';
import { calculerSorties } from '../../app/src/sorties';

type Rang = { face: 'bottom' | 'top'; bars: { count: number; diameter: number } };

/** Poutre 300 x 500, C25/30, B500, alpha_cc = 1 ; d = 500 - 30 - 8 - 10 = 452 mm pour des HA20. */
function poutre(My: number, rows: Rang[], N = 0, Mz = 0): SectionModel {
  return {
    formatVersion: FORMAT_VERSION,
    engineVersion: ENGINE_VERSION,
    name: 'Poutre',
    norm: { name: 'EC2_recommended', gammaC: 1.5, gammaS: 1.15, alphaCc: 1, nBands: 200 },
    concrete: { fck: 25 },
    steel: { fyk: 500, Es: 200000 },
    geometry: { kind: 'rectangle', width: 300, height: 500 },
    reinforcement: { kind: 'rectangular-layout', cover: 30, stirrupDiameter: 8, rows },
    action: { N, My, Mz },
  };
}
const BAS: Rang = { face: 'bottom', bars: { count: 3, diameter: 20 } };
const HAUT: Rang = { face: 'top', bars: { count: 3, diameter: 20 } };
const a20 = Math.PI * 100;

/**
 * Calcul a la main, parabole-rectangle (f_ck <= 50) : resultante 17/21 f_cd b x a 99/238 x de la fibre
 * comprimee ; acier plastifie (verifie : x/d = 0,2). M = (17/21) f_cd b x (d - 99/238 x), A_s = (17/21) f_cd b x / f_yd.
 */
function aLaMain(M_kNm: number, d: number): number {
  const fcd = 25 / 1.5;
  const fyd = 500 / 1.15;
  const k = (17 / 21) * fcd * 300;
  const beta = 99 / 238;
  const M = M_kNm * 1e6;
  const x = (k * d - Math.sqrt((k * d) ** 2 - 4 * k * beta * M)) / (2 * k * beta);
  return (k * x) / fyd;
}

describe('T6 A_s,requis du lit le plus tendu (section-uls)', () => {
  it('flexion positive, un lit inferieur : valeur a la main a 0,5 % pres', () => {
    const a = armatureRequiseSection(resolveModel(poutre(150, [BAS])));
    expect(a.statut).toBe('simple');
    expect(a.lit).not.toBeNull();
    expect(a.lit?.nBarres).toBe(3);
    expect(a.lit?.aireEnPlace).toBeCloseTo(3 * a20, 6);
    expect(a.lit?.profondeur).toBeCloseTo(452, 6);
    const attendu = aLaMain(150, 452); // 831,6 mm² (x = 89,3 mm, x/d = 0,198)
    expect(Math.abs(a.As - attendu) / attendu).toBeLessThan(5e-3);
    expect(a.M_Rd).toBeCloseTo(150, 3);
  });

  it('flexion negative, un lit superieur : meme aire par symetrie, lit pris en haut', () => {
    const pos = armatureRequiseSection(resolveModel(poutre(150, [BAS])));
    const neg = armatureRequiseSection(resolveModel(poutre(-150, [HAUT])));
    expect(neg.statut).toBe('simple');
    expect(neg.lit?.profondeur).toBeCloseTo(452, 6);
    expect(Math.abs(neg.As - pos.As) / pos.As).toBeLessThan(1e-4);
  });

  it('deux lits : seul le lit tendu varie, et la section ainsi armee resiste exactement a M_Ed', () => {
    const resolu = resolveModel(poutre(150, [BAS, HAUT]));
    const a = armatureRequiseSection(resolu);
    expect(a.statut).toBe('simple');
    expect(a.lit?.profondeur).toBeCloseTo(452, 6);
    const zLit = Math.max(...resolu.section.rebars.map((r) => r.z));
    const section = {
      ...resolu.section,
      rebars: resolu.section.rebars.map((r) => (Math.abs(r.z - zLit) < 1e-6 ? { ...r, area: a.As / 3 } : r)),
    };
    const v = verifySection(section, { N: 0, My: 150, Mz: 0 }, resolu.norm, { mode: 'constant-N' });
    expect(v.utilization).toBeCloseTo(1, 3);
  });

  it('moment nul : sans acier', () => {
    const a = armatureRequiseSection(resolveModel(poutre(0, [BAS])));
    expect(a.statut).toBe('sans-acier');
    expect(a.As).toBe(0);
  });

  it('compression forte et petit moment : aucune armature tendue necessaire', () => {
    const a = armatureRequiseSection(resolveModel(poutre(10, [BAS], 500)));
    expect(a.statut).toBe('simple');
    expect(a.As).toBeLessThan(1);
  });

  it('moment hors de portee du beton comprime : hors domaine, au-dela de 0,08 A_c', () => {
    const a = armatureRequiseSection(resolveModel(poutre(2000, [BAS])));
    expect(a.statut).toBe('hors-domaine');
    expect(a.As).toBe(Infinity);
    const b = blocArmatureRequise(a);
    expect(b.lignes.map((l) => l.valeur).join(' ')).toMatch(/hors domaine/);
    expect(b.lignes.map((l) => l.valeur).join(' ')).not.toMatch(/Infinity|NaN/);
  });

  it('flexion deviee : non calcule, et dit pourquoi', () => {
    const a = armatureRequiseSection(resolveModel(poutre(150, [BAS], 0, 20)));
    expect(a.statut).toBe('sans-objet');
    expect(a.motif).toMatch(/déviée/);
    const b = blocArmatureRequise(a);
    expect(b.note).toMatch(/déviée/);
    expect(b.lignes.map((l) => l.valeur).join(' ')).not.toMatch(/\d+ mm²/);
  });

  it('bloc : lit, aire requise, rapport a l aire en place ; ni verdict ni taux', () => {
    const a = armatureRequiseSection(resolveModel(poutre(150, [BAS])));
    const b = blocArmatureRequise(a);
    expect(b.titre).toBe(TITRE_ARMATURE_REQUISE);
    expect(b.verdict).toBeNull();
    expect(b.taux).toBeUndefined();
    const texte = b.lignes.map((l) => `${l.libelle} ${l.valeur}`).join(' | ');
    expect(texte).toContain('A_s,requis');
    expect(texte).toMatch(/3 barres/);
    expect(texte).toMatch(/942/); // 3 HA20 en place
    expect(texte).toMatch(/0,88/); // 831,6 / 942,5
  });

  it('ecran, CSV et note : le bloc suit ceux de la flexion ELU', () => {
    const titres = calculerSorties(etatPour(poutre(150, [BAS]))).blocs.map((b) => b.titre);
    expect(titres).toContain(TITRE_ARMATURE_REQUISE);
    expect(titres.indexOf(TITRE_ARMATURE_REQUISE)).toBeGreaterThan(titres.indexOf('Flexion ELU'));
  });
});

// L'etat du formulaire est construit depuis le modele par la fonction de l'app.
import { modelToForm } from '../../app/src/form';
function etatPour(m: SectionModel) {
  return modelToForm(m);
}
