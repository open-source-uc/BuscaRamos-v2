/**
 * Búsqueda de combinaciones de secciones sin topes de horario.
 *
 * Usa backtracking y descarta cada rama apenas aparece un tope, con un límite
 * de nodos visitados para acotar el uso de CPU.
 */

export interface SectionOption {
  sigle: string;
  /** Secciones con exactamente los mismos módulos: son intercambiables */
  sectionIds: string[];
  /** Códigos de módulo, ej. ["l1", "w1"] */
  blocks: string[];
}

export interface ScheduleSearchResult {
  combinations: SectionOption[][];
  /** true si se alcanzó maxNodes sin terminar de explorar */
  truncated: boolean;
}

/** Junta las secciones que ocupan los mismos módulos en una sola opción. */
export function groupSectionsByBlocks(
  sigle: string,
  sections: { id: string; blocks: string[] }[]
): SectionOption[] {
  const groups = new Map<string, SectionOption>();

  for (const { id, blocks } of sections) {
    const sorted = [...new Set(blocks)].sort();
    const key = sorted.join(",");
    const group = groups.get(key);
    if (group) group.sectionIds.push(id);
    else groups.set(key, { sigle, sectionIds: [id], blocks: sorted });
  }

  return [...groups.values()];
}

export function findScheduleCombinations(
  courses: SectionOption[][],
  { limit = 10, maxNodes = 50_000 }: { limit?: number; maxNodes?: number } = {}
): ScheduleSearchResult {
  // Partir por los cursos con menos opciones poda antes
  const ordered = [...courses].sort((a, b) => a.length - b.length);
  const combinations: SectionOption[][] = [];
  const used = new Set<string>();
  const current: SectionOption[] = [];
  let nodes = 0;
  let truncated = false;

  function visit(index: number) {
    if (index === ordered.length) {
      combinations.push([...current]);
      return;
    }

    for (const option of ordered[index]) {
      if (combinations.length >= limit || truncated) return;
      if (++nodes > maxNodes) {
        truncated = true;
        return;
      }
      if (option.blocks.some((block) => used.has(block))) continue;

      option.blocks.forEach((block) => used.add(block));
      current.push(option);
      visit(index + 1);
      current.pop();
      option.blocks.forEach((block) => used.delete(block));
    }
  }

  if (ordered.length > 0) visit(0);
  return { combinations, truncated };
}

/** Pares de cursos que topan en todas sus combinaciones de secciones. */
export function findIncompatiblePairs(courses: SectionOption[][]): [string, string][] {
  const pairs: [string, string][] = [];

  for (let i = 0; i < courses.length; i++) {
    for (let j = i + 1; j < courses.length; j++) {
      const compatible = courses[i].some((a) =>
        courses[j].some((b) => !a.blocks.some((block) => b.blocks.includes(block)))
      );
      if (!compatible && courses[i].length > 0 && courses[j].length > 0) {
        pairs.push([courses[i][0].sigle, courses[j][0].sigle]);
      }
    }
  }

  return pairs;
}
