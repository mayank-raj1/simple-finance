import type { Metadata } from "next";
import { OnboardingSurvey } from "@/components/onboarding/OnboardingSurvey";

export const metadata: Metadata = {
  title: "Onboarding | Simple Finance",
  description: "Build your financial profile and generate a personalized plan.",
};

export default function OnboardingPage() {
  return <OnboardingSurvey />;
}
