import { ViewTransition } from "react";

/** Templates remount on navigation, so the page content fades/rises in (see .page in globals.css). */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="page" exit="page" default="none">
      {children}
    </ViewTransition>
  );
}
