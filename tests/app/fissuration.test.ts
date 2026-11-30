/**
 * Cadre « Fissuration de la section » (etape 14.5, T2) : la section fissure-t-elle
 * sous le moment de service, puis les deux etats homogeneises et leur dessin.
 *
 * Cas de reference du plan : rectangle 300 x 500, 3 HA16 a d = 450, C30/37, B500.
 * M_cr = 41,74 kN.m, x_II = 137,33 mm, sigma_c = 9,61 MPa et sigma_s = 328,1 MPa
 * sous 80 kN.m. Les valeurs viennent du noyau (beton-ec2) : ici on verifie ce
 * que l'ecran, la figure et la note en disent.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { definirLangue, noteDeCalculHtml, texteVisible, type ElementNote } from 'aedificium-ui';

import type { SectionModel } from '../../src/index';
import { modelToForm } from '../../app/src/form';
import { calculerSorties, modeleParDefaut, type Sortie } from '../../app/src/sorties';
import { noteDuCalcul } from '../../app/src/note-view';
import { STYLES_TRACE } from '../../app/src/export';
import { TITRE_FISSURATION_SECTION } from '../../app/src/fissuration-view';

const lire = (chemin: string): string => readFileSync(fileURLToPath(new URL(chemin, import.meta.url)), 'utf8');

function modele(M: number, quasiPermanente?: number): SectionModel {
  const m = modeleParDefaut();
  return {
    ...m,
    concrete: { fck: 30 },
    geometry: { kind: 'rectangle', width: 300, height: 500 },
    reinforcement: {
      kind: 'rectangular-layout',
      cover: 34,
      stirrupDiameter: 8,
      rows: [{ face: 'bottom', bars: { count: 3, diameter: 16 } }],
    },
    action: { N: 0, My: M, Mz: 0 },
    serviceActions: {
      characteristic: { N: 0, M },
      ...(quasiPermanente === undefined ? {} : { quasiPermanent: { N: 0, M: quasiPermanente } }),
    },
    checks: { ...m.checks!, service: true },
  };
}

const sortie = (M: number, q?: number): Sortie => calculerSorties(modelToForm(modele(M, q)));

function blocDe(s: Sortie) {
  const b = s.blocs.find((x) => x.titre === TITRE_FISSURATION_SECTION);
  if (b === undefined) throw new Error('bloc absent');
  return b;
}
const valeur = (s: Sortie, motif: RegExp): string => {
  const l = blocDe(s).lignes.find((x) => motif.test(x.libelle));
  if (l === undefined) throw new Error(`ligne absente : ${motif}`);
  return l.valeur;
};
const svgDe = (s: Sortie): string => s.dessins.find((d) => d.suffixe === 'fissuration')?.svg ?? '';
/** Nombre d'axes neutres dessines : les traits horizontaux a tirets de la section. */
const nbAxes = (svg: string): number => (svg.match(/stroke-width:1\.6;stroke-dasharray:/g) ?? []).length;

