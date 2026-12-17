import type postgres from "npm:postgres@3.4.7";
type DB = ReturnType<typeof postgres>;
const encoder = new TextEncoder();
function url64(data: ArrayBuffer) {
  return btoa(String.fromCharCode(...new Uint8Array(data)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
const encode = (value: object) =>
  url64(encoder.encode(JSON.stringify(value)).buffer);
export async function publicKey(sql: DB) {
  return sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(804301)`;
    const [stored] =
      await tx`select public_key from homefitness_private.push_keys`;
    if (stored) return stored.public_key;
    const keys = await crypto.subtle.generateKey(
      { name: "ECDSA", namedCurve: "P-256" },
      true,
      ["sign", "verify"],
    );
    const pub = url64(await crypto.subtle.exportKey("raw", keys.publicKey));
    const secret = JSON.stringify(
      await crypto.subtle.exportKey("jwk", keys.privateKey),
    );
    await tx`insert into homefitness_private.push_keys(public_key,secret_id) values(${pub},vault.create_secret(${secret}))`;
    return pub;
  });
}
const hosts = [
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
];
export function validEndpoint(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      url.pathname.length > 1 &&
      (hosts.includes(url.hostname) ||
        url.hostname.endsWith(".push.apple.com") ||
        url.hostname.endsWith(".notify.windows.com"))
    );
  } catch {
    return false;
  }
}
export async function dispatch(sql: DB, ticket: string) {
  if (typeof ticket !== "string" || !/^[-a-f0-9]{36}$/.test(ticket))
    return false;
  const [valid] =
    await sql`delete from homefitness_private.push_tickets where id=${ticket}::uuid and expires>now() returning id`;
  if (!valid) return false;
  const [keys] =
    await sql`select public_key,decrypted_secret from homefitness_private.push_keys k join vault.decrypted_secrets v on v.id=k.secret_id`;
  if (!keys) return true;
  const key = await crypto.subtle.importKey(
    "jwk",
    JSON.parse(keys.decrypted_secret),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const rows =
    await sql`update homefitness_private.reminders r set last_slot=d.slot from homefitness_private.due_reminders d where r.endpoint=d.endpoint and r.last_slot is distinct from d.slot returning r.endpoint`;
  // Empty pushes carry no workout information. The worker supplies the localized text.
  await Promise.allSettled(
    rows.map(async ({ endpoint }) => {
      if (!validEndpoint(endpoint)) return;
      const input =
        encode({ typ: "JWT", alg: "ES256" }) +
        "." +
        encode({
          aud: new URL(endpoint).origin,
          exp: Math.floor(Date.now() / 1000) + 3600,
          sub: "https://evgeniiaponomareva.github.io/HomeFitness/",
        });
      const signature = url64(
        await crypto.subtle.sign(
          { name: "ECDSA", hash: "SHA-256" },
          key,
          encoder.encode(input),
        ),
      );
      const response = await fetch(endpoint, {
        method: "POST",
        redirect: "error",
        headers: {
          TTL: "300",
          Authorization: `vapid t=${input}.${signature}, k=${keys.public_key}`,
        },
        body: new Uint8Array(),
        signal: AbortSignal.timeout(8000),
      });
      await response.body?.cancel();
      if ([404, 410].includes(response.status))
        await sql`delete from homefitness_private.reminders where endpoint=${endpoint}`;
      else if (!response.ok) console.error("Push rejected", response.status);
    }),
  );
  return true;
}
