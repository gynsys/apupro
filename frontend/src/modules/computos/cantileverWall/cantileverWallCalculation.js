/**
 * Motor paramétrico de cálculo para Muro en Cantilíver con 3 zonas/alturas:
 *  1) Zona 1: Excavación, base/zapata, acero de zapata y relleno compactado.
 *  2) Zona 2: Pantalla que resiste empuje, acero de pantalla, drenaje e impermeabilización.
 *  3) Zona 3: Coronamiento superior desde la corona del muro hasta el borde final
 *             (Pared perimetral de bloques con machones a separación X, o Muro macizo).
 */
import {
  CANTILEVER_BLOCK_TYPES,
  DEFAULT_CANTILEVER_INPUT,
  SOIL_PUSH_PROFILES,
} from './cantileverWallConstants.js';

const CHAPTER_NAME = 'MURO EN CANTILIVER';

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const round4 = (value) => Math.round((Number(value) || 0) * 10000) / 10000;
const round5cm = (value) => Math.round((Number(value) || 0) * 20) / 20;
const nonNeg = (value, fallback = 0) => Math.max(0, Number.isFinite(Number(value)) ? Number(value) : fallback);
const posOr = (value, fallback) => {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : fallback;
};

export function isPerimeterBlockExtension(mode) {
  return (
    mode === 'concrete_block_wall' ||
    mode === 'clay_block_wall' ||
    mode === 'perimeter_wall'
  );
}

/**
 * Predimensionado estructural inteligente basado en la altura que resiste empuje (H2)
 * y el perfil geotécnico seleccionado (suelo granular, normal o alto empuje/sobrecarga).
 */
export function predimensionCantileverWall(retainingHeight, options = {}) {
  const h2 = Math.max(0.5, nonNeg(retainingHeight, 2.5));
  const soil = SOIL_PUSH_PROFILES[options.soilType] || SOIL_PUSH_PROFILES.normal;
  const topMode = options.topExtensionType || 'none';
  const topHeight = topMode === 'none' ? 0 : nonNeg(options.topExtensionHeight, 0);

  // Sobrecarga equivalente por pared/viento arriba (aprox 15% de H3)
  const hEff = h2 + Math.min(0.45, topHeight * 0.15);

  const foundationThickness = Math.max(0.3, round5cm(hEff / 8.5));
  const totalWallH = hEff + foundationThickness;
  const footingWidth = Math.max(1.0, round5cm(totalWallH * soil.bhRatio));

  const stemBaseThickness = Math.max(0.25, round5cm(totalWallH / 10));
  let minCrown = 0.2;
  if (isPerimeterBlockExtension(topMode)) {
    const blk = CANTILEVER_BLOCK_TYPES[options.blockType] || CANTILEVER_BLOCK_TYPES.concreto_15;
    minCrown = Math.max(0.2, blk.thickness);
  } else if (topMode === 'solid_wall') {
    minCrown = Math.max(0.2, nonNeg(options.solidWallThickness, 0.2));
  }
  const stemTopThickness = Math.max(
    minCrown,
    Math.min(stemBaseThickness, round5cm(Math.max(minCrown, stemBaseThickness * 0.75)))
  );

  const toeWidth = Math.max(0.35, round5cm(footingWidth * 0.3));
  const heelWidth = Math.max(0.45, round5cm(footingWidth - toeWidth - stemBaseThickness));
  const excavationDepth = Math.max(0.8, round5cm(foundationThickness + 0.55));
  const includeShearKey = h2 >= soil.requireShearKeyFromH;
  const shearKeyWidth = Math.max(0.3, stemBaseThickness);
  const shearKeyDepth = Math.max(0.35, foundationThickness);

  let rebarPreset;
  if (h2 <= 1.8) {
    rebarPreset = {
      footingMainDiameter: 12.7,
      footingMainSpacing: 0.2,
      footingDoubleMesh: soil.id === 'high_push',
      footingDistDiameter: 9.5,
      footingDistSpacing: 0.2,
      stemRearDiameter: 12.7,
      stemRearSpacing: 0.2,
      stemFrontDiameter: 9.5,
      stemFrontSpacing: 0.2,
      stemHorizDiameter: 9.5,
      stemHorizSpacing: 0.2,
      stemAnchorageLength: 0.45,
    };
  } else if (h2 <= 3.5) {
    rebarPreset = {
      footingMainDiameter: 12.7,
      footingMainSpacing: 0.15,
      footingDoubleMesh: true,
      footingDistDiameter: 9.5,
      footingDistSpacing: 0.2,
      stemRearDiameter: soil.id === 'high_push' ? 19.1 : 15.9,
      stemRearSpacing: 0.15,
      stemFrontDiameter: 12.7,
      stemFrontSpacing: 0.2,
      stemHorizDiameter: 9.5,
      stemHorizSpacing: 0.2,
      stemAnchorageLength: 0.55,
    };
  } else {
    rebarPreset = {
      footingMainDiameter: 15.9,
      footingMainSpacing: 0.15,
      footingDoubleMesh: true,
      footingDistDiameter: 12.7,
      footingDistSpacing: 0.2,
      stemRearDiameter: 19.1,
      stemRearSpacing: h2 > 4.5 ? 0.12 : 0.15,
      stemFrontDiameter: 12.7,
      stemFrontSpacing: 0.15,
      stemHorizDiameter: 9.5,
      stemHorizSpacing: 0.2,
      stemAnchorageLength: 0.7,
    };
  }

  return {
    excavationDepth,
    foundationThickness,
    toeWidth,
    heelWidth,
    stemBaseThickness,
    stemTopThickness,
    includeShearKey,
    shearKeyWidth,
    shearKeyDepth,
    ...rebarPreset,
  };
}

// Peso lineal teórico de cabilla: kg/m = diámetro(mm)² / 162
export const rebarKgPerM = (diameterMm) => round4((nonNeg(diameterMm) ** 2) / 162);

