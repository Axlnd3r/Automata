"use client";

import { useEffect, useState } from "react";
import { DigitalTime } from "./DisplayType";

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export function LocalTime() {
  const [now, setNow] = useState<Date>();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function update() {
      const date = new Date();
      setNow(date);
      timer = setTimeout(update, 60010 - date.getSeconds() * 1000 - date.getMilliseconds());
    }
    update();
    return () => clearTimeout(timer);
  }, []);
  if (!now) return <div className="clock" aria-hidden="true" />;
  const hour = now.getHours();
  const offset = -now.getTimezoneOffset();
  const zone = `UTC${offset >= 0 ? "+" : "-"}${Math.floor(Math.abs(offset) / 60)}:${pad(Math.abs(offset) % 60)}`;
  const time = `${pad(hour % 12 || 12)}:${pad(now.getMinutes())}`;
  return (
    <div className="clock">
      <div className="telemetry">Local time ({zone})</div>
      <time dateTime={`${pad(hour)}:${pad(now.getMinutes())}`} aria-label={`${time} ${hour < 12 ? "AM" : "PM"}`}>
        <DigitalTime time={time} />
        <span className="meridiem" aria-hidden="true">
          <span data-active={hour < 12}>AM</span>
          <span data-active={hour >= 12}>PM</span>
        </span>
      </time>
    </div>
  );
}
