import Link from "next/link";
import { Emblem } from "@/components/artifact/Emblem";
import { LocalTime } from "@/components/LocalTime";
import { RoleLinks } from "@/components/RoleLinks";
import "./home.css";

export default function Home() {
  return (
    <main className="landing">
      <Emblem />
      <div className="home-bottom">
        <div className="intro">
          <LocalTime />
          <h1>
            Private commissions
            <br />
            for verified signups.
          </h1>
          <p>Amounts are encrypted. Addresses and timing are public.</p>
          <Link className="link inline-block" href="/vision">
            Why Automata?
          </Link>
        </div>
        <div className="home-guide">
          <Link href="/demo/practice" className="link">
            How it works
          </Link>
          <span className="home-network telemetry">Chain 97&nbsp; / &nbsp;Zama FHE</span>
        </div>
        <RoleLinks home />
      </div>
    </main>
  );
}
