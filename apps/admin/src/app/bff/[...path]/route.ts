import { createBffHandler } from "@reffo/auth/bff";

const handler = createBffHandler({ app: "admin", allow: [/^me$/, /^admin\//] });

export { handler as GET, handler as POST, handler as PATCH, handler as PUT, handler as DELETE };
