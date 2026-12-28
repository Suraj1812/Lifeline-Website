/**
 * WhatsApp Business Profile settings — change the public photo, About, description, address,
 * email, website and business category that recipients see on WhatsApp. Reusable: change it
 * anytime, no code needed. Photo can be the Lifeline logo (one click), a custom upload, or a URL.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Save, Image as ImageIcon, Upload, Sparkles } from "lucide-react";
import { useToast } from "@/contexts/ToastContext";
import { uploadWhatsAppTemplateMedia } from "@/services/firebaseStorage";
import {
  whatsappProfileApi,
  WA_VERTICAL_OPTIONS,
  type WhatsAppBusinessProfile,
} from "@/services/whatsappProfileApi";

/** Lifeline heart logo, served publicly from the site root — square 500×500 PNG. */
const LIFELINE_LOGO_URL = `${typeof window !== "undefined" ? window.location.origin : "https://atlifeline.org"}/favicon.png`;

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-1">{label}</label>
      {hint && <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">{hint}</p>}
      {children}
    </div>
  );
}

const INPUT =
  "w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500/50";

export default function WhatsAppProfilePage() {
  const { success, error } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [profile, setProfile] = useState<WhatsAppBusinessProfile>({});
  // Form state
  const [about, setAbout] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [vertical, setVertical] = useState("");
  // Pending photo: a public URL to apply on save (null = leave the current one).
  const [pendingPhotoUrl, setPendingPhotoUrl] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { profile: p } = await whatsappProfileApi.get();
      setProfile(p || {});
      setAbout(p?.about || "");
      setDescription(p?.description || "");
      setAddress(p?.address || "");
      setEmail(p?.email || "");
      setWebsite((p?.websites && p.websites[0]) || "");
      setVertical(p?.vertical || "");
      setPendingPhotoUrl(null);
    } catch (e) {
      error("Couldn't load profile", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setLoading(false);
    }
  }, [error]);

  useEffect(() => {
    void load();
  }, [load]);

  const onPickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadWhatsAppTemplateMedia(file, "IMAGE");
      setPendingPhotoUrl(url);
      success("Photo ready", "Click Save changes to apply it to WhatsApp.");
    } catch (err) {
      error("Upload failed", err instanceof Error ? err.message : "Use a square JPG or PNG under 5MB.");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await whatsappProfileApi.update({
        about,
        description,
        address,
        email,
        vertical,
        websites: website.trim() ? [website.trim()] : [],
        ...(pendingPhotoUrl ? { profilePictureUrl: pendingPhotoUrl } : {}),
      });
      success("Profile updated", "Your WhatsApp business profile is live.");
      await load();
    } catch (e) {
      error("Save failed", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const previewPhoto = pendingPhotoUrl || profile.profile_picture_url || "";

  if (loading) {
    return (
      <div className="flex items-center gap-2 justify-center py-24 text-gray-500">
        <Loader2 className="animate-spin" size={18} /> Loading…
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
          <ImageIcon className="text-green-600 dark:text-green-400" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">WhatsApp Business Profile</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            The photo and details recipients see on WhatsApp. Changes apply to your live number.
          </p>
        </div>
      </div>

      {/* Photo */}
      <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary space-y-4">
        <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-200">Profile photo</h2>
        <div className="flex items-center gap-5 flex-wrap">
          <div className="w-24 h-24 rounded-full overflow-hidden bg-gray-100 dark:bg-dark-bg border border-gray-200 dark:border-dark-border flex items-center justify-center shrink-0">
            {previewPhoto ? (
              <img src={previewPhoto} alt="WhatsApp profile" className="w-full h-full object-cover" />
            ) : (
              <ImageIcon className="text-gray-400" size={28} />
            )}
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setPendingPhotoUrl(LIFELINE_LOGO_URL)}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-green-500 text-white hover:bg-green-600"
              >
                <Sparkles size={15} /> Use Lifeline logo
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-gray-100 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300 hover:bg-gray-200 disabled:opacity-60"
              >
                {uploading ? <Loader2 className="animate-spin" size={15} /> : <Upload size={15} />}
                {uploading ? "Uploading…" : "Upload custom"}
              </button>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png" className="hidden" onChange={onPickFile} />
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 max-w-sm">
              Square JPG or PNG, at least 192×192 (640×640 recommended). WhatsApp crops it to a circle.
            </p>
            {pendingPhotoUrl && (
              <p className="text-xs text-green-600 dark:text-green-400 font-medium">
                New photo selected — click <strong>Save changes</strong> to apply.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Details */}
      <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary space-y-4">
        <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-200">Details</h2>
        <Field label="About" hint="Short tagline under the name (max 139 characters).">
          <input className={INPUT} value={about} maxLength={139} onChange={(e) => setAbout(e.target.value)} placeholder="Transform Your Health" />
        </Field>
        <Field label="Description" hint="Longer business description (max 512 characters).">
          <textarea className={INPUT} rows={3} value={description} maxLength={512} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Business category">
            <select className={INPUT} value={vertical} onChange={(e) => setVertical(e.target.value)}>
              {WA_VERTICAL_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Email">
            <input className={INPUT} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="hello@atlifeline.org" />
          </Field>
        </div>
        <Field label="Website">
          <input className={INPUT} value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://atlifeline.org" />
        </Field>
        <Field label="Address">
          <input className={INPUT} value={address} maxLength={256} onChange={(e) => setAddress(e.target.value)} />
        </Field>
      </div>

      {/* Save */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || uploading}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg font-semibold text-sm bg-green-500 text-white hover:bg-green-600 disabled:opacity-60"
        >
          {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </div>
  );
}
