import "server-only";
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  randomUUID,
} from "node:crypto";
import { resolve4 } from "node:dns/promises";
import { request } from "node:https";
import { BlockList, isIP } from "node:net";
import {
  defaultManysendConfig,
  type EmailProvider,
  type EmailSettings,
  type ManysendConfig,
} from "../portal-email-settings";
import type { Database } from "./database";
import {
  ApiError,
  db,
  isJsonObject,
  read,
  type PortalDatabase,
} from "./portal";

type ProviderRow =
  Database["public"]["Tables"]["sn_portal_email_providers"]["Row"];
type Message = {
  to: string;
  subject: string;
  text: string;
  idempotencyKey?: string;
};

export class DeliveryOutcomeUnknownError extends Error {
  constructor(provider: string) {
    super(
      `Delivery outcome unknown. Check ${provider} activity before retrying.`,
    );
    this.name = "DeliveryOutcomeUnknownError";
  }
}

function encryptionKey() {
  const value = process.env.PORTAL_EMAIL_ENCRYPTION_KEY || "";
  const key = Buffer.from(value, "base64");
  if (key.length !== 32 || key.toString("base64") !== value)
    throw new ApiError(
      503,
      "Configure PORTAL_EMAIL_ENCRYPTION_KEY with a base64-encoded 32-byte key.",
    );
  return key;
}

function seal(secret: string, context: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  cipher.setAAD(Buffer.from(context));
  const encrypted = Buffer.concat([
    cipher.update(secret, "utf8"),
    cipher.final(),
  ]);
  return [iv, cipher.getAuthTag(), encrypted]
    .map((part) => part.toString("base64"))
    .join(".");
}

function unseal(secret: string | null, context: string) {
  if (!secret)
    throw new ApiError(503, "Configure the email provider in the coach panel.");
  const key = encryptionKey();
  try {
    const [iv, tag, encrypted] = secret
      .split(".")
      .map((part) => Buffer.from(part, "base64"));
    const cipher = createDecipheriv("aes-256-gcm", key, iv);
    cipher.setAAD(Buffer.from(context));
    cipher.setAuthTag(tag);
    return Buffer.concat([cipher.update(encrypted), cipher.final()]).toString(
      "utf8",
    );
  } catch {
    throw new ApiError(
      503,
      "The stored API key could not be opened. Restore the encryption key or enter a new API key.",
    );
  }
}

const settingsTable = "sn_portal_email_providers";
function load(client: PortalDatabase) {
  return read(
    client.from(settingsTable).select("*").eq("singleton", true).single(),
  );
}
function publicSettings(row: ProviderRow): EmailSettings {
  return {
    active: row.active,
    revision: row.revision,
    resend: { sender: row.resend_from, hasKey: !!row.resend_secret },
    manysend: {
      sender: row.manysend_from,
      hasKey: !!row.manysend_secret,
      config: row.manysend_config ?? defaultManysendConfig,
    },
  };
}

export async function emailProviderSettings(client: PortalDatabase) {
  return publicSettings(await load(client));
}

function invalid(message: string): never {
  throw new ApiError(400, message);
}

function endpoint(value: string) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    invalid("Enter a valid HTTPS provider URL.");
  }
  if (
    url.protocol !== "https:" ||
    url.port ||
    url.search ||
    url.hash ||
    url.username ||
    url.password ||
    !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(url.hostname) ||
    isIP(url.hostname)
  )
    invalid(
      "Enter an HTTPS provider URL with a public hostname, standard port and path. Put credentials in the API key field.",
    );
  return url;
}

const reservedHeaders =
  /^(host|connection|keep-alive|te|trailer|transfer-encoding|upgrade|expect|accept|cookie|set-cookie|forwarded|via|origin|referer|user-agent|content-.+|proxy-.+|sec-.+|x-forwarded-.+)$/i;
