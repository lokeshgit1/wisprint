import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-start justify-center px-6 py-12">
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        The page you are looking for is not available.
      </p>
      <Link href="/" className="text-primary mt-4 text-sm font-medium underline">
        Go home
      </Link>
    </main>
  );
}
