import { redirect } from "next/navigation";

export default function AppBillingRedirect() {
  redirect("/wallet");
}
