"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { LATEST_SEMESTER } from "@/lib/semesters";

interface SemesterContextValue {
  currentSemester: string;
  setCurrentSemester: (semester: string) => void;
}

const SemesterContext = createContext<SemesterContextValue>({
  currentSemester: LATEST_SEMESTER,
  setCurrentSemester: () => {},
});

export function SemesterProvider({ children }: { children: ReactNode }) {
  const [currentSemester, setCurrentSemester] = useState<string>(LATEST_SEMESTER);
  return (
    <SemesterContext.Provider value={{ currentSemester, setCurrentSemester }}>
      {children}
    </SemesterContext.Provider>
  );
}

/** Devuelve el semestre que se está planificando: el último publicado. Se actualiza con datos NDJSON. */
export function useCurrentSemester(): string {
  return useContext(SemesterContext).currentSemester;
}

/** Permite a componentes con datos NDJSON actualizar el semestre global. */
export function useSetCurrentSemester(): (semester: string) => void {
  return useContext(SemesterContext).setCurrentSemester;
}
