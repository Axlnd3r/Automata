import { Emblem } from "@/components/artifact/Emblem";
import { LocalTime } from "@/components/LocalTime";
import { PrivacyDetails } from "@/components/PrivacyDetails";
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
          <PrivacyDetails />
        </div>
        <div className="home-network telemetry">Chain 97&nbsp; / &nbsp;Zama FHE</div>
        <RoleLinks home />
      </div>
    </main>
  );
}
