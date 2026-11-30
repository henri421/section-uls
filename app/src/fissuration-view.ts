import type { EtatsDeFissuration, EtatHomogeneise } from '../../src/index';
import type { BlocService, Issue, LigneAffichee } from './service-view';
import { nonCalculee } from './service-view';
import { formatNumber } from './format';
import { sigmaCDe } from './fissuration-dessin';

/**
 * Presentation du cadre « Fissuration de la section » : la section fissure-t-elle
 * sous le moment de service, puis les deux etats homogeneises.
 *
 * Fonctions PURES, sans DOM et sans mecanique, sur le modele de
 * `state-view.ts` : elles mettent en forme ce que `etatsDeFissuration` a rendu,
 * elles ne recalculent rien.
 */

export const TITRE_FISSURATION_SECTION = 'Fissuration de la section';

const SANS_ETAT_II =
  'sans objet — section entièrement comprimée, aucun axe neutre dans la section';

function inertie(I: number): string {
  return `${formatNumber(I / 1e9, 3)}·10⁹ mm⁴`;
}

function profondeur(x: number | null): string {
  return x === null || !Number.isFinite(x)
    ? 'hors section — aucune fibre ne change de signe'
    : `${formatNumber(x, 1)} mm`;
}

/** Une phrase : la conclusion de la section, avec les deux moments. */
function phraseVerdict(e: EtatsDeFissuration): string {
  const M = Math.abs(e.Mser);
  if (e.Mcr === null) {
    return e.fissure
      ? 'La section fissure : M_cr sans objet, la fissuration n\'est pas gouvernée par le moment'
      : 'La section ne fissure pas : M_cr sans objet, la fissuration n\'est pas gouvernée par le moment';
  }
  const mser = `${formatNumber(M, 1)} kN·m`;
  const mcr = `${formatNumber(e.Mcr, 1)} kN·m`;
  return e.fissure
    ? `La section fissure : M_ser = ${mser} > M_cr = ${mcr}`
    : `La section ne fissure pas : M_ser = ${mser} ≤ M_cr = ${mcr}`;
}

function lignesEtat(nom: string, indice: string, etat: EtatHomogeneise | null, motif: string | null = null): LigneAffichee[] {
  if (etat === null) {
    return [{ libelle: `État ${nom}`, valeur: motif === null ? SANS_ETAT_II : `sans objet — ${motif}` }];
  }
  return [
    { libelle: `Axe neutre x_${indice} (état ${nom})`, valeur: profondeur(etat.x) },
    { libelle: `Inertie I_${indice} (état ${nom})`, valeur: inertie(etat.I) },
    { libelle: `Compression du béton σ_c (état ${nom})`, valeur: `${formatNumber(sigmaCDe(etat), 1)} MPa` },
    { libelle: `Traction des aciers σ_s (état ${nom})`, valeur: `${formatNumber(etat.sigmaS, 1)} MPa` },
  ];
}

/**
 * Le bloc, sur la combinaison CARACTERISTIQUE ; une ligne pour la
 * quasi-permanente quand elle est saisie, comme le bloc d'etat de fissuration.
 *
 * Le verdict est d'INFORMATION, pas de resistance : une section qui fissure
 * n'est pas defaillante (c'est l'etat normal d'une poutre en BA). Il est donc
 * toujours rendu `ok`, pour ne pas s'afficher comme un echec.
 */
export function blocFissurationSection(
  entree: Issue<EtatsDeFissuration>,
  quasiPermanente?: Issue<EtatsDeFissuration>
): BlocService {
  if (!('resultat' in entree)) return nonCalculee(TITRE_FISSURATION_SECTION, entree.motif);

  const e = entree.resultat;

  const lignes: LigneAffichee[] = [
    { libelle: 'Combinaison', valeur: 'caractéristique — celle que le §7.2 limite' },
    { libelle: 'Moment de service M_ser', valeur: `${formatNumber(e.Mser, 1)} kN·m` },
    {
      libelle: 'Moment de fissuration M_cr',
      valeur: e.Mcr === null ? 'sans objet — non gouverné par le moment' : `${formatNumber(e.Mcr, 1)} kN·m`,
    },
    { libelle: 'Coefficient d\'équivalence n', valeur: formatNumber(e.n, 1) },
    ...lignesEtat('I', 'I', e.etatI),
    ...lignesEtat('II', 'II', e.etatII, e.motifEtatII),
  ];

  if (quasiPermanente !== undefined && 'resultat' in quasiPermanente) {
    const q = quasiPermanente.resultat;
    lignes.push({
      libelle: 'Section sous quasi-permanente (§7.3)',
      valeur: q.fissure ? 'fissurée' : 'non fissurée',
    });
  }

  return {
    titre: TITRE_FISSURATION_SECTION,
    lignes,
    verdict: { ok: true, texte: phraseVerdict(e) },
    note:
      'État I : section homogénéisée non fissurée, le béton tendu travaille. État II : béton ' +
      'tendu négligé. Les axes neutres sont comptés depuis la fibre la plus comprimée ; les ' +
      'déformations suivent ε = σ / E_c avec E_c = E_s / n.',
  };
}
