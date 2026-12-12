import { lookup } from "../../../../server/http";
export function GET(req: Request) {
  return lookup(req);
}
