// [FRONTEND · server component]
// What: Page title, description and action buttons, with the same spacing on every page.
// Why:  Consistent look across all pages without repeating layout code.

type PageShellProps = {
  title: string;
  description?: string;
  /** Buttons shown on the right of the title row. */
  actions?: React.ReactNode;
  children: React.ReactNode;
};

// A centred column (at most 7xl wide) with the title row on top and the page content below.
/** Consistent title + spacing for every dashboard page. */
export function PageShell({
  title,
  description,
  actions,
  children,
}: PageShellProps): React.ReactElement {
  return (
    // Full width with the header's side padding (px-4, lg:px-6), so the page's left and right
    // edges line up with the month picker and the buttons above, and the roster grid gets room.
    <div className="flex w-full flex-col gap-6 px-4 py-5 lg:px-6 lg:py-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {description && <p className="text-muted-foreground mt-1 text-sm">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}
