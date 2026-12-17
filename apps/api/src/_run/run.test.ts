import { appendFileSync } from "node:fs";
import { it } from "vitest";
import { connect } from "../../../../scripts/db/connection.mjs";
import { createLogger } from "@/lib/logger";
import { runTick } from "@/modules/prospecting/pipeline";

const out = (line: string) => appendFileSync("/tmp/reffo-exp/queue.log", line + "\n");

it("run", async () => {
  const sql = (connect as any)();
  const initial: string[] = (await sql`select id from public.prospecting_companies where status in ('discovered','enriched')`).map((r: any) => r.id);
  out(`initial ${initial.length}`);
  const quiet = createLogger();
  const log = { ...quiet, info: () => {} } as typeof quiet;
  for (let i = 1; i <= 80; i++) {
    const r: any = await runTick(log, { apiOrigin: "https://api.reffo.fr", manual: true });
    const [left] = await sql`select count(*)::int n from public.prospecting_companies where id = any(${initial}) and status in ('discovered','enriched')`;
    const [c] = await sql`select count(*) filter (where status='qualified')::int q, count(*) filter (where status='manual_review')::int m from public.prospecting_companies`;
    out(`#${i} ${JSON.stringify(r?.summary ?? r)} | restants=${left.n} qualifiés=${c.q} à_revoir=${c.m}`);
    if (r?.skipped === "already_running") { await new Promise((s) => setTimeout(s, 20_000)); continue; }
    if (r?.status === "skipped" || left.n === 0) break;
    await new Promise((s) => setTimeout(s, 2_000));
  }
  out("done");
  await sql.end();
}, 7_200_000);