const tokens = ["from", "to", "subject", "text"] as const;
function payloadTemplate(value: string) {
  const used = new Set<string>();
  let template: unknown;
  try {
    template = JSON.parse(value, (key, atom) => {
      if (key.includes("{{")) throw new Error();
      if (typeof atom === "string" && atom.includes("{{")) {
        const token = tokens.find((name) => atom === "{{" + name + "}}");
        if (!token) throw new Error();
        used.add(token);
      }
      return atom;
    });
  } catch {
    invalid(
      "Enter a JSON object with each placeholder as an entire string value.",
    );
  }
  if (!isJsonObject(template) || used.size !== tokens.length)
    invalid(
      "The JSON body must include {{from}}, {{to}}, {{subject}} and {{text}}.",
    );
  return template;
}

function manyConfig(value: unknown): ManysendConfig {
  if (!isJsonObject(value)) invalid("Enter the Manysend request settings.");
  const string = (key: keyof ManysendConfig, max: number) => {
    const text = value[key];
    if (typeof text !== "string" || text.length > max)
      invalid("Invalid Manysend request settings.");
    return text.trim();
  };
  const config = {
    endpoint: endpoint(string("endpoint", 2048)).href,
    header: string("header", 80),
    prefix: string("prefix", 40),
    payload: string("payload", 8192),
    successField: string("successField", 128),
    successValue: string("successValue", 128),
  };
  if (
    !/^[a-z][a-z0-9-]*$/i.test(config.header) ||
    reservedHeaders.test(config.header)
  )
    invalid(
      "Enter a valid authentication header such as Authorization or X-API-Key.",
    );
  if (config.prefix && !/^[a-z0-9_-]+$/i.test(config.prefix))
    invalid(
      "Enter one authentication prefix, or leave it blank for a raw key.",
    );
  if (
    config.successField &&
    !/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/.test(config.successField)
  )
    invalid("Enter a dot-separated JSON response field.");
  if (config.successValue && !config.successField)
    invalid("Enter a response field for the expected value.");
  payloadTemplate(config.payload);
  return config;
}

function keyContext(provider: EmailProvider, config?: ManysendConfig | null) {
  return provider === "resend"
    ? provider
    : JSON.stringify([
        provider,
        config?.endpoint,
        config?.header.toLowerCase(),
        config?.prefix,
      ]);
}

export async function saveEmailProvider(
  client: PortalDatabase,
  body: Record<string, unknown>,
) {
  const { provider, revision, activate } = body;
  if (
    (provider !== "resend" && provider !== "manysend") ||
    typeof activate !== "boolean" ||
    typeof revision !== "string"
  )
    invalid("Invalid provider settings.");
  const sender = typeof body.sender === "string" ? body.sender.trim() : "";
  if (
    !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/u.test(sender) ||
    sender.length > 254
  )
    invalid("Enter a sender email address.");
  const apiKey = body.apiKey;
  if (
    typeof apiKey !== "string" ||
    apiKey.length > 4096 ||
    (apiKey && !/^[!-~]+$/.test(apiKey))
  )
    invalid("Enter a valid API key.");
  const row = await load(client);
  const config = provider === "manysend" ? manyConfig(body.config) : undefined;
  const context = keyContext(provider, config);
  const oldSecret =
    provider === "resend" ? row.resend_secret : row.manysend_secret;
  if (
    !apiKey &&
    (!oldSecret || context !== keyContext(provider, row.manysend_config))
  )
    invalid("Enter the API key for this provider destination.");
  const secret = apiKey ? seal(apiKey, context) : oldSecret;
  const updates =
    provider === "resend"
      ? { resend_from: sender, resend_secret: secret }
      : {
          manysend_from: sender,
          manysend_secret: secret,
          manysend_config: config,
        };
  const updated = await read(
    client
      .from(settingsTable)
      .update({
        ...updates,
        ...(activate ? { active: provider } : {}),
        revision: randomUUID(),
      })
      .eq("singleton", true)
      .eq("revision", revision)
      .select("*")
      .maybeSingle(),
  );
  if (!updated)
    throw new ApiError(
      409,
      "Settings changed. Reload the provider settings and try again.",
    );
  return publicSettings(updated);
}

// Resolve inside the connection's lookup callback. The socket uses the exact address
// checked here, while HTTPS still validates the certificate for the configured host.
const nonPublic = new BlockList();
for (const [network, mask] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["168.63.129.16", 32], // Azure platform virtual IP
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const)
  nonPublic.addSubnet(network, mask, "ipv4");

