import { solutionBySlug } from "@/content/solutions";
import { ogContentType, ogSize, renderOg } from "@/lib/og";

export const alt = "Reffo · Secteur";
export const size = ogSize;
export const contentType = ogContentType;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const item = solutionBySlug((await params).slug);
  return renderOg({ eyebrow: "Secteur", title: item?.title ?? "Reffo" });
}
