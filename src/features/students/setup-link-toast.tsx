"use client";

import { toast } from "sonner";

/** Shown only to the admin when the setup email could not be delivered (development fallback). */
export function showSetupLinkToast(warning: string, link: string) {
  toast.warning(warning, {
    description: link,
    duration: Infinity,
    action: {
      label: "Copy link",
      onClick: () => {
        navigator.clipboard.writeText(link).then(
          () => toast.success("Setup link copied."),
          () => toast.error("Copy failed — select the link text instead."),
        );
      },
    },
  });
}
