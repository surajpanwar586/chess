
import { test, expect } from "@playwright/test";

const userId = "11111111-1111-4111-8111-111111111111";

const settings = {
  boardTheme: "gold",
  pieceTheme: "merida",
  soundEnabled: false,
  showLegalMoves: true,
};

const databaseRow = {
  board_theme: "gold",
  piece_theme: "merida",
  sound_enabled: false,
  show_legal_moves: true,
};

const otherRow = {
  board_theme: "blue",
  piece_theme: "celtic",
  sound_enabled: true,
  show_legal_moves: false,
};

const otherSettings = {
  boardTheme: "blue",
  pieceTheme: "celtic",
  soundEnabled: true,
  showLegalMoves: false,
};

const columns =
  "board_theme,piece_theme,sound_enabled,show_legal_moves";

const readCalls = [
  ["from", "user_settings"],
  ["select", columns],
  ["eq", "user_id", userId],
  ["maybeSingle"],
];

// Execute a utility function using a simulated Supabase client.
async function execute(
  page,
  operation,
  args = [],
  responses = []
) {
  return page.evaluate(
    async ({ operation, args, responses }) => {
      const calls = [];
      let responseIndex = 0;

      function nextResponse() {
        if (responseIndex >= responses.length) {
          throw new Error("Unexpected database request.");
        }

        const response = responses[responseIndex++];

        return Promise.resolve({
          data: response.data ?? null,
          error: response.error
            ? new Error(response.error)
            : null,
        });
      }

      const query = {
        select(columns) {
          calls.push([
            "select",
            columns.replace(/\s/g, ""),
          ]);
          return this;
        },

        eq(column, value) {
          calls.push(["eq", column, value]);
          return this;
        },

        maybeSingle() {
          calls.push(["maybeSingle"]);
          return nextResponse();
        },

        single() {
          calls.push(["single"]);
          return nextResponse();
        },

        update(values) {
          calls.push(["update", values]);
          return this;
        },

        upsert(values, options) {
          calls.push(["upsert", values, options]);
          return nextResponse();
        },
      };

      const client = {
        from(table) {
          calls.push(["from", table]);
          return query;
        },
      };

      const result =
        await window.__accountSettingsTest[operation](
          ...args,
          client
        );

      if (responseIndex !== responses.length) {
        throw new Error("Unused simulated database responses.");
      }

      return { result, calls };
    },
    { operation, args, responses }
  );
}

