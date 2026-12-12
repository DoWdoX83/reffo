import { guideBySlug } from "@/content/guides";
import { ogContentType, ogSize, renderOg } from "@/lib/og";

export const alt = "Reffo · Guide";
export const size = ogSize;
export const contentType = ogContentType;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const item = guideBySlug((await params).slug);
  return renderOg({ eyebrow: "Guide", title: item?.title ?? "Reffo" });
}
