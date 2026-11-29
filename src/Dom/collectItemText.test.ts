/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from "vitest";
import { collectItemText } from "./collectItemText";

describe("collectItemText", () => {
  it("includeHidden=true は textContent と同じ", () => {
    const item = document.createElement("li");
    item.innerHTML = `<span>visible</span><span style="display:none">hidden</span>`;
    document.body.appendChild(item);
    expect(collectItemText(item, true)).toBe(item.textContent);
    item.remove();
  });

  it("includeHidden=false は display:none 配下を除く", () => {
    const item = document.createElement("li");
    item.innerHTML = `<span>visible</span><span style="display:none">secret</span>`;
    document.body.appendChild(item);
    expect(collectItemText(item, false)).toBe("visible");
    expect(collectItemText(item, false)).not.toContain("secret");
    item.remove();
  });

  it("includeHidden=false は hidden 属性配下を除く", () => {
    const item = document.createElement("li");
    item.innerHTML = `<span>ok</span><span hidden>nope</span>`;
    document.body.appendChild(item);
    expect(collectItemText(item, false)).toBe("ok");
    item.remove();
  });
});
