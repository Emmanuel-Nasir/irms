"use client";

import SectionHub from "@/app/components/SectionHub";
import StudentsSection from "@/app/components/sections/StudentsSection";
import TeachersSection from "@/app/components/sections/TeachersSection";
import CoordinatorsSection from "@/app/components/sections/CoordinatorsSection";
import AdminsSection from "@/app/components/sections/AdminsSection";
import UsersSection from "@/app/components/sections/UsersSection";

// Everyone in IRMS, in one place
export default function PeoplePage() {
  return (
    <SectionHub
      tabs={[
        { key: "students", label: "Students", roles: ["AREA_ADMIN", "STAKE_ADMIN", "COORDINATOR"], render: () => <StudentsSection /> },
        { key: "teachers", label: "Teachers", roles: ["AREA_ADMIN", "STAKE_ADMIN", "COORDINATOR"], render: () => <TeachersSection /> },
        { key: "coordinators", label: "Coordinators", roles: ["AREA_ADMIN", "STAKE_ADMIN"], render: () => <CoordinatorsSection /> },
        { key: "admins", label: "Stake Admins", roles: ["AREA_ADMIN"], render: () => <AdminsSection /> },
        { key: "accounts", label: "All accounts", roles: [], render: () => <UsersSection /> },
      ]}
    />
  );
}
