import { notFound } from "next/navigation";

/** Any unknown address under /en or /es shows the not-found page in that language. */
export default function UnknownPage() {
  notFound();
}
