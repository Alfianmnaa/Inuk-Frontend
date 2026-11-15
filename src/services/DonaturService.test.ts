import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw";

import { getDonaturList } from "./DonaturService";

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());
beforeEach(() => server.resetHandlers());

describe("getDonaturList", () => {
  it("normalizes a null response to an empty array", async () => {
    server.use(http.get("*/donors", () => HttpResponse.json(null)));

    await expect(getDonaturList("token", "")).resolves.toEqual([]);
  });

  it("filters normalized donors by name", async () => {
    server.use(
      http.get("*/donors", () =>
        HttpResponse.json([
          {
            id: "1",
            user_id: "u1",
            kaleng: "K1",
            phone: "",
            name: "Ahmad",
            rw: 1,
            rt: 1,
          },
          {
            id: "2",
            user_id: "u1",
            kaleng: "K2",
            phone: "",
            name: "Budi",
            rw: 1,
            rt: 2,
          },
        ])
      )
    );

    const result = await getDonaturList("token", "ahmad");

    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("Ahmad");
  });
});
