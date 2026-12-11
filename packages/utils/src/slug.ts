/** Turns an organization name into a URL-safe slug matching the database constraint. */
export function slugify(input: string, maxLength = 48): string {
  const slug = input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLength)
    .replace(/-+$/g, "");
  if (slug.length >= 3) return slug;
  return slug ? `${slug}-org` : "org";
}
