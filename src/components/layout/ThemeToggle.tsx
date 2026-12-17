// [FRONTEND · client component (runs in the browser)]
// What: The sun / moon button that switches light and dark mode.
// Why:  User preference; a click, so it runs in the browser.

"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

export function ThemeToggle(): React.ReactElement {
  // resolvedTheme is the theme actually showing ("light" or "dark"), even when the setting is
  // "follow the system".
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Toggle dark mode"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      {/* Both icons render; CSS picks one, so server and client HTML match (no hydration flash). */}
      <Sun className="dark:hidden" />
      <Moon className="hidden dark:block" />
    </Button>
  );
}
