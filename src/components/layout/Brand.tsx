// [FRONTEND · server component]
// What: The app's logo and name at the top of the sidebar.
// Why:  Small reusable piece of the layout.

import { CalendarCheck2 } from "lucide-react";
import Link from "next/link";
import { APP_NAME } from "@/lib/config";

// Logo and app name, linking back to the Overview.
export function Brand(): React.ReactElement {
  return (
    <Link href="/" className="flex items-center gap-2 px-3 font-semibold tracking-tight">
      <span className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-lg">
        <CalendarCheck2 className="size-4" aria-hidden />
      </span>
      {APP_NAME}
    </Link>
  );
}
