import { describe, expect, it } from "vitest";
import {
  USE_REGEX_ARIA_LABEL,
  USE_REGEX_TITLE,
  USE_REGEX_TITLE_SPECIAL,
} from "./useRegexButtonCopy";

describe("useRegexButtonCopy", () => {
  it("title と aria の定数がある", () => {
    expect(USE_REGEX_TITLE).toBe(
      "Use regular expression (e.g. foo|bar, a.*b)",
    );
    expect(USE_REGEX_ARIA_LABEL).toBe("Use regular expression");
    expect(USE_REGEX_TITLE_SPECIAL.length).toBeGreaterThan(0);
  });
});
