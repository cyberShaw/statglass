import { describe, expect, it } from "vitest";
import { explainSshError } from "../src/remote/errors";
import { addressText, parseMachines, sshUrl } from "../src/remote/target";

describe("saved machines", () => {
  it("survives anything in storage", () => {
    for (const bad of [undefined, "", "{", "5", "null", '{"id":"a"}', "[null,1,{}]"])
      expect(parseMachines(bad)).toEqual([]);
  });
  it("keeps good entries and drops ones that could harm ssh", () => {
    const list = [
      { id: "a", name: " Box ", host: "box", user: "me", port: 2222, extra: 1 },
      { id: "a", name: "Same ID", host: "other" },
      { id: "b", host: "-oProxyCommand=x" },
      { id: "c", host: "ok", user: "-l" },
      { id: "d", host: "plain" },
    ];
    expect(parseMachines(JSON.stringify(list))).toEqual([
      { id: "a", name: "Box", host: "box", user: "me", port: 2222 },
      { id: "d", name: "plain", host: "plain" },
    ]);
  });
});

describe("addresses", () => {
  const t = { id: "a", name: "a", host: "box" };
  it("builds links for the terminal", () => {
    expect(sshUrl(t)).toBe("ssh://box");
    expect(sshUrl({ ...t, user: "me", port: 2222 })).toBe("ssh://me@box:2222");
    expect(sshUrl({ ...t, host: "fd7a::1" })).toBe("ssh://[fd7a::1]");
    expect(() => sshUrl({ ...t, host: "box; rm -rf ~" })).toThrow();
  });
  it("shows only what the user set", () => {
    expect(addressText(t)).toBe("box");
    expect(addressText({ ...t, user: "me", port: 22 })).toBe("me@box:22");
  });
});

it("names a dropped connection, with or without the address", () => {
  for (const text of ["Connection to 10.0.0.1 closed by remote host.", "Connection reset by 10.0.0.1 port 22"])
    expect(explainSshError(text, 255)).toMatchObject({ kind: "connection", retry: true });
});
