import { change } from "../../../../../server/http";
export const maxDuration = 90;
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return change(req, (await params).id, "recheck");
}
