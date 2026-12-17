import { route } from "@/lib/http";
import { createBackup } from "@/lib/backup";

export const GET = route(async () => {
  const buf = await createBackup();
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="icerik-uretim-yedek-${stamp}.zip"`,
    },
  });
});
