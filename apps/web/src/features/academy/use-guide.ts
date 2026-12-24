import { useEffect } from "react";

const GUIDED_ATTRIBUTE = "data-guided";

function isOnScreen(element: Element): boolean {
  return element.getClientRects().length > 0 && !element.closest("[inert]");
}

function findGuided(guides: readonly string[]): Element[] {
  for (const guide of guides) {
    const elements = [...document.querySelectorAll(`[data-guide="${CSS.escape(guide)}"]`)].filter(isOnScreen);
    if (elements.length > 0) return elements;
  }
  return [];
}

/** Highlights the first of these controls that is on screen, and follows along as the interface changes. */
export function useGuide(guides: readonly string[]): void {
  useEffect(() => {
    let guided: Element[] = [];
    let frame = 0;

    function update() {
      const next = findGuided(guides);
      guided
        .filter((element) => !next.includes(element))
        .forEach((el) => el.removeAttribute(GUIDED_ATTRIBUTE));
      for (const element of next) {
        if (guided.includes(element)) continue;
        element.setAttribute(GUIDED_ATTRIBUTE, "");
        if (!element.closest(".react-flow")) element.scrollIntoView({ block: "nearest" });
      }
      guided = next;
    }

    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    });
    update();
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-guide", "inert"],
    });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      guided.forEach((element) => element.removeAttribute(GUIDED_ATTRIBUTE));
    };
  }, [guides]);
}
