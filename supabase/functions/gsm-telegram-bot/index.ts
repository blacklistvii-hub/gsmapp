import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5.9.6";

const FIREBASE_PROJECT_ID = "gsmapp-f1c14";
const FIREBASE_JWKS = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);

const ALLOWED_ORIGINS = new Set([
  "https://gsmapp-f1c14.web.app",
  "https://gsmapp-f1c14.firebaseapp.com",
  "http://localhost:5000",
  "http://127.0.0.1:5000",
]);

const TEAM_MEMBERS: Record<string, string> = {
  syam: "Syam Dwiky Amaldy",
  mita: "Mita Laraswati, S.KM",
  sazkia: "Sazkia Nur Azizah",
  malika: "Malika Maulia",
  arifah: "Arifah Raiqah Ardias",
  adam: "M. Adam Rusel",
};

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") || "";
  const allowOrigin = ALLOWED_ORIGINS.has(origin)
    ? origin
    : "https://gsmapp-f1c14.web.app";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, content-type",
    Vary: "Origin",
  };
}

function jsonRes(
  req: Request,
  body: unknown,
  status = 200,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...getCorsHeaders(req),
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

function escHtml(str: string): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function normalizeTag(raw: string): string {
  return String(raw || "")
    .toLowerCase()
    .replace(/^#+/, "")
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 32);
}

function extractHashtags(text: string): string[] {
  const out: string[] = [];
  const rx = /#([a-zA-Z0-9_]+)/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(text || "")) !== null) {
    const tag = normalizeTag(m[1]);
    if (tag && !out.includes(tag)) out.push(tag);
  }
  return out;
}

function toWibParts(unixSec?: number): {
  dateWib: string;
  monthId: string;
  timeWib: string;
} {
  const ms = ((unixSec || Math.floor(Date.now() / 1000)) + 7 * 3600) * 1000;
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const mo = String(d.getUTCMonth() + 1).padStart(2, "0");
  const da = String(d.getUTCDate()).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return {
    dateWib: `${y}-${mo}-${da}`,
    monthId: `${y}-${mo}`,
    timeWib: `${hh}:${mm}`,
  };
}

function resolveMemberFromKeyword(raw: string): { id: string; name: string } | null {
  const q = String(raw || "").toLowerCase().trim();
  if (!q) return null;
  for (const [id, fullName] of Object.entries(TEAM_MEMBERS)) {
    if (q === id || q.includes(id) || fullName.toLowerCase().includes(q)) {
      return { id, name: fullName };
    }
  }
  return null;
}

async function deriveWebhookSecret(botToken: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(botToken),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode("gsm-tg-webhook-v1"));
  const hex = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return hex.slice(0, 48);
}

async function verifyFirebaseUser(req: Request): Promise<{ email: string } | null> {
  const authHeader = req.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const token = match[1].trim();
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
      issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
      audience: FIREBASE_PROJECT_ID,
    });
    const email = typeof payload.email === "string" ? payload.email.toLowerCase() : "";
    if (!email || payload.email_verified !== true) return null;
    return { email };
  } catch {
    return null;
  }
}

async function tgApi(
  botToken: string,
  method: string,
  payload?: Record<string, unknown>,
): Promise<{ ok: boolean; result?: any; description?: string }> {
  const url = `https://api.telegram.org/bot${encodeURIComponent(botToken)}/${method}`;
  const resp = await fetch(url, {
    method: payload ? "POST" : "GET",
    headers: payload ? { "Content-Type": "application/json" } : undefined,
    body: payload ? JSON.stringify(payload) : undefined,
  });
  return await resp.json().catch(() => ({ ok: false, description: `HTTP ${resp.status}` }));
}

async function sendTopicReply(
  botToken: string,
  chatId: number,
  threadId: number | null,
  replyToMessageId: number | undefined,
  htmlText: string,
): Promise<void> {
  const body: Record<string, unknown> = {
    chat_id: chatId,
    text: htmlText,
    parse_mode: "HTML",
    disable_web_page_preview: true,
  };
  if (threadId !== null && Number.isFinite(threadId)) {
    body.message_thread_id = threadId;
  }
  if (replyToMessageId && Number.isFinite(replyToMessageId)) {
    body.reply_to_message_id = replyToMessageId;
  }
  await tgApi(botToken, "sendMessage", body);
}

