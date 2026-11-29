/**
 * Classeur Excel du calcul courant (fiche 11.3). Module PUR : la description
 * vient de `formules.ts`, la mise en page d'aedificium-ui ; ici, seulement le
 * cartouche et la traduction des libelles (ecrits en francais).
 */

import { classeurDeCalcul, nomDeFichierXlsx, type CartoucheXlsx, type ClasseurCalcul } from 'aedificium-ui';
import { annexeDuNom } from './annexe';
import { classeurSection } from './formules';
import type { Sortie } from './sorties';
import { tr } from './textes';
import { VERSION_OUTIL } from './version';

export const TYPE_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Classeur traduit dans la langue courante. */
export function classeurDuCalcul(sortie: Sortie, infos: { titre: string; projet: string; element: string; date: string }): ClasseurCalcul {
  const lu = annexeDuNom(sortie.resolu.norm.name) === 'lu';
  const element = infos.element.trim() !== '' ? infos.element : (sortie.modele.name ?? '').trim() || tr('Section');
  const cartouche: CartoucheXlsx = {
    titre: infos.titre,
    projet: infos.projet,
    element,
    outil: 'section-uls',
    version: VERSION_OUTIL,
    norme: lu ? 'EN 1992-1-1:2004, ILNAS-EN 1992-1-1/AN-LU:2020' : 'EN 1992-1-1:2004',
    date: infos.date,
  };
  const c = classeurSection(sortie.modele, sortie.resolu, sortie.resultat, cartouche);
  const p = (t: string | undefined): string | undefined => (t === undefined ? t : tr(t));
  return {
    ...c,
    donnees: c.donnees.map((g) => ({
      titre: tr(g.titre),
      lignes: g.lignes.map((l) => ({ ...l, grandeur: tr(l.grandeur), source: p(l.source), valeur: typeof l.valeur === 'string' ? tr(l.valeur) : l.valeur })),
    })),
    calcul: c.calcul.map((g) => ({ titre: tr(g.titre), lignes: g.lignes.map((l) => ({ ...l, grandeur: tr(l.grandeur), clause: p(l.clause) })) })),
    verifications: c.verifications.map((v) => ({ ...v, nom: tr(v.nom), clause: p(v.clause) })),
  };
}

/** Octets et nom du fichier. */
export function fichierExcel(c: ClasseurCalcul): { nom: string; octets: Uint8Array } {
  return {
    nom: nomDeFichierXlsx('section-uls', c.cartouche.element, 'flexion-elu', c.cartouche.date),
    octets: classeurDeCalcul(c),
  };
}
