"use client";
import dynamic from "next/dynamic";

// Split out so the snow code is only downloaded while Christmas mode is on
const Snowfall = dynamic(() => import("./snowfall").then((m) => m.Snowfall), { ssr: false });

export function LazySnowfall() {
  return <Snowfall />;
}
