import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { products } from "@/data/products.fixture";
import { editorialArticles } from "@/data/editorial-articles";
import storeEnglish from "@/i18n/en.json";
import { languagePair } from "@/lib/store-languages";
import { journalArticles, journalThemes } from "./content";
import {
  JOURNAL_LANGS,
  JOURNAL_MAX_RELATED,
  findJournalArticle,
  journalArticlePath,
  journalModelStories,
  journalReadingMinutes,
  journalWordCount,
  latestJournalArticles,
  otherJournalLang,
  relatedJournalArticles,
  visibleJournalThemes,
} from "./logic";
import { journalLanguagePaths } from "./paths";
import { JOURNAL_ROBOTS, journalArticleHead, journalIndexHead } from "./seo";
import { journalShareUrl, journalSocialShareLinks } from "./logic";
import { isJournalPath } from "./paths";

const words = (count: number) => Array.from({ length: count }, () => "cuvânt").join(" ");

describe("timpul de lectură", () => {
  it("se calculează din text, la 200 de cuvinte pe minut, rotunjit în sus", () => {
    expect(journalReadingMinutes({ intro: words(200), body: [] })).toBe(1);
    expect(journalReadingMinutes({ intro: words(201), body: [] })).toBe(2);
    expect(
      journalReadingMinutes({ intro: words(100), body: [{ type: "p", text: words(500) }] }),
    ).toBe(3);
  });

  it("nu coboară sub un minut și numără toate tipurile de blocuri", () => {
    expect(journalReadingMinutes({ intro: "", body: [] })).toBe(1);
    expect(
      journalWordCount({
        intro: "unu doi",
        body: [
          { type: "h2", id: "a", text: "trei" },
          { type: "list", items: ["patru cinci", "șase"] },
          { type: "note", text: "șapte" },
          { type: "facts", items: [{ label: "opt", value: "nouă" }] },
        ],
      }),
    ).toBe(9);
  });
});

