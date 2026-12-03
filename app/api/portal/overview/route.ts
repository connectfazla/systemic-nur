import {
  ApiError,
  db,
  failure,
  identity,
  isAdmin,
  read,
  respond,
} from "../../../../lib/server/portal";

export async function GET(request: Request) {
  try {
    const client = db();
    const user = await identity(request, client);
    if (!(await isAdmin(client, user)))
      throw new ApiError(403, "Administrator access required.");
    return respond(await read(client.rpc("sn_admin_overview").single()));
  } catch (error) {
    return failure(error);
  }
}
