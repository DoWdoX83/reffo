import { describe, expect, it } from "vitest";
import { classifyMessage, parseBounce } from "./inbox";

describe("classifyMessage", () => {
  it("detects bounces", () => {
    expect(classifyMessage({ from: "MAILER-DAEMON@ovh.net", subject: "Undelivered Mail Returned to Sender", text: "" })).toBe("bounce");
    expect(classifyMessage({ from: "postmaster@x.fr", subject: "Message non remis", text: "" })).toBe("bounce");
  });

  it("detects opt-out replies", () => {
    expect(classifyMessage({ from: "a@b.fr", subject: "RE: Vos apporteurs", text: "STOP" })).toBe("unsubscribe");
    expect(classifyMessage({ from: "a@b.fr", subject: "RE: x", text: "Merci de ne plus me contacter." })).toBe("unsubscribe");
  });

  it("treats anything else as a human reply (never answered automatically)", () => {
    expect(classifyMessage({ from: "a@b.fr", subject: "RE: Vos apporteurs", text: "Bonjour, intéressant, comment ça marche ?" })).toBe("reply");
  });
});

describe("parseBounce", () => {
  it("extracts the original Message-ID and recipient", () => {
    const report = [
      "Final-Recipient: rfc822; contact@dupont.fr",
      "Action: failed",
      "Status: 5.1.1",
      "",
      "Message-ID: <prospecting.abc@reffo.fr>",
    ].join("\r\n");
    const parsed = parseBounce(report);
    expect(parsed.recipients).toEqual(["contact@dupont.fr"]);
    expect(parsed.messageIds).toContain("<prospecting.abc@reffo.fr>");
  });
});