describe("perechile RO/EN", () => {
  it("fiecare articol are slug propriu în fiecare limbă și se regăsește după el", () => {
    for (const lang of JOURNAL_LANGS) {
      const slugs = journalArticles.map((article) => article.copy[lang].slug);
      expect(new Set(slugs).size).toBe(slugs.length);
      for (const article of journalArticles) {
        expect(article.copy[lang].slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
        expect(findJournalArticle(lang, article.copy[lang].slug)).toBe(article);
      }
    }
  });

  it("adresele sunt /jurnal/<slug-ro> și /en/journal/<slug-en>, cu sluguri diferite", () => {
    for (const article of journalArticles) {
      expect(journalArticlePath(article, "ro")).toBe(`/jurnal/${article.copy.ro.slug}`);
      expect(journalArticlePath(article, "en")).toBe(`/en/journal/${article.copy.en.slug}`);
      expect(article.copy.ro.slug).not.toBe(article.copy.en.slug);
    }
  });

  it("canonicalul este propriu, iar hreflang este reciproc între RO și EN", () => {
    for (const article of journalArticles) {
      for (const lang of JOURNAL_LANGS) {
        const head = journalArticleHead(article, lang);
        const href = (hrefLang: string) =>
          head.links.find((link) => "hrefLang" in link && link.hrefLang === hrefLang)?.href;
        const origin = "https://cutiutamagica.eu";
        expect(head.links[0]).toEqual({
          rel: "canonical",
          href: origin + journalArticlePath(article, lang),
        });
        expect(href("ro")).toBe(origin + journalArticlePath(article, "ro"));
        expect(href("en")).toBe(origin + journalArticlePath(article, "en"));
        expect(href(otherJournalLang(lang))).not.toBe(head.links[0]?.href);
      }
    }
  });

  it("textele RO și EN au aceeași structură de subtitluri și de fotografii", () => {
    for (const article of journalArticles) {
      const shape = (lang: "ro" | "en") => article.copy[lang].body.map((block) => block.type);
      expect(shape("en")).toEqual(shape("ro"));
    }
  });

  it("recunoaște numai rutele editoriale, fără a afecta rutele comerciale", () => {
    for (const path of ["/jurnal", "/en/journal", "/jurnal/articol", "/en/journal/article"])
      expect(isJournalPath(path)).toBe(true);
    for (const path of ["/", "/en", "/produse", "/en/music-boxes", "/jurnal-vechi", "/admin"])
      expect(isJournalPath(path)).toBe(false);
  });

  it("rutele indexului au perechi bilingve explicite, iar articolele necunoscute nu primesc alias", () => {
    expect(languagePair("/jurnal")).toEqual({ ro: "/jurnal", en: "/en/journal" });
    expect(languagePair("/en/journal")).toEqual({ ro: "/jurnal", en: "/en/journal" });
    expect(languagePair("/jurnal/inexistent")).toBeNull();
  });
});

describe("articole înrudite", () => {
  it("sunt cel mult două, există, nu se repetă și nu includ articolul curent", () => {
    for (const article of journalArticles) {
      const related = relatedJournalArticles(article);
      expect(related.length).toBeGreaterThan(0);
      expect(related.length).toBeLessThanOrEqual(JOURNAL_MAX_RELATED);
      expect(related).not.toContain(article);
      expect(new Set(related).size).toBe(related.length);
      expect(article.related.length).toBeLessThanOrEqual(JOURNAL_MAX_RELATED);
      for (const id of article.related)
        expect(journalArticles.some((entry) => entry.id === id)).toBe(true);
    }
  });
});

describe("un singur CTA per articol", () => {
  const productIds = new Set(products.map((product) => product.id));

  it("fiecare articol are exact un CTA către o destinație existentă", () => {
    for (const article of journalArticles) {
      expect(["product", "workshop", "delivery"]).toContain(article.cta.kind);
      if (article.cta.kind === "product") {
        const { productId } = article.cta;
        const product = products.find((entry) => entry.id === productId);
        expect(product).toBeDefined();
        // Niciun CTA către un model care nu se poate comanda.
        expect(product?.availability).toBe("available");
      }
      for (const lang of JOURNAL_LANGS) {
        expect(article.copy[lang].cta.label.length).toBeGreaterThan(0);
        expect(article.copy[lang].cta.label).not.toMatch(/comandă acum|order now/i);
      }
    }
  });

  it("corpul articolului nu conține alte legături sau adrese", () => {
    for (const article of journalArticles)
      for (const lang of JOURNAL_LANGS)
        expect(JSON.stringify(article.copy[lang].body)).not.toMatch(/https?:|href|www\./);
  });

  it("poveștile de model trimit la pagina propriului model", () => {
    for (const article of journalModelStories()) {
      expect(productIds.has(article.productId ?? "")).toBe(true);
      expect(article.cta).toEqual({ kind: "product", productId: article.productId });
    }
  });
});

describe("conținut și teme", () => {
  it("o temă fără articole nu se afișează", () => {
    const visible = visibleJournalThemes().map((theme) => theme.id);
    expect(visible).toEqual(["povesti", "atelier", "magazin"]);
    expect(journalThemes.map((theme) => theme.id)).toContain("colectii");
  });

  it("sunt șase articole complete, cele mai noi întâi", () => {
    expect(latestJournalArticles().map((article) => article.id)).toEqual([
      "winter-is-coming",
      "pisicuta-si-luna",
      "you-are-my-sunshine",
      "atelierul-de-personalizare",
      "cum-alegi-un-easybox",
      "cat-de-mica-e-o-cutiuta",
    ]);
  });

  it("melodia din fiecare poveste este cea din datele produsului", () => {
    for (const article of journalModelStories()) {
      const melody = products.find((product) => product.id === article.productId)?.melody ?? "";
      expect(melody).not.toBe("");
      const english = melody === "You Are My Sunshine - Refren" ? storeEnglish[melody] : melody;
      expect(JSON.stringify(article.copy.ro.body)).toContain(melody);
      expect(JSON.stringify(article.copy.en.body)).toContain(english);
    }
  });

  it("nu repetă titlurile articolelor existente din Ghiduri", () => {
    const existing = new Set(editorialArticles.map((article) => article.title.toLowerCase()));
    for (const article of journalArticles)
      expect(existing.has(article.copy.ro.title.toLowerCase())).toBe(false);
  });

  it("fiecare articol are imagine și text de partajare proprii, iar fișierele există", () => {
    for (const lang of JOURNAL_LANGS) {
      const texts = journalArticles.map((article) => article.copy[lang].shareText);
      expect(new Set(texts).size).toBe(texts.length);
    }
    const images = journalArticles.map((article) => article.shareImage);
    expect(new Set(journalArticles.map((article) => article.hero.src)).size).toBe(
      journalArticles.length,
    );
    expect(new Set(images).size).toBe(images.length);
    for (const article of journalArticles) {
      expect(existsSync(`public${article.shareImage}`)).toBe(true);
      expect(existsSync(`public${article.hero.src}`)).toBe(true);
      for (const lang of JOURNAL_LANGS)
        for (const block of article.copy[lang].body)
          if (block.type === "figure") expect(existsSync(`public${block.image.src}`)).toBe(true);
    }
  });
});

describe("SEO pregătit pentru lansare", () => {
  it("toate paginile Jurnalului sunt indexabile în producție", () => {
    expect(JOURNAL_ROBOTS).toBe("index, follow, max-image-preview:large");
    const heads = [
      ...JOURNAL_LANGS.map((lang) => journalIndexHead(lang)),
      ...journalArticles.flatMap((article) =>
        JOURNAL_LANGS.map((lang) => journalArticleHead(article, lang)),
      ),
    ];
    for (const head of heads)
      expect(head.meta).toContainEqual({
        name: "robots",
        content: "index, follow, max-image-preview:large",
      });
  });

  it("keeps built-in editorial search titles concise, unique and bilingual", () => {
    const heads = [
      ...JOURNAL_LANGS.map((lang) => journalIndexHead(lang)),
      ...journalArticles.flatMap((article) =>
        JOURNAL_LANGS.map((lang) => journalArticleHead(article, lang)),
      ),
    ];
    const titles = heads.map((head) => head.meta.find((tag) => "title" in tag)?.title ?? "");
    expect(new Set(titles).size).toBe(heads.length);
    expect(titles.every((title) => title.length > 10 && title.length <= 60)).toBe(true);
  });

  it("keeps explicit bilingual article paths reciprocal and matched to the published content", () => {
    expect(Object.keys(journalLanguagePaths)).toHaveLength(journalArticles.length + 1);
    for (const article of journalArticles) {
      const ro = journalArticlePath(article, "ro"),
        en = journalArticlePath(article, "en");
      expect(languagePair(ro)).toEqual({ ro, en });
      expect(languagePair(en)).toEqual({ ro, en });
    }
  });

  it("datele structurate nu inventează autori sau evaluări", () => {
    for (const article of journalArticles) {
      const json = journalArticleHead(article, "ro").scripts[0]?.children ?? "";
      expect(json).toContain('"BlogPosting"');
      expect(json).toContain('"BreadcrumbList"');
      expect(json).toContain('"author":{"@type":"Organization","name":"Redacția Cutiuța Magică"');
      expect(json).not.toMatch(/aggregateRating|"review"/);
    }
  });

  it("linkul distribuit nu poartă parametri de urmărire", () => {
    expect(journalShareUrl({ origin: "https://exemplu.ro", pathname: "/jurnal/un-articol" })).toBe(
      "https://exemplu.ro/jurnal/un-articol",
    );
  });
});

it("shares the localized canonical link without campaign parameters or fragments", () => {
  const url = "https://cutiutamagica.eu/en/journal/music-box?utm_source=facebook#story";
  const canonical = "https://cutiutamagica.eu/en/journal/music-box";
  const links = journalSocialShareLinks(url, "A music box & a story");
  expect(new URL(links.facebook).searchParams.get("u")).toBe(canonical);
  expect(new URL(links.linkedin).searchParams.get("url")).toBe(canonical);
  expect(new URL(links.threads).searchParams.get("text")).toBe(
    `A music box & a story\n${canonical}`,
  );
});
