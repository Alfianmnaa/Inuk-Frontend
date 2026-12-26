import { describe, expect, it } from "vitest";
import { Schema } from "effect";

import {
  InfaqsRecapPasaransResponse,
  InfaqsRecapResponse,
  InfaqsRecapYearsResponse,
  PublicArticle,
  PublicArticleList,
} from "./landingContent";

const decodeArticle = Schema.decodeUnknownSync(PublicArticle);
const decodeArticleList = Schema.decodeUnknownSync(PublicArticleList);
const decodeInfaqYears = Schema.decodeUnknownSync(InfaqsRecapYearsResponse);
const decodeInfaqPasarans = Schema.decodeUnknownSync(InfaqsRecapPasaransResponse);
const decodeInfaqRecap = Schema.decodeUnknownSync(InfaqsRecapResponse);

const article = {
  id: "article-1",
  title: "Kegiatan INUK",
  slug: "kegiatan-inuk",
  status: "published",
  header_image_url: "https://example.com/image.jpg",
  header_image_alt: "Kegiatan INUK",
  header_image_caption: "Kegiatan INUK di Kudus",
  published_at: "2026-01-02T00:00:00Z",
  updated_at: "2026-01-03T00:00:00Z",
  tags: ["berita", "kegiatan"],
};

describe("PublicArticle", () => {
  it("decodes a published article and ignores extra fields", () => {
    const decoded = decodeArticle({ ...article, author: "Admin", body: {} });
    expect(decoded.id).toBe("article-1");
    expect(decoded.tags).toEqual(["berita", "kegiatan"]);
  });

  it("allows nullable header fields and published_at", () => {
    const decoded = decodeArticle({
      ...article,
      header_image_url: null,
      header_image_alt: null,
      header_image_caption: null,
      published_at: null,
    });
    expect(decoded.header_image_url).toBeNull();
    expect(decoded.published_at).toBeNull();
  });

  it("rejects an article without tags", () => {
    const { tags: _tags, ...withoutTags } = article;
    void _tags;
    expect(() => decodeArticle(withoutTags)).toThrow();
  });
});

describe("PublicArticleList", () => {
  it("decodes an array of articles", () => {
    expect(decodeArticleList([article, { ...article, id: "article-2" }])).toHaveLength(2);
  });

  it("rejects a non-array payload", () => {
    expect(() => decodeArticleList(article)).toThrow();
  });
});

describe("infaq recap schemas", () => {
  it("decodes years and pasaran dates", () => {
    expect(decodeInfaqYears({ years: [2025, 2026] }).years).toEqual([2025, 2026]);
    expect(decodeInfaqPasarans({ dates: ["2026-01-02"] }).dates).toEqual(["2026-01-02"]);
  });

  it("decodes a nested infaq recap", () => {
    const recap = decodeInfaqRecap({
      name: "Kudus",
      total_masjid: 1,
      total_infaq: 500_000,
      kecamatan: [
        {
          name: "Gebog",
          total_masjid: 1,
          total_infaq: 500_000,
          desa_kelurahan: [
            {
              name: "Pedurenan",
              total_masjid: 1,
              total_infaq: 500_000,
              masjid: [{ name: "Masjid Al-Ikhlas", total_infaq: 500_000 }],
            },
          ],
        },
      ],
    });

    expect(recap.kecamatan[0].desa_kelurahan[0].masjid[0].total_infaq).toBe(500_000);
  });
});
