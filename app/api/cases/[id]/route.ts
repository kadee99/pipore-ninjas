import { lookup } from "../../../../server/http";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return lookup(req, (await params).id);
}
