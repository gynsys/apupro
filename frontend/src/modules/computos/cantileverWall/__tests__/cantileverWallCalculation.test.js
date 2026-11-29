import { describe, it, expect } from 'vitest';
import {
  DEFAULT_CANTILEVER_INPUT,
  calculateCantileverWall,
} from '../index.js';

describe('calculadora avanzada de muro en cantilíver', () => {
  it('genera cómputos para las 3 zonas (excavación/zapata, empuje y pared perimetral con machones)', () => {
    const res = calculateCantileverWall(DEFAULT_CANTILEVER_INPUT);

    expect(res.rows.length).toBeGreaterThanOrEqual(12);
    expect(res.geometry.totalStructureHeight).toBe(5.2); // 1.20 + 2.50 + 1.50
    expect(res.geometry.footingWidth).toBe(2.05); // 0.60 + 0.35 + 1.10

    // Zona 1
    expect(res.rows.some((r) => r.key === 'z1_excavation' && r.unit === 'M3')).toBe(true);
    expect(res.rows.some((r) => r.key === 'z1_footing_concrete' && r.unit === 'M3')).toBe(true);
    expect(res.rows.some((r) => r.key === 'z1_footing_rebar' && r.unit === 'KG')).toBe(true);

    // Zona 2
    expect(res.rows.some((r) => r.key === 'z2_stem_concrete' && r.unit === 'M3')).toBe(true);
    expect(res.rows.some((r) => r.key === 'z2_stem_rebar' && r.unit === 'KG')).toBe(true);
    expect(res.rows.some((r) => r.key === 'z2_weep_holes' && r.unit === 'UND')).toBe(true);

    // Zona 3: pared de bloques + machones
    expect(res.rows.some((r) => r.key === 'z3_machones_concrete' && r.unit === 'M3')).toBe(true);
    expect(res.rows.some((r) => r.key === 'z3_masonry_wall' && r.unit === 'M2')).toBe(true);
    expect(res.geometry.machonCount).toBe(Math.ceil(20 / 3) + 1); // 8 machones
  });

  it('soporta remate superior como muro macizo sobre la corona', () => {
    const res = calculateCantileverWall({
      ...DEFAULT_CANTILEVER_INPUT,
      length: 10,
      topExtensionType: 'solid_wall',
      topExtensionHeight: 1.4,
      solidWallThickness: 0.2,
      includeTopBeam: false,
      frisoSides: 0,
    });

    expect(res.rows.some((r) => r.key === 'z3_masonry_wall')).toBe(false);
    expect(res.rows.some((r) => r.key === 'z3_machones_concrete')).toBe(false);

    const solidConc = res.rows.find((r) => r.key === 'z3_solid_concrete');
    expect(solidConc).toBeTruthy();
    expect(solidConc.quantity).toBe(2.8); // 10 * 1.4 * 0.2
    expect(res.rows.some((r) => r.key === 'z3_solid_rebar')).toBe(true);
  });

  it('permite muro en cantilíver sin extensión superior (solo hasta corona)', () => {
    const res = calculateCantileverWall({
      ...DEFAULT_CANTILEVER_INPUT,
      topExtensionType: 'none',
    });

    expect(res.geometry.topExtensionHeight).toBe(0);
    expect(res.rows.some((r) => r.key.startsWith('z3_'))).toBe(false);
  });

  it('calcula correctamente concreto de pantalla trapezoidal e incluye parciales en todas las filas', () => {
    const res = calculateCantileverWall({
      ...DEFAULT_CANTILEVER_INPUT,
      length: 10,
      retainingHeight: 3,
      stemBaseThickness: 0.4,
      stemTopThickness: 0.2,
      topExtensionType: 'none',
    });

    const stem = res.rows.find((r) => r.key === 'z2_stem_concrete');
    expect(stem.quantity).toBe(9); // 10 * ((0.4+0.2)/2) * 3 = 9 m3
    for (const row of res.rows) {
      expect(Array.isArray(row.partials)).toBe(true);
      expect(row.partials.length).toBeGreaterThan(0);
    }
  });

  it('incluye dentellón inferior cuando se activa', () => {
    const base = calculateCantileverWall({
      ...DEFAULT_CANTILEVER_INPUT,
      includeShearKey: false,
      topExtensionType: 'none',
    });
    const withKey = calculateCantileverWall({
      ...DEFAULT_CANTILEVER_INPUT,
      includeShearKey: true,
      shearKeyWidth: 0.35,
      shearKeyDepth: 0.4,
      topExtensionType: 'none',
    });

    const excBase = base.rows.find((r) => r.key === 'z1_excavation').quantity;
    const excKey = withKey.rows.find((r) => r.key === 'z1_excavation').quantity;
    expect(excKey).toBeGreaterThan(excBase);
  });
});
