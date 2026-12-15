import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const ogSize = { width: 1200, height: 630 };
export const ogContentType = "image/png";

const fontDir = join(process.cwd(), "node_modules/geist/dist/fonts/geist-sans");

async function loadFonts() {
  try {
    const [bold, medium] = await Promise.all([
      readFile(join(fontDir, "Geist-Bold.ttf")),
      readFile(join(fontDir, "Geist-Medium.ttf")),
    ]);
    return [
      { name: "Geist", data: bold, weight: 700 as const, style: "normal" as const },
      { name: "Geist", data: medium, weight: 500 as const, style: "normal" as const },
    ];
  } catch {
    return undefined;
  }
}

function Mark() {
  return (
    <svg width="76" height="56" viewBox="-3 0 54 40" fill="none">
      <path
        d="M20.5 26.5 13 34a7.07 7.07 0 0 1-10-10l9-9a7.07 7.07 0 0 1 10 0"
        stroke="#141625"
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      <path
        d="M27.5 13.5 35 6a7.07 7.07 0 0 1 10 10l-9 9a7.07 7.07 0 0 1-10 0"
        stroke="#FF3F5E"
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      <path d="M17 23 31 9" stroke="#FF3F5E" strokeWidth="6.5" strokeLinecap="round" />
      <path d="M17 31 31 17" stroke="#141625" strokeWidth="6.5" strokeLinecap="round" />
    </svg>
  );
}

/** Logo for e-mails (rendered at 2x for retina screens; SVG is blocked by Gmail). */
export async function renderEmailLogo() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", gap: 12 }}>
      <svg width="70" height="52" viewBox="-3 0 54 40" fill="none">
        <path
          d="M20.5 26.5 13 34a7.07 7.07 0 0 1-10-10l9-9a7.07 7.07 0 0 1 10 0"
          stroke="#141625"
          strokeWidth="6.5"
          strokeLinecap="round"
        />
        <path
          d="M27.5 13.5 35 6a7.07 7.07 0 0 1 10 10l-9 9a7.07 7.07 0 0 1-10 0"
          stroke="#FF3F5E"
          strokeWidth="6.5"
          strokeLinecap="round"
        />
        <path d="M17 23 31 9" stroke="#FF3F5E" strokeWidth="6.5" strokeLinecap="round" />
        <path d="M17 31 31 17" stroke="#141625" strokeWidth="6.5" strokeLinecap="round" />
      </svg>
      <div
        style={{
          display: "flex",
          fontFamily: "Geist",
          fontSize: 48,
          fontWeight: 900,
          letterSpacing: -2,
          color: "#141625",
        }}
      >
        reffo<span style={{ color: "#FF3F5E", marginLeft: -3 }}>.</span>
      </div>
    </div>,
    {
      width: 240,
      height: 60,
      fonts: await readFile(join(fontDir, "Geist-Black.ttf"))
        .then((data) => [{ name: "Geist", data, weight: 900 as const, style: "normal" as const }])
        .catch(() => undefined),
    },
  );
}

/** Shared Open Graph card: logo, eyebrow, title, on the app's background. */
export async function renderOg({ title, eyebrow }: { title: string; eyebrow?: string }) {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px 80px",
        background: "#F8F9FC",
        backgroundImage:
          "radial-gradient(circle at 85% 0%, rgba(255,63,94,0.20), transparent 45%), radial-gradient(circle at 0% 100%, rgba(255,63,94,0.10), transparent 40%)",
        fontFamily: "Geist",
        color: "#141625",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        <Mark />
        <div style={{ display: "flex", fontSize: 52, fontWeight: 700, letterSpacing: -2 }}>
          reffo<span style={{ color: "#FF3F5E" }}>.</span>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        {eyebrow && (
          <div style={{ display: "flex", fontSize: 28, fontWeight: 500, color: "#CC1F43" }}>
            {eyebrow}
          </div>
        )}
        <div
          style={{
            display: "flex",
            fontSize: title.length > 70 ? 54 : 64,
            fontWeight: 700,
            lineHeight: 1.1,
            letterSpacing: -2,
            maxWidth: 1000,
          }}
        >
          {title}
        </div>
      </div>
      <div style={{ display: "flex", fontSize: 26, fontWeight: 500, color: "#646979" }}>
        Le logiciel de gestion des apporteurs d&apos;affaires
      </div>
    </div>,
    { ...ogSize, fonts: await loadFonts() },
  );
}
