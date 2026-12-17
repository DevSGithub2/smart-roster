// [FRONTEND · client component (runs in the browser)]
// What: Wraps the app so light / dark mode works (next-themes).
// Why:  Dark mode is part of the design brief (CLAUDE.md §12); the theme is chosen in the browser.

"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

// next-themes settings: store the theme as a `dark` class on <html> (Tailwind's dark: styles key
// off it), follow the computer's setting by default, and skip colour animations while switching.
export function ThemeProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
