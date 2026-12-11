import React from "react";
import { Audio } from "@remotion/media";
import { staticFile, Track, useVideoConfig } from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { SceneV2Intro } from "./scenes-v2/SceneV2Intro";
import { SceneV2Database } from "./scenes-v2/SceneV2Database";
import { SceneV2Chapters } from "./scenes-v2/SceneV2Chapters";
import { SceneV2AIUncoded } from "./scenes-v2/SceneV2AIUncoded";
import { SceneV2ModernUI } from "./scenes-v2/SceneV2ModernUI";
import { SceneV2ExcelExport } from "./scenes-v2/SceneV2ExcelExport";
import { SceneV2Outro } from "./scenes-v2/SceneV2Outro";

export type KostosPresentacionProps = {
  readonly introHeadline: string;
  readonly introSubtext: string;
  readonly dbBadge: string;
  readonly dbHeadline: string;
  readonly dbFooter: string;
  readonly chaptersBadge: string;
  readonly chaptersHeadline: string;
  readonly aiBadge: string;
  readonly aiHeadline: string;
  readonly aiSubtitle: string;
  readonly uiBadge: string;
  readonly uiHeadline: string;
  readonly uiFooter: string;
  readonly excelBadge: string;
  readonly excelHeadline: string;
  readonly excelFooter: string;
  readonly outroCta: string;
  readonly outroDomain: string;
  readonly outroFootnote: string;
  readonly musicVolume: number;
};

const TRANSITION_FRAMES = 12;

export const KostosPresentacion: React.FC<KostosPresentacionProps> = ({
  introHeadline,
  introSubtext,
  dbBadge,
  dbHeadline,
  dbFooter,
  chaptersBadge,
  chaptersHeadline,
  aiBadge,
  aiHeadline,
  aiSubtitle,
  uiBadge,
  uiHeadline,
  uiFooter,
  excelBadge,
  excelHeadline,
  excelFooter,
  outroCta,
  outroDomain,
  outroFootnote,
  musicVolume,
}) => {
  const { durationInFrames } = useVideoConfig();

  return (
    <>
      <TransitionSeries>
        <TransitionSeries.Sequence name="01 Logo Centro y Mensaje" durationInFrames={177}>
          <SceneV2Intro
            name="Logo Centro y Mensaje"
            headline={introHeadline}
            subtext={introSubtext}
            style={{ backgroundColor: "#ffffff" }}
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
        />

        <TransitionSeries.Sequence name="02 Base 16.859 Partidas" durationInFrames={129}>
          <SceneV2Database
            name="Base 16.859 Partidas"
            badgeText={dbBadge}
            headline={dbHeadline}
            footerText={dbFooter}
            style={{ backgroundColor: "#020617" }}
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
        />

        <TransitionSeries.Sequence name="03 Capítulos de Obra" durationInFrames={177}>
          <SceneV2Chapters
            name="Capítulos de Obra"
            badgeText={chaptersBadge}
            headline={chaptersHeadline}
            style={{ backgroundColor: "#020617" }}
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
        />

        <TransitionSeries.Sequence name="04 APUs No Codificados IA" durationInFrames={147}>
          <SceneV2AIUncoded
            name="APUs No Codificados IA"
            badgeText={aiBadge}
            headline={aiHeadline}
            subtitle={aiSubtitle}
            style={{ backgroundColor: "#020617" }}
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
        />

        <TransitionSeries.Sequence name="05 Interfaz Moderna" durationInFrames={126}>
          <SceneV2ModernUI
            name="Interfaz Moderna"
            badgeText={uiBadge}
            headline={uiHeadline}
            footerText={uiFooter}
            style={{ backgroundColor: "#020617" }}
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
        />

        <TransitionSeries.Sequence name="06 Exportación Excel" durationInFrames={126}>
          <SceneV2ExcelExport
            name="Exportación Excel"
            badgeText={excelBadge}
            headline={excelHeadline}
            footerText={excelFooter}
            style={{ backgroundColor: "#020617" }}
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
        />

        <TransitionSeries.Sequence name="07 Cierre Kostos360" durationInFrames={90}>
          <SceneV2Outro
            name="Cierre Kostos360"
            ctaLabel={outroCta}
            domainText={outroDomain}
            footnote={outroFootnote}
            style={{ backgroundColor: "#ffffff" }}
          />
        </TransitionSeries.Sequence>
      </TransitionSeries>

      <Track name="Música de fondo">
        <Audio
          name="Pista Instrumental Kostos360"
          src={staticFile("bg-music.wav")}
          volume={musicVolume}
          durationInFrames={durationInFrames}
        />
      </Track>

      <Track name="Efectos de sonido">
        <Audio
          name="Chime 16859"
          src={staticFile("sfx-chime.wav")}
          from={221}
          durationInFrames={18}
          volume={0.4}
        />
        <Audio
          name="Chime Excel"
          src={staticFile("sfx-chime.wav")}
          from={754}
          durationInFrames={18}
          volume={0.4}
        />
        <Audio
          name="Chime CTA"
          src={staticFile("sfx-chime.wav")}
          from={833}
          durationInFrames={18}
          volume={0.45}
        />
      </Track>
    </>
  );
};
