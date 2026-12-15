import React from "react";
import { Audio } from "@remotion/media";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { springTiming } from "@remotion/transitions";
import { BlueprintBackdrop } from "./BlueprintBackdrop";
import { CenterOutLogoReveal } from "../scenes-v2/SceneV2Intro";
import { SceneV2Outro } from "../scenes-v2/SceneV2Outro";

export const REEL_TRANSITION_FRAMES = 36;
export const REEL_SCENE_ENTER_DELAY = 14;

export const reelEase = Easing.bezier(0.22, 1, 0.36, 1);

/** Frame local retrasado para que las animaciones inicien cuando la transición va a la mitad. */
export const useSceneFrame = (): number =>
  Math.max(0, useCurrentFrame() - REEL_SCENE_ENTER_DELAY);

/** Duración total exacta de un TransitionSeries descontando el solapamiento de transiciones. */
export const calcReelTotalFrames = (
  sceneDurations: readonly number[],
  transitionFrames: number = REEL_TRANSITION_FRAMES
): number => {
  const sum = sceneDurations.reduce((acc, d) => acc + d, 0);
  const transitions = Math.max(0, sceneDurations.length - 1);
  return sum - transitions * transitionFrames;
};

export const reelTransitionTiming = springTiming({
  config: { damping: 200 },
  durationInFrames: REEL_TRANSITION_FRAMES,
  durationRestThreshold: 0.001,
});

export const reveal = (
  frame: number,
  start: number,
  duration: number,
  distance = 28
): React.CSSProperties => ({
  opacity: interpolate(frame, [start, start + duration], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: reelEase,
  }),
  transform: `translateY(${interpolate(frame, [start, start + duration], [distance, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: reelEase,
  })}px)`,
});

/** Escena de apertura con el logo oficial de Kostos360 sobre fondo blanco con grilla. */
export const LogoScene: React.FC = () => (
  <AbsoluteFill
    style={{
      backgroundColor: "#ffffff",
      backgroundImage:
        "linear-gradient(to right, rgba(11, 29, 51, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(11, 29, 51, 0.045) 1px, transparent 1px)",
      backgroundSize: "72px 72px",
    }}
  >
    <CenterOutLogoReveal />
  </AbsoluteFill>
);

/** Contenedor opaco para escenas oscuras (sin encabezado falso; el logo va solo al inicio y cierre). */
export const DarkScene: React.FC<{
  readonly children: React.ReactNode;
  readonly accentColor?: string;
  readonly secondaryColor?: string;
}> = ({ children, accentColor = "#2563eb", secondaryColor = "#f59e0b" }) => (
  <AbsoluteFill style={{ backgroundColor: "#020617" }}>
    <BlueprintBackdrop accentColor={accentColor} secondaryColor={secondaryColor} />
    {children}
  </AbsoluteFill>
);

/** Escena de cierre CTA oficial de Kostos360. */
export const ReelOutro: React.FC<{
  readonly ctaLabel?: string;
  readonly domainText?: string;
  readonly footnote?: string;
}> = ({
  ctaLabel = "PRUÉBALO GRATIS HOY",
  domainText = "kostos360.com",
  footnote = "16.859 partidas + IA entrenada",
}) => (
  <SceneV2Outro
    name="Cierre Kostos360"
    ctaLabel={ctaLabel}
    domainText={domainText}
    footnote={footnote}
    style={{ backgroundColor: "#ffffff" }}
  />
);

export type AudioCue = {
  readonly name: string;
  readonly src: string;
  readonly from: number;
  readonly durationInFrames: number;
  readonly volume?: number;
};

/** Pista de música de fondo en loop con fade-in/out + narración y efectos sincronizados. */
export const ReelAudio: React.FC<{
  readonly musicVolume?: number;
  readonly narrations?: readonly AudioCue[];
  readonly chimes?: readonly AudioCue[];
}> = ({ musicVolume = 0.22, narrations = [], chimes = [] }) => {
  const { durationInFrames } = useVideoConfig();

  return (
    <>
      <Sequence name="Música de fondo" durationInFrames={durationInFrames}>
        <Audio
          src={staticFile("bg-music.wav")}
          loop
          volume={(f) =>
            interpolate(
              f,
              [0, 15, durationInFrames - 30, durationInFrames],
              [0, musicVolume, musicVolume, 0],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
            )
          }
        />
      </Sequence>

      {narrations.map((cue) => (
        <Sequence
          key={cue.name}
          name={cue.name}
          from={cue.from}
          durationInFrames={cue.durationInFrames}
        >
          <Audio src={staticFile(cue.src)} volume={cue.volume ?? 1.0} />
        </Sequence>
      ))}

      {chimes.map((cue) => (
        <Sequence
          key={cue.name}
          name={cue.name}
          from={cue.from}
          durationInFrames={cue.durationInFrames}
        >
          <Audio src={staticFile(cue.src)} volume={cue.volume ?? 0.35} />
        </Sequence>
      ))}
    </>
  );
};
