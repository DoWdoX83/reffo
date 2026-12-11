import { createBffHandler } from "@reffo/auth/bff";

const handler = createBffHandler({
  app: "company",
  allow: [/^me$/, /^organizations(\/|$)/, /^billing\//],
});

export { handler as GET, handler as POST, handler as PATCH, handler as PUT, handler as DELETE };
