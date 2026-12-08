import type { Metadata } from "next";
import TokeLandingClient from "@/components/TokeLandingClient";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

export default function TokeHomePage() {
  return <TokeLandingClient />;
}
