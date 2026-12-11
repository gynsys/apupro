import React from "react";
import { Audio } from "@remotion/media";
import { staticFile, Track, useVideoConfig } from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { SceneHook } from "./scenes/SceneHook";
import { SceneBrand } from "./scenes/SceneBrand";
import { SceneAIGenerator } from "./scenes/SceneAIGenerator";
import { SceneControlObra } from "./scenes/SceneControlObra";
import { SceneCTA } from "./scenes/SceneCTA";

export type KostosReelProps = {
  readonly hookBadge: string;
  readonly hookHeadline: string;
  readonly hookPunchline: string;
  readonly brandHeadline: string;
  readonly brandSubtitle: string;
  readonly aiPill: string;
  readonly aiHeadline: string;
  readonly aiImportBanner: string;
  readonly controlPill: string;
  readonly controlHeadline: string;
  readonly ctaHeadline: string;
  readonly ctaButton: string;
  readonly ctaDomain: string;
  readonly ctaFootnote: string;
  readonly musicVolume: number;
};

const TRANSITION_FRAMES = 12;

export const KostosReel: React.FC<KostosReelProps> = ({
  hookBadge,
  hookHeadline,
  hookPunchline,
  brandHeadline,
  brandSubtitle,
  aiPill,
  aiHeadline,
  aiImportBanner,
  controlPill,
  controlHeadline,
  ctaHeadline,
  ctaButton,
  ctaDomain,
  ctaFootnote,
  musicVolume,
}) => {
  const { durationInFrames } = useVideoConfig();

  return (
    <>
      <TransitionSeries>
        <TransitionSeries.Sequence name="01 Hook Problema" durationInFrames={147}>
          <SceneHook
            name="Hook Problema"
            badgeText={hookBadge}
            headline={hookHeadline}
            punchline={hookPunchline}
            style={{ backgroundColor: "#020617" }}
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
        />

        <TransitionSeries.Sequence name="02 Marca Kostos360" durationInFrames={162}>
          <SceneBrand
            name="Marca Kostos360"
            headline={brandHeadline}
            subtitle={brandSubtitle}
            style={{ backgroundColor: "#020617" }}
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
        />

        <TransitionSeries.Sequence name="03 Generador IA e Importación" durationInFrames={252}>
          <SceneAIGenerator
            name="Generador IA e Importación"
            pillText={aiPill}
            headline={aiHeadline}
            importText={aiImportBanner}
            style={{ backgroundColor: "#020617" }}
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
        />

        <TransitionSeries.Sequence name="04 Control de Obra" durationInFrames={207}>
          <SceneControlObra
            name="Control de Obra"
            pillText={controlPill}
            headline={controlHeadline}
            style={{ backgroundColor: "#020617" }}
          />
        </TransitionSeries.Sequence>

        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
        />

        <TransitionSeries.Sequence name="05 Planes y CTA" durationInFrames={180}>
          <SceneCTA
            name="Planes y CTA"
            headline={ctaHeadline}
            ctaLabel={ctaButton}
            domainText={ctaDomain}
            footnote={ctaFootnote}
            style={{ backgroundColor: "#020617" }}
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
          name="Chime APU Generado"
          src={staticFile("sfx-chime.wav")}
          from={415}
          durationInFrames={18}
          volume={0.4}
        />
        <Audio
          name="Chime CTA Final"
          src={staticFile("sfx-chime.wav")}
          from={770}
          durationInFrames={18}
          volume={0.45}
        />
      </Track>
    </>
  );
};
