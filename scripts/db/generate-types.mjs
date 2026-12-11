#!/usr/bin/env node
// Generates Supabase-compatible TypeScript types for the `public` schema directly from
// pg_catalog (read-only), without Docker. Output: packages/database/src/generated/database.types.ts
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { connect, repoRoot } from "./connection.mjs";

const OUT = resolve(repoRoot, "packages/database/src/generated/database.types.ts");
const SCHEMA = "public";
const sql = connect();

const scalar = (t) => {
  switch (t) {
    case "bool":
      return "boolean";
    case "int2":
    case "int4":
    case "int8":
    case "float4":
    case "float8":
    case "numeric":
      return "number";
    case "json":
    case "jsonb":
      return "Json";
    case "void":
      return "undefined";
    default:
      return "string";
  }
};

try {
  await sql`begin read only`;
  const enums = await sql`
    select t.typname as name, array_agg(e.enumlabel order by e.enumsortorder) as values
    from pg_type t join pg_enum e on e.enumtypid = t.oid join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = ${SCHEMA} group by t.typname order by t.typname`;
  const enumNames = new Set(enums.map((e) => e.name));

  // Resolve a type oid to its TS type (domains -> base, arrays -> element[]).
  const types = await sql`
    select t.oid, t.typname, t.typtype, t.typbasetype, t.typelem, t.typcategory, n.nspname
    from pg_type t join pg_namespace n on n.oid = t.typnamespace`;
  const byOid = new Map(types.map((t) => [t.oid, t]));
  const tsType = (oid) => {
    const t = byOid.get(oid);
    if (!t) return "unknown";
    if (t.typtype === "d") return tsType(t.typbasetype);
    if (t.typcategory === "A" && t.typelem) return `${tsType(t.typelem)}[]`;
    if (t.typtype === "e" && t.nspname === SCHEMA && enumNames.has(t.typname))
      return `Database["public"]["Enums"]["${t.typname}"]`;
    return scalar(t.typname);
  };

  const columns = await sql`
    select c.relname as table, c.relkind, a.attname as name, a.atttypid as type, not a.attnotnull as nullable,
           a.atthasdef as has_default, a.attidentity <> '' as identity, a.attgenerated <> '' as generated
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
    where n.nspname = ${SCHEMA} and c.relkind in ('r', 'v', 'm')
    order by c.relname, a.attnum`;

  const fks = await sql`
    select con.conname as name, c.relname as table, rc.relname as referenced,
           array(select attname from unnest(con.conkey) with ordinality k(n, o) join pg_attribute on attrelid = con.conrelid and attnum = k.n order by o) as columns,
           array(select attname from unnest(con.confkey) with ordinality k(n, o) join pg_attribute on attrelid = con.confrelid and attnum = k.n order by o) as referenced_columns,
           exists (select 1 from pg_constraint u where u.conrelid = con.conrelid and u.contype in ('p', 'u') and u.conkey::int[] @> con.conkey::int[] and u.conkey::int[] <@ con.conkey::int[]) as one_to_one
    from pg_constraint con join pg_class c on c.oid = con.conrelid join pg_namespace n on n.oid = c.relnamespace
    join pg_class rc on rc.oid = con.confrelid join pg_namespace rn on rn.oid = rc.relnamespace
    where con.contype = 'f' and n.nspname = ${SCHEMA} and rn.nspname = ${SCHEMA}
    order by c.relname, con.conname`;

  const functions = await sql`
    select p.proname as name, p.proretset as returns_set, p.prorettype as return_type,
           coalesce(p.proargnames, '{}') as arg_names, coalesce(p.proallargtypes, p.proargtypes::oid[]) as arg_types,
           coalesce(p.proargmodes, '{}') as arg_modes, p.pronargdefaults as n_defaults, p.pronargs as n_args
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = ${SCHEMA} and p.prokind = 'f'
      and p.prorettype <> 'trigger'::regtype
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
    order by p.proname`;
  await sql`commit`;

  const tables = new Map();
  for (const col of columns) {
    if (!tables.has(col.table)) tables.set(col.table, { kind: col.relkind, columns: [] });
    tables.get(col.table).columns.push(col);
  }

  const indent = (s, n) =>
    s
      .split("\n")
      .map((l) => (l ? " ".repeat(n) + l : l))
      .join("\n");

  const renderTable = (name, { columns: cols }) => {
    const row = cols.map((c) => `${c.name}: ${tsType(c.type)}${c.nullable ? " | null" : ""}`);
    const insert = cols.map((c) =>
      c.generated
        ? `${c.name}?: never`
        : `${c.name}${c.nullable || c.has_default || c.identity ? "?" : ""}: ${tsType(c.type)}${c.nullable ? " | null" : ""}`,
    );
    const update = cols.map((c) =>
      c.generated
        ? `${c.name}?: never`
        : `${c.name}?: ${tsType(c.type)}${c.nullable ? " | null" : ""}`,
    );
    const rels = fks
      .filter((f) => f.table === name)
      .map(
        (f) => `{
  foreignKeyName: "${f.name}"
  columns: [${f.columns.map((c) => `"${c}"`).join(", ")}]
  isOneToOne: ${f.one_to_one}
  referencedRelation: "${f.referenced}"
  referencedColumns: [${f.referenced_columns.map((c) => `"${c}"`).join(", ")}]
}`,
      );
    return `${name}: {
  Row: {
${indent(row.join("\n"), 4)}
  }
  Insert: {
${indent(insert.join("\n"), 4)}
  }
  Update: {
${indent(update.join("\n"), 4)}
  }
  Relationships: [
${indent(rels.join(",\n"), 4)}
  ]
}`;
  };

  const renderFunction = (f) => {
    const args = [];
    const outs = [];
    const firstDefault = f.n_args - f.n_defaults;
    let inIndex = 0;
    f.arg_types.forEach((oid, i) => {
      const mode = f.arg_modes[i] ?? "i";
      const name = f.arg_names[i] || `arg${i}`;
      if (mode === "i" || mode === "b") {
        args.push(`${name}${inIndex >= firstDefault ? "?" : ""}: ${tsType(oid)}`);
        inIndex += 1;
      }
      if (mode === "o" || mode === "t" || mode === "b") outs.push(`${name}: ${tsType(oid)}`);
    });
    let returns = outs.length ? `{\n${indent(outs.join("\n"), 2)}\n}` : tsType(f.return_type);
    if (f.returns_set) returns = outs.length ? `${returns}[]` : `${returns}[]`;
    return `${f.name}: {
  Args: ${args.length ? `{\n${indent(args.join("\n"), 4)}\n  }` : "never"}
  Returns: ${returns.replace(/\n/g, "\n  ")}
}`;
  };

  const tableEntries = [...tables].filter(([, t]) => t.kind === "r");
  const viewEntries = [...tables].filter(([, t]) => t.kind !== "r");

  const out = `// AUTO-GENERATED by scripts/db/generate-types.mjs — do not edit by hand.
// Regenerate with: pnpm db:types

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
${indent(tableEntries.map(([n, t]) => renderTable(n, t)).join("\n"), 6)}
    }
    Views: {
${viewEntries.length ? indent(viewEntries.map(([n, t]) => renderTable(n, t)).join("\n"), 6) : "      [_ in never]: never"}
    }
    Functions: {
${indent(functions.map(renderFunction).join("\n"), 6)}
    }
    Enums: {
${indent(enums.map((e) => `${e.name}: ${e.values.map((v) => `"${v}"`).join(" | ")}`).join("\n"), 6)}
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
};

type PublicSchema = Database["public"];

export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"];
export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"];
export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T];
`;

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, out);
  console.info(
    `Generated ${tableEntries.length} tables, ${functions.length} functions, ${enums.length} enums -> ${OUT.replace(repoRoot + "/", "")}`,
  );
} catch (error) {
  console.error(`Type generation failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 });
}
