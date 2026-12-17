import React from "react";
import { Composition, Folder } from "remotion";
import { KostosReel } from "./KostosReel";
import { KostosPresentacion } from "./KostosPresentacion";
import { LandingTest } from "./LandingTest";
import { ApuIaVideo, APU_IA_TOTAL_FRAMES } from "./ApuIaVideo";
import { BusquedaFiltrosVideo, BUSQUEDA_FILTROS_TOTAL_FRAMES } from "./BusquedaFiltrosVideo";
import { CalculadoraFcasVideo, CALCULADORA_FCAS_TOTAL_FRAMES } from "./CalculadoraFcasVideo";
import { EducativoApuNoCodificadoVideo, EDUCATIVO_APU_TOTAL_FRAMES } from "./EducativoApuNoCodificadoVideo";
import { IaGenericaVsKostosVideo, IA_VS_KOSTOS_TOTAL_FRAMES } from "./IaGenericaVsKostosVideo";
import { KostosLogoAnimated } from "./components/KostosLogoAnimated";
import { KostosOutroAnimated } from "./components/KostosOutroAnimated";
import { BusquedaInversaVideo, BUSQUEDA_INVERSA_TOTAL_FRAMES } from "./BusquedaInversaVideo";
import { EndometriosisStatsVideo, ENDO_STATS_TOTAL_FRAMES } from "./EndometriosisStatsVideo";
import {
  AccesoOnlineGratisVideo,
  ACCESO_ONLINE_GRATIS_TOTAL_FRAMES,
} from "./AccesoOnlineGratisVideo";
import { SceneHook } from "./scenes/SceneHook";
import { SceneBrand } from "./scenes/SceneBrand";
import { SceneAIGenerator } from "./scenes/SceneAIGenerator";
import { SceneControlObra } from "./scenes/SceneControlObra";
import { SceneCTA } from "./scenes/SceneCTA";
import { SceneV2Intro } from "./scenes-v2/SceneV2Intro";
import { SceneV2Database } from "./scenes-v2/SceneV2Database";
import { SceneV2Chapters } from "./scenes-v2/SceneV2Chapters";
import { SceneV2AIUncoded } from "./scenes-v2/SceneV2AIUncoded";
import { SceneV2ModernUI } from "./scenes-v2/SceneV2ModernUI";
import { SceneV2ExcelExport } from "./scenes-v2/SceneV2ExcelExport";
import { SceneV2Outro } from "./scenes-v2/SceneV2Outro";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Folder name="Kostos360">
        <Composition
          id="Kostos360-Acceso-Online-Gratis-9x16"
          component={AccesoOnlineGratisVideo}
          durationInFrames={ACCESO_ONLINE_GRATIS_TOTAL_FRAMES}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="DraMariel-Endometriosis-Stats-9x16"
          component={EndometriosisStatsVideo}
          durationInFrames={ENDO_STATS_TOTAL_FRAMES}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="Kostos360-Busqueda-Inversa-9x16"
          component={BusquedaInversaVideo}
          durationInFrames={BUSQUEDA_INVERSA_TOTAL_FRAMES}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="Kostos360-Outro-Preview-9x16"
          component={KostosOutroAnimated}
          durationInFrames={160}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="Kostos360-Logo-Preview-9x16"
          component={KostosLogoAnimated}
          durationInFrames={120}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="Kostos360-IA-Vs-Kostos-9x16"
          component={IaGenericaVsKostosVideo}
          durationInFrames={IA_VS_KOSTOS_TOTAL_FRAMES}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="Kostos360-Educativo-APU-9x16"
          component={EducativoApuNoCodificadoVideo}
          durationInFrames={EDUCATIVO_APU_TOTAL_FRAMES}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="Kostos360-Calculadora-FCAS-9x16"
          component={CalculadoraFcasVideo}
          durationInFrames={CALCULADORA_FCAS_TOTAL_FRAMES}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="Kostos360-Busqueda-Filtros-9x16"
          component={BusquedaFiltrosVideo}
          durationInFrames={BUSQUEDA_FILTROS_TOTAL_FRAMES}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="Kostos360-APU-IA-9x16"
          component={ApuIaVideo}
          durationInFrames={APU_IA_TOTAL_FRAMES}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="Kostos360-Landing-Test"
          component={LandingTest}
          durationInFrames={655}
          fps={30}
          width={1024}
          height={600}
        />
        <Composition
          id="Kostos360-Presentacion-9x16"
          component={KostosPresentacion}
          durationInFrames={900}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{
            introHeadline: "Una nueva forma de generar presupuestos y APUs",
            introSubtext: "Más rápida, precisa e inteligente.",
            dbBadge: "CATÁLOGO MAESTRO COVENIN",
            dbHeadline: "La base de datos más completa de la industria",
            dbFooter: "Estructuradas, actualizadas y listas en la nube.",
            chaptersBadge: "CAPÍTULOS ESPECIALIZADOS",
            chaptersHeadline: "Todas tus especialidades en un solo lugar",
            aiBadge: "¿PARTIDA FUERA DE CATÁLOGO?",
            aiHeadline: "Generación de APUs no codificados",
            aiSubtitle: "Con modelos de IA entrenados para construcción.",
            uiBadge: "INTERFAZ MODERNA",
            uiHeadline: "Rápida, intuitiva y en la nube",
            uiFooter: "Edición fluida en PC y móvil",
            excelBadge: "EXPORTACIÓN INSTANTÁNEA",
            excelHeadline: "Exporta a Excel en 1 clic",
            excelFooter: "Prácticamente instantáneo y listo para licitar.",
            outroCta: "PRUÉBALO GRATIS HOY",
            outroDomain: "kostos360.com",
            outroFootnote: "16.859 partidas + IA en la nube",
            musicVolume: 0.65,
          }}
        />
        <Composition
          id="Kostos360-Reel-9x16"
          component={KostosReel}
          durationInFrames={900}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{
            hookBadge: "INGENIEROS Y CONTRATISTAS",
            hookHeadline: "¿Sigues armando APUs a mano?",
            hookPunchline: "Hay una forma 10x más rápida.",
            brandHeadline: "Presupuestos de Obra con IA",
            brandSubtitle: "Normativa COVENIN 100% en la nube",
            aiPill: "MOTOR IA v2.0 · CERO ALUCINACIONES",
            aiHeadline: "Describe la partida. Listo.",
            aiImportBanner:
              "También sube tu PDF, Excel o foto y crea el presupuesto completo.",
            controlPill: "CONTROL DE OBRA EN TIEMPO REAL",
            controlHeadline: "Domina cada metro ejecutado",
            ctaHeadline: "Empieza hoy sin costo",
            ctaButton: "PRUÉBALO GRATIS EN",
            ctaDomain: "kostos360.com",
            ctaFootnote: "Sin tarjeta de crédito · En PC y móvil",
            musicVolume: 0.65,
          }}
        />
      </Folder>

      <Folder name="Escenas-Presentacion">
        <Composition
          id="Presentacion-01-Intro"
          component={SceneV2Intro}
          durationInFrames={177}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{
            headline: "Una nueva forma de generar presupuestos y APUs",
            subtext: "Más rápida, precisa e inteligente.",
            style: { backgroundColor: "#ffffff" },
          }}
        />
        <Composition
          id="Presentacion-02-Database"
          component={SceneV2Database}
          durationInFrames={129}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{
            badgeText: "CATÁLOGO MAESTRO COVENIN",
            headline: "La base de datos más completa de la industria",
            footerText: "Estructuradas, actualizadas y listas en la nube.",
            style: { backgroundColor: "#020617" },
          }}
        />
        <Composition
          id="Presentacion-03-Chapters"
          component={SceneV2Chapters}
          durationInFrames={177}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{
            badgeText: "CAPÍTULOS ESPECIALIZADOS",
            headline: "Todas tus especialidades en un solo lugar",
            style: { backgroundColor: "#020617" },
          }}
        />
        <Composition
          id="Presentacion-04-AI-Uncoded"
          component={SceneV2AIUncoded}
          durationInFrames={147}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{
            badgeText: "¿PARTIDA FUERA DE CATÁLOGO?",
            headline: "Generación de APUs no codificados",
            subtitle: "Con modelos de IA entrenados para construcción.",
            style: { backgroundColor: "#020617" },
          }}
        />
        <Composition
          id="Presentacion-05-Modern-UI"
          component={SceneV2ModernUI}
          durationInFrames={126}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{
            badgeText: "INTERFAZ MODERNA",
            headline: "Rápida, intuitiva y en la nube",
            footerText: "Edición fluida en PC y móvil",
            style: { backgroundColor: "#020617" },
          }}
        />
        <Composition
          id="Presentacion-06-Excel-Export"
          component={SceneV2ExcelExport}
          durationInFrames={126}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{
            badgeText: "EXPORTACIÓN INSTANTÁNEA",
            headline: "Exporta a Excel en 1 clic",
            footerText: "Prácticamente instantáneo y listo para licitar.",
            style: { backgroundColor: "#020617" },
          }}
        />
        <Composition
          id="Presentacion-07-Outro"
          component={SceneV2Outro}
          durationInFrames={90}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{
            ctaLabel: "PRUÉBALO GRATIS HOY",
            domainText: "kostos360.com",
            footnote: "16.859 partidas + IA en la nube",
            style: { backgroundColor: "#ffffff" },
          }}
        />
      </Folder>

      <Folder name="Escenas">
        <Composition
          id="Scene-01-Hook"
          component={SceneHook}
          durationInFrames={147}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{
            badgeText: "INGENIEROS Y CONTRATISTAS",
            headline: "¿Sigues armando APUs a mano?",
            punchline: "Hay una forma 10x más rápida.",
            style: { backgroundColor: "#020617" },
          }}
        />
        <Composition
          id="Scene-02-Brand"
          component={SceneBrand}
          durationInFrames={162}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{
            headline: "Presupuestos de Obra con IA",
            subtitle: "Normativa COVENIN 100% en la nube",
            style: { backgroundColor: "#020617" },
          }}
        />
        <Composition
          id="Scene-03-AI-Generator"
          component={SceneAIGenerator}
          durationInFrames={252}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{
            pillText: "MOTOR IA v2.0 · CERO ALUCINACIONES",
            headline: "Describe la partida. Listo.",
            importText:
              "También sube tu PDF, Excel o foto y crea el presupuesto completo.",
            style: { backgroundColor: "#020617" },
          }}
        />
        <Composition
          id="Scene-04-Control-Obra"
          component={SceneControlObra}
          durationInFrames={207}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{
            pillText: "CONTROL DE OBRA EN TIEMPO REAL",
            headline: "Domina cada metro ejecutado",
            style: { backgroundColor: "#020617" },
          }}
        />
        <Composition
          id="Scene-05-CTA"
          component={SceneCTA}
          durationInFrames={180}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{
            headline: "Empieza hoy sin costo",
            ctaLabel: "PRUÉBALO GRATIS EN",
            domainText: "kostos360.com",
            footnote: "Sin tarjeta de crédito · En PC y móvil",
            style: { backgroundColor: "#020617" },
          }}
        />
      </Folder>
    </>
  );
};
