import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSharedPlan, getSharedPlanWithHistory } from "@/lib/plan/planStore";
import { PlanWorkspace } from "@/components/plan/PlanWorkspace";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const plan = await getSharedPlan(id);

  if (!plan) {
    return {
      title: "Plan not found",
    };
  }

  const title = `${plan.clientName} -- ${plan.campaignName}`;
  const description = `${plan.formats.length} media formats with dimensions, safe zones & blank InDesign templates · Finali Plan`;

  return {
    title,
    description,
    openGraph: {
      title: `${title} | Finali Plan`,
      description,
      type: "website",
    },
  };
}

export default async function SharedPlanPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const stored = await getSharedPlanWithHistory(id);

  if (!stored) {
    notFound();
  }

  return (
    <PlanWorkspace initialPlan={stored.plan} sharedPlanId={id} initialEdits={stored.edits} />
  );
}
