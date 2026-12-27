import { describe, expect, it } from "vitest";

import indexHtml from "../../index.html?raw";
import headersContent from "../../public/_headers?raw";
import routesContent from "../../public/_routes.json?raw";

describe("deployment configuration (CSP & Cloudflare Pages _headers)", () => {
  describe("index.html", () => {
    it("contains no inline <script> blocks", () => {
      const scriptMatches = Array.from(
        indexHtml.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)
      );

      expect(scriptMatches.length).toBeGreaterThan(0);

      for (const [, attrs = "", body = ""] of scriptMatches) {
        expect(attrs).toMatch(/\bsrc\s*=\s*["'][^"']+["']/i);
        expect(body.trim()).toBe("");
      }
    });

    it("contains no inline event handler attributes", () => {
      const inlineEventHandlerPattern =
        /<[a-z][^>]*\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
      expect(indexHtml.match(inlineEventHandlerPattern)).toBeNull();
    });
  });

  describe("public/_headers", () => {
    const lines = headersContent.split(/\r?\n/);

    it("uses only valid leading-slash path rules", () => {
      const pathRuleLines = lines.filter(
        (line) => line.length > 0 && !line.startsWith("#") && !/^\s/.test(line)
      );

      expect(pathRuleLines.length).toBeGreaterThan(0);

      for (const rule of pathRuleLines) {
        expect(rule.startsWith("/")).toBe(true);
      }

      expect(pathRuleLines).toContain("/*");
      expect(pathRuleLines).toContain("/assets/*");
    });

    it("does not override Content-Type headers", () => {
      const headerLines = lines
        .filter((line) => /^\s+\S/.test(line))
        .map((line) => line.trim());

      for (const headerLine of headerLines) {
        expect(headerLine.toLowerCase().startsWith("content-type:")).toBe(
          false
        );
      }
    });

    it("preserves strict CSP with connect-src for Vite build injection", () => {
      const cspLine = lines
        .map((line) => line.trim())
        .find((line) => line.startsWith("Content-Security-Policy:"));

      expect(cspLine).toBeDefined();
      expect(cspLine).toContain("script-src 'self';");
      expect(cspLine).not.toMatch(/script-src[^;]*buttons\.github\.io/);
      expect(cspLine).not.toMatch(/script-src[^;]*'unsafe-inline'/);
      expect(cspLine).toContain("form-action 'self'");
      expect(cspLine).toMatch(/connect-src\s+[^;\n]+/);
    });
  });

  describe("public/_routes.json", () => {
    it("routes /api/*, /mcp, and /mcp/ to Cloudflare Pages Functions", () => {
      const parsed = JSON.parse(routesContent) as {
        version: number;
        include: string[];
      };
      expect(parsed.version).toBe(1);
      expect(parsed.include).toContain("/api/*");
      expect(parsed.include).toContain("/mcp");
      expect(parsed.include).toContain("/mcp/");
    });
  });
});
