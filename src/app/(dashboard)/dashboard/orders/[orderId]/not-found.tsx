import Link from "next/link";

export default function OrderNotFound() {
  return (
    <div className="border-border bg-card max-w-lg rounded-xl border p-6 shadow-sm">
      <h1 className="text-xl font-bold">Order not available</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        This order is not available. It may belong to another store or the link may be wrong.
      </p>
      <Link
        href="/dashboard/orders"
        className="text-primary mt-4 inline-block text-sm font-medium underline"
      >
        Back to orders
      </Link>
    </div>
  );
}