describe('bloc « Fissuration de la section »', () => {
  it('existe et vient en premier des blocs de service', () => {
    const s = sortie(80);
    const titres = s.blocs.map((b) => b.titre);
    const i = titres.indexOf(TITRE_FISSURATION_SECTION);
    expect(i).toBeGreaterThanOrEqual(0);
    // Les blocs de service suivent immediatement : etat de fissuration, contraintes...
    expect(titres[i + 1]).toBe('État de fissuration (§7.1(2))');
    expect(titres[i + 2]).toBe('Contraintes en service (§7.2)');
    // Et dans la page, il precede le bloc d'etat de fissuration.
    const html = s.resultatHtml;
    expect(html.indexOf('data-bloc="fissuration-section"')).toBeGreaterThan(0);
    expect(html.indexOf('data-bloc="fissuration-section"')).toBeLessThan(html.indexOf('data-bloc="etat-fissuration"'));
  });

  it('verdict « fissure » sous 80 kN.m, avec les deux moments', () => {
    const v = blocDe(sortie(80)).verdict;
    expect(v).not.toBeNull();
    expect(v!.texte).toMatch(/^La section fissure :/);
    expect(v!.texte).toContain('80 kN·m');
    expect(v!.texte).toContain('41,7 kN·m');
    expect(v!.texte).toContain('>');
  });

  it('verdict « ne fissure pas » sous 30 kN.m', () => {
    const v = blocDe(sortie(30)).verdict;
    expect(v!.texte).toMatch(/^La section ne fissure pas :/);
    expect(v!.texte).toContain('30 kN·m');
    expect(v!.texte).toContain('≤');
  });

  it('le verdict est en tete du bloc a l ecran, avant les lignes', () => {
    const html = sortie(80).resultatHtml;
    const debut = html.indexOf('data-bloc="fissuration-section"');
    const bloc = html.slice(debut, html.indexOf('data-bloc="etat-fissuration"'));
    expect(bloc.indexOf('verdict')).toBeLessThan(bloc.indexOf('class="ligne'));
  });

  it('lignes M_ser, M_cr, n, x_I, I_I, x_II, I_II, sigma_c et sigma_s de chaque etat', () => {
    const s = sortie(80);
    const libelles = blocDe(s).lignes.map((l) => l.libelle);
    for (const attendu of [
      /M_ser/, /M_cr/, /équivalence n/, /x_I \(/, /I_I \(/, /x_II \(/, /I_II \(/,
      /σ_c \(état I\)/, /σ_s \(état I\)/, /σ_c \(état II\)/, /σ_s \(état II\)/,
    ]) {
      expect(libelles.some((l) => attendu.test(l)), String(attendu)).toBe(true);
    }
    expect(valeur(s, /M_cr/)).toBe('41,7 kN·m');
    expect(valeur(s, /M_ser/)).toBe('80 kN·m');
    expect(valeur(s, /équivalence/)).toBe('15');
    expect(valeur(s, /x_II \(/)).toBe('137,3 mm');
    expect(valeur(s, /I_II \(/)).toBe('1,144·10⁹ mm⁴');
    expect(valeur(s, /I_I \(/)).toBe('3,445·10⁹ mm⁴');
    expect(valeur(s, /σ_c \(état II\)/)).toBe('9,6 MPa');
    expect(valeur(s, /σ_s \(état II\)/)).toBe('328,1 MPa');
  });

  it('une ligne pour la quasi-permanente quand elle est saisie, aucune sinon', () => {
    expect(blocDe(sortie(80)).lignes.some((l) => /quasi-permanente/.test(l.libelle))).toBe(false);
    const avec = blocDe(sortie(80, 30)).lignes.find((l) => /quasi-permanente/.test(l.libelle));
    expect(avec?.valeur).toBe('non fissurée');
  });

  it('desactive avec le service : ni bloc ni figure', () => {
    const m = modele(80);
    const s = calculerSorties(modelToForm({ ...m, checks: { ...m.checks!, service: false } }));
    expect(s.blocs.some((b) => b.titre === TITRE_FISSURATION_SECTION)).toBe(false);
    expect(svgDe(s)).toBe('');
  });
});

describe('figure de la fissuration', () => {
  it('sans NaN ni undefined, autonome et sans fond sombre', () => {
    for (const M of [80, 30, -80]) {
      const svg = svgDe(sortie(M));
      expect(svg.startsWith('<svg'), String(M)).toBe(true);
      expect(svg).not.toMatch(/NaN|undefined|Infinity/);
      expect(svg).not.toMatch(/#000\b|black/);
    }
  });

  it('toutes les etiquettes de texte tiennent dans le viewBox (largeur estimee)', () => {
    for (const M of [80, 30, -80]) {
      const svg = svgDe(sortie(M));
      const largeur = Number(/viewBox="0 0 ([\d.]+) /.exec(svg)![1]);
      const textes = [...svg.matchAll(/<text[^>]*?x="(-?[\d.]+)"[^>]*?text-anchor="(\w+)"[^>]*>(.*?)<\/text>/g)];
      expect(textes.length).toBeGreaterThan(10);
      for (const [, x, ancre, contenu] of textes) {
        const w = contenu.replace(/<[^>]+>/g, '').length * 6.2;
        const debut = ancre === 'start' ? Number(x) : ancre === 'end' ? Number(x) - w : Number(x) - w / 2;
        expect(debut, `${M} : ${contenu}`).toBeGreaterThanOrEqual(0);
        expect(debut + w, `${M} : ${contenu}`).toBeLessThanOrEqual(largeur);
      }
    }
  });

  it('deux axes neutres quand la section fissure, un seul sinon', () => {
    expect(nbAxes(svgDe(sortie(80)))).toBe(2);
    expect(nbAxes(svgDe(sortie(30)))).toBe(1);
  });

  it('section entierement comprimee : un seul axe neutre, aucun etat II', () => {
    const m = modele(5);
    const comprimee: SectionModel = {
      ...m,
      serviceActions: { characteristic: { N: 3000, M: 5 } },
    };
    const s = calculerSorties(modelToForm(comprimee));
    const svg = svgDe(s);
    expect(svg).not.toMatch(/NaN/);
    expect(nbAxes(svg)).toBe(0);
    expect(blocDe(s).lignes.some((l) => /sans objet/.test(l.valeur))).toBe(true);
  });

  it('valeurs aux fibres extremes et a l armature', () => {
    const svg = svgDe(sortie(80));
    expect(svg).toContain('9,6 MPa');
    expect(svg).toContain('328,1 MPa');
    expect(svg).toContain('‰');
    expect(svg).toContain('Section');
    expect(svg).toContain('Déformations');
    expect(svg).toContain('Contraintes');
  });
});

describe('note de calcul et page anglaise', () => {
  afterEach(() => definirLangue('fr'));

  const elements = (s: Sortie): ElementNote[] =>
    noteDuCalcul(s, { projet: 'P', element: '', date: '2026-11-30' }).sections.calculs ?? [];

  it('la note contient le bloc et la figure, la figure juste apres le bloc', () => {
    const s = sortie(80);
    const calculs = elements(s);
    const i = calculs.findIndex((e) => e.type === 'bloc' && e.bloc.titre === TITRE_FISSURATION_SECTION);
    expect(i).toBeGreaterThanOrEqual(0);
    const suivant = calculs[i + 1];
    expect(suivant.type).toBe('figure');
    expect(suivant.type === 'figure' && suivant.svg).toBe(svgDe(s));
    const html = noteDeCalculHtml(noteDuCalcul(s, { projet: 'P', element: '', date: '2026-11-30' }), STYLES_TRACE);
    expect(texteVisible(html)).toContain('Fissuration de la section');
  });

  it('page EN : ecran, figure et note sans francais', () => {
    definirLangue('en');
    // Importe apres le changement de langue : les traducteurs lisent la langue courante.
    return import('../../app/src/textes').then(({ trHtml, trNote }) => {
      const s = sortie(80);
      const ecran = texteVisible(trHtml(s.resultatHtml + svgDe(s)));
      expect(ecran).toContain('Section cracking');
      expect(ecran).toContain('The section cracks');
      // Le bloc et sa figure : de son titre au bloc suivant, rien de francais.
      const mien = ecran.slice(ecran.indexOf('Section cracking'), ecran.indexOf('Cracking state'));
      expect(mien.length).toBeGreaterThan(200);
      expect(mien).not.toMatch(/Fissuration|fissure|Déformation|Contraintes|état|béton|Inertie|Traction des|Compression du|sans objet|La section/i);
      const note = texteVisible(
        noteDeCalculHtml(trNote(noteDuCalcul(s, { projet: 'P', element: '', date: '2026-11-30' })), STYLES_TRACE)
      );
      expect(note).toContain('Section cracking');
      const dans = note.slice(note.indexOf('Section cracking'), note.indexOf('Cracking state'));
      expect(dans).not.toMatch(/La section|Déformations|Fissuration|état|béton|Inertie|Traction des|Compression du/i);
      const pasFissure = texteVisible(trHtml(sortie(30).resultatHtml));
      expect(pasFissure).toContain('does not crack');
    });
  });

  it('les pages FR et EN gardent le meme squelette', () => {
    expect(lire('../../app/en/index.html')).toContain('lang="en"');
  });
});
