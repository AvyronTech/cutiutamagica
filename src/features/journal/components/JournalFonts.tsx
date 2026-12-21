import cormorant400 from "@fontsource/cormorant-garamond/files/cormorant-garamond-latin-400-normal.woff2?url";
import cormorant600 from "@fontsource/cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff2?url";
import inter from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";

const LATIN =
  "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";

const face = (family: string, weight: string, url: string) =>
  `@font-face{font-family:"${family}";font-style:normal;font-display:swap;font-weight:${weight};src:url("${url}") format("woff2");unicode-range:${LATIN}}`;

const css = [
  face("Cormorant Garamond", "400", cormorant400),
  face("Cormorant Garamond", "600", cormorant600),
  face("Inter Variable", "100 900", inter),
].join("");

/**
 * Aceleași fonturi ale brandului, găzduite local. Subsetul latin este declarat și aici
 * pentru că foaia comună nu îl rezolvă în previzualizarea editorului; în producție
 * adresele coincid cu cele deja folosite de magazin.
 */
export function JournalFonts() {
  return (
    <style href="journal-fonts" precedence="journal">
      {css}
    </style>
  );
}
