import { PublicSite } from "@/components/PublicSite";
import { getPublicSite } from "@/lib/public";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  if (!process.env.DATABASE_URL) {
    return <Setup message="Add DATABASE_URL, then redeploy so the menu can load." />;
  }
  try {
    await ensureSeed();
    const data = await getPublicSite();
    return <PublicSite data={data} />;
  } catch {
    return <Setup message="The database isn't ready yet. Check DATABASE_URL and that migrations ran during the build." />;
  }
}

function Setup({ message }: { message: string }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-6 text-center">
      <img src="/logo.png" alt="Captain G's" className="w-64" />
      <h1 className="mt-4 text-3xl font-bold text-navy">Captain G's needs a database</h1>
      <p className="mt-2 text-muted">{message}</p>
    </main>
  );
}
