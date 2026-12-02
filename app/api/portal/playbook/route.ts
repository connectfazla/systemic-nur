import {
  MAX_MARKDOWN_BYTES,
  type PlaybookLibrary,
} from "../../../../lib/portal-types";
import {
  ApiError,
  db,
  failure,
  identity,
  isAdmin,
  isUuid,
  listEditions,
  read,
  readBody,
  respond,
} from "../../../../lib/server/portal";

export async function GET(request: Request) {
  try {
    const client = db();
    const user = await identity(request, client);
    await read(client.rpc("sn_claim_legacy_access", { p_user: user.id }));
    const access = await read(
      client
        .from("sn_portal_access")
        .select("owns_playbook")
        .eq("user_id", user.id)
        .maybeSingle(),
    );
    if (!access?.owns_playbook)
      throw new ApiError(403, "Playbook purchase required.");

    const id = new URL(request.url).searchParams.get("edition");
    if (id !== null && !isUuid(id))
      throw new ApiError(400, "Invalid Playbook edition.");
    const editions = await listEditions(client);
    const selected = id ?? editions[0]?.id;
    const edition = selected
      ? await read(
          client
            .from("sn_portal_playbook_editions")
            .select("id,version,released_on,markdown")
            .eq("id", selected)
            .maybeSingle(),
        )
      : null;
    if (id && !edition) throw new ApiError(404, "Playbook edition not found.");
    return respond({ editions, edition } satisfies PlaybookLibrary);
  } catch (error) {
    return failure(error);
  }
}

function isReleaseDate(value: unknown): value is string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    value.startsWith("0000")
  )
    return false;
  const date = new Date(value + "T00:00:00Z");
  return (
    Number.isFinite(date.getTime()) && date.toISOString().startsWith(value)
  );
}

export async function POST(request: Request) {
  try {
    const client = db();
    const user = await identity(request, client);
    if (!(await isAdmin(client, user)))
      throw new ApiError(403, "Administrator access required.");
    const {
      id,
      markdown,
      released_on,
      version: label,
    } = await readBody(request);
    const version = typeof label === "string" ? label.trim() : "";
    if (id !== undefined && !isUuid(id))
      throw new ApiError(400, "Invalid Playbook edition.");
    if (!version || version.length > 60 || /[\u0000-\u001f]/.test(version))
      throw new ApiError(400, "Enter an edition name of up to 60 characters.");
    if (
      (id === undefined || markdown !== undefined) &&
      (typeof markdown !== "string" ||
        !markdown.trim() ||
        markdown.includes("\0"))
    )
      throw new ApiError(400, "Choose a nonempty Markdown file.");
    if (
      typeof markdown === "string" &&
      Buffer.byteLength(markdown, "utf8") > MAX_MARKDOWN_BYTES
    )
      throw new ApiError(413, "The Markdown file must be 1 MiB or smaller.");
    if (released_on !== undefined && !isReleaseDate(released_on))
      throw new ApiError(400, "Enter a valid release date.");

    const editions = client.from("sn_portal_playbook_editions");
    const releaseDate = isReleaseDate(released_on) ? { released_on } : {};
    const { data, error } = isUuid(id)
      ? await editions
          .update({
            version,
            ...releaseDate,
            ...(typeof markdown === "string" ? { markdown } : {}),
          })
          .eq("id", id)
          .select("id")
          .maybeSingle()
      : await editions
          .insert({ version, markdown: markdown as string, ...releaseDate })
          .select("id")
          .single();
    if (error?.code === "23505")
      throw new ApiError(409, "That edition name has already been published.");
    if (error)
      throw new ApiError(500, "The Playbook edition could not be published.");
    if (!data) throw new ApiError(404, "Playbook edition not found.");
    return respond({ ok: true }, id ? 200 : 201);
  } catch (error) {
    return failure(error);
  }
}
