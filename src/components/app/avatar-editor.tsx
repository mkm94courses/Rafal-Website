"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/client";
import { createAvatarUpload, removeAvatar, saveAvatar } from "@/app/actions/trainee";
import { createSupabaseBrowser } from "@/lib/supabase/client";
import { STORAGE_BUCKET } from "@/lib/env";
import { AvatarInput } from "@/components/ui/avatar-input";
import { confirmDialog, toast } from "@/components/ui/notify";

/**
 * The signed-in trainee's own photo: pick → crop (1:1, round) → upload straight to storage → save.
 * Used on the account page and on the "subscription not active" screen.
 */
export function AvatarEditor({
  src,
  name,
  size,
  tone,
  menu,
  className,
  children,
}: {
  src: string | null;
  name: string;
  size?: "md" | "lg" | "xl";
  tone?: "default" | "onPhoto";
  menu?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const { t } = useI18n();
  const a = t.avatar;
  const router = useRouter();
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, start] = useTransition();

  const upload = (file: File) =>
    start(async () => {
      const local = URL.createObjectURL(file);
      setPreview(local);
      try {
        const target = await createAvatarUpload();
        if (!target.ok) throw new Error(target.error);
        const { error } = await createSupabaseBrowser().storage.from(STORAGE_BUCKET).uploadToSignedUrl(target.path, target.token, file, { contentType: "image/jpeg" });
        if (error) throw error;
        const saved = await saveAvatar(target.path);
        if (!saved.ok) throw new Error(saved.error);
        router.refresh();
        toast(a.saved, { tone: "success", key: "avatar" });
      } catch {
        setPreview(null);
        toast(a.failed, { tone: "error", key: "avatar" });
      }
    });

  const remove = async () => {
    const ok = await confirmDialog({ title: a.remove, confirmLabel: a.remove, cancelLabel: a.cancel, tone: "danger" });
    if (!ok) return;
    start(async () => {
      const res = await removeAvatar();
      if (!res.ok) return void toast(a.failed, { tone: "error", key: "avatar" });
      setPreview(null);
      router.refresh();
      toast(a.removed, { tone: "success", key: "avatar" });
    });
  };

  return (
    <AvatarInput src={preview ?? src} name={name} onChange={upload} onRemove={remove} busy={busy} size={size} tone={tone} menu={menu} className={className}>
      {children}
    </AvatarInput>
  );
}
