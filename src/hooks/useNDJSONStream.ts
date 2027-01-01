import { useEffect, useState } from "react";

export function useNDJSONStream<T = unknown>(url: string) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let abort = false;

    async function fetchRows() {
      setLoading(true);
      setError(null);
      setData([]);

      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        // Se guarda todo de una vez: actualizar el estado por cada línea copiaba
        // el arreglo completo miles de veces y congelaba los celulares.
        const rows: T[] = [];
        for (const line of (await res.text()).split("\n")) {
          if (!line.trim()) continue;
          try {
            rows.push(JSON.parse(line) as T);
          } catch {
            console.warn("Línea inválida NDJSON:", line);
          }
        }

        if (!abort) setData(rows);
      } catch (err) {
        if (!abort) setError(err as Error);
      } finally {
        if (!abort) setLoading(false);
      }
    }

    fetchRows();

    return () => {
      abort = true;
    };
  }, [url]);

  return { data, loading, error };
}
