import { supabase } from "./supabase";
import { getCurrentUser } from "./profile";

export const MAX_AVATAR_SIZE = 2 * 1024 * 1024;

export const ALLOWED_AVATAR_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

export function validateAvatar(file) {
  if (!file) {
    throw new Error("Please select an image.");
  }

  if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
    throw new Error("Only JPEG, PNG and WebP images are allowed.");
  }

  if (file.size > MAX_AVATAR_SIZE) {
    throw new Error("Image size must not exceed 2 MB.");
  }

  if (file.size === 0) {
    throw new Error("The selected image is empty.");
  }

  return true;
}

export async function uploadAvatar(file, expectedUserId) {
  validateAvatar(file);

  const user = await getCurrentUser();

  if (!user) {
    throw new Error("You must sign in first.");
  }

  if (expectedUserId != null && user.id !== expectedUserId) {
    throw new Error("Your session has changed. Please try again.");
  }

  const extensions = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };

  const extension = extensions[file.type];

  const filePath =
    `${user.id}/${crypto.randomUUID()}.${extension}`;

  const { error } = await supabase.storage
    .from("avatars")
    .upload(filePath, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });

  if (error) throw error;

  const { data } = supabase.storage
    .from("avatars")
    .getPublicUrl(filePath);

  return {
    path: filePath,
    url: data.publicUrl,
  };
}

export async function deleteAvatar(filePath) {
  const user = await getCurrentUser();

  if (!user) {
    throw new Error("You must sign in first.");
  }

  if (!filePath.startsWith(`${user.id}/`)) {
    throw new Error("You cannot delete another user's avatar.");
  }

  const { error } = await supabase.storage
    .from("avatars")
    .remove([filePath]);

  if (error) throw error;
}
export function getAvatarPath(avatarUrl, userId) {
  if (!avatarUrl || !userId) return null;

  const { data } = supabase.storage
    .from("avatars")
    .getPublicUrl(`${userId}/`);

  try {
    const avatar = new URL(avatarUrl);
    const base = new URL(data.publicUrl);

    if (avatar.origin !== base.origin) return null;

    if (!avatar.pathname.startsWith(base.pathname)) {
      return null;
    }

    const filename = decodeURIComponent(
      avatar.pathname.slice(base.pathname.length)
    );

    if (!filename || filename.includes("/")) {
      return null;
    }

    return `${userId}/${filename}`;
  } catch {
    return null;
  }
}