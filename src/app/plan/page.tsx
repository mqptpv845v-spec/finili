import type { Metadata } from "next";
import { PlanWorkspace } from "@/components/plan/PlanWorkspace";

export const metadata: Metadata = {
  title: "Finali Plan — Turn media plans into visual cards & InDesign templates",
  description:
    "Drop any Excel media plan to strip prices locally, view scale-accurate format cards, share one clean link with your team, and download blank InDesign (.idml) templates.",
};

export default function PlanPage() {
  return <PlanWorkspace />;
}
