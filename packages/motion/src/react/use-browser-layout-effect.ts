import { useEffect, useLayoutEffect } from "react";

/**
 * `useLayoutEffect` that stays quiet on the server, where React 18 warns
 * that layout effects do nothing.
 */
export const useBrowserLayoutEffect = typeof document === "undefined" ? useEffect : useLayoutEffect;
