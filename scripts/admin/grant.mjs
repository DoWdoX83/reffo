// Grants (or revokes) platform admin rights to an existing account.
// Usage: pnpm admin:grant <email> [super_admin|support]   |   pnpm admin:grant <email> --revoke
import { connect } from "../db/connection.mjs";

const [email, option = "super_admin"] = process.argv.slice(2);
const revoke = option === "--revoke";

if (!email || (!revoke && !["super_admin", "support"].includes(option))) {
  console.error("Usage: pnpm admin:grant <email> [super_admin|support|--revoke]");
  process.exit(1);
}

const sql = connect();
try {
  const [user] = await sql`select id from auth.users where lower(email) = lower(${email})`;
  if (!user) {
    console.error(`No account for ${email}: sign up first, then run this again.`);
    process.exitCode = 1;
  } else if (revoke) {
    const rows =
      await sql`delete from public.platform_admins where user_id = ${user.id} returning 1`;
    console.log(
      rows.length ? `${email} is no longer a platform admin.` : `${email} was not an admin.`,
    );
  } else {
    await sql`
      insert into public.platform_admins (user_id, role) values (${user.id}, ${option})
      on conflict (user_id) do update set role = excluded.role`;
    console.log(`${email} is now ${option}. Sign in on the admin app and set up TOTP.`);
  }
} finally {
  await sql.end();
}
