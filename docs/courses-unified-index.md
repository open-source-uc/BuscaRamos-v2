# courses-unified-index.json

`courses-unified.json` pesa unos 7 MB y leerlo entero supera la CPU que el plan Free permite por solicitud. Por eso el Worker (`src/lib/coursesStaticData.ts`) lee solo los bytes del prefijo que necesita, por ejemplo `IIC`, y este índice le dice dónde están:

```json
{ "etag": "<md5 de courses-unified.json>", "prefixes": { "IIC": [offset, largo] } }
```

Cada vez que cambie `courses-unified.json` hay que generar y subir el índice de nuevo:

```bash
node scripts/index-courses-unified.mjs <courses-unified.json> out

for file in courses-unified.json courses-unified-index.json; do
  pnpm exec wrangler r2 object put "ousc-public/$file" --file "out/$file" \
    --content-type "application/json" --remote
done

# El etag publicado tiene que ser el del índice
curl -sI https://public.osuc.dev/courses-unified.json | grep -i etag
head -c 45 out/courses-unified-index.json
```

- Hay que subir los dos archivos de `out`, en ese orden. El script falla si encuentra campos que no se publican, como profesores, cupos o descripciones.
- Si el índice falta o no corresponde al archivo, el Worker lee `courses-unified.json` completo: la web sigue funcionando, pero vuelve a gastar demasiada CPU.
- Un prefijo que no está en un índice al día se trata como curso inexistente, sin descargar nada más.
- No hay que subir `courses-unified.json` en varias partes (multipart): su etag deja de ser el MD5 y el índice nunca coincide.
