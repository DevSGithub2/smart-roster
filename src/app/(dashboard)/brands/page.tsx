import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";

export const metadata: Metadata = { title: "Brands" };

export default function Page(): React.ReactElement {
  return <PlaceholderPage href="/brands" />;
}
