import test from 'node:test';
import assert from 'node:assert/strict';
import {
  THEME_PRESETS,
  THEME_PRESET_LIST,
  DEFAULT_THEME_PRESET,
  contrastRatio,
  pickContrastInk,
  ensureTextContrast,
  synthesizeThemeTokens,
} from './useAppTheme.js';

test('defaults to Aviro (Forest & Gold) with all 6 presets defined', () => {
  assert.equal(DEFAULT_THEME_PRESET, 'aviro');
  assert.equal(THEME_PRESET_LIST.length, 6);
  assert.equal(THEME_PRESETS.aviro.primaryColor, '#d5a42c');
  assert.equal(THEME_PRESETS.aviro.sidebarColor, '#405b53');
  assert.equal(THEME_PRESETS.aviro.tintColor, '#e1e9e6');
});

test('all 6 presets satisfy WCAG 2.1 AA (>= 4.5:1) contrast in both light and dark modes', () => {
  for (const preset of THEME_PRESET_LIST) {
    for (const mode of ['light', 'dark'] as const) {
      const t = synthesizeThemeTokens(preset.id, mode);

      // Primary ink on surface & background
      assert.ok(
        contrastRatio(t.ink, t.surface) >= 4.5,
        `${preset.id}/${mode}: ink (${t.ink}) on surface (${t.surface}) < 4.5`
      );
      assert.ok(
        contrastRatio(t.ink, t.bg) >= 4.5,
        `${preset.id}/${mode}: ink (${t.ink}) on bg (${t.bg}) < 4.5`
      );

      // Accent ink on solid accent background (e.g. gold button gets dark ink!)
      assert.ok(
        contrastRatio(t.accentInk, t.accent) >= 4.5,
        `${preset.id}/${mode}: accentInk (${t.accentInk}) on accent (${t.accent}) < 4.5`
      );

      // Deep ink on hero/deep banner
      assert.ok(
        contrastRatio(t.deepInk, t.deep) >= 4.5,
        `${preset.id}/${mode}: deepInk (${t.deepInk}) on deep (${t.deep}) < 4.5`
      );

      // Accent text on surface
      assert.ok(
        contrastRatio(t.accentText, t.surface) >= 4.5,
        `${preset.id}/${mode}: accentText (${t.accentText}) on surface (${t.surface}) < 4.5`
      );
    }
  }
});

test('pickContrastInk gives dark ink on Forest Gold (#d5a42c) and ensureTextContrast darkens gold on light surface', () => {
  const goldInk = pickContrastInk('#d5a42c');
  assert.equal(goldInk, '#1a2824');
  assert.ok(contrastRatio(goldInk, '#d5a42c') >= 4.5);

  const safeGoldText = ensureTextContrast('#d5a42c', '#fbfcfb', 4.5);
  assert.ok(contrastRatio(safeGoldText, '#fbfcfb') >= 4.5);
});
