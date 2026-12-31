import { test, expect } from "@playwright/test";

test.describe("Profile Page", () => {
  test("profile page loads successfully", async ({ page }) => {
    await page.goto("/profile");

    await expect(
      page.getByRole("heading", {
        name: "Profile",
        exact: true
      })
    ).toBeVisible();
  });

  test("guest sees sign-in message", async ({ page }) => {
    await page.goto("/profile");

    const profile = page.locator(".profile-page");

    await expect(
      profile.getByText("Sign in to view and manage your profile.")
    ).toBeVisible();
  });

  test("guest sees Google sign-in button", async ({ page }) => {
    await page.goto("/profile");

    await expect(
      page.locator(".profile-page").getByRole("button", {
        name: "Sign in with Google"
      })
    ).toBeVisible();
  });

  test("guest cannot edit profile", async ({ page }) => {
    await page.goto("/profile");

    await expect(
      page.locator(".profile-page").getByText("Welcome to Chess")
    ).toBeVisible();

    await expect(
      page.getByRole("button", { name: "Edit Profile" })
    ).toHaveCount(0);
  });

  test("guest cannot upload avatar", async ({ page }) => {
    await page.goto("/profile");

    await expect(
      page.locator(".profile-page").getByText("Welcome to Chess")
    ).toBeVisible();

    await expect(
      page.locator('.profile-page input[type="file"]')
    ).toHaveCount(0);
  });

  test("profile page works on mobile", async ({ page }) => {
    await page.setViewportSize({
      width: 375,
      height: 812
    });

    await page.goto("/profile");

    await expect(
      page.locator(".profile-page")
    ).toBeVisible();

    await expect(
      page.locator(".profile-page").getByRole("button", {
        name: "Sign in with Google"
      })
    ).toBeVisible();

    const hasOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth >
        window.innerWidth;
    });

    expect(hasOverflow).toBe(false);
  });

  test("mobile credits link is visible", async ({ page }) => {
    await page.setViewportSize({
      width: 375,
      height: 812
    });

    await page.goto("/profile");

    const credits = page.locator(".mobile-credits-link");

    await expect(credits).toBeVisible();
    await expect(credits).toHaveAttribute("href", "/CREDITS.md");
  });

  test("mobile credits link is hidden on desktop", async ({ page }) => {
    await page.setViewportSize({
      width: 1440,
      height: 900
    });

    await page.goto("/profile");

    await expect(
      page.locator(".mobile-credits-link")
    ).toBeHidden();
  });
});
test.describe("Profile Validation", () => {
  async function validate(page, form) {
    return page.evaluate(async (values) => {
      const { validateProfile } = await import(
        "/src/utils/profileValidation.js"
      );

      return validateProfile(values);
    }, form);
  }

  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("accepts valid profile information", async ({ page }) => {
    const result = await validate(page, {
      username: "chess_player",
      display_name: "Chess Player",
      country: "India",
      bio: "I enjoy playing chess."
    });

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual({});
  });

  test("normalizes username and trims profile fields", async ({ page }) => {
    const result = await validate(page, {
      username: "  Chess_Player  ",
      display_name: "  Chess Player  ",
      country: "  India  ",
      bio: "  I love chess.  "
    });

    expect(result.valid).toBe(true);

    expect(result.values).toEqual({
      username: "chess_player",
      display_name: "Chess Player",
      country: "India",
      bio: "I love chess."
    });
  });

  test("requires a username to save profile details", async ({ page }) => {
    for (const username of ["", "   ", null]) {
      const result = await validate(page, { username });
      expect(result.valid).toBe(false);
      expect(result.errors.username).toContain("Choose a username");
    }
  });

  test("accepts empty optional profile fields", async ({ page }) => {
    const result = await validate(page, {
      username: "chess_player",
      display_name: "",
      country: "",
      bio: ""
    });

    expect(result.valid).toBe(true);

    expect(result.values).toEqual({
      username: "chess_player",
      display_name: null,
      country: null,
      bio: null
    });
  });

  test("rejects username shorter than 3 characters", async ({ page }) => {
    const result = await validate(page, {
      username: "ab"
    });

    expect(result.valid).toBe(false);
    expect(result.errors.username).toBeTruthy();
  });

  test("rejects username longer than 30 characters", async ({ page }) => {
    const result = await validate(page, {
      username: "a".repeat(31)
    });

    expect(result.valid).toBe(false);
    expect(result.errors.username).toBeTruthy();
  });

  test("rejects invalid username characters", async ({ page }) => {
    const result = await validate(page, {
      username: "chess@player"
    });

    expect(result.valid).toBe(false);
    expect(result.errors.username).toBeTruthy();
  });

  test("rejects spaces inside username", async ({ page }) => {
    const result = await validate(page, {
      username: "chess player"
    });

    expect(result.valid).toBe(false);
    expect(result.errors.username).toBeTruthy();
  });

  test("rejects display name longer than 50 characters", async ({ page }) => {
    const result = await validate(page, {
      display_name: "a".repeat(51)
    });

    expect(result.valid).toBe(false);
    expect(result.errors.display_name).toBeTruthy();
  });

  test("rejects country longer than 60 characters", async ({ page }) => {
    const result = await validate(page, {
      country: "a".repeat(61)
    });

    expect(result.valid).toBe(false);
    expect(result.errors.country).toBeTruthy();
  });

  test("rejects biography longer than 500 characters", async ({ page }) => {
    const result = await validate(page, {
      bio: "a".repeat(501)
    });

    expect(result.valid).toBe(false);
    expect(result.errors.bio).toBeTruthy();
  });

  test("accepts minimum username length", async ({ page }) => {
    const result = await validate(page, {
      username: "abc"
    });

    expect(result.valid).toBe(true);
  });

  test("accepts maximum allowed field lengths", async ({ page }) => {
    const result = await validate(page, {
      username: "a".repeat(30),
      display_name: "a".repeat(50),
      country: "a".repeat(60),
      bio: "a".repeat(500)
    });

    expect(result.valid).toBe(true);
  });
});

