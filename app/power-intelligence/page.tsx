"use client";

import dynamic from "next/dynamic";

// We import the entire Home.jsx exactly as it was in the original fusion-cascade repository.
// We use dynamic import with ssr: false to avoid server-side rehydration issues since it uses random faker data, etc.
const FusionHome = dynamic(() => import("@/components/fusion-ui/pages/Home.jsx"), {
  ssr: false,
});

export default function PowerIntelligenceRoute() {
  return <FusionHome />;
}
