import { randomUUID } from "node:crypto";
import {
  ApiError,
  db,
  identity,
  isAdmin,
  isUuid,
  listEditions,
  bucket,
  respond,
  read,
  readBody,
  failure,
} from "../../../lib/server/portal";
import { reconcileOrder } from "../../../lib/server/sslcommerz";
import type { PortalState } from "../../../lib/portal-types";
import { LIVE_WINDOW } from "../../../lib/portal-preview";
import {
  parseRecordingLinks,
  parseTitledReplays,
  youtubeWatchUrl,
} from "../../../lib/recordings";
function validPath(path: unknown, category: string): path is string {
  return (
    typeof path === "string" &&
    path.startsWith(category + "/") &&
    /^[a-z]+\/[0-9a-f-]{36}\.(pdf|mp4|webm)$/.test(path)
  );
}
export async function GET(req: Request) {
  try {
    const client = db(),
      user = await identity(req, client),
      admin = await isAdmin(client, user);
    const staff = new URL(req.url).searchParams.get("view") === "admin";
    if (staff && !admin)
      throw new ApiError(403, "Administrator access required.");
    const orders = client
      .from("sn_portal_orders")
      .select(
        "id,buyer_email,product,amount,currency,status,created_at,paid_at,bank_reference",
      )
      .order("created_at", { ascending: false });
    const questions = client
      .from("sn_portal_questions")
      .select("session_id,user_id,question,updated_at,selected");
    await read(client.rpc("sn_claim_legacy_access", { p_user: user.id }));
    const [
      access,
      sessions,
      queue,
      purchases,
      materials,
      editions,
      preference,
    ] = await Promise.all([
      read(
        client
          .from("sn_portal_access")
          .select("member_until,owns_playbook")
          .eq("user_id", user.id)
          .maybeSingle(),
      ),
      read(
        client
          .from("sn_portal_sessions")
          .select("*")
          .order("starts_at", { ascending: false }),
      ),
      read(staff ? questions : questions.eq("user_id", user.id)),
      staff ? [] : read(orders.eq("user_id", user.id).limit(50)),
      read(client.from("sn_portal_materials").select("kind")),
      staff ? listEditions(client) : undefined,
      read(
        client
          .from("sn_portal_email_preferences")
          .select("content_updates")
          .eq("user_id", user.id)
          .maybeSingle(),
      ),
    ]);
    const expires = Date.parse(access?.member_until ?? "") || 0,
      now = Date.now(),
      active = expires > now;
    const nextId = sessions.findLast(
      (session) => Date.parse(session.starts_at) + LIVE_WINDOW > now,
    )?.id;
    return respond({
      profile: user.id,
      email: user.email,
      admin,
      accounts: {
        [user.id]: {
          expires,
          ownsBook: !!access?.owns_playbook,
          contentUpdates: preference?.content_updates ?? true,
        },
      },
      sessions: sessions.map((s) => {
        const start = Date.parse(s.starts_at);
        const canWatch = (staff || active) && start <= now;
        return {
          id: s.id,
          topic: s.topic,
          start,
          meeting: staff || (active && s.id === nextId) ? s.meeting_url : "",
          recording: canWatch && !!s.recording_path,
          recordingCount: canWatch ? s.recording_video_ids.length : 0,
          recordingRevision:
            staff || canWatch ? s.recording_revision : undefined,
          recordingTitles:
            staff || canWatch
              ? s.recording_video_ids.map((id) =>
                  Object.hasOwn(s.recording_titles, id)
                    ? s.recording_titles[id]
                    : "",
                )
              : [],
          ...(staff
            ? {
                recordingLinks: s.recording_video_ids.map(youtubeWatchUrl),
              }
            : {}),
        };
      }),
      questions: queue.map((q) => ({
        profile: q.user_id,
        session: q.session_id,
        text: q.question,
        updated: Date.parse(q.updated_at),
        ...(staff ? { selected: q.selected } : {}),
      })),
      materials:
        staff || access?.owns_playbook ? materials.map((m) => m.kind) : [],
      orders: purchases,
      ...(editions ? { editions } : {}),
    } satisfies PortalState);
  } catch (err) {
    return failure(err);
  }
}
export async function POST(req: Request) {
  try {
    const client = db(),
      user = await identity(req, client),
      d = await readBody(req);
    if (d.action === "emailPreference") {
      if (typeof d.enabled !== "boolean")
        throw new ApiError(400, "Choose an email preference.");
      await read(
        client
          .from("sn_portal_email_preferences")
          .upsert({ user_id: user.id, content_updates: d.enabled }),
      );
      return respond({ ok: true });
    }
    if (d.action === "refreshOrder") {
      const query = client
        .from("sn_portal_orders")
        .select("id,status,amount,currency")
        .eq("id", String(d.id));
      if (!(await isAdmin(client, user))) query.eq("user_id", user.id);
      const order = await read(query.maybeSingle());
      if (!order) throw new ApiError(404, "Order not found.");
      if (["pending", "creating", "review"].includes(order.status))
        await reconcileOrder(client, order);
      return respond({ ok: true });
    }
    if (d.action === "question") {
      if (
        !isUuid(d.session) ||
        typeof d.text !== "string" ||
        !d.text.trim() ||
        d.text.length > 1200
      )
        throw new ApiError(400, "Enter a question of up to 1,200 characters.");
      const { error } = await client.rpc("sn_save_question", {
        p_user: user.id,
        p_session: d.session,
        p_question: d.text,
      });
      if (error)
        throw new ApiError(
          409,
          "The session is closed or membership has expired.",
        );
      return respond({ ok: true });
    }
    if (d.action === "asset") {
      const access = await read(
        client
          .from("sn_portal_access")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle(),
      );
      let path;
      if (d.kind === "recording" && isUuid(d.id)) {
        if (!(Date.parse(access?.member_until ?? "") > Date.now()))
          throw new ApiError(403, "Active membership required.");
        const session = await read(
          client
            .from("sn_portal_sessions")
            .select("recording_path,recording_video_ids,recording_revision")
            .eq("id", d.id)
            .lte("starts_at", new Date().toISOString())
            .maybeSingle(),
        );
        if (d.recordingIndex !== undefined) {
          if (
            typeof d.recordingIndex !== "number" ||
            !Number.isInteger(d.recordingIndex) ||
            d.recordingIndex < 0
          )
            throw new ApiError(400, "Invalid recording.");
          if (
            session &&
            d.recordingRevision !== undefined &&
            d.recordingRevision !== session.recording_revision
          )
            throw new ApiError(
              409,
              "The recordings changed. Refresh the page and choose your replay again.",
            );
          const video = session?.recording_video_ids[d.recordingIndex];
          if (!video) throw new ApiError(404, "This recording is unavailable.");
          return respond({ url: youtubeWatchUrl(video) });
        }
        path = session?.recording_path;
      } else if (d.kind === "workbook" || d.kind === "video") {
        if (!access?.owns_playbook)
          throw new ApiError(403, "Playbook purchase required.");
        path = (
          await read(
            client
              .from("sn_portal_materials")
              .select("path")
              .eq("kind", d.kind)
              .maybeSingle(),
          )
        )?.path;
      } else throw new ApiError(400, "Unknown material.");
      if (!path)
        throw new ApiError(404, "This material has not been published yet.");
      const { signedUrl } = await read(
        client.storage
          .from(bucket)
          .createSignedUrl(
            path,
            300,
            d.kind === "workbook" ? { download: "AI-Playbook.pdf" } : undefined,
          ),
      );
      return respond({ url: signedUrl });
    }
    if (!(await isAdmin(client, user)))
      throw new ApiError(403, "Administrator access required.");
    if (d.action === "legacy") {
      const email = String(d.email || "")
          .trim()
          .toLowerCase(),
        reference = String(d.reference || "").trim(),
        until = d.until ? new Date(String(d.until)) : null;
      if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        email.length > 254 ||
        !reference ||
        reference.length > 120 ||
        (until && !Number.isFinite(+until)) ||
        (d.ownsBook !== true && !until)
      )
        throw new ApiError(
          400,
          "Enter a verified purchase reference and access details.",
        );
      const { error } = await client.from("sn_portal_legacy_purchases").insert({
        reference,
        buyer_email: email,
        owns_playbook: d.ownsBook === true,
        member_until: until?.toISOString() || null,
      });
      if (error)
        throw new ApiError(
          error.code === "23505" ? 409 : 500,
          error.code === "23505"
            ? "This purchase reference was already imported."
            : "Unable to import purchase.",
        );
    } else if (d.action === "recordings") {
      if (
        !isUuid(d.session) ||
        typeof d.revision !== "number" ||
        !Number.isSafeInteger(d.revision) ||
        d.revision < 0
      )
        throw new ApiError(400, "Choose a session and its current recordings.");
      let replays;
      try {
        replays = parseTitledReplays(d.replays);
      } catch (err) {
        throw new ApiError(
          400,
          err instanceof Error ? err.message : "Invalid recordings.",
        );
      }
      const saved = await read(
        client
          .from("sn_portal_sessions")
          .update({
            recording_video_ids: replays.ids,
            recording_titles: replays.titles,
          })
          .eq("id", d.session)
          .eq("recording_revision", d.revision)
          .select("id")
          .maybeSingle(),
      );
      if (!saved)
        throw new ApiError(
          409,
          "The recordings changed. Reload the saved recordings before editing again.",
        );
    } else if (d.action === "session") {
      if (
        typeof d.topic !== "string" ||
        !d.topic.trim() ||
        d.topic.length > 160 ||
        typeof d.start !== "number" ||
        !Number.isFinite(new Date(d.start).getTime())
      )
        throw new ApiError(400, "Provide a topic and session date.");
      const meeting = d.meeting || "";
      if (typeof meeting !== "string")
        throw new ApiError(400, "Use an HTTPS meeting link.");
      if (meeting) {
        let url;
        try {
          url = new URL(meeting);
        } catch {}
        if (url?.protocol !== "https:" || url.username || url.password)
          throw new ApiError(400, "Use an HTTPS meeting link.");
      }
      let recordingIds: string[] | undefined;
      if (d.recordings !== undefined) {
        const links =
          typeof d.recordings === "string" && parseRecordingLinks(d.recordings);
        if (!links)
          throw new ApiError(
            400,
            "Enter one HTTPS YouTube video link per line.",
          );
        recordingIds = links;
      }
      const row = {
        topic: d.topic.trim(),
        starts_at: new Date(d.start).toISOString(),
        meeting_url: meeting,
        ...(recordingIds ? { recording_video_ids: recordingIds } : {}),
      };
      const q = client.from("sn_portal_sessions");
      if (d.id) {
        if (!isUuid(d.id)) throw new ApiError(400, "Invalid session.");
        await read(q.update(row).eq("id", d.id).select("id").single());
      } else {
        await read(q.insert(row));
      }
    } else if (d.action === "select") {
      if (
        !isUuid(d.session) ||
        !isUuid(d.profile) ||
        typeof d.selected !== "boolean"
      )
        throw new ApiError(400, "Invalid question.");
      await read(
        client
          .from("sn_portal_questions")
          .update({ selected: d.selected })
          .eq("session_id", d.session)
          .eq("user_id", d.profile)
          .select("session_id")
          .single(),
      );
    } else if (d.action === "upload" || d.action === "publish") {
      if (d.kind !== "workbook" && d.kind !== "video" && d.kind !== "recording")
        throw new ApiError(400, "Invalid file type.");
      if (d.action === "upload") {
        if (
          typeof d.ext !== "string" ||
          !(d.kind === "workbook" ? ["pdf"] : ["mp4", "webm"]).includes(d.ext)
        )
          throw new ApiError(400, "Choose a PDF workbook or MP4/WebM video.");
        const path = d.kind + "/" + randomUUID() + "." + d.ext;
        const { token } = await read(
          client.storage.from(bucket).createSignedUploadUrl(path),
        );
        return respond({ path, token });
      }
      if (!validPath(d.path, d.kind))
        throw new ApiError(400, "Invalid upload path.");
      const { error } = await client.storage.from(bucket).info(d.path);
      if (error)
        throw new ApiError(409, "Upload must finish before publication.");
      if (d.kind === "recording") {
        if (!isUuid(d.session)) throw new ApiError(400, "Choose a session.");
        await read(
          client
            .from("sn_portal_sessions")
            .update({ recording_path: d.path })
            .eq("id", d.session)
            .select("id")
            .single(),
        );
      } else
        await read(
          client
            .from("sn_portal_materials")
            .upsert({ kind: d.kind, path: d.path }),
        );
    } else throw new ApiError(400, "Unknown portal operation.");
    return respond({ ok: true });
  } catch (err) {
    return failure(err);
  }
}
