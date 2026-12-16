import postgres from "npm:postgres@3.4.7";
import { createRemoteJWKSet, jwtVerify, SignJWT } from "npm:jose@6.1.3";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, {
  prepare: false,
  max: 1,
  idle_timeout: 10,
});
const keys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);
const origin = "https://evgeniiaponomareva.github.io";
const client = Deno.env.get("GOOGLE_CLIENT_ID") ?? "";
const headers = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers });
}

async function secret() {
  const [row] = await sql`select signing_key from homefitness_private.config`;
  return new TextEncoder().encode(row.signing_key);
}
async function authenticate(token: string, nonce: string) {
  const { payload } = await jwtVerify(token, keys, {
    algorithms: ["RS256"],
    issuer: ["accounts.google.com", "https://accounts.google.com"],
    audience: client,
    requiredClaims: ["sub", "exp", "iat", "nonce"],
    maxTokenAge: "10m",
  });
  if (
    !payload.sub ||
    !nonce ||
    nonce !== payload.nonce ||
    (payload.azp && payload.azp !== client)
  )
    throw Error();
  const secretKey = await secret();
  const hmac = await crypto.subtle.importKey(
    "raw",
    secretKey,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const bytes = await crypto.subtle.sign(
    "HMAC",
    hmac,
    new TextEncoder().encode("google:" + payload.sub),
  );
  const owner = Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const session = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer("homefitness")
    .setAudience("plans")
    .setSubject(owner)
    .setExpirationTime(expires)
    .sign(secretKey);
  return { owner, session, expires };
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST" || req.headers.get("origin") !== origin)
    return reply({}, 403);
  if (!client.endsWith(".apps.googleusercontent.com"))
    return reply({ configured: false }, 503);
  try {
    const body = await req.json();
    if (body.action === "config") return reply({ client });
    if (body.action === "login")
      return reply(await authenticate(body.token, body.nonce));
    if (typeof body.session !== "string") return reply({}, 401);
    const { payload } = await jwtVerify(body.session, await secret(), {
      issuer: "homefitness",
      audience: "plans",
      algorithms: ["HS256"],
      requiredClaims: ["exp", "sub"],
    });
    const owner = payload.sub!;
    const { day, moves, revision } = body;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return reply({}, 400);
    if (body.action !== "read" && body.action !== "write")
      return reply({}, 400);
    if (
      body.action === "write" &&
      (!Array.isArray(moves) ||
        moves.length !== 16 ||
        new Set(moves).size !== 16 ||
        !moves.every(
          (id, i) =>
            Number.isInteger(id) && Math.floor(id / 5) === Math.floor(i / 4),
        ))
    )
      return reply({}, 400);
    return await sql.begin(async (tx) => {
      await tx`set local role authenticated`;
      await tx`select set_config('homefitness.owner',${owner},true)`;
      if (body.action === "read") {
        const [row] =
          await tx`select day::text,moves,revision from homefitness_private.plans where owner_id=${owner}`;
        return reply(row ?? {});
      }
      const rows =
        await tx`insert into homefitness_private.plans as p(owner_id,day,moves) values(${owner},${day},${tx.array(moves)})
 on conflict(owner_id) do update set moves=excluded.moves,day=excluded.day,revision=gen_random_uuid()
 where p.revision=${revision ?? null}::uuid and p.day<=excluded.day returning revision`;
      return rows.length ? reply(rows[0]) : reply({}, 409);
    });
  } catch (e) {
    return reply(
      {},
      e instanceof Error && "code" in e && String(e.code).startsWith("ERR_")
        ? 401
        : 400,
    );
  }
});
