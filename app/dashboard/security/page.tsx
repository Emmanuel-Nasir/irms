"use client";

import SectionHub from "@/app/components/SectionHub";
import SecuritySection from "@/app/components/sections/SecuritySection";
import ActivitySection from "@/app/components/sections/ActivitySection";

// Super admin: keeping accounts safe, and the record of who did what
export default function SecurityPage() {
  return (
    <SectionHub
      tabs={[
        { key: "security", label: "Security", roles: [], render: () => <SecuritySection /> },
        { key: "activity", label: "Activity log", roles: [], render: () => <ActivitySection /> },
      ]}
    />
  );
}
