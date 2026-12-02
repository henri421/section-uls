/**
 * Colonnes redimensionnables (aedificium-ui v1.24.0) : le branchement de la page.
 *
 * Test du banc local (sans DOM) : on lit les sources. Le comportement lui-meme
 * est teste dans aedificium-ui ; ici, ce qui ne doit pas deriver de la feuille
 * de style de section-uls : le seuil d'activation et la place des minimums.
 */

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const lire = (chemin: string): string => readFileSync(new URL(chemin, import.meta.url), 'utf8');
const MAIN = lire('../../app/src/main.ts');
const STYLE = lire('../../app/src/style.css');

describe('colonnes redimensionnables de section-uls', () => {
  const appel = /brancherColonnes\(grille, \{([\s\S]*?)\}\);/.exec(MAIN)?.[1] ?? '';

  it('la grille principale est branchee, sous la cle de l app', () => {
    expect(appel).not.toBe('');
    expect(MAIN).toContain("document.querySelector('main')");
    expect(appel).toContain("cle: 'section-uls'");
  });

  it('actif seulement au-dessus du seuil ou la feuille de style reordonne les colonnes', () => {
    expect(STYLE).toContain('@media (max-width: 78rem)');
    expect(appel).toContain("actifSi: '(min-width: 78.01rem)'");
  });

  it('trois minimums, qui tiennent au seuil avec gouttieres et retraits', () => {
    const minimums = JSON.parse(/minimums: (\[[^\]]*\])/.exec(appel)?.[1] ?? 'null') as number[];
    expect(minimums).toHaveLength(3);
    // 78rem = 1248 px ; deux gouttieres de 1rem et des retraits de 1,25rem : 1248 - 32 - 40 = 1176
    expect(minimums.reduce((s, m) => s + m, 0)).toBeLessThanOrEqual(1176);
  });

  it('libelle de la poignee dans les deux langues', () => {
    expect(appel).toContain("'Drag to resize the columns; double-click: default widths'");
    expect(appel).toContain('double-clic : largeurs par défaut');
  });
});
