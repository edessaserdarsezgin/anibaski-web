import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import StudyoClient from "./StudyoClient";
import { isAiStudioEnabled } from "@/lib/aiStudio";

import { pageMetadata } from "@/lib/seo";

export function generateMetadata() {
  return pageMetadata("/studyo");
}

export default async function StudyoPage() {
  if (!(await isAiStudioEnabled())) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return <StudyoClient isLoggedIn={!!user} />;
}
