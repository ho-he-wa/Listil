import type { MarkInterface } from "./MarkInterface";

export type MarkerFactory = (
  rootElement: HTMLElement,
  options?: { crossNode?: boolean; proven?: boolean }
) => MarkInterface;
