import { featureBySlug } from "@/content/features";
import { ogContentType, ogSize, renderOg } from "@/lib/og";

export const alt = "Reffo · Fonctionnalité";
export const size = ogSize;
export const contentType = ogContentType;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const item = featureBySlug((await params).slug);
  return renderOg({ eyebrow: "Fonctionnalité", title: item?.title ?? "Reffo" });
}
