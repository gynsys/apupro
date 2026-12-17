# Guía y Checklist para Videos Kostos360 (`kostos360-reel`)

Reglas obligatorias antes de crear o renderizar cualquier composición nueva en Remotion.

## 1. Identidad visual y logo
- **Inicio y cierre oficiales:** usar siempre `LogoScene` (basada en `CenterOutLogoReveal` con `kosto-logo.png`) al inicio y `SceneV2Outro` / `ReelOutro` al final, ambos sobre fondo blanco con grilla.
- **Sin encabezados repetidos:** no agregar barras superiores con una `"K"` inventada ni badges en escenas intermedias.
- **Fondo opaco por escena:** envolver cada escena oscura en `DarkScene` para que las transiciones no muestren huecos ni parpadeos.

## 2. Centrado y composición (9:16 — 1080×1920)
- Todas las escenas deben centrar su contenido verticalmente (`display: "flex"`, `flexDirection: "column"`, `justifyContent: "center"`) con padding equilibrado (`110px 80px`).
- **Redistribución vertical en diapositivas con aire:** mantener siempre `justifyContent: "center"` en el contenedor principal (`padding: "130px 80px"`). **Nunca usar `justifyContent: "space-between"` en la escena completa** porque separa demasiado el encabezado del contenido. En su lugar, mantener `40–56px` entre el encabezado y las tarjetas, y dar aire ampliando solo el `gap` entre tarjetas (`28–36px`) y su `padding` interno (`24–28px`).

## 3. Transiciones, lectura y duración
- Usar `REEL_TRANSITION_FRAMES = 36` (`1,2 s` a 30 fps) con `springTiming({ config: { damping: 200 }, durationInFrames: 36 })`.
- Usar `useSceneFrame()` (resta `REEL_SCENE_ENTER_DELAY = 14` frames) para que los elementos internos no empiecen a animarse antes de que la escena sea visible.
- **Margen de lectura obligatorio:** la última animación de cada escena debe terminar al menos **45–60 frames (`1,5–2,0 s`) antes** de `durationInFrames - REEL_TRANSITION_FRAMES`.
- **No hardcodear `900` frames en `src/Root.tsx`:** calcular y exportar siempre la duración exacta con `calcReelTotalFrames([...duraciones])` (`suma(escenas) - (n_transiciones * REEL_TRANSITION_FRAMES)`) y pasarla a `<Composition durationInFrames={...} />`.

## 4. Audio, música, SFX y narración
- **Nunca reutilizar `.m4a` premezclados** de otro video (traen efectos de sonido fijados a otros tiempos).
- Usar `bg-music.wav` en loop con fade-in/fade-out:
  - Volumen `~0.22` si hay narración.
  - Volumen `~0.55` si es solo música.
- Colocar `sfx-chime.wav` en `<Sequence from={frameGlobalExacto} durationInFrames={18}>` alineado a los hitos reales de la composición (clic de botón, aparición de resultado, CTA).
- Si se agrega narración (`edge-tts` u otro TTS):
  1. Generar cada clip por escena.
  2. Medir la duración real en segundos/frames con `ffmpeg -i` antes de definir `D_*`.
  3. Garantizar `D_escena >= duracion_clip + margen_entrada + REEL_TRANSITION_FRAMES` para que la voz nunca se corte ni se superponga en la transición.

## 5. Datos reales de Kostos360
- Si el video muestra un APU, presupuesto o estadística de plataforma, usar datos reales verificados en BD/código (incluyendo `costos_config` como `fcas`, administración y utilidad) y la fórmula real (`frontend/src/utils/apuCalculations.js`).
- No inventar precios ni prometer resultados sin revisión ("borrador técnico listo para revisar").

## 6. Verificación antes de entregar y tamaño para WhatsApp
1. Ejecutar `npx tsc --noEmit`.
2. Renderizar fotogramas de control (`npx remotion still`) en escenas clave, especialmente **40–50 frames antes del final de escenas densas**, para confirmar que todo texto/tarjeta terminó de aparecer y está centrado.
3. En Windows, si `AppData\Local\Temp` da `Permission denied`, usar una carpeta temporal local (`$env:TEMP="$PWD\.render-tmp"; $env:TMP="$PWD\.render-tmp"`) y eliminarla al terminar.
4. **Límite de peso para Estados (`< 9.5 MB`):** usar `--crf=24` en `remotion render` o comprimir con `ffmpeg` (`-c:v libx264 -crf 24 -preset slow -pix_fmt yuv420p -movflags +faststart -c:a aac -b:a 128k`) si el MP4 supera `9.5 MB`.
