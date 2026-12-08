// Temporary: the three home page options for Spencer to pick from. Removed once one is chosen.
import { Home } from "@/components/home/Home";

export function generateStaticParams() {
  return [{ v: "a" }, { v: "b" }, { v: "c" }];
}

export default async function Option({ params }: PageProps<"/home-options/[v]">) {
  const { v } = await params;
  const variant = (["a", "b", "c"].includes(v) ? v : "a") as "a" | "b" | "c";
  return <Home variant={variant} />;
}
