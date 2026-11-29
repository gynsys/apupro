/**
 * Constantes, catálogos de materiales, perfiles geotécnicos de empuje
 * y valores por defecto para la Calculadora Avanzada de Muro en Cantilíver.
 */
import { BLOCK_TYPES } from '../templates/perimeterWall.js';

export const CANTILEVER_WALL_TEMPLATE = {
  id: 'muro_cantiliver',
  name: 'Muro en cantilíver',
  description:
    'Muro de contención en voladizo con predimensionado según empuje y 3 alturas (excavación/zapata, pantalla de empuje y pared perimetral con machones o muro macizo).',
};

export const CANTILEVER_BLOCK_TYPES = BLOCK_TYPES;

export const TOP_EXTENSION_MODES = {
  none: {
    id: 'none',
    label: 'Sin pared ni muro sobre la corona (H3 = 0)',
  },
  concrete_block_wall: {
    id: 'concrete_block_wall',
    label: 'Pared de bloques de concreto + machones',
  },
  clay_block_wall: {
    id: 'clay_block_wall',
    label: 'Pared de bloques de arcilla + machones',
  },
  solid_wall: {
    id: 'solid_wall',
    label: 'Muro macizo de concreto armado',
  },
};

export const SOIL_PUSH_PROFILES = {
  granular: {
    id: 'granular',
    label: 'Empuje bajo (suelo granular drenado)',
    bhRatio: 0.55,
    requireShearKeyFromH: 3.8,
  },
  normal: {
    id: 'normal',
    label: 'Empuje normal (suelo mixto estándar)',
    bhRatio: 0.62,
    requireShearKeyFromH: 3.2,
  },
  high_push: {
    id: 'high_push',
    label: 'Empuje alto (arcilla / sobrecarga vehicular)',
    bhRatio: 0.72,
    requireShearKeyFromH: 2.0,
  },
};

export const REBAR_DIAMETER_OPTIONS = [
  { value: 8, label: '8 mm (Estribos)' },
  { value: 9.5, label: '3/8" (9.5 mm)' },
  { value: 12.7, label: '1/2" (12.7 mm)' },
  { value: 15.9, label: '5/8" (15.9 mm)' },
  { value: 19.1, label: '3/4" (19.1 mm)' },
  { value: 22.2, label: '7/8" (22.2 mm)' },
  { value: 25.4, label: '1" (25.4 mm)' },
];

export const DEFAULT_CANTILEVER_INPUT = {
  // Longitud general y modo inteligente de predimensionado
  length: 20,
  autoPredimension: true,
  soilType: 'normal',

  // ALTURA 1: Zona de excavación y fundación (zapata)
  excavationDepth: 0.85,
  excavationOverwidth: 0.25,
  foundationThickness: 0.3,
  toeWidth: 0.55,
  heelWidth: 0.9,
  includeLeanConcrete: true,
  leanConcreteThickness: 0.05,
  includeShearKey: false,
  shearKeyWidth: 0.3,
  shearKeyDepth: 0.35,
  includeBackfill: true,

  // ALTURA 2: Zona que resiste empuje (pantalla)
  retainingHeight: 2.5,
  stemBaseThickness: 0.3,
  stemTopThickness: 0.25,
  includeWeepHoles: true,
  weepHoleSpacingX: 2.0,
  weepHoleRowsY: 2,
  includeDrainageGravel: true,
  drainageWidth: 0.4,
  includeGeotextile: true,
  includeWaterproofing: true,

  // Acero estructural del muro en cantilíver (zapata + pantalla)
  includeCantileverRebar: true,
  footingMainDiameter: 12.7,
  footingMainSpacing: 0.15,
  footingDoubleMesh: true,
  footingDistDiameter: 9.5,
  footingDistSpacing: 0.2,
  stemRearDiameter: 15.9,
  stemRearSpacing: 0.15,
  stemFrontDiameter: 12.7,
  stemFrontSpacing: 0.2,
  stemHorizDiameter: 9.5,
  stemHorizSpacing: 0.2,
  stemAnchorageLength: 0.55,

  // ALTURA 3: Zona superior desde la corona del muro hasta el borde final
  topExtensionType: 'concrete_block_wall', // 'none' | 'concrete_block_wall' | 'clay_block_wall' | 'solid_wall' (y 'perimeter_wall' legacy)
  topExtensionHeight: 1.5,

  // Configuración cuando Zona 3 = Pared perimetral de bloques + machones
  blockType: 'concreto_15',
  joint: 0.015,
  machonSpacing: 3.0,
  machonWidth: 0.2,
  machonDepth: 0.15,
  includeMachonRebar: true,
  machonBarCount: 4,
  machonBarDiameter: 12.7,
  machonStirrupSpacing: 0.15,
  machonStirrupDiameter: 9.5,
  includeTopBeam: true,
  topBeamHeight: 0.2,
  topBeamWidth: 0.15,
  topBeamBarCount: 4,
  topBeamBarDiameter: 12.7,
  topBeamStirrupSpacing: 0.15,
  topBeamStirrupDiameter: 9.5,

  // Configuración cuando Zona 3 = Muro macizo superior
  solidWallThickness: 0.2,
  includeSolidWallRebar: true,
  solidWallDoubleMesh: false,
  solidWallVertDiameter: 12.7,
  solidWallVertSpacing: 0.2,
  solidWallHorizDiameter: 9.5,
  solidWallHorizSpacing: 0.2,

  // Huecos y acabados sobre la zona superior
  includeGate: false,
  gateCount: 1,
  gateWidth: 3.0,
  gateHeight: 1.5,
  windowsCount: 0,
  windowWidth: 1.0,
  windowHeight: 0.8,
  frisoSides: 2,
  includePaint: false,
  includeConcertina: false,
  includeElectricFence: false,
};
