import type { Metadata } from "next";
import { Suspense } from "react";
import CoursesTable from "@/components/CoursesTable";
import DataTableSkeleton from "@/components/table/DataTableSkeleton";
import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Catálogo de cursos",
  description: "Busca entre todos los cursos UC y revisa las reseñas y opiniones de estudiantes.",
  alternates: {
    canonical: ROUTES.CATALOG,
  },
};

export default function CatalogPage() {
  return (
    <div className="flex justify-center items-center p-4 flex-col w-full max-w-full overflow-hidden">
      <div className="w-full max-w-7xl">
        <Suspense fallback={<DataTableSkeleton />}>
          <CoursesTable />
        </Suspense>
      </div>
    </div>
  );
}
