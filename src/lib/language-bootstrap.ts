import { journalLanguagePaths } from "@/features/journal/paths";
import { englishPaths, privateEnglishPaths } from "./store-languages";

/** Resolve the existing first-entry language choice before CSS, fonts and hydration download.
 * Header retains the normal fallback. Never varies the server's canonical HTML by language. */
export const languageBootstrap = `(()=>{try{
const p=location.pathname.replace(/\\/+$/,"")||"/", ua=navigator.userAgent;
if(/bot\\b|crawler|spider|slurp|Google-InspectionTool|facebookexternalhit|Mediapartners-Google/i.test(ua)||p.startsWith("/en"))return;
const paths=${JSON.stringify({ ...englishPaths, ...privateEnglishPaths, ...journalLanguagePaths })};
const product=/^\\/produs-cutiuta-muzicala-([a-z0-9-]+)$/.exec(p);
const target=paths[p]||(product?["","en","music-box",product[1]].join("/"):null);
if(!target||document.referrer.startsWith(location.origin+"/"))return;
let pref=null,visited=false;try{pref=localStorage.getItem("cutiuta:menu-language")}catch{}
try{visited=!!sessionStorage.getItem("cutiuta:language-visited")}catch{}
if(visited)return;
const lang=pref==="ro"||pref==="en"?pref:(navigator.languages?.length?navigator.languages:[navigator.language]).map(l=>l.toLowerCase().split(/[-_]/)[0]).find(l=>l==="en"||l==="ro");
if(lang==="en"){try{sessionStorage.setItem("cutiuta:language-visited","1")}catch{}location.replace(target+location.search+location.hash)}
}catch{}})();`;
