const TYPING_TAGS = ["INPUT", "TEXTAREA", "SELECT"];

export function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || TYPING_TAGS.includes(target.tagName))
  );
}
