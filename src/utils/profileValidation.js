export function validateProfile(form) {
  const errors = {};

  const username = (form.username || "")
    .trim()
    .toLowerCase();

  const displayName = (form.display_name || "").trim();
  const country = (form.country || "").trim();
  const bio = (form.bio || "").trim();

  if (!username) {
    errors.username = "Choose a username before saving your profile.";
  } else {
    if (username.length < 3 || username.length > 30) {
      errors.username =
        "Username must be between 3 and 30 characters.";
    } else if (!/^[a-z0-9_]+$/.test(username)) {
      errors.username =
        "Username can only contain letters, numbers and underscores.";
    }
  }

  if (displayName.length > 50) {
    errors.display_name =
      "Display name must not exceed 50 characters.";
  }

  if (country.length > 60) {
    errors.country =
      "Country must not exceed 60 characters.";
  }

  if (bio.length > 500) {
    errors.bio =
      "Biography must not exceed 500 characters.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    values: {
      username: username || null,
      display_name: displayName || null,
      country: country || null,
      bio: bio || null,
    },
  };
}
