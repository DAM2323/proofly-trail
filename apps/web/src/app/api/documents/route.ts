import { MAX_DOCUMENT_BYTES, SUPPORTED_MIME_TYPES } from "@proofly/extract";
import { getRepo } from "@/server/context";
import { assertSameOrigin, errorResponse } from "@/server/http";
import { ingestDocument, isDocKind, requireUser, UserError } from "@/server/services";
import { currentUserId } from "@/server/session";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await requireUser(await getRepo(), await currentUserId());
    const form = await req.formData();
    const file = form.get("file");
    const kind = form.get("kind");
    if (!(file instanceof File) || file.size === 0) throw new UserError("Choose a file to upload.");
    if (!isDocKind(kind)) throw new UserError("Choose what kind of document this is.");
    if (!(SUPPORTED_MIME_TYPES as readonly string[]).includes(file.type)) throw new UserError("Upload a PDF, PNG, JPEG or WebP file.");
    if (file.size > MAX_DOCUMENT_BYTES) throw new UserError("The file is larger than 8 MB.");
    return Response.json(await ingestDocument(user, file, kind));
  } catch (err) {
    return errorResponse(err, req);
  }
}
