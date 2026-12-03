export type EmailProvider = "resend" | "manysend";

export type ManysendConfig = {
  endpoint: string;
  header: string;
  prefix: string;
  payload: string;
  successField: string;
  successValue: string;
};

export const defaultManysendConfig: ManysendConfig = {
  endpoint: "",
  header: "Authorization",
  prefix: "Bearer",
  payload: JSON.stringify(
    {
      from: "{{from}}",
      to: ["{{to}}"],
      subject: "{{subject}}",
      text: "{{text}}",
    },
    null,
    2,
  ),
  successField: "",
  successValue: "",
};

export type EmailSettings = {
  revision: string;
  active: EmailProvider;
  resend: { sender: string; hasKey: boolean };
  manysend: { sender: string; hasKey: boolean; config: ManysendConfig };
};

export type SaveEmailProvider = {
  revision: string;
  provider: EmailProvider;
  sender: string;
  apiKey: string;
  activate: boolean;
  config?: ManysendConfig;
};
