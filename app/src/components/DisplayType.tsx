// Inset counters share a three-unit cut on a 48-unit cap height.
const letters = {
  A: "M0 48V5Q0 0 5 0H33Q38 0 38 5V48H21V34H17V48ZM17 12V24H21V12Z",
  U: "M0 0H17V36H21V0H38V43Q38 48 33 48H5Q0 48 0 43Z",
  T: "M0 0H38V14H28V48H10V14H0Z",
  O: "M0 5Q0 0 5 0H33Q38 0 38 5V43Q38 48 33 48H5Q0 48 0 43ZM17 12V36H21V12Z",
  M: "M0 48V0H22L26 12L30 0H52V48H37V16L31 39H21L15 16V48Z",
};

export function Wordmark() {
  return (
    <svg className="wordmark" viewBox="0 0 332 48" aria-hidden="true" fill="currentColor" fillRule="evenodd">
      <path d={letters.A} />
      <path d={letters.U} transform="translate(40)" />
      <path d={letters.T} transform="translate(80)" />
      <path d={letters.O} transform="translate(120)" />
      <path d={letters.M} transform="translate(160)" />
      <path d={letters.A} transform="translate(214)" />
      <path d={letters.T} transform="translate(254)" />
      <path d={letters.A} transform="translate(294)" />
    </svg>
  );
}

const digits: Record<string, string> = {
  "0": "M0 4Q0 0 4 0H28Q32 0 32 4V44Q32 48 28 48H4Q0 48 0 44ZM14 11V37H18V11Z",
  "1": "M0 0H17V48H0Z",
  "2": "M0 4Q0 0 4 0H28Q32 0 32 4V25Q32 29 28 29H14V33H32V48H0V23Q0 19 4 19H18V15H0Z",
  "3": "M0 0H28Q32 0 32 4V20Q32 24 27 24Q32 24 32 28V44Q32 48 28 48H0V34H17V30H2V18H17V14H0Z",
  "4": "M0 0H14V20H18V0H32V48H18V34H0Z",
  "5": "M0 0H32V14H14V18H28Q32 18 32 22V44Q32 48 28 48H4Q0 48 0 44V34H18V30H0Z",
  "6": "M0 4Q0 0 4 0H32V13H14V17H28Q32 17 32 21V44Q32 48 28 48H4Q0 48 0 44ZM14 28V37H18V28Z",
  "7": "M0 0H32V14L21 48H3L15 15H0Z",
  "8": "M0 4Q0 0 4 0H28Q32 0 32 4V20Q32 24 27 24Q32 24 32 28V44Q32 48 28 48H4Q0 48 0 44V28Q0 24 5 24Q0 24 0 20ZM14 9V18H18V9ZM14 30V39H18V30Z",
  "9": "M0 4Q0 0 4 0H28Q32 0 32 4V48H18V31H4Q0 31 0 27ZM14 11V20H18V11Z",
  ":": "M0 13H11V24H0ZM0 28H11V39H0Z",
};

export function DigitalTime({ time }: { time: string }) {
  return (
    <span className="digital" aria-hidden="true">
      {Array.from(time, (char, i) => (
        <svg key={i} viewBox={`0 0 ${char === ":" ? 11 : char === "1" ? 17 : 32} 48`} fill="currentColor">
          <path d={digits[char]} fillRule="evenodd" />
        </svg>
      ))}
    </span>
  );
}
