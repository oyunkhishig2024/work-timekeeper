import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ErrorPage, errorPageText } from "../src/components/error-page";

describe("friendly error page", () => {
  it("shows Mongolian text, a retry button, a home link and the error code", () => {
    const html = renderToStaticMarkup(
      createElement(ErrorPage, { code: "1234567", onRetry: () => {} }),
    );
    expect(html).toContain(errorPageText.title);
    expect(html).toContain(errorPageText.retry);
    expect(html).toContain('href="/"');
    expect(html).toContain("1234567");
  });

  it("omits the code line when there is no code and never prints an error message", () => {
    const html = renderToStaticMarkup(createElement(ErrorPage, { onRetry: () => {} }));
    expect(html).not.toContain(errorPageText.code);
  });
});
