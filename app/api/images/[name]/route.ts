import { handle } from '@/server/http/handler';
import { fail } from '@/server/http/responses';
import { getImageStorage } from '@/server/storage';
import { mimeTypeForExtension } from '@/server/storage/image-file';

type Params = { name: string };

// Serves images stored by the local storage driver.
export const GET = handle<Params>(async (_req, { params }) => {
  const { name } = await params;
  const file = await getImageStorage().read(name);
  if (!file) return fail('Image not found', 404);

  const extension = name.split('.').pop() ?? '';
  return new Response(new Uint8Array(file), {
    headers: {
      'Content-Type': mimeTypeForExtension(extension) ?? 'application/octet-stream',
      // File names are random UUIDs and never reused, so they can be cached forever.
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
});
