export type FlowResult =
  { ok: true; needsConfirmation?: boolean } | { ok: false; message: string; code?: string };