test.describe("Avatar Validation", () => {
  async function validate(page, file) {
    return page.evaluate(async (fileData) => {
      const { validateAvatar } = await import(
        "/src/utils/avatar.js"
      );

      try {
        validateAvatar(fileData);

        return {
          valid: true,
          error: null
        };
      } catch (error) {
        return {
          valid: false,
          error: error.message
        };
      }
    }, file);
  }

  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("accepts JPEG image", async ({ page }) => {
    const result = await validate(page, {
      type: "image/jpeg",
      size: 1024
    });

    expect(result.valid).toBe(true);
  });

  test("accepts PNG image", async ({ page }) => {
    const result = await validate(page, {
      type: "image/png",
      size: 1024
    });

    expect(result.valid).toBe(true);
  });

  test("accepts WebP image", async ({ page }) => {
    const result = await validate(page, {
      type: "image/webp",
      size: 1024
    });

    expect(result.valid).toBe(true);
  });

  test("rejects PDF file", async ({ page }) => {
    const result = await validate(page, {
      type: "application/pdf",
      size: 1024
    });

    expect(result.valid).toBe(false);
    expect(result.error).toContain("Only JPEG");
  });

  test("rejects GIF image", async ({ page }) => {
    const result = await validate(page, {
      type: "image/gif",
      size: 1024
    });

    expect(result.valid).toBe(false);
  });

  test("rejects SVG image", async ({ page }) => {
    const result = await validate(page, {
      type: "image/svg+xml",
      size: 1024
    });

    expect(result.valid).toBe(false);
  });

  test("rejects image larger than 2 MB", async ({ page }) => {
    const result = await validate(page, {
      type: "image/png",
      size: 2 * 1024 * 1024 + 1
    });

    expect(result.valid).toBe(false);
    expect(result.error).toContain("2 MB");
  });

  test("accepts image exactly 2 MB", async ({ page }) => {
    const result = await validate(page, {
      type: "image/png",
      size: 2 * 1024 * 1024
    });

    expect(result.valid).toBe(true);
  });

  test("rejects empty image", async ({ page }) => {
    const result = await validate(page, {
      type: "image/png",
      size: 0
    });

    expect(result.valid).toBe(false);
    expect(result.error).toContain("empty");
  });

  test("rejects missing image", async ({ page }) => {
    const result = await validate(page, null);

    expect(result.valid).toBe(false);
    expect(result.error).toContain("select an image");
  });
});


test.describe("Avatar Path Validation", () => {
  async function checkPath(page, scenario) {
    return page.evaluate(async (scenario) => {
      const { getAvatarPath } = await import(
        "/src/utils/avatar.js"
      );

      const { supabase } = await import(
        "/src/utils/supabase.js"
      );

      const userId = "test-user-123";
      const ownPath = `${userId}/avatar.png`;

      const { data: ownAvatar } = supabase.storage
        .from("avatars")
        .getPublicUrl(ownPath);

      const { data: otherAvatar } = supabase.storage
        .from("avatars")
        .getPublicUrl("other-user/avatar.png");

      switch (scenario) {
        case "own":
          return getAvatarPath(
            ownAvatar.publicUrl,
            userId
          );

        case "other":
          return getAvatarPath(
            otherAvatar.publicUrl,
            userId
          );

        case "external":
          return getAvatarPath(
            "https://example.com/avatar.png",
            userId
          );

        case "invalid":
          return getAvatarPath(
            "invalid-url",
            userId
          );

        case "missing":
          return getAvatarPath(null, userId);

        case "missing-user":
          return getAvatarPath(
            ownAvatar.publicUrl,
            null
          );
      }
    }, scenario);
  }

  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("extracts own avatar path", async ({ page }) => {
    const result = await checkPath(page, "own");

    expect(result).toBe("test-user-123/avatar.png");
  });

  test("rejects another user's avatar path", async ({ page }) => {
    const result = await checkPath(page, "other");

    expect(result).toBeNull();
  });

  test("rejects external avatar URL", async ({ page }) => {
    const result = await checkPath(page, "external");

    expect(result).toBeNull();
  });

  test("rejects invalid avatar URL", async ({ page }) => {
    const result = await checkPath(page, "invalid");

    expect(result).toBeNull();
  });

  test("handles missing avatar URL", async ({ page }) => {
    const result = await checkPath(page, "missing");

    expect(result).toBeNull();
  });

  test("handles missing user ID", async ({ page }) => {
    const result = await checkPath(page, "missing-user");

    expect(result).toBeNull();
  });
});
