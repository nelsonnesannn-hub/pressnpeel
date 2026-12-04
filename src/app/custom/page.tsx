// /custom is merged into /order (Dec 2026) — custom upload and the
// fixed-price order form now live on one page. Keep the route as a
// redirect so old links and bookmarks still land on the order page.
import { redirect } from "next/navigation";

export default function CustomPage() {
  redirect("/order");
}
