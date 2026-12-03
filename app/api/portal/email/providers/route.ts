import {
  emailProviderSettings,
  saveEmailProvider,
} from "../../../../../lib/server/email-provider";
import {
  ApiError,
  db,
  failure,
  identity,
  isAdmin,
  readBody,
  respond,
} from "../../../../../lib/server/portal";

async function coach(request: Request) {
  const client = db();
  const user = await identity(request, client);
  if (!(await isAdmin(client, user)))
    throw new ApiError(403, "Coach access required.");
  return client;
}

export async function GET(request: Request) {
  try {
    return respond(await emailProviderSettings(await coach(request)));
  } catch (error) {
    return failure(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const client = await coach(request);
    return respond(await saveEmailProvider(client, await readBody(request)));
  } catch (error) {
    return failure(error);
  }
}
