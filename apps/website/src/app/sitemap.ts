import type { MetadataRoute } from "next";
import { features } from "@/content/features";
import { guides } from "@/content/guides";
import { solutions } from "@/content/solutions";
import { LEGAL_PATHS, legal } from "@/lib/legal";
import { absoluteUrl, CONTENT_UPDATED_AT } from "@/lib/site";

type Entry = MetadataRoute.Sitemap[number];

const entry = (
  path: string,
  priority: number,
  changeFrequency: Entry["changeFrequency"] = "monthly",
  lastModified = CONTENT_UPDATED_AT,
): Entry => ({ url: absoluteUrl(path), lastModified, changeFrequency, priority });

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    entry("/", 1, "weekly"),
    entry("/fonctionnalites", 0.9),
    ...features.map((f) => entry(`/fonctionnalites/${f.slug}`, 0.8)),
    entry("/tarifs", 0.9),
    entry("/solutions", 0.8),
    ...solutions.map((s) => entry(`/solutions/${s.slug}`, 0.7)),
    entry("/guides", 0.8, "weekly"),
    ...guides.map((g) => entry(`/guides/${g.slug}`, 0.7, "monthly", g.updatedAt)),
    entry("/outils/calculateur-commission-apporteur", 0.8),
    ...Object.values(LEGAL_PATHS).map((path) => entry(path, 0.2, "yearly", legal.version)),
  ];
}
