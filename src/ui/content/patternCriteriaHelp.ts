import { createElementByHtml } from "@/Dom/createElementByHtml";

export type PatternCriteriaHelpVariant = "basic" | "advanced";

/** 条件入力横の ? とフローティング例示パネル */
export function patternCriteriaHelpHtml(
  variant: PatternCriteriaHelpVariant = "advanced"
): string {
  const panelBody =
    variant === "basic" ? basicHelpPanelBody() : advancedHelpPanelBody();
  return /*html*/ `<span class="listil-pattern-help" data-dandd-ignore="on">
      <button type="button" name="listil-pattern-help"
        class="listil-pattern-help-toggle"
        aria-expanded="false"
        aria-label="Criteria help"
        title="Criteria help">?</button>
      <div class="listil-pattern-help-panel" hidden>
        ${panelBody}
      </div>
    </span>`;
}

function basicHelpPanelBody(): string {
  return /*html*/ `<div class="listil-pattern-help-panel-title">Search tips</div>
        <div>Type a word to search as plain text.</div>
        <div>Turn on <code>.*</code> for patterns like <code>apple|orange</code> (OR) or <code>foo.*bar</code> (wildcard).</div>
        <div>For other special search methods, see <code>?</code> in Details.</div>`;
}

function advancedHelpPanelBody(): string {
  return /*html*/ `<div class="listil-pattern-help-panel-title">Criteria syntax</div>
        <div>Default: plain text match. Turn on <code>.*</code> for regex.</div>
        <div><code>foo|bar</code> — regex example (needs <code>.*</code> on)</div>
        <div><code>*@span.distance text &lt;= 2.5km</code> — selector text</div>
        <div><code>*@[data-distance] &lt;= 2500m</code> — attribute</div>
        <div><code>*@[name="len"] value &lt;= 1.5km</code> — form value</div>
        <div><code>*@li attr(data-id) in (1, 2)</code> — attr + in</div>
        <div><code>*~Distance &lt;= 2.5km</code> — visible hint text</div>
        <div>Label pick on a <strong>table column</strong> can offer a multi-select value list + OK (1 → <code>*=</code>, many → <code>in</code>). Continuous thresholds still typed.</div>
        <div>Ops: <code>= *= != &lt; &lt;= &gt; &gt;= in (…)</code> <code>between (lo, hi)</code> (closed range; no thousands commas in list)</div>
        <div>Units: <code>km m mm kg g MB GB</code> (same dimension only)</div>
        <div>Dates/times: <code>*~公開日 &lt;= 2024-01-15</code> / <code>*~公開日 between (2024-01-01, 2024-06-01)</code> — also <code>YYYY/MM/DD</code>, <code>YYYY年M月D日</code>, <code>HH:mm</code>, <code>YYYY-MM-DD HH:mm</code> (same kind only; no relative / timezone)</div>`;
}

export function patternCriteriaHelpElement(
  variant: PatternCriteriaHelpVariant = "advanced"
): HTMLElement {
  return createElementByHtml(patternCriteriaHelpHtml(variant));
}

export type PatternCriteriaHelpBinding = {
  /** 開いていれば閉じ、document リスナーを外す */
  dispose: () => void;
};

/** ? でパネルをボタン下に fixed 表示。レイアウトは押し下げない */
export function bindPatternCriteriaHelp(
  root: ParentNode
): PatternCriteriaHelpBinding {
  const help = root.querySelector<HTMLElement>(".listil-pattern-help");
  if (!help) {
    return { dispose: () => {} };
  }
  const toggle = help.querySelector<HTMLButtonElement>(
    '[name="listil-pattern-help"]'
  )!;
  const panel = help.querySelector<HTMLElement>(".listil-pattern-help-panel")!;
  const anchor = document.createComment("listil-pattern-help-panel");

  let onDoc: ((e: PointerEvent) => void) | null = null;
  let onScroll: (() => void) | null = null;

  const placePanel = () => {
    const rect = toggle.getBoundingClientRect();
    const width = Math.min(340, Math.max(240, window.innerWidth - 24));
    let left = rect.left;
    if (left + width > window.innerWidth - 12) {
      left = Math.max(12, window.innerWidth - width - 12);
    }
    let top = rect.bottom + 4;
    panel.style.width = `${width}px`;
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
    requestAnimationFrame(() => {
      const ph = panel.getBoundingClientRect().height;
      if (top + ph > window.innerHeight - 8) {
        top = Math.max(8, rect.top - ph - 4);
        panel.style.top = `${top}px`;
      }
    });
  };

  const setOpen = (open: boolean) => {
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) {
      if (!anchor.isConnected) {
        help.insertBefore(anchor, panel);
      }
      document.body.appendChild(panel);
      panel.hidden = false;
      placePanel();
      if (!onDoc) {
        onDoc = (e: PointerEvent) => {
          const t = e.target;
          if (
            t instanceof Node &&
            (help.contains(t) || panel.contains(t))
          ) {
            return;
          }
          setOpen(false);
        };
        document.addEventListener("pointerdown", onDoc, true);
      }
      if (!onScroll) {
        onScroll = () => setOpen(false);
        window.addEventListener("scroll", onScroll, true);
        window.addEventListener("resize", onScroll);
      }
    } else {
      panel.hidden = true;
      if (anchor.parentNode) {
        anchor.parentNode.insertBefore(panel, anchor);
        anchor.remove();
      }
      if (onDoc) {
        document.removeEventListener("pointerdown", onDoc, true);
        onDoc = null;
      }
      if (onScroll) {
        window.removeEventListener("scroll", onScroll, true);
        window.removeEventListener("resize", onScroll);
        onScroll = null;
      }
    }
  };

  toggle.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    setOpen(panel.hidden);
  });

  return {
    dispose: () => setOpen(false),
  };
}
