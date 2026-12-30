import { useEffect } from "react";

/** Names the browser tab and history entry after the page being shown. */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} | SPK R5 Parking Log`;
  }, [title]);
}
