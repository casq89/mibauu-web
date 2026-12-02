import { handleAuthed } from '@/server/http/handler';
import { ok } from '@/server/http/responses';
import { petsService } from '@/server/modules/pets/pets.service';

/** Dashboard (read-only): every pet, newest first. */
export const GET = handleAuthed(async () => ok(await petsService.list()));
