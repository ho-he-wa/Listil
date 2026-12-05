import type { MarkInterface } from "./MarkInterface";

export type MarkerFactory = (
  rootElement: HTMLElement,
  options?: { crossNode?: boolean }
) => MarkInterface;
