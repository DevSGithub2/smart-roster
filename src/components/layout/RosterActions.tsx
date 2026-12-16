import { CheckCircle2, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const ACTIONS = [
  { label: "Generate", icon: Sparkles, variant: "default" },
  { label: "Validate", icon: CheckCircle2, variant: "outline" },
  { label: "Publish", icon: Send, variant: "outline" },
] as const;

/** Placeholders for the roster workflow; wired to server actions in Step 7. */
export function RosterActions(): React.ReactElement {
  return (
    <div className="flex items-center gap-2">
      {ACTIONS.map(({ label, icon: Icon, variant }) => (
        <Tooltip key={label}>
          <TooltipTrigger asChild>
            {/* span keeps the tooltip working on a disabled button */}
            <span tabIndex={0}>
              <Button variant={variant} size="sm" disabled>
                <Icon />
                <span className="hidden sm:inline">{label}</span>
              </Button>
            </span>
          </TooltipTrigger>
          <TooltipContent>
            {label} becomes available once the scheduling engine is connected
          </TooltipContent>
        </Tooltip>
      ))}
    </div>
  );
}
