import type { Metadata } from "next";
import { PlanWorkspace } from "@/components/plan/PlanWorkspace";
import { DesktopOnlyNotice } from "@/components/plan/DesktopOnlyNotice";

export const metadata: Metadata = {
  title: "Finali Plan -- Turn media plans into visual cards & InDesign templates",
  description:
    "Drop any Excel media plan to strip prices locally, view scale-accurate format cards, share one clean link with your team, and download blank InDesign (.idml) templates.",
};

export default function PlanPage() {
  return (
    <>
      {/* Desktop-first tool (AGENTS.md §2.6): below md the editor is replaced
          by a calm notice, while shared /p/[id] links stay readable. */}
      <div className="hidden md:block w-full">
        <PlanWorkspace />
      </div>
      <DesktopOnlyNotice />
    </>
  );
}
