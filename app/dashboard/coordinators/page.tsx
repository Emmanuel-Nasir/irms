import { redirect } from "next/navigation";

// This page now lives at /dashboard/people (as a tab). Old links and bookmarks still work.
export default async function MovedPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  redirect(`/dashboard/people?tab=coordinators${params.add === "1" ? "&add=1" : ""}`);
}
