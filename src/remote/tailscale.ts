// Reads `tailscale status --json` and the approval link ssh prints for Tailscale's extra check. Pure.

export type TailscalePeer = {
  name: string;
  dnsName?: string;
  ip?: string;
  os?: string;
  online: boolean;
  tailscaleSsh: boolean;
};

export function parseTailscaleStatus(json: string): TailscalePeer[] {
  try {
    const data = JSON.parse(json);
    if (data?.BackendState !== "Running" || !data.Peer || typeof data.Peer !== "object") return [];
    return Object.values(data.Peer as Record<string, unknown>).flatMap((peer) => {
      if (!peer || typeof peer !== "object") return [];
      const raw = peer as Record<string, unknown>;
      const os = typeof raw.OS === "string" ? raw.OS : undefined;
      if (os && /^(ios|android|tvos)$/i.test(os)) return [];
      const dnsName = typeof raw.DNSName === "string" ? raw.DNSName.replace(/\.$/, "") : undefined;
      const hostName = typeof raw.HostName === "string" ? raw.HostName : undefined;
      const name = dnsName?.split(".")[0] || hostName;
      if (!name) return [];
      const ips: unknown[] = Array.isArray(raw.TailscaleIPs) ? raw.TailscaleIPs : [];
      const ip = ips.find((v): v is string => typeof v === "string" && /^\d{1,3}(?:\.\d{1,3}){3}$/.test(v));
      return [
        {
          name,
          dnsName,
          ip,
          os,
          online: raw.Online === true,
          tailscaleSsh: Array.isArray(raw.sshHostKeys) && raw.sshHostKeys.length > 0,
        },
      ];
    });
  } catch {
    return [];
  }
}

/** Accepts only Tailscale's own address, because this link is opened in the browser. */
export function tailscaleCheckUrl(stderr: string): string | undefined {
  const match = /https:\/\/login\.tailscale\.com\/a\/[A-Za-z0-9_-]+/.exec(stderr);
  return match?.[0];
}
