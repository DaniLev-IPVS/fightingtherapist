import { Suspense } from "react";
import { Analytics } from "@/components/analytics";
import { AttributionCapture } from "@/components/attribution-capture";

/** The interactive landing page brings its own header and has no footer, so the question is the only thing on screen. */
export default function InteractiveLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <main id="main">{children}</main>
      <Suspense fallback={null}>
        <Analytics />
      </Suspense>
      <AttributionCapture />
    </>
  );
}
