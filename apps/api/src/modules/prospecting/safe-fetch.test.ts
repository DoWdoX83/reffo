import { describe, expect, it } from "vitest";
import { assertPublicUrl, isBlockedAddress, parseRobots, robotsAllows } from "./safe-fetch";

describe("SSRF protection", () => {
  it.each([
    "127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1",
    "0.0.0.0", "::1", "fe80::1", "fd00::1", "::ffff:127.0.0.1", "::ffff:10.0.0.1", "not-an-ip",
  ])("blocks %s", (address) => {
    expect(isBlockedAddress(address)).toBe(true);
  });

  it.each(["8.8.8.8", "51.91.236.193", "2001:4860:4860::8888"])("allows public %s", (address) => {
    expect(isBlockedAddress(address)).toBe(false);
  });

  it.each([
    "file:///etc/passwd",
    "ftp://exemple.fr",
    "http://localhost/",
    "http://intranet/",
    "http://service.internal/",
    "http://127.0.0.1/",
    "http://[::1]/",
    "http://169.254.169.254/latest/meta-data",
    "http://user:pass@exemple.fr/",
    "http://exemple.fr:8080/",
  ])("refuses %s", (url) => {
    expect(() => assertPublicUrl(url)).toThrow();
  });

  it("accepts public http(s) URLs", () => {
    expect(assertPublicUrl("https://www.cabinet-dupont.fr/contact").hostname).toBe("www.cabinet-dupont.fr");
    expect(assertPublicUrl("http://cabinet-dupont.fr:80/").hostname).toBe("cabinet-dupont.fr");
  });
});

describe("robots.txt", () => {
  const robots = `
User-agent: *
Disallow: /private
Allow: /private/public

User-agent: ReffoBot
Disallow: /partenaires
`;

  it("uses the group of our own user agent first", () => {
    const rules = parseRobots(robots);
    expect(robotsAllows(rules, "/partenaires")).toBe(false);
    expect(robotsAllows(rules, "/private")).toBe(true);
  });

  it("falls back to the wildcard group, longest rule wins", () => {
    const rules = parseRobots("User-agent: *\nDisallow: /private\nAllow: /private/public");
    expect(robotsAllows(rules, "/private/page")).toBe(false);
    expect(robotsAllows(rules, "/private/public/page")).toBe(true);
    expect(robotsAllows(rules, "/")).toBe(true);
  });

  it("supports wildcards and full disallow", () => {
    expect(robotsAllows(parseRobots("User-agent: *\nDisallow: /"), "/contact")).toBe(false);
    expect(robotsAllows(parseRobots("User-agent: *\nDisallow: /*.pdf$"), "/doc.pdf")).toBe(false);
    expect(robotsAllows(parseRobots("User-agent: *\nDisallow: /*.pdf$"), "/doc.pdf.html")).toBe(true);
    expect(robotsAllows(parseRobots(""), "/anything")).toBe(true);
  });
});
