import { Suspense } from "react";

import { HomeView } from "@/features/home/components/HomeView";
import { TriviaGrid, TriviaGridSkeleton } from "@/features/home/components/TriviaGrid";

export default function Home() {
  return (
    <HomeView
      trivias={
        <Suspense fallback={<TriviaGridSkeleton />}>
          <TriviaGrid />
        </Suspense>
      }
    />
  );
}
