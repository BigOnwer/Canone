import { auth } from "@/auth";
import { redirect } from "next/navigation";
import BillingClient from "./BillingClient";
import { FREE_TEST_MODE } from "@/app/lib/plans";

export default async function BillingPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (FREE_TEST_MODE) redirect("/dashboard");
  return <BillingClient />;
}
