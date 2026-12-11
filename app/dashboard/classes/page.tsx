"use client";

import SectionHub from "@/app/components/SectionHub";
import ClassesSection from "@/app/components/sections/ClassesSection";
import SemestersSection from "@/app/components/sections/SemestersSection";
import EnrollmentsSection from "@/app/components/sections/EnrollmentsSection";

// Setting up the institute's classes: the classes themselves, their semesters, and who's in them
export default function ClassesPage() {
  return (
    <SectionHub
      tabs={[
        { key: "classes", label: "Classes", render: () => <ClassesSection /> },
        { key: "enrollments", label: "Enrollments", render: () => <EnrollmentsSection /> },
        { key: "semesters", label: "Semesters", render: () => <SemestersSection /> },
      ]}
    />
  );
}
