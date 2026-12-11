"use client";

import SectionHub from "@/app/components/SectionHub";
import ReportsSection from "@/app/components/sections/ReportsSection";
import ExportSection from "@/app/components/sections/ExportSection";

// Charts and numbers, plus spreadsheets to download
export default function ReportsPage() {
  return (
    <SectionHub
      tabs={[
        { key: "overview", label: "Charts", render: () => <ReportsSection /> },
        { key: "downloads", label: "Downloads", render: () => <ExportSection /> },
      ]}
    />
  );
}
