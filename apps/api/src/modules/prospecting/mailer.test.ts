import { describe, expect, it } from "vitest";
import { classifySmtpError } from "./mailer";

const smtp = (fields: Record<string, unknown>) => Object.assign(new Error(String(fields.message ?? "smtp")), fields);

describe("classifySmtpError", () => {
  it("treats authentication errors as definite and flags them", () => {
    const r = classifySmtpError(smtp({ code: "EAUTH", command: "AUTH PLAIN", responseCode: 535 }));
    expect(r).toMatchObject({ kind: "failed", auth: true });
  });

  it("treats a rejected recipient as a definite bounce", () => {
    const r = classifySmtpError(smtp({ code: "EENVELOPE", command: "RCPT TO", responseCode: 550, response: "550 5.1.1 User unknown" }));
    expect(r).toMatchObject({ kind: "failed", bounce: true });
  });

  it("flags deliverability refusals", () => {
    const r = classifySmtpError(smtp({ code: "EMESSAGE", command: "DATA", responseCode: 554, response: "554 rejected as spam" }));
    expect(r).toMatchObject({ kind: "failed", deliverability: true, bounce: false });
  });

  it("treats failures before DATA without reply as definite", () => {
    expect(classifySmtpError(smtp({ code: "ECONNECTION", command: "CONN" })).kind).toBe("failed");
    expect(classifySmtpError(smtp({ code: "ECONNECTION" })).kind).toBe("failed");
  });

  it("treats a lost connection after DATA as ambiguous (never retried)", () => {
    expect(classifySmtpError(smtp({ code: "ETIMEDOUT", command: "DATA" })).kind).toBe("ambiguous");
    expect(classifySmtpError(smtp({ code: "ESOCKET" })).kind).toBe("ambiguous");
    expect(classifySmtpError(new Error("unknown")).kind).toBe("ambiguous");
  });

  it("never exposes credentials in the summary", () => {
    const r = classifySmtpError(smtp({ code: "EAUTH", command: "AUTH PLAIN", response: "535 Authentication failed" }));
    expect(r.summary).not.toMatch(/password|pass=/i);
  });
});
