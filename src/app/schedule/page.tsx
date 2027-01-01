import type { Metadata } from "next";

import ScheduleCreator from "@/components/courses/schedules/ScheduleCreator";
import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Horario",
  description:
    "Arma tu horario UC: busca ramos, compara secciones, evita topes y expórtalo a tu calendario.",
  alternates: {
    canonical: ROUTES.SCHEDULE,
  },
};

export default function SchedulePage() {
  return (
    <div>
      <ScheduleCreator />
    </div>
  );
}
