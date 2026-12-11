import React from "react";
import { Img, staticFile } from "remotion";
import { DISPLAY_FONT } from "../fonts";

type KostosWordmarkProps = {
  readonly fontSize?: number;
  readonly logoSize?: number;
};

/**
 * Brand wordmark matching Kostos360.com identity (Kos white, tos amber, 360 blue).
 */
export const KostosWordmark: React.FC<KostosWordmarkProps> = ({
  fontSize = 86,
  logoSize = 92,
}) => {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 20,
      }}
    >
      <Img
        name="Kostos360 Logo"
        src={staticFile("kosto-logo.png")}
        style={{
          width: logoSize,
          height: logoSize,
          objectFit: "contain",
        }}
      />
      <div
        style={{
          fontFamily: DISPLAY_FONT,
          fontSize,
          fontWeight: 900,
          letterSpacing: "-0.02em",
          lineHeight: 1,
          color: "#ffffff",
        }}
      >
        Kos<span style={{ color: "#fbbf24" }}>tos</span>
        <span style={{ color: "#60a5fa" }}>360</span>
      </div>
    </div>
  );
};
