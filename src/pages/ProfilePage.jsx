import { Label } from "../context/Language";
import { useEffect, useRef, useState } from "react";
import { supabase } from "../utils/supabase";
import { PlayerFlair, FlairPicker } from "../components/PlayerFlair";
import { getProfile, updateMyProfile } from "../utils/profile";
import { signInWithGoogle } from "../utils/auth";
import EmailSignIn from "../components/EmailSignIn";
import {
  validateAvatar,
  uploadAvatar,
  deleteAvatar,
  getAvatarPath,
} from "../utils/avatar";

import { validateProfile } from "../utils/profileValidation";
import PlayerStats from "../components/PlayerStats";

export default function ProfilePage() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
const [saving, setSaving] = useState(false);
const [saveError, setSaveError] = useState("");
const [success, setSuccess] = useState("");
const [avatarFile, setAvatarFile] = useState(null);
const [avatarPreview, setAvatarPreview] = useState("");
const [avatarError, setAvatarError] = useState("");
const [avatarUploading, setAvatarUploading] = useState(false);
const [avatarSuccess, setAvatarSuccess] = useState("");

const [form, setForm] = useState({
  username: "",
  display_name: "",
  country: "",
  bio: "",
});

  // A distinct scope is created whenever the authenticated account changes.
  // An old request must never publish results into a new account's UI.
  const accountScope = useRef(null);

  useEffect(() => {
    let active = true;
    let timer;

    async function loadProfile(scope) {
      if (!active || accountScope.current !== scope) return;

      try {
        if (scope.userId) {
          const data = await getProfile(scope.userId);
          if (active && accountScope.current === scope) {
            setProfile(data);
          }
        }
      } catch (err) {
        if (active && accountScope.current === scope) {
          setError(err.message || "Failed to load profile.");
        }
      } finally {
        if (active && accountScope.current === scope) {
          setLoading(false);
        }
      }
    }

    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((_event, session) => {
        if (!active) return;
        const currentUser = session?.user ?? null;
        const userId = currentUser?.id ?? null;
        setUser(currentUser);

        // Token refreshes must not reset an open form or pending upload.
        if (accountScope.current?.userId === userId) return;

        const scope = { userId };
        accountScope.current = scope;
        clearTimeout(timer);
        setLoading(true);
        setError("");
        setProfile(null);
        setEditing(false);
        setSaving(false);
        setSaveError("");
        setSuccess("");
        setForm({ username: "", display_name: "", country: "", bio: "" });
        setAvatarFile(null);
        setAvatarPreview("");
        setAvatarError("");
        setAvatarSuccess("");
        setAvatarUploading(false);

        // Run the database request outside the auth callback.
        timer = setTimeout(() => loadProfile(scope), 0);
      });

    return () => {
      active = false;
      accountScope.current = null;
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
  if (!avatarFile) {
    setAvatarPreview("");
    return;
  }

  const previewUrl = URL.createObjectURL(avatarFile);

  setAvatarPreview(previewUrl);

  return () => {
    URL.revokeObjectURL(previewUrl);
  };
}, [avatarFile]);


  async function handleSignIn() {
    try {
      setError("");
      await signInWithGoogle();
    } catch (err) {
      setError(err.message || "Sign-in failed.");
    }
  }

  function handleAvatarSelect(event) {
  const file = event.target.files?.[0];

  event.target.value = "";

  if (!file || avatarUploading) return;

  setAvatarError("");
  setAvatarSuccess("");

  try {
    validateAvatar(file);
    setAvatarFile(file);
  } catch (err) {
    setAvatarFile(null);
    setAvatarError(err.message);
  }
}

async function handleAvatarUpload() {
  const scope = accountScope.current;
  if (!avatarFile || !user || !profile || avatarUploading || saving ||
      !scope || scope.userId !== user.id || profile.id !== user.id) {
    return;
  }
  const isCurrent = () => accountScope.current === scope;

  setAvatarUploading(true);
  setAvatarError("");
  setAvatarSuccess("");

  let uploadedAvatar = null;
  let profileUpdated = false;

  const ownerId = user.id;

  try {
    const previousPath = getAvatarPath(
      profile.avatar_url,
      ownerId
    );

    uploadedAvatar = await uploadAvatar(avatarFile, ownerId);

    if (!isCurrent()) {
      throw new Error("Your session has changed. Please try again.");
    }

    const { data: authData, error: authError } =
      await supabase.auth.getUser();

    if (authError || authData.user?.id !== ownerId || !isCurrent()) {
      throw new Error("Your session has changed. Please try again.");
    }

    const { data: updatedProfile, error: updateError } =
      await supabase
        .from("profiles")
        .update({
          avatar_url: uploadedAvatar.url,
        })
        .eq("id", ownerId)
        .select()
        .single();

    if (updateError) throw updateError;

    profileUpdated = true;
    if (!isCurrent()) return;

    setProfile(updatedProfile);
    setAvatarFile(null);
    setAvatarSuccess("Profile photo updated successfully!");

    if (previousPath && previousPath !== uploadedAvatar.path) {
      try {
        await deleteAvatar(previousPath);
      } catch (cleanupError) {
        console.warn(
          "Previous avatar cleanup failed:",
          cleanupError
        );
      }
    }
  } catch (err) {
    if (uploadedAvatar && !profileUpdated) {
      try {
        await deleteAvatar(uploadedAvatar.path);
      } catch (cleanupError) {
        console.warn(
          "Avatar cleanup failed:",
          cleanupError
        );
      }
    }

    if (isCurrent()) {
      setAvatarError(err.message || "Failed to upload profile photo.");
    }
  } finally {
    if (isCurrent()) setAvatarUploading(false);
  }
}

function handleAvatarCancel() {
  if (avatarUploading) return;

  setAvatarFile(null);
  setAvatarError("");
  setAvatarSuccess("");
}
  function handleEdit() {
  setForm({
    username: profile.username || "",
    display_name: profile.display_name || "",
    country: profile.country || "",
    bio: profile.bio || "",
  });

  setSaveError("");
  setSuccess("");
  setEditing(true);
}

function handleChange(event) {
  const { name, value } = event.target;

  setForm((previous) => ({
    ...previous,
    [name]: value,
  }));
}

function handleCancel() {
  setEditing(false);
  setSaveError("");
}

async function handleSave(event) {
  event.preventDefault();

  const scope = accountScope.current;
  if (saving || avatarUploading || !user || !profile ||
      !scope || scope.userId !== user.id || profile.id !== user.id) return;
  const isCurrent = () => accountScope.current === scope;

  setSaveError("");
  setSuccess("");

  const validation = validateProfile(form);

  if (!validation.valid) {
    setSaveError(
      Object.values(validation.errors)[0]
    );
    return;
  }

  setSaving(true);

  try {
    const updatedProfile = await updateMyProfile(
      validation.values,
      scope.userId
    );

    if (!isCurrent()) return;
    setProfile(updatedProfile);
    setEditing(false);
    setSuccess("Profile updated successfully!");
  } catch (err) {
    if (!isCurrent()) return;
    if (err.code === "23505") {
      setSaveError("This username is already taken.");
    } else {
      setSaveError(
        err.message || "Failed to update profile."
      );
    }
  } finally {
    if (isCurrent()) setSaving(false);
  }
}

    return (
    <section className="profile-page">
      <div className="profile-heading">
        <h1><Label>Profile</Label></h1>
        <p><Label>Manage your chess identity and personal information.</Label></p>
      </div>

      {loading ? (
        <div className="profile-card profile-message">
          <p><Label>Loading profile...</Label></p>
        </div>
      ) : error ? (
        <div className="profile-card profile-message">
          <p className="profile-error" role="alert">{error}</p>
        </div>
      ) : !user ? (
        <div className="profile-card profile-message">
          <div className="profile-guest-icon">♔</div>
          <h2><Label>Welcome to Chess</Label></h2>
          <p><Label>Sign in to view and manage your profile.</Label></p>

          <button
            className="profile-primary-button"
            onClick={handleSignIn}
          >
            <Label>Sign in with Google</Label>
          </button>
            <EmailSignIn />
        </div>
      ) : profile ? (
        <>
          <div className="profile-card profile-overview">
            <div className="profile-avatar-container">
  <div className="profile-avatar">
    {avatarPreview ||
    profile.avatar_url ||
    user.user_metadata?.avatar_url ? (
      <img
        src={
          avatarPreview ||
          profile.avatar_url ||
          user.user_metadata?.avatar_url
        }
        alt="Profile avatar"
        referrerPolicy="no-referrer"
      />
    ) : (
      <span>
        {(profile.display_name ||
          user.user_metadata?.full_name ||
          "C").charAt(0).toUpperCase()}
      </span>
    )}
  </div>

  <label className="profile-avatar-select">
    Change Photo

    <input
  type="file"
  accept="image/jpeg,image/png,image/webp"
  onChange={handleAvatarSelect}
  disabled={avatarUploading || saving || editing}
/>
  </label>

  {avatarError && (
    <p className="profile-error" role="alert">{avatarError}</p>
  )}

  {avatarSuccess && (
  <p className="profile-avatar-success" role="status">
    {avatarSuccess}
  </p>
)}

  {avatarFile && (
  <div className="profile-avatar-preview-actions">
    <span className="profile-preview-label">
      Unsaved preview
    </span>

    <button
      type="button"
      className="profile-primary-button"
      onClick={handleAvatarUpload}
      disabled={avatarUploading || saving || editing}
    >
      {avatarUploading ? "Uploading..." : "Save Photo"}
    </button>

    <button
      type="button"
      className="profile-secondary-button"
      onClick={handleAvatarCancel}
      disabled={avatarUploading}
    >
      <Label>Cancel</Label>
    </button>
  </div>
)}

  <small className="profile-avatar-hint">
    JPG, PNG or WebP · Max 2 MB
  </small>
</div>

            <div className="profile-identity">
              <h2>
                {profile.display_name ||
                  user.user_metadata?.full_name ||
                  "Chess Player"}
                  <PlayerFlair value={profile.flair}/>
              </h2>

              <p>
                {profile.username
                  ? `@${profile.username}`
                  : "Username not set"}
              </p>

              <span className="profile-badge">
                Chess Member
              </span>
              {!editing && (
  <div>
    <button
      className="profile-primary-button"
      onClick={handleEdit}
    >
      <Label>Edit Profile</Label>
    </button>
  </div>
)}
            </div>
          </div>

          {success && (
  <div className="profile-success" role="status">
    {success}
  </div>
)}

{editing && (
  <div className="profile-card">
    <h2 className="profile-section-title">
      <Label>Edit Profile</Label>
    </h2>

    <p className="profile-form-note">
      Information saved here is visible to other users.
    </p>

    <form className="profile-form" onSubmit={handleSave}>
      <div className="profile-form-group">
        <label htmlFor="username"><Label>Username</Label> *</label>

        <input
          id="username"
          name="username"
          type="text"
          value={form.username}
          onChange={handleChange}
          placeholder="Choose a username"
          required
          minLength={3}
          aria-describedby="username-help"
          maxLength={30}
          disabled={saving}
        />
        <small id="username-help"><Label>Required to save. Use 3–30 letters (a–z), numbers or underscores.</Label></small>
      </div>

      <div className="profile-form-group">
        <label htmlFor="display_name"><Label>Display name</Label></label>

        <input
          id="display_name"
          name="display_name"
          type="text"
          value={form.display_name}
          onChange={handleChange}
          placeholder="Enter your display name"
          maxLength={50}
          disabled={saving}
        />
      </div>

      <div className="profile-form-group">
        <label htmlFor="country"><Label>Country</Label></label>

        <input
          id="country"
          name="country"
          type="text"
          value={form.country}
          onChange={handleChange}
          placeholder="Enter your country"
          maxLength={60}
          disabled={saving}
        />
      </div>

      <div className="profile-form-group">
        <label htmlFor="bio"><Label>About me</Label></label>

        <textarea
          id="bio"
          name="bio"
          value={form.bio}
          onChange={handleChange}
          placeholder="Tell us about yourself..."
          maxLength={500}
          rows={5}
          disabled={saving}
        />

        <small>{form.bio.length}/500 characters</small>
      </div>

      {saveError && (
        <p className="profile-save-error" role="alert">
          <Label>{saveError}</Label>
        </p>
      )}

      <div className="profile-form-actions">
        <button
          type="submit"
          className="profile-primary-button"
          disabled={saving}
        >
          <Label>{saving ? "Saving..." : "Save Changes"}</Label>
        </button>

        <button
          type="button"
          className="profile-secondary-button"
          onClick={handleCancel}
          disabled={saving}
        >
          <Label>Cancel</Label>
        </button>
      </div>
    </form>
  </div>
)}

          {!editing && <FlairPicker key={`flair-${user.id}`} profile={profile} onChange={setProfile}/>}
          {!editing && <PlayerStats key={user.id} />}

          <div className="profile-card">
            <h2 className="profile-section-title">
              Personal Information
            </h2>

            <div className="profile-details-grid">
              <div className="profile-detail">
                <span><Label>Username</Label></span>
                <strong>{profile.username || "Not set"}</strong>
              </div>

              <div className="profile-detail">
                <span><Label>Display name</Label></span>
                <strong>{profile.display_name || "Not set"}</strong>
              </div>

              <div className="profile-detail">
                <span><Label>Country</Label></span>
                <strong>{profile.country || "Not set"}</strong>
              </div>

              <div className="profile-detail">
                <span><Label>Member since</Label></span>
                <strong>
                  {new Date(profile.created_at).toLocaleDateString()}
                </strong>
              </div>

              <div className="profile-detail profile-bio">
                <span><Label>About me</Label></span>
                <strong>{profile.bio || "No biography added yet."}</strong>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="profile-card profile-message">
          <p><Label>Profile not found.</Label></p>
        </div>
      )}
    </section>
  );
}
