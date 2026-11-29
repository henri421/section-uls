/**
 * Classeur Excel de la flexion ELU (fiche 11.3, T5). MODE VALEURS : l'axe
 * neutre, la capacite et les resultantes sont des valeurs figees du noyau ;
 * les resistances de calcul, le moment sollicitant et la verification sont des
 * formules. On controle la concordance des formules avec le noyau, la
 * conformite au gabarit, et que les valeurs figees sont celles du noyau.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { classeurDeCalcul, constatsAffichage, definirLangue, ecartsDeConcordance, verifierGabaritXlsx } from 'aedificium-ui';
import type { ClasseurCalcul } from 'aedificium-ui';
import type { SectionModel } from '../src/index';
import { modelToForm } from '../app/src/form';
import { calculerSorties, modeleParDefaut } from '../app/src/sorties';
import { classeurDuCalcul, fichierExcel, TYPE_XLSX } from '../app/src/excel';

const INFOS = { titre: 'Section ULS', projet: 'Hall', element: 'Poteau P1', date: '2026-11-21' };

function avec(action: SectionModel['action'], extra: Partial<SectionModel> = {}): SectionModel {
  return { ...modeleParDefaut(), action, ...extra };
}

const CERCLE: Partial<SectionModel> = {
  geometry: { kind: 'circle', diameter: 500 },
  reinforcement: { kind: 'circular-cage', cover: 40, barDiameter: 16, count: 10 },
};
const POLYGONE: Partial<SectionModel> = {
  geometry: {
    kind: 'polygon',
    vertices: [{ y: -200, z: -300 }, { y: 200, z: -300 }, { y: 200, z: 300 }, { y: -200, z: 300 }],
  },
  reinforcement: { kind: 'bars', bars: [{ y: -150, z: 250, area: 314.16 }, { y: 150, z: 250, area: 314.16 }, { y: -150, z: -250, area: 314.16 }, { y: 150, z: -250, area: 314.16 }] },
};

const CAS: Array<[string, SectionModel]> = [
  ['par defaut (flexion deviee)', modeleParDefaut()],
  ['flexion droite', avec({ N: 500, My: 80, Mz: 0 })],
  ['non conforme', avec({ N: 500, My: 900, Mz: 0 })],
  ['traction', avec({ N: -300, My: 20, Mz: 0 })],
  ['compression forte (pivot C)', avec({ N: 3500, My: 30, Mz: 0 })],
  ['cercle', avec({ N: 400, My: 60, Mz: 0 }, CERCLE)],
  ['polygone', avec({ N: 200, My: 50, Mz: 0 }, POLYGONE)],
];

function classeur(m: SectionModel): ClasseurCalcul {
  return classeurDuCalcul(calculerSorties(modelToForm(m)), INFOS);
}

afterEach(() => definirLangue('fr'));

describe('classeur de la flexion ELU', () => {
  for (const [nom, m] of CAS) {
    it(`concordance des formules avec le noyau : ${nom}`, () => {
      expect(ecartsDeConcordance(classeur(m))).toEqual([]);
    });
    it(`conforme au gabarit : ${nom}`, () => {
      expect(verifierGabaritXlsx(classeurDeCalcul(classeur(m)))).toEqual([]);
    });
  }

  it('la verification porte le moment sollicitant et le moment resistant du noyau', () => {
    const s = calculerSorties(modelToForm(avec({ N: 500, My: 900, Mz: 0 })));
    const c = classeurDuCalcul(s, INFOS);
    expect(c.verifications).toHaveLength(1);
    const v = c.verifications[0];
    expect(v.sollicitation).toBe('M_Ed');
    expect(v.resistance).toBe('M_Rd');
    expect(v.valeurSollicitation).toBeCloseTo(900, 9);
    expect(v.valeurResistance).toBeCloseTo(Math.hypot(s.resultat.M_Rd!.y, s.resultat.M_Rd!.z), 9);
    expect(v.valeurSollicitation / v.valeurResistance).toBeCloseTo(s.resultat.utilization, 6);
    expect(s.resultat.ok).toBe(false);
  });

  it('les valeurs figees sont celles du noyau, sans formule', () => {
    const s = calculerSorties(modelToForm(modeleParDefaut()));
    const c = classeurDuCalcul(s, INFOS);
    const lignes = c.calcul.flatMap((g) => g.lignes);
    const figee = (nom: string) => lignes.find((l) => l.nom === nom);
    expect(figee('M_Rdy')?.formule).toBeUndefined();
    expect(figee('M_Rdy')?.valeur).toBeCloseTo(s.resultat.M_Rd!.y, 9);
    expect(figee('M_Rdz')?.valeur).toBeCloseTo(s.resultat.M_Rd!.z, 9);
    expect(figee('e_n')?.valeur).toBeCloseTo(s.resultat.neutralAxis!.offset, 9);
    expect(figee('z_r')?.valeur).toBeCloseTo(s.resultat.leverArm!, 9);
    expect(figee('M_Rd')?.formule).toBeDefined();
    expect(figee('f_cd')?.valeur).toBeCloseTo(s.resolu.concrete.fcd, 9);
    expect(figee('f_yd')?.valeur).toBeCloseTo(s.resolu.steel.fyd, 9);
    expect(lignes.filter((l) => l.formule === undefined).length).toBeGreaterThan(5);
  });

  it('les formules ne renvoient qu aux noms definis, sans doublon', () => {
    for (const [, m] of CAS) {
      const c = classeur(m);
      const noms = [...c.donnees.flatMap((g) => g.lignes.map((l) => l.nom)), ...c.calcul.flatMap((g) => g.lignes.map((l) => l.nom))].filter((n): n is string => n !== undefined);
      expect(new Set(noms.map((n) => n.toLowerCase())).size).toBe(noms.length);
    }
  });

  it('une section hors domaine ne rend que les donnees', () => {
    const s = calculerSorties(modelToForm(avec({ N: 90000, My: 10, Mz: 0 })));
    const c = classeurDuCalcul(s, INFOS);
    expect(c.donnees.length).toBeGreaterThan(0);
    expect(c.verifications).toEqual([]);
    expect(verifierGabaritXlsx(classeurDeCalcul(c))).toEqual([]);
  });

  it('nom de fichier et type', () => {
    const f = fichierExcel(classeur(modeleParDefaut()));
    expect(f.nom).toBe('section-uls_Poteau-P1_flexion-elu_2026-11-21.xlsx');
    expect(f.octets.length).toBeGreaterThan(1000);
    expect(TYPE_XLSX).toContain('spreadsheetml');
  });

  it('en anglais : concordance, gabarit, aucun libelle francais', () => {
    definirLangue('en');
    for (const [, m] of CAS) {
      const c = classeur(m);
      expect(ecartsDeConcordance(c)).toEqual([]);
      expect(verifierGabaritXlsx(classeurDeCalcul(c))).toEqual([]);
      const textes = [
        ...c.donnees.flatMap((g) => [g.titre, ...g.lignes.flatMap((l) => [l.grandeur, String(l.valeur), l.source ?? ''])]),
        ...c.calcul.flatMap((g) => [g.titre, ...g.lignes.flatMap((l) => [l.grandeur, l.clause ?? ''])]),
        ...c.verifications.flatMap((v) => [v.nom, v.clause ?? '']),
      ].join('\n');
      expect(constatsAffichage(textes, { langue: 'en' })).toEqual([]);
      expect(textes.replace(/[‰·²³°≤≥√ρεθσα-ωΑ-Ω−]/g, '')).not.toMatch(/[éèêàçùô]/);
      expect(textes).not.toMatch(/Résist|Sollicit|Armatures|Équilibre|Géométrie|Matériaux|Flexion|Coefficient de|Hauteur utile/);
    }
  });
});
