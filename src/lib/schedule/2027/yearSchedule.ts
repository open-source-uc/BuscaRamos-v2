// Fuente: Calendario de Actividades Académicas y Estudiantiles 2027 (Registros Académicos UC, 04-12-2026)
export const yearSchedule2027 = {
  // TAV: el calendario no publica el fin de clases; la fecha es la que entrega Banner
  "2026-3": {
    semesterStart: "2027-01-04",
    semesterEnd: "2027-01-29",
    excludedDates: [],
  },
  "2027-1": {
    semesterStart: "2027-03-03",
    semesterEnd: "2027-06-25",
    excludedDates: [
      // Semana Santa
      {
        date: "2027-03-25",
        name: "Jueves Santo - Suspensión de actividades académicas",
        type: "holiday",
      },
      { date: "2027-03-26", name: "Viernes Santo", type: "holiday" },
      { date: "2027-03-27", name: "Sábado Santo", type: "holiday" },

      // Feriados
      { date: "2027-05-01", name: "Día del Trabajo", type: "holiday" },
      { date: "2027-06-21", name: "Día Nacional de los Pueblos Indígenas", type: "holiday" },

      // Receso de docencia mayo (incluye el feriado del 21)
      { date: "2027-05-17", name: "Receso de docencia - Lunes", type: "custom" },
      { date: "2027-05-18", name: "Receso de docencia - Martes", type: "custom" },
      { date: "2027-05-19", name: "Receso de docencia - Miércoles", type: "custom" },
      { date: "2027-05-20", name: "Receso de docencia - Jueves", type: "custom" },
      { date: "2027-05-21", name: "Día de las Glorias Navales", type: "holiday" },
      { date: "2027-05-22", name: "Receso de docencia - Sábado", type: "custom" },

      // Se suspenden las actividades desde las 13:30
      { date: "2027-06-04", name: "Día de la Universidad", type: "custom", from: "13:30" },
    ],
  },
  "2027-2": {
    semesterStart: "2027-08-04",
    semesterEnd: "2027-11-26",
    excludedDates: [
      // Receso de docencia septiembre (incluye los feriados del 17 y 18)
      { date: "2027-09-13", name: "Receso de docencia - Lunes", type: "custom" },
      { date: "2027-09-14", name: "Receso de docencia - Martes", type: "custom" },
      { date: "2027-09-15", name: "Receso de docencia - Miércoles", type: "custom" },
      { date: "2027-09-16", name: "Receso de docencia - Jueves", type: "custom" },
      { date: "2027-09-17", name: "Feriado legal (Ley 20.983)", type: "holiday" },
      { date: "2027-09-18", name: "Independencia Nacional", type: "holiday" },

      // Feriados
      { date: "2027-10-11", name: "Día del Encuentro de Dos Mundos", type: "holiday" },
      { date: "2027-11-01", name: "Día de Todos los Santos", type: "holiday" },

      // Se suspenden las actividades desde las 13:30
      { date: "2027-10-01", name: "Día de la Trayectoria Laboral", type: "custom", from: "13:30" },
    ],
  },
};
