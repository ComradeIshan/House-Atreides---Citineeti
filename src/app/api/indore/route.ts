import { readFile } from "node:fs/promises";
import { ingest } from "@/lib/indore/geo";
export const dynamic = "force-static";
export async function GET() {
  const raw = await readFile(
    process.cwd() + "/data/indore/raw/indore.geojson",
    "utf8",
  );
  return Response.json(ingest(JSON.parse(raw)));
}
