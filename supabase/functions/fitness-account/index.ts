import { validProgram } from "../../../src/domain/solo.ts";
import { dispatch, publicKey, validEndpoint } from "./push.ts";
import { validProfile } from "../../../src/domain/profile.ts";
import postgres from "npm:postgres@3.4.7";
import { timingSafeEqual } from "node:crypto";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, {
  prepare: false,
  max: 1,
  idle_timeout: 10,
});
const origin = "https://evgeniiaponomareva.github.io";
const headers = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers });
}
const bytes = new TextEncoder();
const hex = (input: Uint8Array) =>
  Array.from(input, (b) => b.toString(16).padStart(2, "0")).join("");
const random = (size = 32) => hex(crypto.getRandomValues(new Uint8Array(size)));
const digest = async (value: string) =>
  hex(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.encode(value))),
  );
async function derive(password: string, salt: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    bytes.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return hex(
    new Uint8Array(
      await crypto.subtle.deriveBits(
        {
          name: "PBKDF2",
          salt: bytes.encode(salt),
          hash: "SHA-256",
          iterations: 600000,
        },
        key,
        256,
      ),
    ),
  );
}
async function allowed(key: string, limit: number) {
  const bucket = await digest(key);
  const [row] =
    await sql`insert into homefitness_private.limits as l values(${bucket},1,now()+interval '10 minutes')
 on conflict(bucket) do update set attempts=case when l.expires_at<=now() then 1 else l.attempts+1 end,
 expires_at=case when l.expires_at<=now() then excluded.expires_at else l.expires_at end returning attempts`;
  return row.attempts <= limit;
}
type Credentials = {
  action: "login" | "register" | "recover";
  login: string;
  password: string;
  code?: string;
};
async function authenticate(
  { action, login, password, code }: Credentials,
  req: Request,
) {
  if (
    typeof login !== "string" ||
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 128 ||
    !/^[-_a-zA-Z0-9а-яА-ЯёЁ]{3,32}$/u.test(login)
  )
    return reply({}, 400);
  login = login.toLowerCase();
  const source = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown";
  if (
    !(await allowed("network:" + source, 60)) ||
    !(await allowed("login:" + login, 10))
  )
    return reply({}, 429);
  await sql`delete from homefitness_private.limits where expires_at<=now()`;
  await sql`delete from homefitness_private.sessions where expires_at<=now()`;
  const [existing] =
    await sql`select owner_id,salt,verifier from homefitness_private.accounts where login=${login}`;
  const salt = action === "login" && existing ? existing.salt : random(16);
  const verifier = await derive(password, salt);
  const session = random(),
    tokenHash = await digest(session);
  const recovery = action === "login" ? undefined : random(16);
  const recoveryHash = await digest(recovery ?? "");
  const expires = Math.floor(Date.now() / 1000) + 30 * 86400;
  return sql.begin(async (tx) => {
    let owner = existing?.owner_id;
    if (action === "register") {
      owner = random();
      const rows =
        await tx`insert into homefitness_private.accounts values(${owner},${login},${salt},${verifier},${recoveryHash}) on conflict(login) do nothing returning owner_id`;
      if (!rows.length) return reply({}, 409);
    } else if (action === "recover") {
      if (typeof code !== "string" || !/^[a-f0-9]{32}$/.test(code))
        return reply({}, 401);
      const [updated] =
        await tx`update homefitness_private.accounts set salt=${salt},verifier=${verifier},recovery_hash=${recoveryHash} where login=${login} and recovery_hash=${await digest(code)} returning owner_id`;
      if (!updated) return reply({}, 401);
      owner = updated.owner_id;
      await tx`delete from homefitness_private.sessions where owner_id=${owner}`;
    } else {
      const [current] =
        await tx`select verifier from homefitness_private.accounts where login=${login} for update`;
      if (
        !current ||
        !timingSafeEqual(bytes.encode(current.verifier), bytes.encode(verifier))
      )
        return reply({}, 401);
    }
    await tx`insert into homefitness_private.sessions values(${tokenHash},${owner},to_timestamp(${expires}))`;
    return reply({ owner, session, expires, recovery });
  });
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST" || req.headers.get("origin") !== origin)
    return reply({}, 403);
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    Number(req.headers.get("content-length")) > 4096
  )
    return reply({}, 400);
  try {
    const body = await req.json();
    if (body.action === "dispatch")
      return reply({}, (await dispatch(sql, body.ticket)) ? 200 : 403);
    if (body.action === "pushKey") return reply({ key: await publicKey(sql) });
    if (body.action === "reminder") {
      const { device, endpoint, zone, times, days, completed, activity } = body;
      const returning = body.returning === true;
      const progress = body.progress === true;
      if (
        typeof device !== "string" ||
        !/^[a-f0-9]{64}$/.test(device) ||
        !validEndpoint(endpoint)
      )
        return reply({}, 400);
      const id = await digest(device);
      if (body.disable === true) {
        await sql`delete from homefitness_private.reminders where device=${id} and endpoint=${endpoint}`;
        return reply({});
      }
      if (
        !(await allowed(
          "push:" +
            (req.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown"),
          100,
        ))
      )
        return reply({}, 429);
      let owner = null;
      if (body.session !== undefined) {
        if (typeof body.session !== "string") return reply({}, 401);
        const [account] =
          await sql`select owner_id from homefitness_private.sessions where token_hash=${await digest(body.session)} and expires_at>now()`;
        if (!account) return reply({}, 401);
        owner = account.owner_id;
      }
      if (
        !Array.isArray(times) ||
        (!times.length && !returning && !progress) ||
        (activity != null &&
          (typeof activity !== "string" ||
           !/^\d{4}-\d{2}-\d{2}$/.test(activity) ||
           !Number.isFinite(Date.parse(activity)) ||
           new Date(activity).toISOString().slice(0,10) !== activity)) ||
        times.length > 2 ||
        !times.every(
          (t) => typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t),
        ) ||
        (times.length === 2 && times[1] <= times[0]) ||
        !Array.isArray(days) ||
        days.length < 1 ||
        days.length > 7 ||
        !days.every((d) =>
          ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].includes(d),
        ) ||
        typeof zone !== "string" ||
        !(await sql`select 1 from pg_timezone_names where name=${zone}`)
          .length ||
        (completed != null &&
          (typeof completed !== "string" ||
            !/^\d{4}-\d{2}-\d{2}$/.test(completed) ||
            !Number.isFinite(Date.parse(completed)) ||
            new Date(completed).toISOString().slice(0, 10) !== completed))
      )
        return reply({}, 400);
      const rows =
        await sql`insert into homefitness_private.reminders as r(endpoint,device,owner_id,zone,times,days,completed,last_activity,return_enabled,progress_pending)
       values(${endpoint},${id},${owner},${zone},${sql.array(times)}::text[],${sql.array(days)}::text[],${completed ?? null},${activity ?? null},${returning},${progress && body.pending === true})
       on conflict(endpoint) do update set owner_id=excluded.owner_id,zone=excluded.zone,times=excluded.times,days=excluded.days,
       return_enabled=excluded.return_enabled,progress_pending=excluded.progress_pending,
       last_activity=case when r.owner_id is not distinct from excluded.owner_id then greatest(r.last_activity,excluded.last_activity) else excluded.last_activity end,
       completed=case when r.owner_id is not distinct from excluded.owner_id then greatest(r.completed,excluded.completed) else excluded.completed end
       where r.device=excluded.device returning 1`;
      return reply({}, rows.length ? 200 : 409);
    }

    if (["login", "register", "recover"].includes(body.action))
      return await authenticate(body, req);
    if (
      typeof body.session !== "string" ||
      !/^[a-f0-9]{64}$/.test(body.session)
    )
      return reply({}, 401);
    const hash = await digest(body.session);
    if (body.action === "logout") {
      await sql`delete from homefitness_private.sessions where token_hash=${hash}`;
      return reply({});
    }
    const [account] =
      await sql`select owner_id from homefitness_private.sessions where token_hash=${hash} and expires_at>now()`;
    if (!account) return reply({}, 401);
    const owner = account.owner_id;
    if (body.action === "programs") {
      const { exercise, program } = body;
      if (
        (exercise !== undefined || program !== undefined) &&
        (!Number.isInteger(exercise) ||
          exercise < 0 ||
          exercise >= 85 ||
          !validProgram(program))
      )
        return reply({}, 400);
      return await sql.begin(async (tx) => {
        await tx`set local role authenticated`;
        await tx`select set_config('homefitness.owner',${owner},true)`;
        if (program)
          await tx`insert into homefitness_private.exercise_programs as p(owner_id,exercise,program)
 values(${owner},${exercise},${JSON.stringify(program)}::text::jsonb)
 on conflict(owner_id,exercise) do update set program=excluded.program
 where (p.program->>'version')::integer < (excluded.program->>'version')::integer`;
        const [row] =
          await tx`select coalesce(jsonb_object_agg(exercise,program),'{}'::jsonb) as programs from homefitness_private.exercise_programs where owner_id=${owner}`;
        return reply(row);
      });
    }
    if (body.action === "feedback" || body.action === "calendar") {
      const calendar = body.action === "calendar";
      const { done, total, seconds } = body;
      const { day, rating } = body;
      if (
        day !== undefined &&
        (typeof day !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
          !Number.isFinite(Date.parse(day)) ||
          new Date(day).toISOString().slice(0, 10) !== day ||
          Date.parse(day) > Date.now() + 86400000 ||
          (calendar
            ? ![done, total, seconds].every(Number.isInteger) ||
              done < 1 ||
              done > total ||
              total > 400 ||
              seconds < 0 ||
              seconds > 86400
            : ![-1, 0, 1].includes(rating)))
      )
        return reply({}, 400);
      return await sql.begin(async (tx) => {
        await tx`set local role authenticated`;
        await tx`select set_config('homefitness.owner',${owner},true)`;
        if (calendar) {
          if (day !== undefined)
            await tx`insert into homefitness_private.calendar as c(owner_id,day,done,total,seconds)
            values(${owner},${day},${done},${total},${seconds})
            on conflict(owner_id,day) do update set done=excluded.done,total=excluded.total,seconds=excluded.seconds
            where (excluded.done*c.total,excluded.done,excluded.seconds)>(c.done*excluded.total,c.done,c.seconds)`;
          const [row] =
            await tx`select coalesce(jsonb_object_agg(to_char(day,'YYYY-MM-DD'),jsonb_build_object('done',done,'total',total,'seconds',seconds)),'{}'::jsonb) as results from homefitness_private.calendar where owner_id=${owner}`;
          return reply(row);
        }
        if (day !== undefined)
          await tx`insert into homefitness_private.workout_feedback(owner_id,day,rating)
          values(${owner},${day},${rating}) on conflict do nothing`;
        const [row] =
          await tx`select coalesce(jsonb_object_agg(to_char(day,'YYYY-MM-DD'),rating),'{}'::jsonb) as ratings from homefitness_private.workout_feedback where owner_id=${owner}`;
        return reply(row);
      });
    }
    if (body.action === "getProfile" || body.action === "saveProfile") {
      if (body.action === "saveProfile" && !validProfile(body.settings))
        return reply({}, 400);
      return await sql.begin(async (tx) => {
        await tx`set local role authenticated`;
        await tx`select set_config('homefitness.owner',${owner},true)`;
        if (body.action === "getProfile") {
          const [row] =
            await tx`select settings,revision from homefitness_private.preferences where owner_id=${owner}`;
          return reply(row ?? {});
        }
        const [row] =
          await tx`insert into homefitness_private.preferences as p(owner_id,settings)
 values(${owner},${JSON.stringify(body.settings)}::text::jsonb)
 on conflict(owner_id) do update set settings=excluded.settings,revision=gen_random_uuid()
 where p.revision=${body.revision ?? null}::uuid returning revision`;
        return row ? reply(row) : reply({}, 409);
      });
    }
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
        await tx`insert into homefitness_private.plans as p(owner_id,day,moves) values(${owner},${day},string_to_array(${moves.join(",")},',')::smallint[])
 on conflict(owner_id) do update set moves=excluded.moves,day=excluded.day,revision=gen_random_uuid()
 where p.revision=${revision ?? null}::uuid and p.day<=excluded.day returning revision`;
      return rows.length ? reply(rows[0]) : reply({}, 409);
    });
  } catch {
    return reply({}, 500);
  }
});
