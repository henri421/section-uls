// @vitest-environment node
/**
 * Colonnes redimensionnables sur la vraie page (jsdom, CI seulement) : les
 * poignees sont posees dans `main`, sans devenir des sections de la grille, et
 * des largeurs memorisees sont relues au chargement.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const CHEMIN_HTML = fileURLToPath(new URL('../../app/index.html', import.meta.url));

async function monter(stockage: Record<string, string> = {}): Promise<JSDOM> {
  const dom = new JSDOM(readFileSync(CHEMIN_HTML, 'utf8'), { url: 'http://localhost/', pretendToBeVisual: true });
  for (const [cle, valeur] of Object.entries(stockage)) dom.window.localStorage.setItem(cle, valeur);
  const g = globalThis as unknown as Record<string, unknown>;
  g.window = dom.window;
  g.document = dom.window.document;
  g.HTMLElement = dom.window.HTMLElement;
  g.HTMLInputElement = dom.window.HTMLInputElement;
  g.HTMLSelectElement = dom.window.HTMLSelectElement;
  g.HTMLTextAreaElement = dom.window.HTMLTextAreaElement;
  g.localStorage = dom.window.localStorage;
  g.Blob = dom.window.Blob;
  g.URL = dom.window.URL;
  vi.resetModules();
  await import('../../app/src/main');
  return dom;
}

afterEach(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  (g.window as Window | undefined)?.close();
});

describe('colonnes redimensionnables de la page', () => {
  it('deux poignees separateurs dans main, les trois colonnes inchangees', async () => {
    const dom = await monter();
    const main = dom.window.document.querySelector('main') as HTMLElement;
    const poignees = main.querySelectorAll('.poignee-colonne[role="separator"]');
    expect(poignees).toHaveLength(2);
    expect(main.querySelectorAll(':scope > section, :scope > .visuels')).toHaveLength(3);
    expect(poignees[0].getAttribute('aria-label')).toBe('Tirer pour redimensionner les colonnes ; double-clic : largeurs par défaut');
  });

  it('largeurs memorisees relues au chargement', async () => {
    const dom = await monter({ 'aedificium.colonnes.section-uls': '[0.3,0.3,0.4]' });
    const main = dom.window.document.querySelector('main') as HTMLElement;
    expect(main.style.gridTemplateColumns).toBe('minmax(288px, 0.3fr) minmax(240px, 0.3fr) minmax(256px, 0.4fr)');
  });
});
