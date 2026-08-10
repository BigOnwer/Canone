import Header from "@/app/components/architecture/Header";
import Hero from "@/app/components/architecture/Hero";
import LivingBlueprint from "@/app/components/architecture/LivingBlueprint";
import CollaborationMatrix from "@/app/components/architecture/CollaborationMatrix";
import SpecificationConsole from "@/app/components/architecture/SpecificationConsole";
import BlueprintFooter from "@/app/components/architecture/BlueprintFooter";
import StructuralScroll from "@/app/components/architecture/StructuralScroll";

export default function RootPage() {
  return (
    <div className="bp-root min-h-screen overflow-x-hidden">
      <Header />
      <main>
        <Hero />
        <LivingBlueprint />
        <CollaborationMatrix />
        <SpecificationConsole />
      </main>
      <BlueprintFooter />
      <StructuralScroll />
    </div>
  );
}
