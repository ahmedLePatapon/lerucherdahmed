import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { ConstructionFooter, ConstructionHeader } from "@/components/layout/ConstructionChrome";
import { isUnderConstruction } from "@/lib/construction";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Site en construction : ni menu ni liens vers les pages fermées.
  const underConstruction = isUnderConstruction();
  return (
    <>
      {underConstruction ? <ConstructionHeader /> : <Header />}
      <main className="min-h-screen">{children}</main>
      {underConstruction ? <ConstructionFooter /> : <Footer />}
    </>
  );
}
