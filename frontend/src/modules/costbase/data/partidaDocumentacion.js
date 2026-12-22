/**
 * Documentación de medición y pago por capítulo / subcapítulo.
 *
 * La norma COVENIN-MINDUR 2000-2:1999 (y Suplemento No. 1) documenta criterios
 * por capítulo y subcapítulo, no por cada código de partida. La partida hereda
 * la ficha del subcapítulo cuando existe; si no, la del capítulo.
 *
 * El campo `startPage` apunta a la página exacta dentro de
 * `/docs/covenin-2000-2-1999.pdf` para abrir la norma directamente en el visor.
 */

const SOURCE_NAME = 'COVENIN-MINDUR 2000-2:1999';

export const CHAPTER_DOCUMENTATION = {
  E1: {
    code: 'E1',
    level: 'chapter',
    title: 'Obras preliminares',
    alcance:
      'Comprende las instalaciones provisionales, la limpieza del terreno, las demoliciones y las remociones necesarias para iniciar la obra.',
    medicion:
      'Se mide por la unidad indicada en cada partida: m² para instalaciones y limpieza (o ha en deforestación), m³ para demoliciones y unidad o m² para remociones. Se computa la cantidad realmente ejecutada según el alcance de la partida.',
    inclusiones: [
      'Suministro, transporte hasta 50 km y colocación cuando la partida lo indique.',
      'Acopio, limpieza y retiro de desperdicios producto de la actividad.',
    ],
    exclusiones: [
      'El transporte de escombros y cargas fuera del sitio se rige por el capítulo E9 cuando corresponda.',
      'Los trabajos no contemplados requieren partida adicional aprobada.',
    ],
    pago: {
      hito: 'Hito COVENIN (Art. 2.7 y Cap. E1): Las partidas se consideran ejecutadas y se valúan para pago tras la culminación total de la instalación provisional, demolición o limpieza del área.',
      criterio: 'Precio unitario aplicado a la cantidad neta realmente ejecutada (m² de área útil en construcciones provisionales, m en cercas, m³ en demoliciones y ha o m² en deforestación).',
      inclusiones: [
        'Suministro, transporte a pie de obra, montaje y desmontaje de instalaciones provisionales.',
        'Mano de obra, herramientas, nivelación y replanteo local de la zona.',
        'Acopio y retiro de desperdicios producto de la labor.',
      ],
      condiciones: 'El transporte fuera del sitio de la obra se rige por el capítulo E9. La construcción de vallas publicitarias no se reconoce como partida pagable (forma parte de los gastos generales según el Art. 2.7).',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 21-31',
    startPage: 21,
  },
  E2: {
    code: 'E2',
    level: 'chapter',
    title: 'Movimiento de tierra y urbanismo',
    alcance:
      'Conjunto de trabajos y obras que deben ejecutarse para ajustar el terreno a las rasantes y secciones transversales señaladas en los planos y especificaciones de topografía modificada.',
    medicion:
      'Se mide en m³ (excavaciones, terraplenes y rellenos compactados) por secciones transversales o cuadrículas, sin incluir esponjamiento, y en m² o pza. en muros de suelo armado.',
    inclusiones: [
      'Trabajos topográficos de replanteo y cotas iniciales.',
      'Suministro, colocación, nivelación y compactación según la partida.',
      'Transporte interno hasta el sitio de carga o esparcimiento.',
    ],
    exclusiones: [
      'El transporte fuera de obra o mayor a 50 km se rige por el capítulo E9.',
      'Excavaciones para fundaciones de estructuras, que corresponden a E31.',
    ],
    pago: {
      hito: 'Hito COVENIN (Cap. E2): Se valúa por volumen neto medido en sitio según secciones transversales o cuadrículas aprobadas tras alcanzar las cotas y compactación especificadas.',
      criterio: 'Precio unitario por m³ medido en corte o terraplén terminado (sin esponjamiento), o por m²/pza. en muros de suelo armado.',
      inclusiones: [
        'Topografía de replanteo, equipos de corte/carga/compactación, agua de compactación y mano de obra.',
      ],
      condiciones: 'El esponjamiento nunca se computa en obra; cuando aplique solo se considera en el análisis de precios unitarios. Los taludes y partes planas deben cumplir tolerancias normativas.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 16-20',
    startPage: 16,
  },
  E3: {
    code: 'E3',
    level: 'chapter',
    title: 'Estructuras',
    alcance:
      'Comprende las obras preparatorias para estructuras, la infraestructura y la superestructura de concreto, las estructuras metálicas, de madera y cubiertas de techo.',
    medicion:
      'Se mide el volumen, área, longitud o peso realmente ejecutado según la partida. Se descuentan los vacíos y las intersecciones se computan una sola vez. El concreto se mide en m³; el acero en kgf; los encofrados en m².',
    inclusiones: [
      'Concreto, acero de refuerzo, encofrado y acabados según el alcance de cada partida.',
      'Pruebas y controles de calidad exigidos por la especificación.',
    ],
    exclusiones: [
      'El transporte de materiales y equipos fuera de límites normativos se paga por el capítulo E9.',
      'Los trabajos de otras especialidades se documentan en su capítulo.',
    ],
    pago: {
      hito: 'Hito COVENIN (Art. 2.7): El concreto se valúa por volumen colocado y curado a los 28 días; el acero de refuerzo se reconoce ÚNICAMENTE una vez vaciado el concreto; los encofrados se reconocen ÚNICAMENTE una vez desencofrado el elemento.',
      criterio: 'Precio unitario por m³ (concreto), kgf (acero) o m² (encofrado). Se descuentan todos los vacíos e intersecciones. Si una cara es obra limpia, todo el volumen se computa y paga como obra limpia.',
      inclusiones: [
        'Materiales componentes, mezclado, vaciado, vibrado y curado del concreto.',
        'Pruebas y ensayos de control de calidad (probetas cilíndricas de concreto a compresión).',
        'Desperdicios de materiales absorbidos dentro del análisis de precios unitarios (no medibles en obra).',
      ],
      condiciones: 'La armadura de refuerzo (E35), encofrados (E34) y transportes (E9) se pagan por partidas separadas. El uso de concreto premezclado no genera derecho a incremento de precio unitario.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 32-98',
    startPage: 32,
  },
  E4: {
    code: 'E4',
    level: 'chapter',
    title: 'Obras arquitectónicas',
    alcance:
      'Comprende los acabados y elementos arquitectónicos de la edificación: albañilería, impermeabilización, herrería, carpintería, vidrios, pinturas, cerrajería y accesorios.',
    medicion:
      'Se mide el área neta realmente ejecutada en verdadero desarrollo (m²), longitud (m) o pieza (pza.), descontando estrictamente vanos y áreas descontables. Los remates se incluyen en la partida correspondiente.',
    inclusiones: [
      'Suministro, transporte y colocación de los materiales de acabado.',
      'Preparación de la superficie, elementos de fijación y remates previstos en la partida.',
    ],
    exclusiones: [
      'La estructura y el transporte fuera de obra se documentan en E3 y E9 respectivamente.',
    ],
    pago: {
      hito: 'Hito COVENIN (Art. 2.7 y Cap. E4): Se valúa y paga por superficie o unidad neta ejecutada, con acabados y remates completamente concluidos y aprobados por la inspección.',
      criterio: 'Precio unitario por área en verdadero desarrollo (m²), longitud (m) o pieza (pza.). Se descuentan estrictamente todos los vanos y vacíos (puertas, ventanas, columnas embebidas).',
      inclusiones: [
        'Suministro, acarreo interno y colocación de materiales de revestimiento y acabados.',
        'Preparación de superficie, remates de esquinas y juntas de dilatación.',
        'Limpieza final y retiro de desperdicios de la jornada.',
      ],
      condiciones: 'En carpintería y herrería se contratarán ventanas con vidrios incluidos salvo excepción justificada en memoria técnica.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 99-197',
    startPage: 99,
  },
  E5: {
    code: 'E5',
    level: 'chapter',
    title: 'Instalaciones eléctricas',
    alcance:
      'Comprende el suministro, transporte e instalación de tuberías, cables, cajas de conexión, tomas y controles, tableros metálicos, interruptores termomagnéticos, transformadores, luminarias y sistemas especiales dentro de los linderos de la parcela.',
    medicion:
      'Las tuberías y cables se miden por metro lineal (m) en obra siguiendo rutas de planos (centro a centro de cajas); cajas, tomas, tableros, interruptores, transformadores, luminarias y dispositivos varios se miden por pieza (pza.) colocada y probada.',
    inclusiones: [
      'Materiales, transporte al sitio de obra, maquinarias, herramientas, replanteo y mano de obra.',
      'Elementos de fijación, conexiones, remates de albañilería, pruebas de aislamiento/funcionamiento y recolección de desperdicios.',
    ],
    exclusiones: [
      'Soportes estructurales metálicos pesados (rieles/perfiles), que se computan por el capítulo E3.',
      'Acometidas o tanquillas de obras exteriores de servicio, que corresponden al capítulo E8.',
    ],
    pago: {
      hito: 'Hito COVENIN (Cap. E5): Las partidas eléctricas se valúan una vez instaladas conforme a los planos aprobados y superadas las pruebas de continuidad, aislamiento y funcionamiento.',
      criterio: 'Precio unitario por metro lineal (m) en tuberías y cables (solo cantidades válidas según ruta aprobada) o por pieza (pza.) completamente instalada y probada.',
      inclusiones: [
        'Suministro, transporte a obra, accesorios de fijación, conectores, terminales, remates de albañilería y pruebas.',
      ],
      condiciones: 'Modificaciones de ruta respecto a planos solo son válidas para pago con autorización previa del Profesional Responsable de la obra por la parte contratante.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 114-146',
    startPage: 114,
  },
  E6: {
    code: 'E6',
    level: 'chapter',
    title: 'Instalaciones sanitarias y especiales',
    alcance:
      'Comprende tuberías, puntos sanitarios, llaves de paso, piezas especiales, registros y artefactos sanitarios.',
    medicion:
      'Las instalaciones se miden una vez ejecutadas y probadas. Los puntos sanitarios se miden por punto (pto.); las tuberías por longitud (m); las piezas especiales, registros y artefactos por pieza (pza.).',
    inclusiones: [
      'Materiales, conexiones, pruebas de presión y estanqueidad, y remates.',
      'Transporte hasta el sitio de la obra cuando la partida lo incluya.',
    ],
    exclusiones: [
      'Excavaciones y obras civiles complementarias (E31 / E8).',
      'Equipos especiales fuera del alcance del capítulo.',
    ],
    pago: {
      hito: 'Hito COVENIN (Art. 2.7 y Cap. E6): Las partidas se consideran ejecutadas y se autoriza su pago ÚNICAMENTE una vez colocadas y probadas satisfactoriamente (presión hidrostática y estanqueidad).',
      criterio: 'Precio unitario por punto sanitario (pto.), longitud instalada (m) o pieza colocada y conectada (pza.).',
      inclusiones: [
        'Tuberías, conexiones, soportes, soldaduras, pegamentos, pruebas de estanqueidad y remates.',
        'Transporte de materiales y piezas hasta el sitio de la obra.',
      ],
      condiciones: 'Las partidas de válvulas, llaves de paso y piezas especiales (E63/E64) solo se reconocerán para pago una vez completada su instalación. Sépticos, sumideros y tanquillas se pagan por el capítulo E8.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 198-248',
    startPage: 198,
  },
  E8: {
    code: 'E8',
    level: 'chapter',
    title: 'Obras de servicio y varios',
    alcance:
      'Comprende trabajos para dotar de servicios a las edificaciones (acometidas, descargas, accesos, bases y pavimentos), obras de protección (cercas, aceras, cunetas, bocas de visita) e instalaciones de alumbrado exterior, deportivas, recreativas, ornamentales, jardinería y disposición final de aguas residuales.',
    medicion:
      'Se mide según la naturaleza de la partida: m³ en bases y concreto, kgf en acero y tapas, m² en pavimentos y cercas de mampostería, m en cercas de malla, y pieza (pza.) en bocas de visita, postes, equipamiento deportivo/recreativo y ornamental.',
    inclusiones: [
      'Materiales, maquinarias, herramientas, replanteo, mano de obra y remates necesarios para ejecución completa.',
    ],
    exclusiones: [
      'Luminarias sobre postes (E58) y acero estructural específico cuando se remita a E35.',
    ],
    pago: {
      hito: 'Hito COVENIN (Cap. E8): Se valúa por obra de servicio o pieza completamente construida, instalada, probada y aprobada por la inspección.',
      criterio: 'Precio unitario por m³, m², m, kgf o pza. según el subcapítulo E801–E812 correspondiente.',
      inclusiones: [
        'Materiales, transporte, replanteo, accesorios de fijación, remates y limpieza del área.',
      ],
      condiciones: 'Los elementos prefabricados se miden por pieza colocada; las obras ejecutadas en sitio se computan según las partidas de concreto o albañilería del capítulo correspondiente.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 249-309',
    startPage: 249,
  },
  E9: {
    code: 'E9',
    level: 'chapter',
    title: 'Transportes',
    alcance:
      'Comprende el transporte de materiales, maquinaria y escombros asociados a las obras de la edificación.',
    medicion:
      'El transporte se mide una sola vez, de origen a destino. Las partidas de transporte son excluyentes entre sí. Los escombros y agregados se miden en estado suelto, sobre camión, en m³·km o tf·km según corresponda.',
    inclusiones: [
      'Carga, transporte y descarga según el alcance de la partida.',
    ],
    exclusiones: [
      'No se reconocen dos partidas de transporte para una misma operación.',
    ],
    pago: {
      hito: 'Hito COVENIN (Art. 2.13 y Cap. E9): Se valúa y paga por viaje o volumen/tonelaje efectivamente transportado y descargado en el sitio autorizado, con guías de transporte conformadas por la inspección.',
      criterio: 'Precio unitario por m³·km o tf·km según el material transportado y la distancia real recorrida medida por la ruta más corta y económica de origen a destino.',
      inclusiones: [
        'Carga (cuando aplique), viaje y descarga de materiales, maquinaria o escombros.',
        'Mantenimiento y combustible del equipo de transporte.',
      ],
      condiciones: 'Las partidas de transporte son estrictamente excluyentes entre sí. No se reconocerán dos partidas de transporte para una misma operación ni fletes de materiales cuyo APU ya contemple el transporte incluido.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 310-322',
    startPage: 310,
  },
};

export const SUBCHAPTER_DOCUMENTATION = {
  E11: {
    code: 'E11',
    level: 'subchapter',
    title: 'Instalaciones provisionales',
    alcance:
      'Construcciones provisionales necesarias para el desarrollo de la obra: oficinas, depósitos, vestuarios, casetas, sanitarios y cercas.',
    medicion:
      'Las construcciones se miden por m² de área útil. Las cercas se miden por metro lineal (m). Los portones se miden por m².',
    inclusiones: ['Estructura, cerramientos, pisos y acabados indicados en la partida.'],
    exclusiones: ['Transporte y retiro final de la instalación, salvo que la partida lo incluya.'],
    pago: {
      hito: 'Hito COVENIN: Se valúa y paga tras finalizar la construcción provisional y ser puesta en servicio para la inspección o cuadrilla de obra.',
      criterio: 'Precio unitario por m² de área útil techada o metro lineal de cerca perimetral.',
      inclusiones: ['Estructuras, cerramientos, puertas, ventanas, techos, pisos e instalaciones de servicio básico.'],
      condiciones: 'El contratante pagará su demolición, carga y transporte al cierre de obra solo si está expresamente contratado.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 23, 26-27',
    startPage: 26,
  },
  E12: {
    code: 'E12',
    level: 'subchapter',
    title: 'Limpieza del terreno',
    alcance:
      'Deforestación, tala de vegetación herbácea y desraizamiento de árboles individuales.',
    medicion:
      'La deforestación y la limpieza se miden por hectárea (ha) o por metro cuadrado (m²) según la partida. La tala de árboles individuales se mide por unidad.',
    inclusiones: ['Corte, desraizamiento, acarreo y eliminación del material.'],
    exclusiones: ['Transporte fuera del sitio, que se rige por E9.'],
    pago: {
      hito: 'Hito COVENIN: Se valúa por área deforestada y desraizada libre de vegetación, aprobada por la inspección de obra.',
      criterio: 'Precio unitario por hectárea (ha), m² o unidad de árbol talado.',
      inclusiones: ['Tala, desraizamiento, apilamiento y quema o disposición autorizada dentro de la obra.'],
      condiciones: 'La carga y transporte de desperdicios fuera de la obra se mide y paga por los grupos E903.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 22, 28',
    startPage: 28,
  },
  E13: {
    code: 'E13',
    level: 'subchapter',
    title: 'Demoliciones',
    alcance:
      'Fragmentación de una edificación o parte de ella para transportar los escombros al sitio de disposición final.',
    medicion:
      'Se mide el volumen de material demolido en m³, o la unidad indicada en la partida. Se computa el volumen real ejecutado.',
    inclusiones: ['Demolición, limpieza y apilamiento del material.'],
    exclusiones: ['Transporte y disposición final, que se pagan por E9.'],
    pago: {
      hito: 'Hito COVENIN: Se valúa por volumen de elemento efectivamente demolido y clasificado en sitio.',
      criterio: 'Precio unitario por metro cúbico (m³) o metro cuadrado (m²) de elemento en su condición original.',
      inclusiones: ['Mano de obra, uso de compresores, martillos, apuntalamiento preventivo y acopio.'],
      condiciones: 'El esponjamiento no se paga en la partida de demolición. El transporte de escombros se liquida por E9.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 24, 29-30',
    startPage: 29,
  },
  E14: {
    code: 'E14',
    level: 'subchapter',
    title: 'Remociones',
    alcance:
      'Desmontaje o desarme de elementos sin afectar sus características principales, para su eventual reutilización.',
    medicion:
      'Se mide por unidad o por la unidad indicada en la partida, según el elemento removido.',
    inclusiones: ['Desmontaje, protección y entrega del elemento removido.'],
    exclusiones: ['Transporte y almacenamiento fuera de la obra, salvo indicación contraria.'],
    pago: {
      hito: 'Hito COVENIN: Se valúa una vez desmontada la pieza cuidadosamente y entregada a la inspección para su custodia.',
      criterio: 'Precio unitario por pieza (un), metro lineal (m) o metro cuadrado (m²).',
      inclusiones: ['Desmontaje cuidadoso, protección, etiquetado y depósito dentro de la obra.'],
      condiciones: 'Elementos dañados por impericia del contratista no generan pago y deberán ser repuestos a su costo.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 25, 31',
    startPage: 31,
  },
  E21: {
    code: 'E21',
    level: 'subchapter',
    title: 'Excavaciones',
    alcance:
      'Excavaciones para banqueos, préstamos y acondicionamiento de terreno en cualquier tipo de material hasta las rasantes de proyecto.',
    medicion:
      'Se mide en metros cúbicos (m³) por el sistema de secciones transversales o cuadrículas, a partir de las cotas iniciales y finales sin incluir volumen de esponjamiento.',
    inclusiones: ['Replanteo, corte, movilización interna hasta carga o esparcimiento y desraizamiento necesario.'],
    exclusiones: ['Transporte fuera de obra o mayor a 50 km (E9) y excavaciones para fundaciones (E31).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E2): Se valúa por volumen neto excavado en banco verificado mediante levantamiento topográfico.',
      criterio: 'Precio unitario por metro cúbico (m³) medido en corte antes de excavar.',
      inclusiones: ['Maquinaria, mano de obra, topografía de control y movilización interna de tierras.'],
      condiciones: 'En ningún caso se computa el volumen de esponjamiento para pago en obra.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 16-17, 20',
    startPage: 16,
  },
  E22: {
    code: 'E22',
    level: 'subchapter',
    title: 'Construcción de terraplenes para terrazas',
    alcance:
      'Conformación, extendido, humedecimiento y compactación de material apto para formar terraplenes y terrazas según rasantes y taludes de proyecto.',
    medicion:
      'Se mide en metros cúbicos (m³) de terraplén terminado y compactado por el método de secciones transversales obtenidas al efectuar su replanteo.',
    inclusiones: ['Extendido en capas, control de humedad, compactación y perfilado de taludes.'],
    exclusiones: ['Excavación en préstamo cuando se contrate por partida separada y transporte > 50 km (E9).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E2): Se valúa por volumen de terraplén terminado que cumpla densidad de compactación y tolerancias (3 cm en plano, 20 cm en talud).',
      criterio: 'Precio unitario por metro cúbico (m³) compactado y recibido conforme a planos.',
      inclusiones: ['Equipos de extendido y compactación, agua, ensayos de densidad y mano de obra.'],
      condiciones: 'El contratista debe mantener las tolerancias admisibles de rasante y talud para autorizar la valuación.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 17-18, 20',
    startPage: 17,
  },
  E23: {
    code: 'E23',
    level: 'subchapter',
    title: 'Construcción de relleno compactado con paso de máquina',
    alcance:
      'Rellenos compactados mediante paso de equipo pesado o maquinaria en áreas de urbanismo y terrazas.',
    medicion:
      'Se mide en metros cúbicos (m³) de relleno compactado terminado según secciones transversales de proyecto.',
    inclusiones: ['Colocación en capas, nivelación y compactación con maquinaria.'],
    exclusiones: ['Transporte de material de préstamo mayor al límite normativo (E9).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E2): Se valúa por volumen neto compactado verificado por topografía de control.',
      criterio: 'Precio unitario por metro cúbico (m³) de relleno terminado.',
      inclusiones: ['Maquinaria, mano de obra y conformación final del área rellenada.'],
      condiciones: 'No se reconoce volumen de esponjamiento; la compactación debe ser aprobada por la inspección.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 18, 20',
    startPage: 18,
  },
  E24: {
    code: 'E24',
    level: 'subchapter',
    title: 'Muros de suelo armado',
    alcance:
      'Suministro, transporte hasta 50 km y colocación de escamas prefabricadas, tiras de anclaje y conexiones para muros de suelo armado.',
    medicion:
      'Las escamas se miden en metros cuadrados (m²) y las conexiones/tiras por pieza (pza.) o metro según especificación, una vez colocadas.',
    inclusiones: ['Suministro, transporte hasta 50 km, montaje de escamas, tiras y conexiones.'],
    exclusiones: ['Transporte a distancias mayores a 50 km (E904) y relleno compactado si va en partida aparte.'],
    pago: {
      hito: 'Hito COVENIN (Cap. E2): Se valúa por área de pantalla armada (m²) o conexiones colocadas y aprobadas en sitio.',
      criterio: 'Precio unitario por m² de muro o por pieza (pza.) instalada y verificada.',
      inclusiones: ['Elementos prefabricados, anclajes, juntas, transporte hasta 50 km y montaje.'],
      condiciones: 'Distancias mayores a 50 km se miden según partidas E904.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 18-19, 20',
    startPage: 18,
  },
  E25: {
    code: 'E25',
    level: 'subchapter',
    title: 'Muros de gaviones',
    alcance:
      'Obras de contención y protección mediante cestas de malla metálica rellenas con piedra según proyecto (referenciado en Norma para desarrollo futuro).',
    medicion:
      'Se mide por metro cúbico (m³) de gavión armado, relleno y amarrado en sitio conforme a planos.',
    inclusiones: ['Malla metálica, piedra de relleno, alambre de amarre, colocación y mano de obra.'],
    exclusiones: ['Excavaciones de asiento y geotextiles cuando se especifiquen en partida separada.'],
    pago: {
      hito: 'Hito COVENIN (Cap. E2): Se valúa por volumen neto de gavión ejecutado, cosido y alineado según sección de proyecto.',
      criterio: 'Precio unitario por metro cúbico (m³) terminado.',
      inclusiones: ['Cestas, piedra seleccionada, tensores, amarres y mano de obra de armado.'],
      condiciones: 'En la Norma COVENIN-MINDUR 2000-2:1999 este subcapítulo figura reservado para desarrollo en futuras versiones; aplicar especificaciones del contrato.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 20',
    startPage: 20,
  },
  E31: {
    code: 'E31',
    level: 'subchapter',
    title: 'Obras preparatorias para estructuras',
    alcance:
      'Excavaciones en cortes para asiento de fundaciones y zanjas, préstamos para relleno, carga de material sobrante, entibados, achicamiento, compactaciones, concreto pobre y bases granulares.',
    medicion:
      'Excavaciones, carga, rellenos y concreto preparatorio se miden en m³ (fundaciones por área x altura; zanjas por sección x longitud a máxima profundidad, sin esponjamiento). Entibados en m² y achicamiento en m³/hora o unidad especificada.',
    inclusiones: ['Replanteo, nivelación, movilización interna hasta carga o esparcimiento, desraizamiento y mano de obra.'],
    exclusiones: ['Achicamiento durante la construcción de la infraestructura (se paga por partida separada si aplica) y transporte fuera de obra (E9).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E3): Se valúa por volumen neto excavado o compactado conforme a las cotas de asiento de fundaciones y zanjas aprobadas.',
      criterio: 'Precio unitario por m³ (excavación/relleno/concreto pobre) o m² (entibado), sin incluir esponjamiento.',
      inclusiones: ['Materiales, maquinarias, herramientas, replanteo, nivelación y acarreo interno al sitio de carga.'],
      condiciones: 'Para zanjas de profundidad variable se ubica la partida según la máxima profundidad alcanzada. El sobreancho para encofrados requiere aprobación del Profesional Responsable.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 32-34, 51-52',
    startPage: 32,
  },
  E32: {
    code: 'E32',
    level: 'subchapter',
    title: 'Infraestructura de concreto',
    alcance:
      'Obras de concreto en fundaciones, zapatas, pedestales, losas de fundación, vigas de riostra, pilotes y muros de sótano.',
    medicion:
      'Se mide el volumen real en m³. La armadura de refuerzo y el encofrado se computan por partidas separadas.',
    inclusiones: ['Materiales, mezclado, vaciado, vibrado, curado y ensayos de compresión.'],
    exclusiones: ['Armadura de refuerzo (E35), encofrados (E34) y transporte de agregados (E9).'],
    pago: {
      hito: 'Hito COVENIN (Art. 2.7 y Cap. E3): Se valúa por volumen vaciado y curado, condicionado a los resultados de probetas cilíndricas a los 28 días.',
      criterio: 'Precio unitario por metro cúbico (m³) de concreto en fundaciones, zapatas, losas de fundación o pedestales.',
      inclusiones: ['Elaboración, transporte interno, vaciado, vibrado, curado y ensayos de probetas.'],
      condiciones: 'Encofrados (E34) y acero de refuerzo (E35) se miden y pagan por partidas separadas.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 35-39, 53-78',
    startPage: 35,
  },
  E33: {
    code: 'E33',
    level: 'subchapter',
    title: 'Superestructura de concreto',
    alcance:
      'Elementos de concreto armado por encima de la cota superior del pedestal o de la viga de riostra: columnas, vigas, losas, paredes y escaleras.',
    medicion:
      'El concreto se mide por volumen real en m³. El acero de refuerzo se mide por peso en kgf. El encofrado se mide por área de contacto en m². Se descuentan vacíos y las intersecciones se cuentan una sola vez.',
    inclusiones: [
      'Concreto, curado y pruebas de resistencia cilíndrica cuando corresponda.',
    ],
    exclusiones: [
      'Excavaciones y rellenos, que corresponden al capítulo E2 / E31.',
      'Armaduras (E35), encofrados (E34) y transportes (E9).',
    ],
    pago: {
      hito: 'Hito COVENIN (Art. 2.7 y Cap. E3): Se valúa por volumen colocado y curado a partir de la cota superior de fundación, sujeto a verificación de resistencia a 28 días.',
      criterio: 'Precio unitario por metro cúbico (m³). Todo el volumen se valúa como obra limpia si alguna cara lo especifica.',
      inclusiones: ['Mezclado, vaciado, vibrado, curado y pruebas de resistencia cilíndrica.'],
      condiciones: 'Armaduras (E35), encofrados (E34) y transporte de agregados (E9) se pagan por separado.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 40-42, 79-98',
    startPage: 40,
  },
  E34: {
    code: 'E34',
    level: 'subchapter',
    title: 'Encofrados',
    alcance:
      'Moldes y formaletas provisionales de madera o metal para contener y moldear el concreto fresco durante el vaciado y fraguado.',
    medicion:
      'Se mide el área de contacto real en m² entre el encofrado y el concreto. No se miden áreas fuera de contacto ni traslapes.',
    inclusiones: ['Paneles, tirantes, desmoldantes, apuntalamientos y mano de obra de armado y desencofrado.'],
    exclusiones: ['El concreto y el acero de refuerzo se pagan en sus partidas respectivas.'],
    pago: {
      hito: 'Hito COVENIN (Art. 2.7): Las partidas de encofrados se consideran ejecutadas y se pagan ÚNICAMENTE una vez desencofrado el elemento estructural.',
      criterio: 'Precio unitario por metro cuadrado (m²) de área de contacto real entre la formaleta y el concreto.',
      inclusiones: ['Paneles de madera o metal, apuntalamiento, cerchas, desmoldante y mano de obra de armado y desencofrado.'],
      condiciones: 'No se reconoce pago anticipado por encofrado armado antes de desencofrar salvo estipulación particular del contrato.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 43',
    startPage: 43,
  },
  E35: {
    code: 'E35',
    level: 'subchapter',
    title: 'Armaduras de refuerzo',
    alcance:
      'Suministro, corte, doblado y colocación de cabillas y mallas electrosoldadas para concreto armado.',
    medicion:
      'Se mide por peso en kilogramos-fuerza (kgf) calculado a partir de la planilla de corte y despiece del proyecto.',
    inclusiones: ['Cabillas, corte, doblado, alambre de amarre, silletas, separadores y desperdicios normales.'],
    exclusiones: ['El concreto y el encofrado se computan por separado.'],
    pago: {
      hito: 'Hito COVENIN (Art. 2.7): Las partidas de armaduras de refuerzo se consideran ejecutadas y se pagan ÚNICAMENTE una vez vaciado el concreto.',
      criterio: 'Precio unitario por kilogramo-fuerza (kgf) según peso nominal de planilla de corte sin incluir alambre de amarre.',
      inclusiones: ['Suministro, corte, doblado, armado, colocación, alambre de amarre, silletas, separadores y desperdicios.'],
      condiciones: 'En cierres de contrato, los arranques de cabillas expuestos solo se reconocen si están protegidos con pintura anticorrosiva aprobada.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 44',
    startPage: 44,
  },
  E36: {
    code: 'E36',
    level: 'subchapter',
    title: 'Estructuras metálicas',
    alcance:
      'Miembros y piezas de acero o aluminio estructural: columnas, vigas, cerchas, planchas y correas.',
    medicion:
      'Se mide por peso en kgf según peso unitario nominal (perfiles: 7850 kgf/m³, planchas lisas: 8000 kgf/m³).',
    inclusiones: ['Material metálico, soldaduras, pernos, fabricación en taller y montaje en obra.'],
    exclusiones: ['Obras civiles de concreto en pedestales y fundaciones.'],
    pago: {
      hito: 'Hito COVENIN (Cap. E3): Se valúa según la etapa contratada: E36X1 (Suministro), E36X2 (Fabricación en taller), E36X3 (Limpieza/Superficies), E36X4 (Pintura), E36X5 (Montaje en sitio), o integral en E36X6.',
      criterio: 'Precio unitario por kilogramo-fuerza (kgf) según peso teórico calculado (perfiles: 7850 kgf/m³, planchas lisas: 8000 kgf/m³).',
      inclusiones: ['Materiales metálicos, soldaduras, pernos, corte, fabricación, ensayos no destructivos y montaje.'],
      condiciones: 'Las planchas que conforman perfiles soldados se pagan como perfil, no como planchas individuales E36112.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 45-48',
    startPage: 45,
  },
  E37: {
    code: 'E37',
    level: 'subchapter',
    title: 'Estructuras de madera',
    alcance:
      'Suministro, transporte hasta 50 km, replanteo, fabricación y montaje de miembros estructurales de madera en infraestructura y superestructura.',
    medicion:
      'La unidad de medida será el metro cúbico (m³), calculado como la suma de los productos de la sección transversal por la longitud de cada pieza en obra.',
    inclusiones: ['Materiales, maquinarias y herramientas, replanteo, mano de obra, transporte hasta 50 km y elementos de unión según partida.'],
    exclusiones: ['Transporte mayor a 50 km (E9) y cubiertas de techo (E39).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E3): Se valúa por volumen real de madera estructural colocada, fijada y aprobada según planos.',
      criterio: 'Precio unitario por metro cúbico (m³) de madera instalada.',
      inclusiones: ['Madera, corte, ensamblaje, herrajes de fijación especificados, transporte hasta 50 km y montaje.'],
      condiciones: 'Debe verificarse el tipo de madera, escuadría y tratamiento preservante exigido en las especificaciones.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 48-49',
    startPage: 48,
  },
  E39: {
    code: 'E39',
    level: 'subchapter',
    title: 'Cubiertas de techo',
    alcance:
      'Suministro, transporte y colocación de láminas y cubiertas de techo (metálicas, asbesto-cemento, tejas y similares), incluyendo ganchos y elementos de fijación.',
    medicion:
      'Se mide por metro cuadrado (m²) de superficie cubierta en verdadero desarrollo (proyección inclinada según pendiente), sin descontar solapes reglamentarios.',
    inclusiones: ['Láminas o tejas, ganchos, tornillos, arandelas, caballetes cuando se indiquen y mano de obra de fijación.'],
    exclusiones: ['Estructura portante de correas o cerchas (E36 / E37) e impermeabilización (E42).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E3): Se valúa por área neta de cubierta colocada, fijada y sellada contra filtraciones.',
      criterio: 'Precio unitario por metro cuadrado (m²) en verdadero desarrollo de cubierta.',
      inclusiones: ['Material de cubierta, fijaciones, solapes y remates propios de la colocación.'],
      condiciones: 'Las correas y estructura de soporte se computan por separado en sus respectivos subcapítulos.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 49-50',
    startPage: 49,
  },
  E41: {
    code: 'E41',
    level: 'subchapter',
    title: 'Obras de albañilería',
    alcance:
      'Paredes de bloques de arcilla o concreto, tabiques, revestimientos, frisos, pavimentos, escalones, zócalos y elementos de mampostería no estructural.',
    medicion:
      'Se mide el área neta en m² (o m en zócalos/remates), descontando estrictamente vanos de puertas, ventanas, vigas y columnas embebidas.',
    inclusiones: ['Bloques o materiales de revestimiento, mortero de pega, mano de obra, andamios internos y limpieza de rebabas.'],
    exclusiones: ['Estructura de concreto (E3) y pinturas (E46).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E4): Se valúa por área neta construida o revestida, con juntas trabadas, aplomadas y limpias.',
      criterio: 'Precio unitario por metro cuadrado (m²), descontando estrictamente vanos de puertas, ventanas, vigas y columnas embebidas.',
      inclusiones: ['Materiales, mortero, mano de obra, andamios internos y limpieza de rebabas.'],
      condiciones: 'El transporte de bloques se rige por E906/E907 si la partida lo excluye expresamente.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 99-102, 146-162',
    startPage: 99,
  },
  E42: {
    code: 'E42',
    level: 'subchapter',
    title: 'Impermeabilización',
    alcance:
      'Trabajos de impermeabilización o reimpermeabilización de cubiertas, losas, muros, áreas húmedas y sellado de juntas.',
    medicion:
      'Se mide por m² de superficie neta en verdadero tamaño descontando vacíos o huecos; en juntas y cubrejuntas la unidad de medida es el metro lineal (m).',
    inclusiones: ['Preparación de superficie, imprimación, material impermeabilizante, protecciones alrededor de tubos/uniones, chapas de guarnición y remates.'],
    exclusiones: ['Estructura y mortero base, salvo que la partida los incluya.'],
    pago: {
      hito: 'Hito COVENIN (Cap. E4): Se valúa tras la aplicación completa del sistema multicapa o membrana y superada la prueba de inundación sin filtraciones.',
      criterio: 'Precio unitario por m² en verdadero desarrollo o metro (m) en juntas y cubrejuntas.',
      inclusiones: ['Imprimación, membranas, solapes, protecciones de pases de tuberías y chapas de guarnición.'],
      condiciones: 'La pendiente mínima y el mortero de base deben ser verificados antes de autorizar el pago.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 103-104, 163-174',
    startPage: 103,
  },
  E43: {
    code: 'E43',
    level: 'subchapter',
    title: 'Herrería',
    alcance:
      'Obras y trabajos arquitectónicos realizados con materiales metálicos: puertas, ventanas, marcos, rejas, barandas, pasamanos, escaleras metálicas, revestimientos, zócalos y guardacantos.',
    medicion:
      'Se mide por m² (puertas, ventanas, rejas, revestimientos), metro lineal (m) en pasamanos/barandas/guardacantos o pieza (pza.) según la partida.',
    inclusiones: ['Materiales metálicos, fabricación, transporte, replanteo, guarniciones, zoquetes, pintura anticorrosiva base si aplica y colocación.'],
    exclusiones: ['Cerraduras (E47) y vidrios (E45) cuando no estén incluidos expresamente en la partida.'],
    pago: {
      hito: 'Hito COVENIN (Cap. E4): Se valúa por elemento metálico fabricado, instalado, aplomado y recibido conforme a planos.',
      criterio: 'Precio unitario por m², metro lineal (m) o pieza (pza.) instalada.',
      inclusiones: ['Perfiles, chapas, soldaduras, anclajes, guarniciones, mano de obra y remates de albañilería.'],
      condiciones: 'Las ventanas se contratarán normalmente con vidrios incluidos salvo excepción justificada.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 104-107, 175-183',
    startPage: 104,
  },
  E44: {
    code: 'E44',
    level: 'subchapter',
    title: 'Carpintería',
    alcance:
      'Obras arquitectónicas de madera y derivados: marcos, puertas, ventanas, tabiques, muebles fijos, closets y revestimientos.',
    medicion:
      'Se mide por m² (puertas, ventanas, tabiques, revestimientos), metro lineal (m) o pieza (pza.) según la partida.',
    inclusiones: ['Madera o tableros, fabricación, herrajes propios de armado, replanteo, instalación y ajustes.'],
    exclusiones: ['Cerraduras (E47), accesorios (E49) y acabados con pintura o barniz (E46) cuando no se incluyan.'],
    pago: {
      hito: 'Hito COVENIN (Cap. E4): Se valúa una vez colocada la carpintería, ajustada, nivelada y con funcionamiento suave de hojas.',
      criterio: 'Precio unitario por m², metro (m) o pieza (pza.) instalada.',
      inclusiones: ['Suministro, transporte, fabricación, colocación, cuñas, fijación y ajuste.'],
      condiciones: 'Las puertas y ventanas deben verificarse contra alabeos y holguras antes de su valuación.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 107-110, 184-186',
    startPage: 107,
  },
  E45: {
    code: 'E45',
    level: 'subchapter',
    title: 'Vidrios, plásticos y similares',
    alcance:
      'Suministro y colocación de vidrios, puertas de vidrio, claraboyas, láminas plásticas y muros cortina conforme a proyecto.',
    medicion:
      'Se mide por m² de superficie colocada o por pieza (pza.) según especificación de la partida.',
    inclusiones: ['Vidrios o láminas, ganchos, pletinas, mastiques, selladores, nivelación, remates de albañilería y mano de obra.'],
    exclusiones: ['Cerraduras (E47) cuando se midan por partida separada.'],
    pago: {
      hito: 'Hito COVENIN (Cap. E4): Se valúa una vez colocados, sellados y limpiados los vidrios o claraboyas sin fisuras.',
      criterio: 'Precio unitario por metro cuadrado (m²) o pieza (pza.) instalada.',
      inclusiones: ['Material vítreo/plástico, accesorios de fijación, mastiques, sellos y remates.'],
      condiciones: 'En puertas de vidrio y muros cortina se consideran incluidos todos los elementos accesorios de colocación.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 111, 187-190',
    startPage: 111,
  },
  E46: {
    code: 'E46',
    level: 'subchapter',
    title: 'Acabados con pinturas',
    alcance:
      'Aplicación de pinturas de esmalte, barniz, caucho o acrovinílicas, anticorrosivas y epóxicas sobre superficies arquitectónicas y metálicas.',
    medicion:
      'Se mide por metro cuadrado (m²) de superficie neta pintada (descontando vanos, salvo bloques ornamentales que se miden dos caras incluyendo vacíos; listones/vidrio fijo se mide una cara).',
    inclusiones: ['Trabajos preliminares: preparación de superficies, lijado, mastiques, fondo antialcalino o anticorrosivo, pintura y mano de obra.'],
    exclusiones: ['Andamios especiales fuera de alcance o trabajos de albañilería previos no contemplados.'],
    pago: {
      hito: 'Hito COVENIN (Cap. E4): Se valúa por m² de superficie pintada con manos completas, acabado uniforme y limpia.',
      criterio: 'Precio unitario por metro cuadrado (m²) neto según reglas de desarrollo del subcapítulo E46.',
      inclusiones: ['Preparación de superficie, lijado, mastiques, fondo y manos de pintura especificadas.'],
      condiciones: 'La pintura en columnas, vigas y escaleras se incluye en las partidas E463 de caucho/vinílicas.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 112-113, 191-192',
    startPage: 112,
  },
  E47: {
    code: 'E47',
    level: 'subchapter',
    title: 'Cerrajería',
    alcance:
      'Suministro y colocación de cerraduras embutidas, sobrepuestas, antipánico y mecanismos de cierre para puertas.',
    medicion:
      'Se mide por pieza (pza.) instalada, indicando acabado exterior, mecanismos de cerrojo, funcionamiento y dimensiones.',
    inclusiones: ['Cerradura, llaves, elementos de fijación, calado/ajuste y mano de obra de colocación.'],
    exclusiones: ['Hojas de puerta y marcos (E43 / E44).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E4): Se valúa por cerradura colocada, probada con sus llaves y en correcto funcionamiento.',
      criterio: 'Precio unitario por pieza (pza.) instalada.',
      inclusiones: ['Cerradura completa, tornillería/fijación, ajuste en puerta y prueba de cierre.'],
      condiciones: 'Debe entregarse el juego completo de llaves conforme a especificación.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 113-114, 193-195',
    startPage: 113,
  },
  E49: {
    code: 'E49',
    level: 'subchapter',
    title: 'Accesorios para puertas y ventanas',
    alcance:
      'Suministro y colocación de cierrapuertas, pasadores, placas de empuje y topes para puertas y ventanas.',
    medicion:
      'Se mide por pieza (pza.) instalada conforme a las especificaciones del proyecto.',
    inclusiones: ['Accesorio, elementos de fijación, replanteo y mano de obra de colocación.'],
    exclusiones: ['Puertas, ventanas (E43/E44) y cerraduras (E47).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E4): Se valúa por accesorio instalado, graduado y operativo.',
      criterio: 'Precio unitario por pieza (pza.) colocada.',
      inclusiones: ['Material, fijaciones, ajuste y mano de obra.'],
      condiciones: 'Los cierrapuertas deben quedar debidamente regulados en velocidad de cierre.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 114, 196-197',
    startPage: 114,
  },
  E51: {
    code: 'E51',
    level: 'subchapter',
    title: 'Tuberías eléctricas',
    alcance:
      'Suministro, transporte e instalación de tuberías eléctricas rígidas y flexibles (hierro galvanizado, PVC, aluminio, asbesto-cemento) dentro de los linderos de la parcela.',
    medicion:
      'Se mide por metro lineal (m) según diámetro y material, medido de centro a centro de cajas de empalme o salida.',
    inclusiones: ['Tubería, conexiones, bushings, anillos, codos, fijación, desperdicios, remates de albañilería y pruebas.'],
    exclusiones: ['Protecciones y aislantes especiales contemplados aparte en planos, y excavación/relleno de zanjas si van en partida separada.'],
    pago: {
      hito: 'Hito COVENIN (Cap. E5): Se valúa por longitud instalada en obra conforme a la ruta de planos aprobados.',
      criterio: 'Precio unitario por metro lineal (m) medido de centro a centro de cajas.',
      inclusiones: ['Tubería, conectores, curvas, abrazaderas, desperdicios y remates de albañilería.'],
      condiciones: 'Solo se reconocen rutas modificadas con autorización previa del Profesional Responsable.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 115-120, 141-142',
    startPage: 141,
  },
  E52: {
    code: 'E52',
    level: 'subchapter',
    title: 'Cables',
    alcance:
      'Suministro, transporte, tendido y conexión de conductores y cables eléctricos, telefónicos y especiales.',
    medicion:
      'Se mide por metro lineal (m) de conductor o cable tendido siguiendo las rutas aprobadas en planos.',
    inclusiones: ['Cableado, guías, conectores/empalmes, identificación, desperdicios y pruebas de continuidad y aislamiento.'],
    exclusiones: ['Tuberías (E51) y cajas de conexión (E53).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E5): Se valúa una vez cableado el circuito y superadas las pruebas de megado/aislamiento y continuidad.',
      criterio: 'Precio unitario por metro lineal (m) efectivamente instalado conforme a ruta aprobada.',
      inclusiones: ['Conductor, terminales, empalmes en cajas y pruebas eléctricas.'],
      condiciones: 'Las cantidades válidas para pago deben corresponder a la ruta aprobada en planos o autorizada.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 121-124, 142-143',
    startPage: 142,
  },
  E53: {
    code: 'E53',
    level: 'subchapter',
    title: 'Cajas de conexión',
    alcance:
      'Suministro, transporte e instalación de cajas de paso, empalme y salida para electricidad, telefonía, sonido e intercomunicación.',
    medicion:
      'Se mide por pieza (pza.) completamente instalada según tipo, dimensiones y material.',
    inclusiones: ['Caja, tapa, elementos de fijación, remates de albañilería y replanteo.'],
    exclusiones: ['Tuberías (E51) y cables (E52).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E5): Se valúa por caja empotrada o fijada, nivelada y rematada conforme a planos.',
      criterio: 'Precio unitario por pieza (pza.) colocada.',
      inclusiones: ['Caja, tapa ciega o soporte, fijaciones y remates de albañilería.'],
      condiciones: 'Las tanquillas de concreto exteriores se computan por E802.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 125-127, 143',
    startPage: 143,
  },
  E54: {
    code: 'E54',
    level: 'subchapter',
    title: 'Tomas y controles',
    alcance:
      'Suministro, transporte e instalación de interruptores, tomacorrientes, cuchillas y regletas telefónicas.',
    medicion:
      'Se mide por pieza (pza.) colocada, indicando material, capacidad y demás características.',
    inclusiones: ['Mecanismo, tapa, elementos de fijación, conexión y pruebas de funcionamiento.'],
    exclusiones: ['Cajetines (E53) y cableado (E52).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E5): Se valúa por pieza instalada, nivelada, conectada y probada con tensión.',
      criterio: 'Precio unitario por pieza (pza.) colocada.',
      inclusiones: ['Dispositivo, tapa, tornillería, conexionado y prueba.'],
      condiciones: 'Debe verificarse polaridad y puesta a tierra en tomacorrientes.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 128-129, 143-144',
    startPage: 143,
  },
  E55: {
    code: 'E55',
    level: 'subchapter',
    title: 'Tableros metálicos para electricidad',
    alcance:
      'Suministro, transporte e instalación de tableros metálicos de distribución eléctrica (residenciales, comerciales e industriales).',
    medicion:
      'Se mide por pieza (pza.) instalada y probada según número de circuitos, barras y capacidad.',
    inclusiones: ['Gabinete, barras, fijaciones, conexionado de acometida/barras, identificación de circuitos y pruebas.'],
    exclusiones: ['Interruptores termomagnéticos (E56) cuando no formen parte integral especificada del tablero.'],
    pago: {
      hito: 'Hito COVENIN (Cap. E5): Se valúa por tablero instalado, empotrado/fijado, rotulado y probado.',
      criterio: 'Precio unitario por pieza (pza.) instalada.',
      inclusiones: ['Tablero metálico, barras, puerta/cerradura, remates de albañilería y pruebas.'],
      condiciones: 'Los breakers o interruptores enchufables/atornillables se miden en E56 salvo indicación contraria.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 130-131, 144',
    startPage: 144,
  },
  E56: {
    code: 'E56',
    level: 'subchapter',
    title: 'Interruptores termomagnéticos',
    alcance:
      'Suministro, transporte e instalación de interruptores termomagnéticos (enchufables, con tornillos o terminales frontales) en tableros.',
    medicion:
      'Se mide por pieza (pza.) instalada según número de polos, amperaje y capacidad de interrupción.',
    inclusiones: ['Interruptor, elementos de fijación, conexión a barras y circuitos, y pruebas de disparo/operación.'],
    exclusiones: ['Tablero metálico (E55).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E5): Se valúa por interruptor montado en tablero, conectado y probado bajo carga.',
      criterio: 'Precio unitario por pieza (pza.) colocada.',
      inclusiones: ['Dispositivo termomagnético, fijación, conexionado y verificación de carga.'],
      condiciones: 'Debe coincidir con el cuadro de cargas aprobado en proyecto.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 132-140, 144-145',
    startPage: 144,
  },
  E57: {
    code: 'E57',
    level: 'subchapter',
    title: 'Transformadores',
    alcance:
      'Suministro, transporte e instalación de transformadores eléctricos (monofásicos, trifásicos, en aceite o secos) según especificaciones del proyecto.',
    medicion:
      'Se mide por pieza (pza.) instalada y probada según capacidad (kVA), tensiones y tipo.',
    inclusiones: ['Transformador, montaje, conexiones, puesta a tierra y pruebas dieléctricas/operación.'],
    exclusiones: ['Obras civiles de bancadas/bóvedas y tableros secundarios (E55).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E5): Se valúa por unidad montada, conectada y aprobada tras pruebas de aislamiento y relación de transformación.',
      criterio: 'Precio unitario por pieza (pza.) instalada.',
      inclusiones: ['Equipo, accesorios de montaje, conexionado y protocolo de pruebas.'],
      condiciones: 'Requiere protocolo de pruebas eléctricas aprobado por la inspección.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 141, 145',
    startPage: 145,
  },
  E58: {
    code: 'E58',
    level: 'subchapter',
    title: 'Luminarias',
    alcance:
      'Suministro, transporte e instalación de luminarias interiores y exteriores con sus lámparas, balastos y accesorios.',
    medicion:
      'Se mide por pieza (pza.) completamente instalada y encendida según tipo y modelo.',
    inclusiones: ['Luminaria, bombillos/tubos, difusores, ignitores, arrancadores, fijaciones y conexión.'],
    exclusiones: ['Soportes de perfiles estructurales metálicos (rieles pesados), que se computan por el capítulo E3.'],
    pago: {
      hito: 'Hito COVENIN (Cap. E5): Se valúa por luminaria colocada, nivelada, conectada y probada en encendido.',
      criterio: 'Precio unitario por pieza (pza.) colocada.',
      inclusiones: ['Cuerpo de luminaria, lámparas, balastos/arrancadores, difusores y elementos de fijación.'],
      condiciones: 'Los postes metálicos de alumbrado exterior se miden por E807.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 145-146',
    startPage: 145,
  },
  E59: {
    code: 'E59',
    level: 'subchapter',
    title: 'Instalaciones eléctricas varias',
    alcance:
      'Suministro, transporte e instalación de dispositivos de detección de incendios, intercomunicación, telefonía, sonido, alarmas, CCTV, antenas, luces de obstrucción y pararrayos.',
    medicion:
      'Se mide por pieza (pza.) colocada, indicando tipo, modelo y características del dispositivo.',
    inclusiones: ['Dispositivo, accesorios propios, elementos de fijación, conexionado, pruebas y remates de albañilería.'],
    exclusiones: ['Tuberías (E51), cables (E52) y cajas (E53) cuando se midan por separado.'],
    pago: {
      hito: 'Hito COVENIN (Cap. E5): Se valúa por dispositivo instalado, conectado y probado en operación.',
      criterio: 'Precio unitario por pieza (pza.) colocada.',
      inclusiones: ['Equipo/dispositivo, fijaciones, conexionado y pruebas de funcionamiento.'],
      condiciones: 'Sujeto a pruebas integrales del sistema respectivo.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 146',
    startPage: 146,
  },
  E61: {
    code: 'E61',
    level: 'subchapter',
    title: 'Tuberías sanitarias',
    alcance:
      'Tuberías de aguas claras, residuales y especiales, con sus conexiones.',
    medicion:
      'Se mide por longitud en metros lineales (m), según diámetro y material. Se incluyen conexiones y pruebas.',
    inclusiones: ['Tubería, conexiones, soportería y pruebas.'],
    exclusiones: ['Excavación y relleno de zanjas, que corresponden a E31.'],
    pago: {
      hito: 'Hito COVENIN (Art. 2.7 y Cap. E6): Se valúa ÚNICAMENTE una vez tendida la tubería, conectada y superada la prueba hidrostática de presión sin fugas.',
      criterio: 'Precio unitario por metro lineal (m) instalado y probado, medido entre centros de conexiones o caras externas de artefactos.',
      inclusiones: ['Tubería, juntas, pegamentos, abrazaderas, soportería, desperdicios y pruebas hidrostáticas.'],
      condiciones: 'Protecciones de concreto o pinturas asfálticas para paso de muros se miden en sus capítulos respectivos.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 199, 202-222',
    startPage: 199,
  },
  E62: {
    code: 'E62',
    level: 'subchapter',
    title: 'Puntos sanitarios',
    alcance:
      'Puntos de aguas claras y residuales, incluyendo tubos y conexiones dentro de los recintos sanitarios.',
    medicion:
      'Se mide por punto sanitario (pto.), según el diámetro de la tubería de alimentación o descarga. Se incluyen conexiones y pruebas.',
    inclusiones: ['Materiales, conexiones, juntas, pruebas de presión y remates.'],
    exclusiones: ['Artefactos sanitarios, que se miden por E66.'],
    pago: {
      hito: 'Hito COVENIN (Cap. E6): Se valúa por punto completado y probado dentro del recinto sanitario, hasta el codo o boca de salida/descarga.',
      criterio: 'Precio unitario por punto sanitario (pto.) según diámetro y tipo de aguas (claras, servidas o lluvia).',
      inclusiones: ['Tramos de tubería y conexiones internas al recinto sanitario, pegamentos, juntas de goma/calafateo, tapones provisionales y pruebas.'],
      condiciones: 'Los artefactos sanitarios (poceta, lavamanos) se miden y pagan por E66.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 200-201, 223-226',
    startPage: 200,
  },
  E63: {
    code: 'E63',
    level: 'subchapter',
    title: 'Llaves de paso',
    alcance:
      'Llaves de paso y válvulas de control en redes de instalaciones sanitarias.',
    medicion:
      'Se mide por pieza (pza.) instalada según diámetro y especificación de presión.',
    inclusiones: ['Válvula/llave, transporte hasta el sitio de la obra y pruebas.'],
    exclusiones: ['Tuberías de conexión general que corresponden a E61.'],
    pago: {
      hito: 'Hito COVENIN (Art. 2.7 y Cap. E6): Las llaves de paso solo se reconocen para pago una vez instaladas y probadas en la red.',
      criterio: 'Precio unitario por pieza (pza.) de acuerdo a su diámetro nominal y presión de trabajo.',
      inclusiones: ['Suministro de la pieza, transporte a obra y verificación de cierre hermético.'],
      condiciones: 'Su instalación está contemplada en Puntos Sanitarios o Tuberías cuando aplique; no se computan hasta conformar su instalación.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 201, 227-230',
    startPage: 201,
  },
  E64: {
    code: 'E64',
    level: 'subchapter',
    title: 'Otras piezas especiales: válvulas, grifos, medidores',
    alcance:
      'Suministro y transporte al sitio de obra de válvulas, grifos, medidores y otras piezas especiales para instalaciones sanitarias, incluyendo una Unión Universal o equivalente.',
    medicion:
      'Se mide por pieza (pza.) indicando tipo, diámetro y características.',
    inclusiones: ['Suministro y transporte al sitio de obra de la pieza y Unión Universal (salvo piezas al final de tubería).'],
    exclusiones: ['Instalación física cuando ya está contemplada en Puntos Sanitarios (E62) o Tuberías (E61).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E6): A efectos de pago, estas partidas NO serán computadas hasta tanto el Profesional Responsable no conforme su instalación.',
      criterio: 'Precio unitario por pieza (pza.) conforme a tipo y diámetro.',
      inclusiones: ['Pieza especial, Unión Universal de remoción y transporte a obra.'],
      condiciones: 'Aunque el APU cubre suministro y transporte, su liquidación está condicionada a la instalación efectiva en la red.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 201, 231-236',
    startPage: 201,
  },
  E65: {
    code: 'E65',
    level: 'subchapter',
    title: 'Varios: Registros',
    alcance:
      'Suministro, transporte y colocación de registros sanitarios (tapones de registro y tapas correspondientes) en los sitios indicados en planos.',
    medicion:
      'Se mide por pieza (pza.) indicando las características del registro según especificaciones.',
    inclusiones: ['Suministro, transporte, colocación en sitio y material de fijación.'],
    exclusiones: ['Tuberías y puntos sanitarios (E61/E62).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E6): Se valúa por registro colocado, sellado y accesible para inspección.',
      criterio: 'Precio unitario por pieza (pza.) instalada.',
      inclusiones: ['Registro, tapón/tapa, material de fijación y mano de obra.'],
      condiciones: 'Debe quedar a ras de piso o pared según plano y permitir apertura para mantenimiento.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 201, 237-239',
    startPage: 201,
  },
  E66: {
    code: 'E66',
    level: 'subchapter',
    title: 'Artefactos sanitarios',
    alcance:
      'Suministro, transporte y colocación de piezas sanitarias (lavamanos, excusados, bidets, urinarios, bañeras, calentadores, bateas), incluyendo griferías y herrajes.',
    medicion:
      'Se mide por pieza/unidad instalada y probada, según el tipo de artefacto.',
    inclusiones: ['Artefacto, grifería, herrajes, accesorios, conexiones y pruebas.'],
    exclusiones: ['Puntos sanitarios, que se miden por E62.'],
    pago: {
      hito: 'Hito COVENIN (Cap. E6): Se valúa por artefacto fijado, nivelado, sellado y conectado con funcionamiento hidráulico comprobado.',
      criterio: 'Precio unitario por pieza (pza.) o juego de artefacto sanitario.',
      inclusiones: ['Artefacto, herrajes internos, grifería asociada, sellos de cera, pernos de anclaje y pruebas de descarga.'],
      condiciones: 'Las tuberías de alimentación y descarga corresponden a los puntos sanitarios E62.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 201, 240-248',
    startPage: 201,
  },
  E801: {
    code: 'E801',
    level: 'subchapter',
    title: 'Bases y sub-bases',
    alcance:
      'Construcción de bases y sub-bases de granzón natural o piedra picada para pavimentos y obras de servicio de edificaciones.',
    medicion:
      'Se mide por metro cúbico (m³) compactado y terminado conforme a espesores y secciones de proyecto.',
    inclusiones: ['Suministro de material granular, extendido, humedecimiento, compactación y nivelación.'],
    exclusiones: ['Pavimentos asfálticos (E803) o losas de concreto (E802).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E8): Se valúa por volumen neto compactado que cumpla espesor y densidad de proyecto.',
      criterio: 'Precio unitario por metro cúbico (m³) terminado.',
      inclusiones: ['Material granular, equipos de compactación, agua y mano de obra.'],
      condiciones: 'La subrasante debe estar previamente aprobada antes de colocar la base.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 250, 252',
    startPage: 252,
  },
  E802: {
    code: 'E802',
    level: 'subchapter',
    title: 'Obras de concreto (Servicios)',
    alcance:
      'Concreto armado o sin armar para obras de servicio y protección: pavimentos, aceras, rampas, tanquillas, cunetas, bases y bocas de visita vaciadas en sitio, sumideros, riñones de tuberías y bases de postes.',
    medicion:
      'Concreto en m³; acero de refuerzo en kgf; tapas metálicas en kgf; encofrados cuando apliquen en m².',
    inclusiones: ['Materiales, mezclado, vaciado, vibrado, curado, acabados y remates.'],
    exclusiones: ['Acero de refuerzo cuando se cotiza en partida separada E8021 (criterio análogo a E35).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E8): Se valúa por elemento de concreto vaciado, curado y terminado conforme a rasantes.',
      criterio: 'Precio unitario por m³ (concreto) o kgf (acero de refuerzo y tapas metálicas).',
      inclusiones: ['Elaboración, colocación, vibrado, curado y acabado superficial.'],
      condiciones: 'Las tanquillas, aceras y cunetas deben respetar pendientes de drenaje especificadas.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 250-251, 253',
    startPage: 253,
  },
  E803: {
    code: 'E803',
    level: 'subchapter',
    title: 'Pavimentos asfálticos',
    alcance:
      'Ejecución de pavimentos con mezclas asfálticas en frío (E8031) o en caliente (E8032), imprimación y riegos de adherencia para vialidad interna de edificaciones.',
    medicion:
      'Se mide por metro cuadrado (m²) o tonelada/m³ según la especificación de la partida en el presupuesto.',
    inclusiones: ['Suministro, extendido, compactación con rodillo y acabado de la carpeta asfáltica.'],
    exclusiones: ['Bases y sub-bases (E801) y transporte cuando se mida por E9.'],
    pago: {
      hito: 'Hito COVENIN (Cap. E8): Se valúa por superficie o tonelaje colocado, compactado y sin segregaciones.',
      criterio: 'Precio unitario por m² (según espesor) o unidad especificada en la partida.',
      inclusiones: ['Mezcla asfáltica, equipo pavimentador/compactador y mano de obra.'],
      condiciones: 'La base debe estar imprimada y seca antes de tender la mezcla.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 251, 254',
    startPage: 254,
  },
  E804: {
    code: 'E804',
    level: 'subchapter',
    title: 'Bocas de visita prefabricadas',
    alcance:
      'Suministro y colocación de cilindros, conos, tapas y marcos prefabricados para bocas de visita en redes de servicio.',
    medicion:
      'Se mide por pieza (pza.) o metro lineal de fuste según la partida.',
    inclusiones: ['Elementos prefabricados, juntas, mortero de sello y colocación.'],
    exclusiones: ['Base de concreto vaciada en sitio (E802) y excavación (E31).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E8): Se valúa por boca de visita armada, sellada y con tapa a cota de rasante.',
      criterio: 'Precio unitario por pieza (pza.) o unidad de longitud instalada.',
      inclusiones: ['Anillos/conos prefabricados, sellos, nivelación y montaje.'],
      condiciones: 'Debe comprobarse la estanqueidad de las juntas entre anillos.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 251, 254',
    startPage: 254,
  },
  E806: {
    code: 'E806',
    level: 'subchapter',
    title: 'Cercas',
    alcance:
      'Ejecución de cercas de malla (E8061), mampostería (E8062) y madera (E8063) para delimitación y protección de edificaciones.',
    medicion:
      'Cercas de malla y madera se miden por metro lineal (m) o m² según partida; cercas de bloques por m² neto.',
    inclusiones: ['Materiales, maquinarias, herramientas, replanteo, mano de obra, machones y vigas cuando la partida lo indique.'],
    exclusiones: ['Portones o acabados de pintura cuando se midan aparte.'],
    pago: {
      hito: 'Hito COVENIN (Cap. E8): Se valúa por tramo de cerca completamente construido, tensado/aplomado y rematado.',
      criterio: 'Precio unitario por metro lineal (m) o metro cuadrado (m²).',
      inclusiones: ['Postes, malla/bloques/madera, bases o fundaciones incluidas en descripción y mano de obra.'],
      condiciones: 'Verificar alineamiento y verticalidad de postes y paredes.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 251-252, 255',
    startPage: 255,
  },
  E807: {
    code: 'E807',
    level: 'subchapter',
    title: 'Postes para alumbrado',
    alcance:
      'Suministro, transporte e hincado/anclaje de postes metálicos o de concreto para alumbrado exterior.',
    medicion:
      'Se mide por pieza (pza.) completamente colocada y aplomada según tipo y altura.',
    inclusiones: ['Poste, accesorios, elementos de fijación, pernos de anclaje y remates necesarios.'],
    exclusiones: ['Bases de concreto (E802) y luminarias (E58).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E8): Se valúa por poste montado, nivelado y fijado sobre su base.',
      criterio: 'Precio unitario por pieza (pza.) colocada.',
      inclusiones: ['Poste, brazos/accesorios de montaje, fijación y remates.'],
      condiciones: 'Las bases de concreto se computan por E802 y las luminarias por E58.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 255-256',
    startPage: 255,
  },
  E808: {
    code: 'E808',
    level: 'subchapter',
    title: 'Instalaciones deportivas',
    alcance:
      'Suministro e instalación de equipamiento deportivo prefabricado (arquerías, tableros de baloncesto, postes de voleibol/tenis y similares).',
    medicion:
      'Se mide por pieza (pza.) instalada y fijada conforme a especificaciones.',
    inclusiones: ['Elemento deportivo prefabricado, accesorios, elementos de fijación y remates.'],
    exclusiones: ['Losas, pavimentos y cercas de cancha (E802 / E803 / E806).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E8): Se valúa por pieza completamente colocada, nivelada y segura para uso.',
      criterio: 'Precio unitario por pieza (pza.) instalada.',
      inclusiones: ['Equipo, anclajes, pintura de fábrica y montaje.'],
      condiciones: 'Elementos ejecutados en sitio se computan por el capítulo correspondiente.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 256',
    startPage: 256,
  },
  E809: {
    code: 'E809',
    level: 'subchapter',
    title: 'Instalaciones recreativas',
    alcance:
      'Suministro e instalación de juegos infantiles y artefactos recreativos prefabricados (sube y baja, toboganes, columpios, escaleras, ruedas, laberintos y ejercicios).',
    medicion:
      'Se mide por pieza (pza.) completamente colocada según tipo y dimensiones.',
    inclusiones: ['Elemento prefabricado, accesorios, anclajes y remates necesarios.'],
    exclusiones: ['Elementos ejecutados en obra (se computan en su capítulo correspondiente).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E8): Se valúa por pieza instalada, anclada y verificada en seguridad.',
      criterio: 'Precio unitario por pieza (pza.) colocada.',
      inclusiones: ['Juego prefabricado, fijaciones y montaje.'],
      condiciones: 'Verificar anclajes y ausencia de bordes cortantes antes de recibir.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 256-258',
    startPage: 256,
  },
  E810: {
    code: 'E810',
    level: 'subchapter',
    title: 'Instalaciones ornamentales',
    alcance:
      'Suministro e instalación de elementos ornamentales y mobiliario exterior prefabricado (bancos, jardineras, fuentes, papeleras y similares).',
    medicion:
      'Se mide por pieza (pza.) completamente colocada según tipo y características.',
    inclusiones: ['Elemento prefabricado, accesorios, fijaciones y remates necesarios.'],
    exclusiones: ['Obras ejecutadas en sitio (concreto/albañilería), que se computan en su capítulo respectivo.'],
    pago: {
      hito: 'Hito COVENIN (Cap. E8): Se valúa por pieza colocada, fijada y limpia.',
      criterio: 'Precio unitario por pieza (pza.) instalada.',
      inclusiones: ['Mobiliario o pieza ornamental, anclajes y colocación.'],
      condiciones: 'Debe quedar alineado y fijado conforme al proyecto de paisajismo.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 257-258',
    startPage: 257,
  },
  E811: {
    code: 'E811',
    level: 'subchapter',
    title: 'Jardinería',
    alcance:
      'Preparación de terreno, suministro y siembra de grama, plantas ornamentales, árboles y capa vegetal en áreas verdes de la edificación.',
    medicion:
      'La grama y capa vegetal se miden por metro cuadrado (m²); árboles y arbustos por pieza/unidad (pza.) plantada y prendida.',
    inclusiones: ['Tierra vegetal/abono, siembra, riego inicial y limpieza del área.'],
    exclusiones: ['Redes de riego cuando se contraten por separado.'],
    pago: {
      hito: 'Hito COVENIN (Cap. E8): Se valúa por área sembrada o planta arraigada y en buen estado vegetativo.',
      criterio: 'Precio unitario por m² (grama/tierra) o por pieza (pza.) plantada.',
      inclusiones: ['Sustrato, plantas/grama, plantación y riego de establecimiento.'],
      condiciones: 'El contratista debe garantizar el prendimiento inicial exigido en el contrato.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 252, 258',
    startPage: 258,
  },
  E812: {
    code: 'E812',
    level: 'subchapter',
    title: 'Disposición final de aguas residuales',
    alcance:
      'Construcción o instalación de sistemas de disposición final: tanques sépticos, sumideros, campos de absorción y trampas de grasa.',
    medicion:
      'Se mide por pieza/unidad (pza.) instalada o por partidas componentes (m³, m²) según especificación del proyecto.',
    inclusiones: ['Elemento prefabricado o construcción, accesorios, conexiones de entrada/salida y tapas de inspección.'],
    exclusiones: ['Excavaciones y redes exteriores de tuberías cuando se midan por separado (E31 / E61).'],
    pago: {
      hito: 'Hito COVENIN (Cap. E8): Se valúa una vez instalado, conectado, probado en estanqueidad/filtración y tapado.',
      criterio: 'Precio unitario por unidad/pieza (pza.) o volumen ejecutado.',
      inclusiones: ['Tanque/sumidero, material filtrante cuando aplique, conexiones y remates.'],
      condiciones: 'Debe comprobarse la pendiente de descarga y ausencia de filtraciones no deseadas.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 258',
    startPage: 258,
  },
  E90: {
    code: 'E90',
    level: 'subchapter',
    title: 'Transporte de tierra, agregados y escombros',
    alcance:
      'Transporte y bote de material proveniente de demoliciones, remociones, excavaciones y agregados.',
    medicion:
      'Se mide en m³·km, en estado suelto sobre camión. La distancia se mide de origen a destino. Es excluyente con otras partidas de transporte.',
    inclusiones: ['Carga, transporte y descarga según la partida.'],
    exclusiones: ['Otra partida de transporte para la misma operación.'],
    pago: {
      hito: 'Hito COVENIN (Art. 2.13 y Cap. E9): Se valúa contra guías de volteo conformadas en el botadero autorizado o recibidas en obra.',
      criterio: 'Precio unitario por metro cúbico-kilómetro (m³·km), cubicado en estado suelto sobre camión.',
      inclusiones: ['Carga (cuando lo indique la partida), transporte en camión volteo y descarga en botadero.'],
      condiciones: 'Distancia medida por la ruta más corta y económica aprobada por la inspección. Excluyente con otras partidas de flete.',
    },
    source: SOURCE_NAME,
    pages: 'PDF p. 310-322',
    startPage: 310,
  },
};

export function getPartidaDocumentacion(item) {
  const rawCode = String(item?.CovPar || item?.CodPar || '').trim().toUpperCase();
  const clean = rawCode.replace(/[^A-Z0-9]/g, '');
  const match = clean.match(/^([A-Z])(\d)(\d)(\d)?/);
  if (!match) return null;

  const letter = match[1];
  const chapterCode = `${letter}${match[2]}`;
  const subchapter3 = `${letter}${match[2]}${match[3]}`;
  const subchapter4 = match[4] ? `${subchapter3}${match[4]}` : null;

  const chapter = CHAPTER_DOCUMENTATION[chapterCode];
  const subchapter =
    (subchapter4 && SUBCHAPTER_DOCUMENTATION[subchapter4]) ||
    SUBCHAPTER_DOCUMENTATION[subchapter3];
  const doc = subchapter || chapter;

  if (!doc) return null;

  return {
    ...doc,
    chapter,
    subchapter,
    inheritedFrom: subchapter ? subchapter.code : chapter?.code,
    inheritedLabel: subchapter
      ? `Heredado de ${subchapter.code} · ${subchapter.title}`
      : `Heredado de ${chapter?.code} · ${chapter?.title}`,
  };
}
