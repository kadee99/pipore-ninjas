import { replayList } from "../../../server/replays";
export function GET() {
  return Response.json(replayList());
}
