/**
 * JavaScript mirror of tokens.css for contexts without CSS variables
 * (charts, e-mails, OG images). Keep both files in sync.
 */
export const colors = {
  brand: "#FF3F5E",
  brandSoft: "#FFF0F3",
  primary: "#D41F45",
  primaryHover: "#B8183A",
  primaryFgSoft: "#CC1F43",
  background: "#F8F9FC",
  surface: "#FFFFFF",
  surfaceMuted: "#F2F3F7",
  fg: "#141625",
  fgMuted: "#646979",
  fgSubtle: "#73788A",
  border: "#E9EAF0",
  success: "#16A36A",
  successFg: "#0F7A50",
  warning: "#E8A23D",
  warningFg: "#9A6212",
  danger: "#E5484D",
  dangerFg: "#C9333A",
  info: "#3B6FE0",
} as const;

export const chartPalette = [
  "#FF3F5E",
  "#141625",
  "#3B6FE0",
  "#16A36A",
  "#E8A23D",
  "#8F95A8",
] as const;

export const radii = { control: 12, card: 16 } as const;
