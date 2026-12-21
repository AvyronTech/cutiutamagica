/** Schemă desenată în cod; cifrele vin din fișa modelului, nu din desen. */
export function SizeDiagram({
  width,
  depth,
  height,
  labels,
  alt,
}: {
  width: string;
  depth: string;
  height: string;
  labels: { width: string; depth: string; height: string };
  alt: string;
}) {
  return (
    <svg className="journal-size" viewBox="20 56 480 262" role="img" aria-label={alt}>
      <g className="journal-size__box">
        <path d="M150 120 L330 120 L330 240 L150 240 Z" />
        <path d="M150 120 L210 78 L390 78 L330 120 Z" />
        <path d="M330 120 L390 78 L390 198 L330 240 Z" />
        <path className="journal-size__crank" d="M362 152 h34 v20 h18" />
      </g>
      <g className="journal-size__rule">
        <path d="M150 268 H330 M150 260 V276 M330 260 V276" />
        <path d="M346 256 L406 214 M341 250 L351 262 M401 208 L411 220" />
        <path d="M118 120 V240 M110 120 H126 M110 240 H126" />
      </g>
      <g className="journal-size__text">
        <text x="240" y="298" textAnchor="middle">
          <tspan className="journal-size__value">{width}</tspan>
          <tspan dx="8">{labels.width}</tspan>
        </text>
        <text x="414" y="256">
          <tspan className="journal-size__value">{depth}</tspan>
          <tspan x="418" dy="22">
            {labels.depth}
          </tspan>
        </text>
        <text x="100" y="176" textAnchor="end">
          <tspan className="journal-size__value">{height}</tspan>
          <tspan x="100" dy="22">
            {labels.height}
          </tspan>
        </text>
      </g>
    </svg>
  );
}
