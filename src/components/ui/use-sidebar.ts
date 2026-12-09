"use client";
import { useCallback, useEffect, useState } from "react";

/**
 * Desktop sidebar collapsed/expanded, toggled from the logo.
 * Drives html[data-sidebar] so the sidebar width (--sidebar-w) and the page offset move together.
 * Kept in memory only (no browser storage): it holds across navigation, resets on reload.
 */
export function useSidebar() {
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    const html = document.documentElement;
    if (collapsed) html.dataset.sidebar = "collapsed";
    else delete html.dataset.sidebar;
  }, [collapsed]);
  useEffect(() => () => void delete document.documentElement.dataset.sidebar, []);
  const toggle = useCallback(() => setCollapsed((c) => !c), []);
  return { collapsed, toggle };
}
