export type ExternalMailClient = "system" | "gmail" | "outlook";

/**
 * Maps the server-side profile string (one of the three values stored in
 * profile.defaultEmailClient) to the internal client code. Falls back to
 * "system" for unknown / empty values.
 */
export function profileToClient(value: string | null | undefined): ExternalMailClient {
  switch (value) {
    case "Gmail in browser":
      return "gmail";
    case "Outlook web":
      return "outlook";
    case "System default (mailto)":
    default:
      return "system";
  }
}

export function clientLabel(client: ExternalMailClient): string {
  switch (client) {
    case "gmail":
      return "Gmail";
    case "outlook":
      return "Outlook";
    case "system":
    default:
      return "your default mail app";
  }
}

export interface ComposeArgs {
  to?: string;
  cc?: string;
  bcc?: string;
  subject?: string;
  body?: string;
}

export function buildExternalMailUrl(client: ExternalMailClient, args: ComposeArgs): string {
  const { to = "", cc = "", bcc = "", subject = "", body = "" } = args;

  switch (client) {
    case "gmail": {
      const params = new URLSearchParams();
      params.set("view", "cm");
      params.set("fs", "1");
      if (to) params.set("to", to);
      if (cc) params.set("cc", cc);
      if (bcc) params.set("bcc", bcc);
      if (subject) params.set("su", subject);
      if (body) params.set("body", body);
      return `https://mail.google.com/mail/?${params.toString()}`;
    }
    case "outlook": {
      const params = new URLSearchParams();
      if (to) params.set("to", to);
      if (cc) params.set("cc", cc);
      if (bcc) params.set("bcc", bcc);
      if (subject) params.set("subject", subject);
      if (body) params.set("body", body);
      return `https://outlook.live.com/mail/0/deeplink/compose?${params.toString()}`;
    }
    case "system":
    default: {
      const params = new URLSearchParams();
      if (cc) params.set("cc", cc);
      if (bcc) params.set("bcc", bcc);
      if (subject) params.set("subject", subject);
      if (body) params.set("body", body);
      const qs = params.toString();
      // Encode `to` so reserved chars (e.g. ?, #, &) don't break the URI.
      return `mailto:${encodeURIComponent(to)}${qs ? `?${qs}` : ""}`;
    }
  }
}

export function openExternalMail(client: ExternalMailClient, args: ComposeArgs): void {
  if (typeof window === "undefined") return;
  const url = buildExternalMailUrl(client, args);
  if (client === "system") {
    window.location.href = url;
  } else {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}