function makeUid(prefix) {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function createPartial(description, values = {}) {
  const unit = String(values.unit || '').trim().toUpperCase();
  const partialValue = round2(values.partial ?? values.m3 ?? 0);
  return {
    id: makeUid('part'),
    description,
    geometryType: unit === 'M3' ? 'prism' : 'rectangle',
    times: 1,
    length: '',
    width: '',
    height: '',
    factor: '',
    distance: '',
    m3: '',
    formula: values.formula || '',
    observations: '',
    ...values,
    partial: partialValue,
  };
}

function createMacroRow({
  key,
  subzone,
  description,
  searchHint,
  unit,
  quantity,
  formula,
  observations = '',
  breakdown = [],
  partials = [],
}) {
  return {
    id: makeUid('macro'),
    key,
    chapter: CHAPTER_NAME,
    subzone,
    description,
    searchHint: searchHint || description,
    unit,
    quantity: round2(quantity),
    partial: round2(quantity),
    formula,
    observations,
    breakdown,
    partials,
    isDefaultQty: false,
  };
}

function blocksPerSquareMeter(block, joint) {
  const modL = block.length + joint;
  const modH = block.height + joint;
  return modL > 0 && modH > 0 ? 1 / (modL * modH) : 0;
}

function buildZone1Foundation(data, geom) {
  const rows = [];
  const subzone = 'ZONA 1 · EXCAVACIÓN Y FUNDACIÓN';
  const { length, footingWidth, stemBaseThickness, toeWidth, heelWidth } = geom;
  const excDepth = nonNeg(data.excavationDepth);
  const overwidth = nonNeg(data.excavationOverwidth);
  const fThick = nonNeg(data.foundationThickness);
  const leanThick = data.includeLeanConcrete ? nonNeg(data.leanConcreteThickness) : 0;
  const shearW = data.includeShearKey ? nonNeg(data.shearKeyWidth) : 0;
  const shearD = data.includeShearKey ? nonNeg(data.shearKeyDepth) : 0;

  if (excDepth > 0 || shearD > 0) {
    const excWidth = footingWidth + 2 * overwidth;
    const excMain = length * excWidth * excDepth;
    const excShear = shearW > 0 && shearD > 0 ? length * shearW * shearD : 0;
    const excTotal = excMain + excShear;

    const partials = [
      createPartial('Excavación para zapata corrida', {
        unit: 'M3',
        length: round2(length),
        width: round2(excWidth),
        height: round2(excDepth),
        partial: excMain,
        formula: `${round2(length)} × ${round2(excWidth)} × ${round2(excDepth)}`,
      }),
    ];
    if (excShear > 0) {
      partials.push(
        createPartial('Excavación para dentellón / llave de corte', {
          unit: 'M3',
          length: round2(length),
          width: round2(shearW),
          height: round2(shearD),
          partial: excShear,
          formula: `${round2(length)} × ${round2(shearW)} × ${round2(shearD)}`,
        })
      );
    }

    rows.push(
      createMacroRow({
        key: 'z1_excavation',
        subzone,
        description: 'Excavación en zanja para fundación de muro de contención',
        searchHint: 'Excavacion tierra fundaciones',
        unit: 'M3',
        quantity: excTotal,
        formula:
          excShear > 0
            ? `(${round2(length)}×${round2(excWidth)}×${round2(excDepth)}) + dentellón`
            : `${round2(length)} × ${round2(excWidth)} × ${round2(excDepth)}`,
        breakdown: [
          {
            label: 'Ancho excavación',
            expression: `zapata ${round2(footingWidth)} m + 2×${round2(overwidth)} m`,
            value: `${round2(excWidth)} m`,
          },
          {
            label: 'Volumen excavación',
            expression: `zapata ${round2(excMain)} m³${excShear > 0 ? ` + dentellón ${round2(excShear)} m³` : ''}`,
            value: `${round2(excTotal)} m³`,
          },
        ],
        partials,
      })
    );
  }

  if (data.includeLeanConcrete && leanThick > 0) {
    const leanWidth = footingWidth + 0.1;
    const leanVol = length * leanWidth * leanThick;
    rows.push(
      createMacroRow({
        key: 'z1_lean_concrete',
        subzone,
        description: 'Concreto pobre / base de nivelación para asiento de zapata',
        searchHint: 'Concreto pobre',
        unit: 'M3',
        quantity: leanVol,
        formula: `${round2(length)} × ${round2(leanWidth)} × ${round2(leanThick)}`,
        partials: [
          createPartial('Sello de nivelación bajo zapata', {
            unit: 'M3',
            length: round2(length),
            width: round2(leanWidth),
            height: round2(leanThick),
            partial: leanVol,
            formula: `${round2(length)} × ${round2(leanWidth)} × ${round2(leanThick)}`,
          }),
        ],
      })
    );
  }

  if (fThick > 0) {
    const footingVol = length * footingWidth * fThick;
    const shearVol = shearW > 0 && shearD > 0 ? length * shearW * shearD : 0;
    const totalFootingConcrete = footingVol + shearVol;
    const concPartials = [
      createPartial('Concreto en zapata corrida de muro', {
        unit: 'M3',
        length: round2(length),
        width: round2(footingWidth),
        height: round2(fThick),
        partial: footingVol,
        formula: `${round2(length)} × ${round2(footingWidth)} × ${round2(fThick)}`,
      }),
    ];
    if (shearVol > 0) {
      concPartials.push(
        createPartial('Concreto en dentellón inferior', {
          unit: 'M3',
          length: round2(length),
          width: round2(shearW),
          height: round2(shearD),
          partial: shearVol,
          formula: `${round2(length)} × ${round2(shearW)} × ${round2(shearD)}`,
        })
      );
    }

    rows.push(
      createMacroRow({
        key: 'z1_footing_concrete',
        subzone,
        description: 'Concreto armado en zapata corrida de muro en cantilíver',
        searchHint: 'Concreto acabado corriente fundaciones',
        unit: 'M3',
        quantity: totalFootingConcrete,
        formula: `${round2(length)} × ${round2(footingWidth)} × ${round2(fThick)}${shearVol > 0 ? ' + dentellón' : ''}`,
        partials: concPartials,
      })
    );

    const sideFormwork = 2 * length * fThick;
    const endFormwork = 2 * footingWidth * fThick;
    const totalFormwork = sideFormwork + endFormwork;
    rows.push(
      createMacroRow({
        key: 'z1_footing_formwork',
        subzone,
        description: 'Encofrado de madera recto para zapata de muro',
        searchHint: 'Encofrado fundaciones',
        unit: 'M2',
        quantity: totalFormwork,
        formula: `2×(${round2(length)}+${round2(footingWidth)}) × ${round2(fThick)}`,
        partials: [
          createPartial('Caras longitudinales de zapata', {
            unit: 'M2',
            times: 2,
            length: round2(length),
            width: round2(fThick),
            partial: sideFormwork,
            formula: `2 × ${round2(length)} × ${round2(fThick)}`,
          }),
          createPartial('Tapas extremas de zapata', {
            unit: 'M2',
            times: 2,
            length: round2(footingWidth),
            width: round2(fThick),
            partial: endFormwork,
            formula: `2 × ${round2(footingWidth)} × ${round2(fThick)}`,
          }),
        ],
      })
    );
  }

  if (data.includeCantileverRebar && fThick > 0) {
    const mainDiam = posOr(data.footingMainDiameter, 12.7);
    const mainSpacing = Math.max(0.08, nonNeg(data.footingMainSpacing, 0.15));
    const meshFactor = data.footingDoubleMesh ? 2 : 1;
    const mainCount = Math.ceil(length / mainSpacing) + 1;
    const hookLen = Math.max(0.15, fThick - 0.1);
    const mainBarLength = Math.max(0.3, footingWidth - 0.1 + 2 * hookLen);
    const mainKg = meshFactor * mainCount * mainBarLength * rebarKgPerM(mainDiam);

    const distDiam = posOr(data.footingDistDiameter, 9.5);
    const distSpacing = Math.max(0.08, nonNeg(data.footingDistSpacing, 0.2));
    const distCountPerLayer = Math.ceil(footingWidth / distSpacing) + 1;
    const distBarLength = length * 1.05; // incluye 5% de solapes
    const distKg = meshFactor * distCountPerLayer * distBarLength * rebarKgPerM(distDiam);

    const totalFootingSteel = mainKg + distKg;
    rows.push(
      createMacroRow({
        key: 'z1_footing_rebar',
        subzone,
        description: `Acero de refuerzo en zapata (${data.footingDoubleMesh ? 'doble malla' : 'malla simple'})`,
        searchHint: 'Acero fundaciones',
        unit: 'KG',
        quantity: totalFootingSteel,
        formula: `Transversal Ø${mainDiam}mm (${round2(mainKg)} kg) + Long. Ø${distDiam}mm (${round2(distKg)} kg)`,
        breakdown: [
          {
            label: 'Transversal zapata',
            expression: `${meshFactor} × ${mainCount} und × ${round2(mainBarLength)} m × ${rebarKgPerM(mainDiam)} kg/m`,
            value: `${round2(mainKg)} kg`,
          },
          {
            label: 'Longitudinal repartición',
            expression: `${meshFactor} × ${distCountPerLayer} und × ${round2(distBarLength)} m × ${rebarKgPerM(distDiam)} kg/m`,
            value: `${round2(distKg)} kg`,
          },
        ],
        partials: [
          createPartial(`Acero transversal zapata Ø${mainDiam}mm`, {
            unit: 'KG',
            times: meshFactor * mainCount,
            length: round2(mainBarLength),
            height: 1,
            factor: rebarKgPerM(mainDiam),
            partial: mainKg,
            formula: `${meshFactor * mainCount} × ${round2(mainBarLength)} m × ${rebarKgPerM(mainDiam)} kg/m`,
          }),
          createPartial(`Acero longitudinal repartición zapata Ø${distDiam}mm`, {
            unit: 'KG',
            times: meshFactor * distCountPerLayer,
            length: round2(distBarLength),
            height: 1,
            factor: rebarKgPerM(distDiam),
            partial: distKg,
            formula: `${meshFactor * distCountPerLayer} × ${round2(distBarLength)} m × ${rebarKgPerM(distDiam)} kg/m`,
          }),
        ],
      })
    );
  }

  if (data.includeBackfill && (excDepth > 0 || geom.retainingHeight > 0)) {
    const toeBuriedH = Math.max(0, excDepth - fThick - leanThick);
    const toeBackfillW = toeWidth + overwidth;
    const toeBackfillVol = toeBuriedH > 0 ? length * toeBackfillW * toeBuriedH : 0;

    const drainW = data.includeDrainageGravel ? nonNeg(data.drainageWidth) : 0;
    const heelBackfillW = Math.max(0, heelWidth + overwidth - drainW);
    const heelBackfillH = Math.max(0, geom.retainingHeight);
    const heelBackfillVol = heelBackfillW > 0 && heelBackfillH > 0 ? length * heelBackfillW * heelBackfillH : 0;
    const totalBackfill = toeBackfillVol + heelBackfillVol;

    if (totalBackfill > 0) {
      const bfPartials = [];
      if (toeBackfillVol > 0) {
        bfPartials.push(
          createPartial('Relleno compactado sobre puntera (intradós)', {
            unit: 'M3',
            length: round2(length),
            width: round2(toeBackfillW),
            height: round2(toeBuriedH),
            partial: toeBackfillVol,
            formula: `${round2(length)} × ${round2(toeBackfillW)} × ${round2(toeBuriedH)}`,
          })
        );
      }
      if (heelBackfillVol > 0) {
        bfPartials.push(
          createPartial('Relleno compactado en trasdós sobre talón', {
            unit: 'M3',
            length: round2(length),
            width: round2(heelBackfillW),
            height: round2(heelBackfillH),
            partial: heelBackfillVol,
            formula: `${round2(length)} × ${round2(heelBackfillW)} × ${round2(heelBackfillH)}`,
          })
        );
      }

      rows.push(
        createMacroRow({
          key: 'z1_backfill',
          subzone,
          description: 'Relleno y compactación en trasdós y puntera del muro',
          searchHint: 'Compactacion relleno',
          unit: 'M3',
          quantity: totalBackfill,
          formula: `Puntera ${round2(toeBackfillVol)} m³ + Trasdós ${round2(heelBackfillVol)} m³`,
          breakdown: [
            {
              label: 'Ancho efectivo trasdós',
              expression: `talón ${round2(heelWidth)} + sobreancho ${round2(overwidth)}${drainW > 0 ? ` − filtro ${round2(drainW)}` : ''}`,
              value: `${round2(heelBackfillW)} m`,
            },
            {
              label: 'Nota pantalla base',
              expression: `Espesor en arranque pantalla: ${round2(stemBaseThickness)} m`,
              value: `${round2(totalBackfill)} m³`,
            },
          ],
          partials: bfPartials,
        })
      );
    }
  }

  return rows;
}

function buildZone2RetainingStem(data, geom) {
  const rows = [];
  const subzone = 'ZONA 2 · PANTALLA DE CONTENCIÓN (EMPUJE)';
  const { length, retainingHeight, stemBaseThickness, stemTopThickness } = geom;

  if (retainingHeight <= 0) return rows;

  const avgThick = (stemBaseThickness + stemTopThickness) / 2;
  const stemConcrete = length * avgThick * retainingHeight;
  const slopedFaceH = Math.hypot(retainingHeight, Math.abs(stemBaseThickness - stemTopThickness));
  const verticalFaceArea = length * retainingHeight;
  const slopedFaceArea = length * slopedFaceH;
  const endCapsArea = 2 * avgThick * retainingHeight;
  const totalStemFormwork = verticalFaceArea + slopedFaceArea + endCapsArea;

  rows.push(
    createMacroRow({
      key: 'z2_stem_concrete',
      subzone,
      description: 'Concreto armado en pantalla de muro de contención en cantilíver',
      searchHint: 'Concreto muros sostenimiento',
      unit: 'M3',
      quantity: stemConcrete,
      formula: `${round2(length)} × ((${round2(stemBaseThickness)}+${round2(stemTopThickness)})/2) × ${round2(retainingHeight)}`,
      breakdown: [
        {
          label: 'Espesor promedio pantalla',
          expression: `(${round2(stemBaseThickness)} m + ${round2(stemTopThickness)} m) / 2`,
          value: `${round2(avgThick)} m`,
        },
        {
          label: 'Volumen pantalla',
          expression: `${round2(length)} m × ${round2(avgThick)} m × ${round2(retainingHeight)} m`,
          value: `${round2(stemConcrete)} m³`,
        },
      ],
      partials: [
        createPartial('Pantalla trapezoidal/vertical de contención', {
          unit: 'M3',
          length: round2(length),
          width: round2(avgThick),
          height: round2(retainingHeight),
          partial: stemConcrete,
          formula: `${round2(length)} × ${round2(avgThick)} × ${round2(retainingHeight)}`,
        }),
      ],
    })
  );

  rows.push(
    createMacroRow({
      key: 'z2_stem_formwork',
      subzone,
      description: 'Encofrado recto a dos caras para pantalla de muro de contención',
      searchHint: 'Encofrado muros',
      unit: 'M2',
      quantity: totalStemFormwork,
      formula: `Cara vertical + Cara inclinada (${round2(slopedFaceH)} m) + Tapas extremas`,
      partials: [
        createPartial('Cara vertical de pantalla', {
          unit: 'M2',
          length: round2(length),
          width: round2(retainingHeight),
          partial: verticalFaceArea,
          formula: `${round2(length)} × ${round2(retainingHeight)}`,
        }),
        createPartial('Cara opuesta/inclinada de pantalla', {
          unit: 'M2',
          length: round2(length),
          width: round2(slopedFaceH),
          partial: slopedFaceArea,
          formula: `${round2(length)} × ${round2(slopedFaceH)}`,
        }),
        createPartial('Tapas extremas de pantalla', {
          unit: 'M2',
          times: 2,
          length: round2(avgThick),
          width: round2(retainingHeight),
          partial: endCapsArea,
          formula: `2 × ${round2(avgThick)} × ${round2(retainingHeight)}`,
        }),
      ],
    })
  );

  if (data.includeCantileverRebar) {
    const anchorage = nonNeg(data.stemAnchorageLength, 0.5);
    const rearDiam = posOr(data.stemRearDiameter, 15.9);
    const rearSpacing = Math.max(0.08, nonNeg(data.stemRearSpacing, 0.15));
    const rearCount = Math.ceil(length / rearSpacing) + 1;
    const rearBarLen = retainingHeight + anchorage;
    const rearKg = rearCount * rearBarLen * rebarKgPerM(rearDiam);

    const frontDiam = posOr(data.stemFrontDiameter, 12.7);
    const frontSpacing = Math.max(0.08, nonNeg(data.stemFrontSpacing, 0.2));
    const frontCount = Math.ceil(length / frontSpacing) + 1;
    const frontBarLen = retainingHeight + anchorage;
    const frontKg = frontCount * frontBarLen * rebarKgPerM(frontDiam);

    const horizDiam = posOr(data.stemHorizDiameter, 9.5);
    const horizSpacing = Math.max(0.08, nonNeg(data.stemHorizSpacing, 0.2));
    const horizRowsBothFaces = 2 * (Math.ceil(retainingHeight / horizSpacing) + 1);
    const horizBarLen = length * 1.05;
    const horizKg = horizRowsBothFaces * horizBarLen * rebarKgPerM(horizDiam);

    const totalStemSteel = rearKg + frontKg + horizKg;
    rows.push(
      createMacroRow({
        key: 'z2_stem_rebar',
        subzone,
        description: 'Acero de refuerzo en pantalla de muro en cantilíver (ambas caras)',
        searchHint: 'Acero muros',
        unit: 'KG',
        quantity: totalStemSteel,
        formula: `Trasdós Ø${rearDiam}mm + Intradós Ø${frontDiam}mm + Horiz. Ø${horizDiam}mm`,
        breakdown: [
          {
            label: 'Vertical trasdós (tracción)',
            expression: `${rearCount} und × ${round2(rearBarLen)} m × ${rebarKgPerM(rearDiam)} kg/m`,
            value: `${round2(rearKg)} kg`,
          },
          {
            label: 'Vertical intradós (exterior)',
            expression: `${frontCount} und × ${round2(frontBarLen)} m × ${rebarKgPerM(frontDiam)} kg/m`,
            value: `${round2(frontKg)} kg`,
          },
          {
            label: 'Horizontal repartición (2 caras)',
            expression: `${horizRowsBothFaces} filas × ${round2(horizBarLen)} m × ${rebarKgPerM(horizDiam)} kg/m`,
            value: `${round2(horizKg)} kg`,
          },
        ],
        partials: [
          createPartial(`Vertical trasdós Ø${rearDiam}mm (incluye anclaje ${round2(anchorage)}m)`, {
            unit: 'KG',
            times: rearCount,
            length: round2(rearBarLen),
            height: 1,
            factor: rebarKgPerM(rearDiam),
            partial: rearKg,
            formula: `${rearCount} × ${round2(rearBarLen)} m × ${rebarKgPerM(rearDiam)} kg/m`,
          }),
          createPartial(`Vertical intradós Ø${frontDiam}mm (incluye anclaje ${round2(anchorage)}m)`, {
            unit: 'KG',
            times: frontCount,
            length: round2(frontBarLen),
            height: 1,
            factor: rebarKgPerM(frontDiam),
            partial: frontKg,
            formula: `${frontCount} × ${round2(frontBarLen)} m × ${rebarKgPerM(frontDiam)} kg/m`,
          }),
          createPartial(`Horizontal de repartición 2 caras Ø${horizDiam}mm`, {
            unit: 'KG',
            times: horizRowsBothFaces,
            length: round2(horizBarLen),
            height: 1,
            factor: rebarKgPerM(horizDiam),
            partial: horizKg,
            formula: `${horizRowsBothFaces} × ${round2(horizBarLen)} m × ${rebarKgPerM(horizDiam)} kg/m`,
          }),
        ],
      })
    );
  }

  if (data.includeWeepHoles) {
    const spacingX = Math.max(0.5, nonNeg(data.weepHoleSpacingX, 2));
    const rowsY = Math.max(1, Math.round(nonNeg(data.weepHoleRowsY, 2)));
    const holesPerRow = Math.max(1, Math.floor(length / spacingX));
    const totalHoles = holesPerRow * rowsY;
    rows.push(
      createMacroRow({
        key: 'z2_weep_holes',
        subzone,
        description: 'Drenes / lloraderos de tubería PVC en pantalla de muro',
        searchHint: 'Tuberia PVC drenaje barbacanas',
        unit: 'UND',
        quantity: totalHoles,
        formula: `${holesPerRow} col × ${rowsY} filas (c/${round2(spacingX)} m)`,
        partials: [
          createPartial('Lloraderos PVC en pantalla', {
            unit: 'UND',
            times: totalHoles,
            partial: totalHoles,
            formula: `${holesPerRow} × ${rowsY} filas`,
          }),
        ],
      })
    );
  }

  if (data.includeDrainageGravel) {
    const drainW = nonNeg(data.drainageWidth, 0.4);
    const drainH = Math.max(0, retainingHeight - 0.2);
    if (drainW > 0 && drainH > 0) {
      const gravelVol = length * drainW * drainH;
      rows.push(
        createMacroRow({
          key: 'z2_drainage_gravel',
          subzone,
          description: 'Filtro de piedra picada / grava drenante en trasdós de muro',
          searchHint: 'Grava piedra picada filtro drenaje',
          unit: 'M3',
          quantity: gravelVol,
          formula: `${round2(length)} × ${round2(drainW)} × ${round2(drainH)}`,
          partials: [
            createPartial('Columna drenante de grava en trasdós', {
              unit: 'M3',
              length: round2(length),
              width: round2(drainW),
              height: round2(drainH),
              partial: gravelVol,
              formula: `${round2(length)} × ${round2(drainW)} × ${round2(drainH)}`,
            }),
          ],
        })
      );

      if (data.includeGeotextile) {
        const geoPerimeter = drainH + 2 * drainW;
        const geoArea = length * geoPerimeter;
        rows.push(
          createMacroRow({
            key: 'z2_geotextile',
            subzone,
            description: 'Suministro y colocación de geotextil no tejido para filtro drenante',
            searchHint: 'Geotextil no tejido filtro drenaje',
            unit: 'M2',
            quantity: geoArea,
            formula: `${round2(length)} × (${round2(drainH)} + 2×${round2(drainW)})`,
            partials: [
              createPartial('Envolvente de geotextil en filtro', {
                unit: 'M2',
                length: round2(length),
                width: round2(geoPerimeter),
                partial: geoArea,
                formula: `${round2(length)} × ${round2(geoPerimeter)}`,
              }),
            ],
          })
        );
      }
    }
  }

  if (data.includeWaterproofing) {
    const wpArea = slopedFaceArea;
    rows.push(
      createMacroRow({
        key: 'z2_waterproofing',
        subzone,
        description: 'Impermeabilización asfáltica en cara posterior (trasdós) enterrada',
        searchHint: 'Impermeabilizacion asfaltica muros contencion',
        unit: 'M2',
        quantity: wpArea,
        formula: `${round2(length)} × ${round2(slopedFaceH)}`,
        partials: [
          createPartial('Pintura / membrana asfáltica en trasdós', {
            unit: 'M2',
            length: round2(length),
            width: round2(slopedFaceH),
            partial: wpArea,
            formula: `${round2(length)} × ${round2(slopedFaceH)}`,
          }),
        ],
      })
    );
  }

  return rows;
}

function buildTopSecurityAndFinishes(data, length, netArea, subzone) {
  const rows = [];
  const frisoSides = Math.max(0, Math.min(2, Number(data.frisoSides) || 0));

  if (frisoSides > 0 && netArea > 0) {
    const frisoArea = netArea * frisoSides;
    rows.push(
      createMacroRow({
        key: 'z3_friso',
        subzone,
        description: `Revestimiento / friso liso en coronamiento (${frisoSides} cara${frisoSides > 1 ? 's' : ''})`,
        searchHint: 'Friso liso',
        unit: 'M2',
        quantity: frisoArea,
        formula: `${round2(netArea)} m² × ${frisoSides}`,
        partials: [
          createPartial(`Friso (${frisoSides} cara${frisoSides > 1 ? 's' : ''})`, {
            unit: 'M2',
            times: frisoSides,
            length: round2(netArea),
            width: 1,
            partial: frisoArea,
            formula: `${round2(netArea)} × ${frisoSides}`,
          }),
        ],
      })
    );
  }

  if (data.includePaint && netArea > 0) {
    const sides = Math.max(1, frisoSides);
    const paintArea = netArea * sides;
    rows.push(
      createMacroRow({
        key: 'z3_paint',
        subzone,
        description: 'Pintura de caucho exterior en coronamiento sobre muro',
        searchHint: 'Pintura caucho exterior',
        unit: 'M2',
        quantity: paintArea,
        formula: `${round2(netArea)} m² × ${sides}`,
        partials: [
          createPartial('Pintura exterior', {
            unit: 'M2',
            times: sides,
            length: round2(netArea),
            width: 1,
            partial: paintArea,
            formula: `${round2(netArea)} × ${sides}`,
          }),
        ],
      })
    );
  }

  if (data.includeConcertina) {
    rows.push(
      createMacroRow({
        key: 'z3_concertina',
        subzone,
        description: 'Suministro e instalación de concertina galvanizada de seguridad',
        searchHint: 'Concertina',
        unit: 'ML',
        quantity: length,
        formula: `Longitud del muro = ${round2(length)} m`,
        partials: [
          createPartial('Concertina superior', {
            unit: 'ML',
            length: round2(length),
            width: 1,
            partial: length,
            formula: `${round2(length)} m`,
          }),
        ],
      })
    );
  }

  if (data.includeElectricFence) {
    rows.push(
      createMacroRow({
        key: 'z3_electric_fence',
        subzone,
        description: 'Cerco eléctrico perimetral sobre coronamiento',
        searchHint: 'Cerco electrico perimetral',
        unit: 'ML',
        quantity: length,
        formula: `Longitud del muro = ${round2(length)} m`,
        partials: [
          createPartial('Cerco eléctrico superior', {
            unit: 'ML',
            length: round2(length),
            width: 1,
            partial: length,
            formula: `${round2(length)} m`,
          }),
        ],
      })
    );
  }

  return rows;
}

function buildZone3TopExtension(data, geom) {
  const rows = [];
  const mode = data.topExtensionType || 'none';
  const topH = geom.topExtensionHeight;
  const length = geom.length;

  if (mode === 'none' || topH <= 0) {
    return {
      rows,
      stats: {
        machonCount: 0,
        blocksCount: 0,
        mortarM3: 0,
        topNetArea: 0,
        topGrossArea: 0,
        topOpeningsArea: 0,
      },
    };
  }

  const gateCount = data.includeGate ? Math.max(0, Number(data.gateCount) || 1) : 0;
  const gateWidth = gateCount * nonNeg(data.gateWidth);
  const effectiveLen = Math.max(0, length - gateWidth);
  const gateArea = gateCount * nonNeg(data.gateWidth) * Math.min(topH, nonNeg(data.gateHeight));
  const winCount = Math.max(0, Number(data.windowsCount) || 0);
  const winArea = winCount * nonNeg(data.windowWidth) * Math.min(topH, nonNeg(data.windowHeight));
  const openingsArea = gateArea + winArea;

  if (isPerimeterBlockExtension(mode)) {
    const subzone = 'ZONA 3 · PARED PERIMETRAL CON MACHONES SOBRE CORONA';
    const resolvedBlockKey =
      mode === 'clay_block_wall' && !String(data.blockType || '').startsWith('arcilla_')
        ? 'arcilla_15'
        : mode === 'concrete_block_wall' && !String(data.blockType || '').startsWith('concreto_')
          ? 'concreto_15'
          : data.blockType;
    const block = CANTILEVER_BLOCK_TYPES[resolvedBlockKey] || CANTILEVER_BLOCK_TYPES.concreto_15;
    const joint = posOr(data.joint, 0.015);
    const beamH = data.includeTopBeam ? nonNeg(data.topBeamHeight, 0.2) : 0;
    const beamW = data.includeTopBeam ? Math.max(block.thickness, nonNeg(data.topBeamWidth, block.thickness)) : 0;
    const wallNetHeight = Math.max(0, topH - beamH);

    const machonSpacing = Math.max(0.5, nonNeg(data.machonSpacing, 3.0));
    const machonCount = Math.max(2, Math.ceil(length / machonSpacing) + 1);
    const machonW = posOr(data.machonWidth, 0.2);
    const machonD = Math.max(block.thickness, posOr(data.machonDepth, block.thickness));

    if (wallNetHeight > 0) {
      const machonConcrete = machonCount * machonW * machonD * wallNetHeight;
      const machonFormwork = machonCount * 2 * (machonW + machonD) * wallNetHeight;

      rows.push(
        createMacroRow({
          key: 'z3_machones_concrete',
          subzone,
          description: `Concreto armado en machones sobre corona (c/${round2(machonSpacing)} m, ${machonCount} und)`,
          searchHint: 'Concreto columnas machones',
          unit: 'M3',
          quantity: machonConcrete,
          formula: `${machonCount} machones × ${round2(machonW)} × ${round2(machonD)} × ${round2(wallNetHeight)}`,
          partials: [
            createPartial(`Machones cada ${round2(machonSpacing)} m`, {
              unit: 'M3',
              times: machonCount,
              length: round2(machonW),
              width: round2(machonD),
              height: round2(wallNetHeight),
              partial: machonConcrete,
              formula: `${machonCount} × ${round2(machonW)} × ${round2(machonD)} × ${round2(wallNetHeight)}`,
            }),
          ],
        })
      );

      rows.push(
        createMacroRow({
          key: 'z3_machones_formwork',
          subzone,
          description: 'Encofrado de machones en pared perimetral sobre muro',
          searchHint: 'Encofrado machones',
          unit: 'M2',
          quantity: machonFormwork,
          formula: `${machonCount} × 2 × (${round2(machonW)} + ${round2(machonD)}) × ${round2(wallNetHeight)}`,
          partials: [
            createPartial('Encofrado de machones', {
              unit: 'M2',
              times: machonCount,
              length: round2(2 * (machonW + machonD)),
              width: round2(wallNetHeight),
              partial: machonFormwork,
              formula: `${machonCount} × 2×(${round2(machonW)}+${round2(machonD)}) × ${round2(wallNetHeight)}`,
            }),
          ],
        })
      );

      if (data.includeMachonRebar) {
        const barCount = Math.max(2, Math.round(nonNeg(data.machonBarCount, 4)));
        const barDiam = posOr(data.machonBarDiameter, 12.7);
        const barLen = topH + 0.4; // incluye anclaje 40cm en corona del cantilíver
        const vertKg = machonCount * barCount * barLen * rebarKgPerM(barDiam);

        const stSpacing = Math.max(0.08, nonNeg(data.machonStirrupSpacing, 0.15));
        const stDiam = posOr(data.machonStirrupDiameter, 9.5);
        const stPerMachon = Math.ceil(wallNetHeight / stSpacing) + 1;
        const stLen = 2 * (machonW + machonD) + 0.16;
        const stKg = machonCount * stPerMachon * stLen * rebarKgPerM(stDiam);

        rows.push(
          createMacroRow({
            key: 'z3_machones_rebar',
            subzone,
            description: 'Acero de refuerzo en machones (incluye anclaje en corona)',
            searchHint: 'Acero fundaciones',
            unit: 'KG',
            quantity: vertKg + stKg,
            formula: `${machonCount} machones · Vert Ø${barDiam}mm + Estribos Ø${stDiam}mm`,
            partials: [
              createPartial(`Cabillas verticales machones Ø${barDiam}mm`, {
                unit: 'KG',
                times: machonCount * barCount,
                length: round2(barLen),
                height: 1,
                factor: rebarKgPerM(barDiam),
                partial: vertKg,
                formula: `${machonCount}×${barCount} × ${round2(barLen)} m × ${rebarKgPerM(barDiam)} kg/m`,
              }),
              createPartial(`Estribos de machones Ø${stDiam}mm`, {
                unit: 'KG',
                times: machonCount * stPerMachon,
                length: round2(stLen),
                height: 1,
                factor: rebarKgPerM(stDiam),
                partial: stKg,
                formula: `${machonCount}×${stPerMachon} × ${round2(stLen)} m × ${rebarKgPerM(stDiam)} kg/m`,
              }),
            ],
          })
        );
      }
    }

    if (data.includeTopBeam && beamH > 0 && effectiveLen > 0) {
      const beamConcrete = effectiveLen * beamW * beamH;
      const beamFormwork = effectiveLen * 2 * beamH;
      rows.push(
        createMacroRow({
          key: 'z3_top_beam_concrete',
          subzone,
          description: 'Concreto armado en viga de corona superior sobre pared perimetral',
          searchHint: 'Concreto viga de corona',
          unit: 'M3',
          quantity: beamConcrete,
          formula: `${round2(effectiveLen)} × ${round2(beamW)} × ${round2(beamH)}`,
          partials: [
            createPartial('Viga de corona / arriostramiento', {
              unit: 'M3',
              length: round2(effectiveLen),
              width: round2(beamW),
              height: round2(beamH),
              partial: beamConcrete,
              formula: `${round2(effectiveLen)} × ${round2(beamW)} × ${round2(beamH)}`,
            }),
          ],
        })
      );
      rows.push(
        createMacroRow({
          key: 'z3_top_beam_formwork',
          subzone,
          description: 'Encofrado de viga de corona en pared perimetral',
          searchHint: 'Encofrado vigas de corona',
          unit: 'M2',
          quantity: beamFormwork,
          formula: `${round2(effectiveLen)} × 2 × ${round2(beamH)}`,
          partials: [
            createPartial('Caras laterales viga de corona', {
              unit: 'M2',
              times: 2,
              length: round2(effectiveLen),
              width: round2(beamH),
              partial: beamFormwork,
              formula: `2 × ${round2(effectiveLen)} × ${round2(beamH)}`,
            }),
          ],
        })
      );

      if (data.includeMachonRebar) {
        const bBars = Math.max(2, Math.round(nonNeg(data.topBeamBarCount, 4)));
        const bDiam = posOr(data.topBeamBarDiameter, 12.7);
        const bLongKg = bBars * (effectiveLen * 1.05) * rebarKgPerM(bDiam);

        const bStSpacing = Math.max(0.08, nonNeg(data.topBeamStirrupSpacing, 0.15));
        const bStDiam = posOr(data.topBeamStirrupDiameter, 9.5);
        const bStCount = Math.ceil(effectiveLen / bStSpacing) + 1;
        const bStLen = 2 * (beamW + beamH) + 0.16;
        const bStKg = bStCount * bStLen * rebarKgPerM(bStDiam);

        rows.push(
          createMacroRow({
            key: 'z3_top_beam_rebar',
            subzone,
            description: 'Acero de refuerzo en viga de corona superior',
            searchHint: 'Acero de refuerzo vigas de corona',
            unit: 'KG',
            quantity: bLongKg + bStKg,
            formula: `${bBars} Ø${bDiam}mm longitudinal + ${bStCount} estribos Ø${bStDiam}mm`,
            partials: [
              createPartial(`Acero longitudinal viga corona Ø${bDiam}mm`, {
                unit: 'KG',
                times: bBars,
                length: round2(effectiveLen * 1.05),
                height: 1,
                factor: rebarKgPerM(bDiam),
                partial: bLongKg,
                formula: `${bBars} × ${round2(effectiveLen * 1.05)} m × ${rebarKgPerM(bDiam)} kg/m`,
              }),
              createPartial(`Estribos viga corona Ø${bStDiam}mm`, {
                unit: 'KG',
                times: bStCount,
                length: round2(bStLen),
                height: 1,
                factor: rebarKgPerM(bStDiam),
                partial: bStKg,
                formula: `${bStCount} × ${round2(bStLen)} m × ${rebarKgPerM(bStDiam)} kg/m`,
              }),
            ],
          })
        );
      }
    }

    const grossWallArea = length * wallNetHeight;
    const machonesOverlapArea = machonCount * machonW * wallNetHeight;
    const netWallArea = Math.max(0, grossWallArea - openingsArea - machonesOverlapArea);
    const blkPerM2 = blocksPerSquareMeter(block, joint);
    const blocksCount = netWallArea * blkPerM2 * (1 + block.waste);
    const mortarM3 = netWallArea * block.mortarPerM2;

    rows.push(
      createMacroRow({
        key: 'z3_masonry_wall',
        subzone,
        description: `Pared de ${block.label} sobre muro en cantilíver`,
        searchHint: resolvedBlockKey.startsWith('arcilla_')
          ? 'Paredes bloques arcilla acabado corriente'
          : 'Construccion paredes bloques huecos concreto',
        unit: 'M2',
        quantity: netWallArea,
        formula: `Área bruta ${round2(grossWallArea)} − machones ${round2(machonesOverlapArea)} − huecos ${round2(openingsArea)}`,
        observations: 'Incluye desglose de bloques (con desperdicio) y mortero de pega.',
        breakdown: [
          {
            label: 'Altura útil mampostería',
            expression: `${round2(topH)} m − viga corona ${round2(beamH)} m`,
            value: `${round2(wallNetHeight)} m`,
          },
          {
            label: 'Descuento machones',
            expression: `${machonCount} und × ${round2(machonW)} m × ${round2(wallNetHeight)} m`,
            value: `${round2(machonesOverlapArea)} m²`,
          },
          {
            label: 'Bloques estimados',
            expression: `${round2(netWallArea)} m² × ${round4(blkPerM2)} und/m² × (1 + ${block.waste * 100}%)`,
            value: `${round2(blocksCount)} und`,
          },
          {
            label: 'Mortero de pega',
            expression: `${round2(netWallArea)} m² × ${block.mortarPerM2} m³/m²`,
            value: `${round2(mortarM3)} m³`,
          },
        ],
        partials: [
          createPartial('Área bruta pared sobre muro', {
            unit: 'M2',
            length: round2(length),
            width: round2(wallNetHeight),
            partial: grossWallArea,
            formula: `${round2(length)} × ${round2(wallNetHeight)}`,
          }),
          createPartial('Descuento sección de machones', {
            unit: 'M2',
            times: -machonCount,
            length: round2(machonW),
            width: round2(wallNetHeight),
            partial: -machonesOverlapArea,
            formula: `-${machonCount} × ${round2(machonW)} × ${round2(wallNetHeight)}`,
          }),
          ...(openingsArea > 0
            ? [
                createPartial('Descuento huecos (portón / ventanas)', {
                  unit: 'M2',
                  times: -1,
                  length: round2(openingsArea),
                  width: 1,
                  partial: -openingsArea,
                  formula: `-${round2(openingsArea)} m²`,
                }),
              ]
            : []),
        ],
      })
    );

    rows.push(...buildTopSecurityAndFinishes(data, length, netWallArea, subzone));

    if (gateCount > 0) {
      rows.push(
        createMacroRow({
          key: 'z3_gate',
          subzone,
          description: 'Portón metálico de acceso en pared perimetral superior',
          searchHint: 'Porton metalico acceso',
          unit: 'UND',
          quantity: gateCount,
          formula: `${gateCount} und`,
          partials: [
            createPartial('Portones de acceso', {
              unit: 'UND',
              times: gateCount,
              partial: gateCount,
              formula: `${gateCount} und`,
            }),
          ],
        })
      );
    }

    return {
      rows,
      stats: {
        machonCount,
        blocksCount: round2(blocksCount),
        mortarM3: round2(mortarM3),
        topNetArea: round2(netWallArea),
        topGrossArea: round2(grossWallArea),
        topOpeningsArea: round2(openingsArea + machonesOverlapArea),
      },
    };
  }

  // Modo: Muro macizo superior desde la corona hasta el borde final
  const subzone = 'ZONA 3 · MURO MACIZO SUPERIOR SOBRE CORONA';
  const solidThick = posOr(data.solidWallThickness, geom.stemTopThickness);
  const grossArea = length * topH;
  const netArea = Math.max(0, grossArea - openingsArea);
  const solidVol = netArea * solidThick;
  const solidFormwork = 2 * netArea + 2 * solidThick * topH;

  rows.push(
    createMacroRow({
      key: 'z3_solid_concrete',
      subzone,
      description: 'Concreto en muro macizo superior sobre corona del cantilíver',
      searchHint: 'Concreto armado en muros superiores antepechos',
      unit: 'M3',
      quantity: solidVol,
      formula: `${round2(netArea)} m² × ${round2(solidThick)} m`,
      partials: [
        createPartial('Muro macizo sobre corona', {
          unit: 'M3',
          length: round2(effectiveLen),
          width: round2(solidThick),
          height: round2(topH),
          partial: solidVol,
          formula: `${round2(netArea)} m² × ${round2(solidThick)} m`,
        }),
      ],
    })
  );

  rows.push(
    createMacroRow({
      key: 'z3_solid_formwork',
      subzone,
      description: 'Encofrado recto a dos caras para muro macizo superior',
      searchHint: 'Encofrado de madera recto para muros',
      unit: 'M2',
      quantity: solidFormwork,
      formula: `2 × ${round2(netArea)} m² + tapas`,
      partials: [
        createPartial('Caras laterales muro macizo superior', {
          unit: 'M2',
          times: 2,
          length: round2(netArea),
          width: 1,
          partial: 2 * netArea,
          formula: `2 × ${round2(netArea)}`,
        }),
        createPartial('Tapas extremas', {
          unit: 'M2',
          times: 2,
          length: round2(solidThick),
          width: round2(topH),
          partial: 2 * solidThick * topH,
          formula: `2 × ${round2(solidThick)} × ${round2(topH)}`,
        }),
      ],
    })
  );

  if (data.includeSolidWallRebar) {
    const meshFactor = data.solidWallDoubleMesh ? 2 : 1;
    const vDiam = posOr(data.solidWallVertDiameter, 12.7);
    const vSp = Math.max(0.08, nonNeg(data.solidWallVertSpacing, 0.2));
    const vCount = Math.ceil(effectiveLen / vSp) + 1;
    const vLen = topH + 0.4; // anclaje dentro de corona
    const vKg = meshFactor * vCount * vLen * rebarKgPerM(vDiam);

    const hDiam = posOr(data.solidWallHorizDiameter, 9.5);
    const hSp = Math.max(0.08, nonNeg(data.solidWallHorizSpacing, 0.2));
    const hCount = Math.ceil(topH / hSp) + 1;
    const hLen = effectiveLen * 1.05;
    const hKg = meshFactor * hCount * hLen * rebarKgPerM(hDiam);

    rows.push(
      createMacroRow({
        key: 'z3_solid_rebar',
        subzone,
        description: `Acero de refuerzo en muro macizo superior (${data.solidWallDoubleMesh ? 'doble malla' : 'malla simple'})`,
        searchHint: 'Acero de refuerzo en muros',
        unit: 'KG',
        quantity: vKg + hKg,
        formula: `Vert Ø${vDiam}mm + Horiz Ø${hDiam}mm (${meshFactor} cara${meshFactor > 1 ? 's' : ''})`,
        partials: [
          createPartial(`Acero vertical muro macizo Ø${vDiam}mm`, {
            unit: 'KG',
            times: meshFactor * vCount,
            length: round2(vLen),
            height: 1,
            factor: rebarKgPerM(vDiam),
            partial: vKg,
            formula: `${meshFactor * vCount} × ${round2(vLen)} m × ${rebarKgPerM(vDiam)} kg/m`,
          }),
          createPartial(`Acero horizontal muro macizo Ø${hDiam}mm`, {
            unit: 'KG',
            times: meshFactor * hCount,
            length: round2(hLen),
            height: 1,
            factor: rebarKgPerM(hDiam),
            partial: hKg,
            formula: `${meshFactor * hCount} × ${round2(hLen)} m × ${rebarKgPerM(hDiam)} kg/m`,
          }),
        ],
      })
    );
  }

  rows.push(...buildTopSecurityAndFinishes(data, length, netArea, subzone));

  return {
    rows,
    stats: {
      machonCount: 0,
      blocksCount: 0,
      mortarM3: 0,
      topNetArea: round2(netArea),
      topGrossArea: round2(grossArea),
      topOpeningsArea: round2(openingsArea),
    },
  };
}

export function calculateCantileverWall(input = {}) {
  const data = { ...DEFAULT_CANTILEVER_INPUT, ...input };
  const length = nonNeg(data.length);
  const excavationDepth = nonNeg(data.excavationDepth);
  const retainingHeight = nonNeg(data.retainingHeight);
  const topExtensionHeight =
    (data.topExtensionType || 'none') === 'none' ? 0 : nonNeg(data.topExtensionHeight);

  const toeWidth = nonNeg(data.toeWidth);
  const heelWidth = nonNeg(data.heelWidth);
  const stemBaseThickness = posOr(data.stemBaseThickness, 0.35);
  const stemTopThickness = posOr(data.stemTopThickness, stemBaseThickness);
  const footingWidth = toeWidth + stemBaseThickness + heelWidth;

  const geometry = {
    length,
    excavationDepth,
    retainingHeight,
    topExtensionHeight,
    toeWidth,
    heelWidth,
    stemBaseThickness,
    stemTopThickness,
    footingWidth,
    foundationThickness: nonNeg(data.foundationThickness),
    totalVisibleHeight: round2(retainingHeight + topExtensionHeight),
    totalStructureHeight: round2(excavationDepth + retainingHeight + topExtensionHeight),
  };

  if (length <= 0) {
    return {
      rows: [],
      geometry: { ...geometry, machonCount: 0, blocksCount: 0, mortarM3: 0, topNetArea: 0 },
      totals: {
        excavationM3: 0,
        backfillM3: 0,
        concreteM3: 0,
        formworkM2: 0,
        rebarKg: 0,
        masonryM2: 0,
        blocksCount: 0,
        frisoM2: 0,
        machonCount: 0,
      },
    };
  }

  const zone1Rows = buildZone1Foundation(data, geometry);
  const zone2Rows = buildZone2RetainingStem(data, geometry);
  const zone3 = buildZone3TopExtension(data, geometry);

  const rows = [...zone1Rows, ...zone2Rows, ...zone3.rows];

  const sumByUnit = (unit, predicate = () => true) =>
    round2(
      rows
        .filter((r) => String(r.unit).toUpperCase() === unit && predicate(r))
        .reduce((acc, r) => acc + (Number(r.quantity) || 0), 0)
    );

  const totals = {
    excavationM3: round2(rows.find((r) => r.key === 'z1_excavation')?.quantity || 0),
    backfillM3: round2(rows.find((r) => r.key === 'z1_backfill')?.quantity || 0),
    concreteM3: sumByUnit('M3', (r) => r.key.includes('concrete')),
    formworkM2: sumByUnit('M2', (r) => r.key.includes('formwork')),
    rebarKg: sumByUnit('KG'),
    masonryM2: round2(rows.find((r) => r.key === 'z3_masonry_wall')?.quantity || 0),
    blocksCount: zone3.stats.blocksCount,
    frisoM2: round2(rows.find((r) => r.key === 'z3_friso')?.quantity || 0),
    machonCount: zone3.stats.machonCount,
  };

  const totalHCalc = Math.max(0.5, retainingHeight + nonNeg(data.foundationThickness));
  const bhRatio = round2(footingWidth / totalHCalc);
  const warnings = [];
  if (bhRatio < 0.45) {
    warnings.push(
      `Relación zapata/altura (B/H = ${bhRatio}) por debajo de 0.45: evalúa ampliar talón/puntera o activar predimensionado.`
    );
  }
  if (isPerimeterBlockExtension(data.topExtensionType) && topExtensionHeight > 0) {
    const blk = CANTILEVER_BLOCK_TYPES[data.blockType] || CANTILEVER_BLOCK_TYPES.concreto_15;
    if (stemTopThickness < blk.thickness) {
      warnings.push(
        `La corona de la pantalla (${stemTopThickness.toFixed(2)} m) es menor que el espesor del bloque (${blk.thickness.toFixed(2)} m).`
      );
    }
  }

  return {
    rows,
    geometry: {
      ...geometry,
      ...zone3.stats,
    },
    totals,
    diagnostics: {
      bhRatio,
      stemBaseRatio: round2(stemBaseThickness / totalHCalc),
      warnings,
    },
  };
}
