// The scrolling LED signboard at the top of the page, like the ones over electronics
// shops on Hall Road and in Hafeez Centre. Dot-matrix amber text on display glass.
import { Logo } from "./logo";
import { segmentMarkup } from "./segment";

const ours = segmentMarkup("55P7L", "55P6L", [3]).svg;
const theirs = segmentMarkup("55P6L", "55P7L", [3]).svg;

function Row() {
  return (
    <div className="tick-row">
      <span className="tick-brand">
        <Logo className="tick-logo" />
        <span className="led">MatchKaro</span>
      </span>
      <Dot />
      <span className="led">Check the digit before you match the price</span>
      <Dot />
      <span className="tick-code">
        <span dangerouslySetInnerHTML={{ __html: ours }} />
        <svg className="tick-neq" viewBox="0 0 30 30">
          <path d="M5 11h20M5 19h20M20 4 10 26" />
        </svg>
        <span dangerouslySetInnerHTML={{ __html: theirs }} />
      </span>
      <Dot />
      <span className="led">Every price backed by a source</span>
      <Dot />
      <span className="led">Live listings read with Olostep</span>
      <Dot />
      <span className="led">Made in Lahore by Pipore Ninjas</span>
      <Dot />
    </div>
  );
}

const Dot = () => <span className="tick-dot" />;

export function Ticker() {
  return (
    <div className="ticker">
      <p className="sr-only">MatchKaro. Check the digit before you match the price.</p>
      {/* Two identical rows make a seamless loop; the copy is hidden from assistive tech. */}
      <div className="tick-track" aria-hidden="true">
        <Row />
        <Row />
      </div>
    </div>
  );
}
