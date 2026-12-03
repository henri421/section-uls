/**
 * Infobulles d'aide des champs (aedificium-ui, `brancherAides`) : chaque cle posee sur un
 * libelle a son texte dans les deux langues, aucune aide n'est orpheline, et le texte anglais
 * ne contient pas de francais. Test du banc local : sans DOM, sur les pages et le HTML genere.
 */

import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { clesDAide, constatsAffichage, definirLangue, texteVisible } from 'aedificium-ui';
import { aide, CLES_AIDE } from '../../app/src/aides';


afterEach(() => definirLangue('fr'));

/** Mots du metier en francais, qui trahiraient un texte non traduit. */
const FRANCAIS = /(?<![\p{L}])(paroi|butée|appui|couche|effort|semelle|pieux?|remblai|talus|valeur|nappe|fiche|mur|radier|armatures?|tassement|poids|frottement|résistance|épaisseur|largeur|hauteur|profondeur|recommandée?s?)(?![\p{L}])/giu;

const lire = (chemin: string): string => readFileSync(new URL(chemin, import.meta.url), 'utf8');
const FR = lire('../../app/index.html');
const EN = lire('../../app/en/index.html');

/** HTML des libelles generes par l'app (listes, tableaux). */
const generes = (): string => ['name', 'fck', 'fyk', 'Es', 'branche_acier', 'k_acier', 'eps_uk', 'r_eps_ud', 'geometryKind', 'width', 'height', 'diameter', 'segments', 'vertices', 'reinforcementKind', 'cover', 'stirrupDiameter', 'cageBarDiameter', 'cageCount', 'cageRotationOffset', 'lit.face', 'lit.d', 'lit.diameter', 'lit.useSpacing', 'lit.maxSpacing', 'lit.count', 'lit.fromY', 'lit.fromZ', 'lit.toY', 'lit.toZ', 'lit.excludeEndpoints', 'barre.y', 'barre.z', 'barre.diameter', 'checkSectionState', 'checkService', 'checkShear', 'checkDetailing', 'checkRestraint', 'restraintReferential', 'N', 'My', 'Mz', 'elementType', 'V_Ed', 'Asw', 'sCadres', 'fywk', 'cotTheta', 'serviceCarN', 'serviceCarM', 'serviceQpN', 'serviceQpM', 'serviceN', 'crackWMax', 'curvatureBeta', 'crackingMode', 'crackingFctEff', 'restraintType', 'fctEff', 'sigmaSZwang', 'restraintMethod', 'thicknessConvention', 'impFctEff', 'impD1', 'impHcEff', 'impK', 'impKc', 'impAct', 'impAcEff', 'impSigmaS', 'meyerH', 'meyerD1', 'meyerDs', 'meyerWk', 'meyerFctm', 'meyerKzt', 'meyerCas', 'meyerBridage', 'meyerKmode', 'annexe', 'gammaC', 'gammaS', 'alphaCc', 'nBands', 'peauCount', 'peauDiameter', 'peauZFrom', 'peauZTo'].map((c) => `<span data-aide="${c}"></span>`).join('');

describe('infobulles des champs', () => {
  it('les deux pages portent les memes cles, et toutes ont un texte', () => {
    const fr = clesDAide(FR);
    expect(fr.length).toBeGreaterThanOrEqual(0);
    expect(clesDAide(EN)).toEqual(fr);
    for (const cle of fr) expect(aide(cle), cle).toBeTruthy();
  });

  it('cles des libelles generes : un texte en francais et en anglais', () => {
    for (const langue of ['fr', 'en'] as const) {
      definirLangue(langue);
      for (const cle of clesDAide(generes())) expect(aide(cle), `${langue} ${cle}`).toBeTruthy();
    }
  });

  it('chaque cle du dictionnaire est posee quelque part (aucune aide orpheline)', () => {
    const posees = new Set([...clesDAide(FR), ...clesDAide(generes())]);
    expect(CLES_AIDE.filter((c) => !posees.has(c))).toEqual([]);
  });

  it('textes anglais sans francais, textes francais sans defaut d affichage', () => {
    definirLangue('en');
    const en = CLES_AIDE.map((c) => texteVisible(aide(c) ?? '')).join(' | ');
    expect(constatsAffichage(en, { langue: 'en' })).toEqual([]);
    expect(en.match(FRANCAIS) ?? []).toEqual([]);
    definirLangue('fr');
    const fr = CLES_AIDE.map((c) => texteVisible(aide(c) ?? '')).join(' | ');
    expect(constatsAffichage(fr)).toEqual([]);
  });

  it('les textes different selon la langue', () => {
    definirLangue('fr');
    const fr = CLES_AIDE.map((c) => aide(c));
    definirLangue('en');
    const en = CLES_AIDE.map((c) => aide(c));
    expect(CLES_AIDE.filter((_, i) => fr[i] === en[i])).toEqual([]);
  });
});