test.describe("Session 25 - Account Settings Utility", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");

    await page.evaluate(async (path) => {
      window.__accountSettingsTest = await import(path);
    }, "/src/utils/accountSettings.js");
  });

  // Test 1
  test("converts settings between application and database", async ({
    page,
  }) => {
    const result = await page.evaluate(
      ({ settings, databaseRow }) => {
        const api = window.__accountSettingsTest;

        return {
          database: api.toDatabaseSettings(settings),
          application: api.fromDatabaseSettings(databaseRow),
        };
      },
      { settings, databaseRow }
    );

    expect(result.database).toEqual(databaseRow);
    expect(result.application).toEqual(settings);
  });

  // Test 2
  test("creates a partial settings patch", async ({ page }) => {
    const { result } = await execute(
      page,
      "toDatabasePatch",
      [{
        boardTheme: "blue",
        soundEnabled: false,
      }]
    );

    expect(result).toEqual({
      board_theme: "blue",
      sound_enabled: false,
    });
  });

  // Test 3
  test("rejects invalid and unsupported updates", async ({
    page,
  }) => {
    const invalidUpdates = [
      { boardTheme: "invalid" },
      { pieceTheme: "invalid" },
      { soundEnabled: "false" },
      { showLegalMoves: 0 },
      { boardOrientation: "black" },
      { user_id: userId },
      {},
      null,
      [],
    ];

    for (const changes of invalidUpdates) {
      await expect(
        execute(page, "toDatabasePatch", [changes])
      ).rejects.toThrow();
    }
  });

  // Test 4
  test("rejects missing user IDs", async ({ page }) => {
    for (const invalidId of [null, "", " "]) {
      await expect(
        execute(page, "loadAccountSettings", [invalidId])
      ).rejects.toThrow("A valid user ID is required.");
    }
  });

  // Test 5
  test("loads existing account settings", async ({ page }) => {
    const { result, calls } = await execute(
      page,
      "loadAccountSettings",
      [userId],
      [{ data: databaseRow }]
    );

    expect(result).toEqual(settings);
    expect(calls).toEqual(readCalls);
  });

  // Test 6
  test("returns null for an account without settings", async ({
    page,
  }) => {
    const { result, calls } = await execute(
      page,
      "loadAccountSettings",
      [userId],
      [{ data: null }]
    );

    expect(result).toBeNull();
    expect(calls).toEqual(readCalls);
  });

  // Test 7
  test("reports database loading errors", async ({ page }) => {
    await expect(
      execute(
        page,
        "loadAccountSettings",
        [userId],
        [{ error: "Database unavailable" }]
      )
    ).rejects.toThrow("Database unavailable");
  });

  // Test 8
  test("does not overwrite existing account settings", async ({
    page,
  }) => {
    const { result, calls } = await execute(
      page,
      "initializeAccountSettings",
      [userId, settings],
      [{ data: otherRow }]
    );

    expect(result).toEqual(otherSettings);
    expect(calls).toEqual(readCalls);
  });

  // Test 9
  test("initializes new accounts from guest preferences", async ({
    page,
  }) => {
    const { result, calls } = await execute(
      page,
      "initializeAccountSettings",
      [userId, settings],
      [
        { data: null },
        { data: null },
        { data: databaseRow },
      ]
    );

    expect(result).toEqual(settings);

    expect(calls).toEqual([
      ...readCalls,
      ["from", "user_settings"],
      [
        "upsert",
        {
          user_id: userId,
          ...databaseRow,
        },
        {
          onConflict: "user_id",
          ignoreDuplicates: true,
        },
      ],
      ...readCalls,
    ]);
  });

  // Test 10
  test("uses saved settings after concurrent initialization", async ({
    page,
  }) => {
    const { result, calls } = await execute(
      page,
      "initializeAccountSettings",
      [userId, settings],
      [
        { data: null },
        { data: null },
        { data: otherRow },
      ]
    );

    expect(result).toEqual(otherSettings);

    const upsert = calls.find(
      (call) => call[0] === "upsert"
    );

    expect(upsert[2]).toEqual({
      onConflict: "user_id",
      ignoreDuplicates: true,
    });
  });

  // Test 11
  test("reports account initialization errors", async ({
    page,
  }) => {
    await expect(
      execute(
        page,
        "initializeAccountSettings",
        [userId, settings],
        [
          { data: null },
          { error: "Insert failed" },
        ]
      )
    ).rejects.toThrow("Insert failed");
  });

  // Test 12
  test("detects missing settings after initialization", async ({
    page,
  }) => {
    await expect(
      execute(
        page,
        "initializeAccountSettings",
        [userId, settings],
        [
          { data: null },
          { data: null },
          { data: null },
        ]
      )
    ).rejects.toThrow(
      "Unable to initialize account settings."
    );
  });

  // Test 13
  test("saves only changed settings for the specified user", async ({
    page,
  }) => {
    const updatedRow = {
      ...databaseRow,
      sound_enabled: true,
    };

    const { result, calls } = await execute(
      page,
      "saveAccountSettings",
      [userId, { soundEnabled: true }],
      [{ data: updatedRow }]
    );

    expect(result).toEqual({
      ...settings,
      soundEnabled: true,
    });

    expect(calls).toEqual([
      ["from", "user_settings"],
      ["update", { sound_enabled: true }],
      ["eq", "user_id", userId],
      ["select", columns],
      ["single"],
    ]);
  });

  // Test 14
  test("reports account settings save errors", async ({
    page,
  }) => {
    await expect(
      execute(
        page,
        "saveAccountSettings",
        [userId, { soundEnabled: false }],
        [{ error: "Update failed" }]
      )
    ).rejects.toThrow("Update failed");
  });
});