function getDb() {
  const url = Deno.env.get("SUPABASE_URL") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function upsertCatalogJobs(
  db: ReturnType<typeof createClient>,
  jobs: any[],
): Promise<number> {
  if (!Array.isArray(jobs) || jobs.length === 0) return 0;
  const rows = jobs
    .map((j) => {
      const jobId = String(j?.job_id || j?.id || "").trim().slice(0, 80);
      const title = String(j?.title || "").trim().slice(0, 160);
      const hashtag = normalizeTag(j?.hashtag || "");
      if (!jobId || !title || !hashtag) return null;
      return {
        job_id: jobId,
        hashtag,
        title,
        target_count: Math.max(1, Math.min(50, Number(j?.target_count ?? j?.targetCount) || 1)),
        assigned_members: Array.isArray(j?.assigned_members ?? j?.assignedMembers)
          ? (j?.assigned_members ?? j?.assignedMembers).map((x: unknown) => String(x)).slice(0, 30)
          : [],
        active: j?.active !== false,
        updated_at: new Date().toISOString(),
      };
    })
    .filter(Boolean);
  if (rows.length === 0) return 0;
  const { error } = await db
    .from("telegram_jobdesk_catalog")
    .upsert(rows, { onConflict: "job_id" });
  if (error) throw new Error(error.message);
  return rows.length;
}

async function handleAuthenticatedAction(
  req: Request,
  action: string,
  url: URL,
): Promise<Response> {
  const user = await verifyFirebaseUser(req);
  if (!user) {
    return jsonRes(req, { ok: false, error: "Unauthorized: valid Firebase ID token required." }, 401);
  }

  const db = getDb();
  const botToken = (Deno.env.get("TELEGRAM_BOT_TOKEN") || "").trim();
  const supabaseUrl = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
  const expectedWebhookUrl = `${supabaseUrl}/functions/v1/gsm-telegram-bot`;

  if (action === "status" && req.method === "GET") {
    const month = (url.searchParams.get("month") || toWibParts().monthId).slice(0, 7);
    let botUsername = "";
    let webhookUrl = "";
    let webhookActive = false;

    if (botToken) {
      const [meRes, whRes] = await Promise.all([
        tgApi(botToken, "getMe").catch(() => ({ ok: false })),
        tgApi(botToken, "getWebhookInfo").catch(() => ({ ok: false })),
      ]);
      if (meRes.ok && meRes.result?.username) {
        botUsername = String(meRes.result.username);
      }
      if (whRes.ok && whRes.result) {
        webhookUrl = String(whRes.result.url || "");
        webhookActive = webhookUrl === expectedWebhookUrl;
      }
    }

    const [cfgRes, linksRes, catRes, proofsMonthRes, proofsUnmatchedRes] = await Promise.all([
      db.from("telegram_bot_config").select("*").eq("id", "default").maybeSingle(),
      db.from("telegram_member_links").select("*").order("member_id", { ascending: true }),
      db.from("telegram_jobdesk_catalog").select("*").order("hashtag", { ascending: true }),
      db
        .from("telegram_jobdesk_proofs")
        .select("id,date_wib,month_id,chat_id,topic_thread_id,message_id,media_group_id,telegram_user_id,telegram_sender_name,member_id,member_name,hashtag,job_id,job_title,caption,status,time_wib,created_at")
        .eq("month_id", month)
        .neq("status", "ignored")
        .order("id", { ascending: false })
        .limit(500),
      db
        .from("telegram_jobdesk_proofs")
        .select("id,date_wib,month_id,chat_id,topic_thread_id,message_id,media_group_id,telegram_user_id,telegram_sender_name,member_id,member_name,hashtag,job_id,job_title,caption,status,time_wib,created_at")
        .eq("status", "unmatched")
        .order("id", { ascending: false })
        .limit(100),
    ]);

    const seenIds = new Set<number>();
    const proofs: any[] = [];
    for (const row of [...(proofsMonthRes.data || []), ...(proofsUnmatchedRes.data || [])]) {
      if (!seenIds.has(row.id)) {
        seenIds.add(row.id);
        proofs.push(row);
      }
    }
    proofs.sort((a, b) => Number(b.id) - Number(a.id));

    return jsonRes(req, {
      ok: true,
      tokenConfigured: Boolean(botToken),
      botUsername,
      webhookUrl,
      webhookActive,
      expectedWebhookUrl,
      config: cfgRes.data || null,
      memberLinks: linksRes.data || [],
      catalog: catRes.data || [],
      proofs,
    });
  }

  if (action === "setup_webhook" && req.method === "POST") {
    if (!botToken) {
      return jsonRes(
        req,
        { ok: false, error: "TELEGRAM_BOT_TOKEN belum diisi di Supabase Secrets." },
        400,
      );
    }
    const body = await req.json().catch(() => ({}));
    if (Array.isArray(body?.jobs) && body.jobs.length > 0) {
      await upsertCatalogJobs(db, body.jobs);
    }
    const secret = await deriveWebhookSecret(botToken);
    const setRes = await tgApi(botToken, "setWebhook", {
      url: expectedWebhookUrl,
      secret_token: secret,
      allowed_updates: ["message", "edited_message"],
    });
    if (!setRes.ok) {
      return jsonRes(
        req,
        { ok: false, error: setRes.description || "Gagal mendaftarkan webhook Telegram." },
        502,
      );
    }
    const meRes = await tgApi(botToken, "getMe").catch(() => ({ ok: false, result: null }));
    return jsonRes(req, {
      ok: true,
      botUsername: meRes.result?.username || "",
      webhookUrl: expectedWebhookUrl,
    });
  }

  if (action === "sync_catalog" && req.method === "POST") {
    const body = await req.json().catch(() => ({}));
    const count = await upsertCatalogJobs(db, body?.jobs || []);
    return jsonRes(req, { ok: true, count });
  }

  if (action === "assign_proof" && req.method === "POST") {
    const body = await req.json().catch(() => ({}));
    const proofId = Number(body?.proofId);
    if (!Number.isFinite(proofId) || proofId <= 0) {
      return jsonRes(req, { ok: false, error: "proofId tidak valid." }, 400);
    }
    if (body?.ignore === true) {
      const { error } = await db
        .from("telegram_jobdesk_proofs")
        .update({ status: "ignored" })
        .eq("id", proofId);
      if (error) return jsonRes(req, { ok: false, error: error.message }, 500);
      return jsonRes(req, { ok: true, proofId, status: "ignored" });
    }

    const memberId = String(body?.memberId || "").trim().toLowerCase();
    const memberName = TEAM_MEMBERS[memberId];
    if (!memberName) {
      return jsonRes(req, { ok: false, error: "Anggota tim tidak valid." }, 400);
    }
    const jobId = String(body?.jobId || "").trim();
    if (!jobId) {
      return jsonRes(req, { ok: false, error: "Jobdesk wajib dipilih." }, 400);
    }

    const { data: catRow } = await db
      .from("telegram_jobdesk_catalog")
      .select("job_id,title,hashtag")
      .eq("job_id", jobId)
      .maybeSingle();

    const jobTitle = String(catRow?.title || body?.jobTitle || jobId).slice(0, 160);
    const hashtag = normalizeTag(catRow?.hashtag || body?.hashtag || "");

    const { data: updated, error } = await db
      .from("telegram_jobdesk_proofs")
      .update({
        member_id: memberId,
        member_name: memberName,
        job_id: jobId,
        job_title: jobTitle,
        hashtag,
        status: "matched",
      })
      .eq("id", proofId)
      .select()
      .maybeSingle();

    if (error) return jsonRes(req, { ok: false, error: error.message }, 500);
    return jsonRes(req, { ok: true, proof: updated });
  }

  if (action === "photo" && req.method === "GET") {
    if (!botToken) {
      return jsonRes(req, { ok: false, error: "TELEGRAM_BOT_TOKEN belum tersedia." }, 500);
    }
    const proofId = Number(url.searchParams.get("id"));
    const size = url.searchParams.get("size") === "thumb" ? "thumb" : "full";
    if (!Number.isFinite(proofId) || proofId <= 0) {
      return jsonRes(req, { ok: false, error: "ID bukti tidak valid." }, 400);
    }

    const { data: row, error } = await db
      .from("telegram_jobdesk_proofs")
      .select("file_id,thumb_file_id")
      .eq("id", proofId)
      .maybeSingle();

    if (error || !row) {
      return jsonRes(req, { ok: false, error: "Bukti foto tidak ditemukan." }, 404);
    }

    const chosenFileId = size === "thumb" && row.thumb_file_id ? row.thumb_file_id : row.file_id;
    const fileMeta = await tgApi(botToken, `getFile?file_id=${encodeURIComponent(chosenFileId)}`);
    const filePath = fileMeta?.result?.file_path;
    if (!fileMeta.ok || !filePath) {
      return jsonRes(req, { ok: false, error: "Gagal mengambil path foto dari Telegram." }, 502);
    }

    const imgResp = await fetch(
      `https://api.telegram.org/file/bot${encodeURIComponent(botToken)}/${filePath}`,
    );
    if (!imgResp.ok) {
      return jsonRes(req, { ok: false, error: `Telegram file HTTP ${imgResp.status}` }, 502);
    }

    const contentType = imgResp.headers.get("content-type") || "image/jpeg";
    return new Response(imgResp.body, {
      status: 200,
      headers: {
        ...getCorsHeaders(req),
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=3600",
      },
    });
  }

  return jsonRes(req, { ok: false, error: `Action tidak dikenali: ${action}` }, 400);
}

async function handleTelegramWebhook(req: Request): Promise<Response> {
  const botToken = (Deno.env.get("TELEGRAM_BOT_TOKEN") || "").trim();
  if (!botToken) {
    return new Response("Bot token not configured", { status: 503 });
  }

  const expectedSecret = await deriveWebhookSecret(botToken);
  const incomingSecret = req.headers.get("x-telegram-bot-api-secret-token") || "";
  if (!incomingSecret || incomingSecret !== expectedSecret) {
    return new Response("Unauthorized webhook", { status: 401 });
  }

  const update = await req.json().catch(() => null);
  const msg = update?.message || update?.edited_message;
  if (!msg || !msg.chat || !msg.from || msg.from.is_bot) {
    return new Response("OK", { status: 200 });
  }

  const db = getDb();
  const chatId = Number(msg.chat.id);
  const threadId = msg.message_thread_id != null ? Number(msg.message_thread_id) : null;
  const messageId = Number(msg.message_id);
  const tgUserId = Number(msg.from.id);
  const tgUsername = String(msg.from.username || "");
  const tgSenderName = [msg.from.first_name, msg.from.last_name]
    .filter(Boolean)
    .join(" ")
    .trim() || tgUsername || `User-${tgUserId}`;
  const textRaw = String(msg.text || msg.caption || "").trim();
  const { dateWib, monthId, timeWib } = toWibParts(msg.date);

  // 1. Command: /settopik
  if (/^\/settopik(?:@[a-zA-Z0-9_]+)?(?:\s|$)/i.test(textRaw)) {
    const groupTitle = String(msg.chat.title || "Grup Tim GSM").slice(0, 120);
    await db.from("telegram_bot_config").upsert({
      id: "default",
      group_chat_id: chatId,
      group_title: groupTitle,
      topic_thread_id: threadId,
      topic_name: "Dok. Jobdesc",
      updated_at: new Date().toISOString(),
    });
    await sendTopicReply(
      botToken,
      chatId,
      threadId,
      messageId,
      `📌 <b>Topik Dok. Jobdesc Resmi Terhubung ke GSM Workspace!</b>\n` +
        `Grup: <b>${escHtml(groupTitle)}</b>\n` +
        `Topik ID: <code>${threadId !== null ? threadId : "Utama"}</code>\n\n` +
        `<b>Langkah Tim GSM:</b>\n` +
        `1️⃣ Tiap anggota ketik <code>/daftar nama</code> sekali saja (contoh: <code>/daftar sazkia</code>, <code>/daftar malika</code>, <code>/daftar arifah</code>, <code>/daftar adam</code>, <code>/daftar mita</code>, <code>/daftar syam</code>)\n` +
        `2️⃣ Cek daftar kode jobdesc dengan ketik <code>/hashtag</code>\n` +
        `3️⃣ Kirim foto dokumentasi disertai <code>#hashtag</code> di caption`,
    );
    return new Response("OK", { status: 200 });
  }

  // 2. Command: /daftar <nama>
  const daftarMatch = textRaw.match(/^\/daftar(?:@[a-zA-Z0-9_]+)?(?:\s+(.+))?$/i);
  if (daftarMatch) {
    const arg = (daftarMatch[1] || "").trim();
    const resolved = resolveMemberFromKeyword(arg);
    if (!resolved) {
      await sendTopicReply(
        botToken,
        chatId,
        threadId,
        messageId,
        `⚠️ Format pendaftaran: <code>/daftar nama</code>\n` +
          `Pilihan tim GSM: <code>syam</code>, <code>mita</code>, <code>sazkia</code>, <code>malika</code>, <code>arifah</code>, <code>adam</code>.\n` +
          `Contoh: <code>/daftar sazkia</code>`,
      );
      return new Response("OK", { status: 200 });
    }

    await db.from("telegram_member_links").upsert({
      telegram_user_id: tgUserId,
      telegram_username: tgUsername,
      telegram_name: tgSenderName,
      member_id: resolved.id,
      member_name: resolved.name,
      linked_at: new Date().toISOString(),
    });

    // Retroactively link any previous unmatched proofs from this Telegram user
    const { data: prevUnlinked } = await db
      .from("telegram_jobdesk_proofs")
      .select("id,job_id")
      .eq("telegram_user_id", tgUserId)
      .is("member_id", null);

    if (prevUnlinked && prevUnlinked.length > 0) {
      for (const row of prevUnlinked) {
        await db
          .from("telegram_jobdesk_proofs")
          .update({
            member_id: resolved.id,
            member_name: resolved.name,
            status: row.job_id ? "matched" : "unmatched",
          })
          .eq("id", row.id);
      }
    }

    await sendTopicReply(
      botToken,
      chatId,
      threadId,
      messageId,
      `✅ Akun Telegram <b>${escHtml(tgSenderName)}</b> berhasil terhubung ke <b>${escHtml(resolved.name)}</b>!\n` +
        `Setiap foto dengan <code>#hashtag</code> yang Anda kirim di topik ini otomatis tercatat di Checklist &amp; KPI GSM Workspace.`,
    );
    return new Response("OK", { status: 200 });
  }

  // 3. Command: /hashtag or /jobdesc
  if (/^\/(?:hashtag|jobdesc)(?:@[a-zA-Z0-9_]+)?(?:\s|$)/i.test(textRaw)) {
    const { data: catRows } = await db
      .from("telegram_jobdesk_catalog")
      .select("hashtag,title,target_count")
      .eq("active", true)
      .order("hashtag", { ascending: true });

    const lines = (catRows || []).map(
      (r: any) =>
        `• <code>#${escHtml(r.hashtag)}</code> — ${escHtml(r.title)}${
          Number(r.target_count) > 1 ? ` <i>(target ${r.target_count} foto)</i>` : ""
        }`,
    );
    await sendTopicReply(
      botToken,
      chatId,
      threadId,
      messageId,
      lines.length > 0
        ? `📋 <b>Daftar Hashtag Dok. Jobdesc Tim GSM:</b>\n\n${lines.join("\n")}\n\n<i>Tulis hashtag di caption foto saat mengirim bukti.</i>`
        : `📋 Belum ada daftar jobdesk aktif. Silakan sinkron dari tab <b>Jobdesk Tim GSM</b> di aplikasi.`,
    );
    return new Response("OK", { status: 200 });
  }

  // 4. Photo or image document
  const hasPhoto = Array.isArray(msg.photo) && msg.photo.length > 0;
  const hasImageDoc = Boolean(
    msg.document &&
      typeof msg.document.mime_type === "string" &&
      msg.document.mime_type.startsWith("image/"),
  );
  if (!hasPhoto && !hasImageDoc) {
    return new Response("OK", { status: 200 });
  }

  const { data: cfg } = await db
    .from("telegram_bot_config")
    .select("*")
    .eq("id", "default")
    .maybeSingle();

  if (cfg?.group_chat_id != null) {
    if (Number(cfg.group_chat_id) !== chatId) {
      return new Response("OK", { status: 200 });
    }
    if (
      cfg.topic_thread_id != null &&
      Number(cfg.topic_thread_id) !== (threadId ?? -1)
    ) {
      return new Response("OK", { status: 200 });
    }
  }

  const fileId = hasPhoto
    ? String(msg.photo[msg.photo.length - 1].file_id)
    : String(msg.document.file_id);
  const thumbFileId = hasPhoto
    ? String(msg.photo[Math.min(1, msg.photo.length - 1)].file_id)
    : fileId;
  const mediaGroupId = String(msg.media_group_id || "");

  // Resolve member
  let memberId: string | null = null;
  let memberName = "";
  const { data: linkRow } = await db
    .from("telegram_member_links")
    .select("member_id,member_name")
    .eq("telegram_user_id", tgUserId)
    .maybeSingle();

  if (linkRow?.member_id) {
    memberId = String(linkRow.member_id);
    memberName = String(linkRow.member_name || TEAM_MEMBERS[memberId] || memberId);
  }

  const tags = extractHashtags(textRaw);

  if (!memberId) {
    // Fallback: check hashtag or sender display name against team keywords
    for (const tg of tags) {
      const m = resolveMemberFromKeyword(tg);
      if (m) {
        memberId = m.id;
        memberName = m.name;
        break;
      }
    }
    if (!memberId) {
      const m = resolveMemberFromKeyword(tgSenderName);
      if (m) {
        memberId = m.id;
        memberName = m.name;
      }
    }
  }

  // Resolve jobdesk from hashtag
  let matchedTag = tags[0] || "";
  let jobId: string | null = null;
  let jobTitle = "";
  let targetCount = 1;
  let isAlbumContinuation = false;

  const { data: catalogRows } = await db
    .from("telegram_jobdesk_catalog")
    .select("job_id,hashtag,title,target_count")
    .eq("active", true);

  const catalog = catalogRows || [];
  if (tags.length > 0) {
    for (const tag of tags) {
      const exact = catalog.find((c: any) => normalizeTag(c.hashtag) === tag);
      if (exact) {
        matchedTag = normalizeTag(exact.hashtag);
        jobId = String(exact.job_id);
        jobTitle = String(exact.title);
        targetCount = Math.max(1, Number(exact.target_count) || 1);
        break;
      }
    }
    if (!jobId) {
      for (const tag of tags) {
        if (tag.length < 3) continue;
        const partial = catalog.filter(
          (c: any) =>
            normalizeTag(c.hashtag).startsWith(tag) ||
            tag.startsWith(normalizeTag(c.hashtag)),
        );
        if (partial.length === 1) {
          matchedTag = normalizeTag(partial[0].hashtag);
          jobId = String(partial[0].job_id);
          jobTitle = String(partial[0].title);
          targetCount = Math.max(1, Number(partial[0].target_count) || 1);
          break;
        }
      }
    }
  } else if (mediaGroupId) {
    // Inherit hashtag/jobdesk from earlier photo in the same Telegram album
    const { data: albumLead } = await db
      .from("telegram_jobdesk_proofs")
      .select("hashtag,job_id,job_title,member_id,member_name")
      .eq("chat_id", chatId)
      .eq("media_group_id", mediaGroupId)
      .order("id", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (albumLead) {
      isAlbumContinuation = true;
      matchedTag = String(albumLead.hashtag || "");
      jobId = albumLead.job_id ? String(albumLead.job_id) : null;
      jobTitle = String(albumLead.job_title || "");
      if (!memberId && albumLead.member_id) {
        memberId = String(albumLead.member_id);
        memberName = String(albumLead.member_name || "");
      }
      if (jobId) {
        const cat = catalog.find((c: any) => String(c.job_id) === jobId);
        if (cat) targetCount = Math.max(1, Number(cat.target_count) || 1);
      }
    }
  }

  const status = memberId && jobId ? "matched" : "unmatched";

  await db.from("telegram_jobdesk_proofs").upsert(
    {
      date_wib: dateWib,
      month_id: monthId,
      chat_id: chatId,
      topic_thread_id: threadId,
      message_id: messageId,
      media_group_id: mediaGroupId,
      telegram_user_id: tgUserId,
      telegram_sender_name: tgSenderName.slice(0, 120),
      member_id: memberId,
      member_name: memberName,
      hashtag: matchedTag,
      job_id: jobId,
      job_title: jobTitle,
      caption: textRaw.slice(0, 400),
      file_id: fileId,
      thumb_file_id: thumbFileId,
      status,
      time_wib: timeWib,
    },
    { onConflict: "chat_id,message_id" },
  );

  if (status === "matched" && memberId && jobId) {
    const { count } = await db
      .from("telegram_jobdesk_proofs")
      .select("id", { count: "exact", head: true })
      .eq("date_wib", dateWib)
      .eq("member_id", memberId)
      .eq("job_id", jobId)
      .eq("status", "matched");

    const countToday = count || 1;
    const shouldReply = !isAlbumContinuation || countToday === targetCount;
    if (shouldReply) {
      const doneNote =
        countToday >= targetCount
          ? `✅ <b>Tercatat Bukti Jobdesk (${countToday}/${targetCount} foto)</b>`
          : `📸 <b>Progres Foto Jobdesk (${countToday}/${targetCount} foto)</b>`;
      const tipSetTopik =
        cfg?.group_chat_id == null
          ? `\n<i>💡 Tips Admin: ketik /settopik di topik ini agar bot terkunci khusus untuk Dok. Jobdesc.</i>`
          : "";
      await sendTopicReply(
        botToken,
        chatId,
        threadId,
        messageId,
        `${doneNote}\n` +
          `👤 ${escHtml(memberName)}\n` +
          `📋 ${escHtml(jobTitle)} (<code>#${escHtml(matchedTag)}</code>)\n` +
          `🕒 ${escHtml(dateWib)} • ${escHtml(timeWib)} WIB${tipSetTopik}`,
      );
    }
  } else if (!isAlbumContinuation) {
    const reason = !memberId
      ? `akun Telegram belum terdaftar — ketik <code>/daftar nama</code> dulu (contoh: <code>/daftar sazkia</code>)`
      : `hashtag ${matchedTag ? `<code>#${escHtml(matchedTag)}</code> ` : ""}belum dikenali — ketik <code>/hashtag</code> untuk melihat daftar kode`;
    await sendTopicReply(
      botToken,
      chatId,
      threadId,
      messageId,
      `⚠️ Foto diterima &amp; masuk antrean aplikasi, namun ${reason}.`,
    );
  }

  return new Response("OK", { status: 200 });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: getCorsHeaders(req) });
  }
  try {
    const url = new URL(req.url);
    const action = (url.searchParams.get("action") || "").trim();
    if (action) {
      return await handleAuthenticatedAction(req, action, url);
    }
    if (req.method === "POST") {
      return await handleTelegramWebhook(req);
    }
    return jsonRes(req, { ok: true, service: "gsm-telegram-bot" }, 200);
  } catch (err: any) {
    console.error("gsm-telegram-bot error:", err);
    return jsonRes(req, { ok: false, error: err?.message || "Internal server error" }, 500);
  }
});
