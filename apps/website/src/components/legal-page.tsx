import type { ReactNode } from "react";
import { Breadcrumbs } from "@/components/blocks";
import { JsonLd } from "@/components/json-ld";
import { Container } from "@/components/layout";
import { legal, subprocessors } from "@/lib/legal";
import { breadcrumbLd } from "@/lib/seo";

export function LegalPage({
  path,
  title,
  crumb = title,
  children,
}: {
  path: string;
  title: string;
  crumb?: string;
  children: ReactNode;
}) {
  const crumbs = [{ name: crumb, path }];
  return (
    <Container className="flex max-w-3xl flex-col gap-8 py-12 sm:py-16">
      <JsonLd data={breadcrumbLd(crumbs)} />
      <Breadcrumbs crumbs={crumbs} />
      <article className="prose-reffo">
        <h1 className="text-4xl font-bold tracking-[-0.03em]">{title}</h1>
        <p className="not-prose text-fg-muted text-sm">Dernière mise à jour : {legal.updatedAt}</p>
        {children}
      </article>
    </Container>
  );
}

export function SubprocessorsTable() {
  return (
    <table>
      <thead>
        <tr>
          <th>Prestataire</th>
          <th>Rôle</th>
          <th>Localisation</th>
          <th>Garanties</th>
        </tr>
      </thead>
      <tbody>
        {subprocessors.map((s) => (
          <tr key={s.name}>
            <td>{s.name}</td>
            <td>{s.purpose}</td>
            <td>{s.location}</td>
            <td>{s.safeguards}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