function postEmail(
  url: URL,
  headers: Record<string, string>,
  body: string,
  provider: EmailProvider,
) {
  return new Promise<string>((resolve, reject) => {
    const uncertain = () => reject(new DeliveryOutcomeUnknownError(provider));
    const req = request(
      url,
      {
        method: "POST",
        family: 4,
        agent: false,
        headers: {
          ...headers,
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
        },
        signal: AbortSignal.timeout(12_000),
        lookup(host, _options, done) {
          resolve4(host)
            .then((addresses) => {
              if (
                !addresses.length ||
                addresses.some((ip) => nonPublic.check(ip, "ipv4"))
              ) {
                done(
                  new ApiError(
                    400,
                    "The provider endpoint must resolve to public IPv4 addresses.",
                  ),
                  "",
                  4,
                );
              } else {
                done(null, addresses[0], 4);
              }
            })
            .catch(() =>
              done(
                new ApiError(502, "Could not resolve the provider hostname."),
                "",
                4,
              ),
            );
        },
      },
      (response) => {
        const status = response.statusCode ?? 0;
        if (status < 200 || status >= 300) {
          response.destroy();
          if (
            status >= 400 &&
            status < 500 &&
            status !== 408 &&
            status !== 409
          ) {
            reject(
              new ApiError(
                502,
                `${provider} rejected the request (HTTP ${status}).`,
              ),
            );
          } else uncertain();
          return;
        }
        const chunks: Buffer[] = [];
        let bytes = 0;
        response.on("error", uncertain);
        response.on("aborted", uncertain);
        response.on("data", (chunk: Buffer) => {
          bytes += chunk.length;
          if (bytes > 128 * 1024) {
            uncertain();
            response.destroy();
          } else chunks.push(chunk);
        });
        response.on("end", () =>
          resolve(Buffer.concat(chunks).toString("utf8")),
        );
      },
    );
    req.on("error", (error) =>
      error instanceof ApiError ? reject(error) : uncertain(),
    );
    req.end(body);
  });
}

function checkReceipt(
  response: string,
  path: string,
  expected: string,
  provider: EmailProvider,
) {
  if (!path) return;
  let receipt: unknown;
  try {
    receipt = JSON.parse(response);
  } catch {
    throw new DeliveryOutcomeUnknownError(provider);
  }
  for (const key of path.split(".")) {
    receipt =
      isJsonObject(receipt) && Object.hasOwn(receipt, key)
        ? receipt[key]
        : undefined;
  }
  if (
    (typeof receipt !== "number" &&
      typeof receipt !== "string" &&
      typeof receipt !== "boolean") ||
    (expected
      ? String(receipt) !== expected
      : receipt === false || String(receipt).trim() === "")
  )
    throw new DeliveryOutcomeUnknownError(provider);
}

export async function sendPortalEmail({
  to,
  subject,
  text,
  idempotencyKey,
}: Message): Promise<void> {
  const row = await load(db());
  if (row.active === "resend") {
    const secret = unseal(row.resend_secret, "resend");
    const response = await postEmail(
      new URL("https://api.resend.com/emails"),
      {
        Authorization: "Bearer " + secret,
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      },
      JSON.stringify({ from: row.resend_from, to: [to], subject, text }),
      "resend",
    );
    checkReceipt(response, "id", "", "resend");
    return;
  }
  const config = manyConfig(row.manysend_config);
  const secret = unseal(row.manysend_secret, keyContext("manysend", config));
  const values = { from: row.manysend_from, to, subject, text };
  const body = JSON.stringify(
    payloadTemplate(config.payload),
    (_key, value: unknown) => {
      if (typeof value !== "string") return value;
      const name = tokens.find((token) => value === "{{" + token + "}}");
      return name ? values[name] : value;
    },
  );
  const response = await postEmail(
    endpoint(config.endpoint),
    {
      [config.header]: [config.prefix, secret].filter(Boolean).join(" "),
    },
    body,
    "manysend",
  );
  checkReceipt(response, config.successField, config.successValue, "manysend");
}
