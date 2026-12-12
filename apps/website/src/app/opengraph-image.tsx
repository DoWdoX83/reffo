import { ogContentType, ogSize, renderOg } from "@/lib/og";

export const alt = "Reffo · Le logiciel de gestion des apporteurs d'affaires";
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return renderOg({
    eyebrow: "Apporteurs illimités · 49 € HT/mois",
    title: "Gérez vos apporteurs d'affaires et leurs commissions, au même endroit",
  });
}
