import { useState, useEffect, lazy, Suspense } from 'react';
import type { ChangeEvent } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Save, Loader2, EyeOff, Info, Plus, Trash2, AlertTriangle } from 'lucide-react';
import { firestoreWorkshopsApi } from '@/services/firestoreWorkshops';
import { ApiError } from '@/services/api';
import { checkStoredHtml, signWorkshopHtmlForApp } from '@/services/workshopHtmlSigning';
import {
  SIGN_FOR_APP_CONFIRMATION,
  adoptLoadedSections,
  ensureRows,
  isCustomSection,
  mergeHtmlSignatures,
  repeatedSectionIds,
  sectionsToApprove,
  sectionsToAutoSign,
  withVerifiedRows,
} from '@/services/workshopHtmlSignatureRules';
import SingleImageUpload from '@/components/admin/SingleImageUpload';
import { useToast } from '@/contexts/ToastContext';
import type { Workshop, WorkshopStatus, WorkshopEmailConfig, CreateWorkshopData } from '@/types/workshop';
import type { WorkshopCustomSection, WorkshopSection } from '@/types/workshopSection';
import { WORKSHOP_SECTION_LIMITS } from '@/types/workshopSection';
import WorkshopSectionsPanel from '@/components/admin/workshops/WorkshopSectionsPanel';

const WorkshopEmailPreview = lazy(() => import('@/components/admin/WorkshopEmailPreview'));

interface FormState {
  title: string;
  heroBadge: string;
  formatLabel: string;
  language: 'en' | 'es';
  shortDescription: string;
  description: string;
  thumbnailUrl: string;
  scheduledDate: string;
  durationMinutes: number;
  instructorName: string;
  instructorTitle: string;
  instructorBio: string;
  instructorAvatarUrl: string;
  hasCoInstructor: boolean;
  coInstructorName: string;
  coInstructorTitle: string;
  coInstructorBio: string;
  coInstructorAvatarUrl: string;
  tags: string;
  meetingLink: string;
  videoUrl: string;
  maxCapacity: string;
  statusOverride: '' | WorkshopStatus;
  isPublished: boolean;
  confirmationSubject: string;
  confirmationBody: string;
  reminderEnabled: boolean;
  reminderSubject: string;
  reminderBody: string;
  postWorkshopEnabled: boolean;
  postWorkshopSubject: string;
  postWorkshopBody: string;
}

const defaultForm: FormState = {
  title: '',
  heroBadge: 'Free Workshop',
  formatLabel: '',
  language: 'en',
  shortDescription: '',
  description: '',
  thumbnailUrl: '',
  scheduledDate: '',
  durationMinutes: 60,
  instructorName: '',
  instructorTitle: '',
  instructorBio: '',
  instructorAvatarUrl: '',
  hasCoInstructor: false,
  coInstructorName: '',
  coInstructorTitle: '',
  coInstructorBio: '',
  coInstructorAvatarUrl: '',
  tags: '',
  meetingLink: '',
  videoUrl: '',
  maxCapacity: '',
  statusOverride: '',
  isPublished: true,
  confirmationSubject: '',
  confirmationBody: '',
  reminderEnabled: false,
  reminderSubject: '',
  reminderBody: '',
  postWorkshopEnabled: false,
  postWorkshopSubject: '',
  postWorkshopBody: '',
};

function toLocalDatetimeString(date: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function workshopToForm(w: Workshop): FormState {
  return {
    title: w.title,
    heroBadge: w.heroBadge || '',
    formatLabel: w.formatLabel || '',
    language: w.language === 'es' ? 'es' : 'en',
    shortDescription: w.shortDescription,
    description: w.description,
    thumbnailUrl: w.thumbnailUrl || '',
    scheduledDate: toLocalDatetimeString(w.scheduledDate),
    durationMinutes: w.durationMinutes,
    instructorName: w.instructor.name,
    instructorTitle: w.instructor.title || '',
    instructorBio: w.instructor.bio || '',
    instructorAvatarUrl: w.instructor.avatarUrl || '',
    hasCoInstructor: !!w.coInstructor,
    coInstructorName: w.coInstructor?.name || '',
    coInstructorTitle: w.coInstructor?.title || '',
    coInstructorBio: w.coInstructor?.bio || '',
    coInstructorAvatarUrl: w.coInstructor?.avatarUrl || '',
    tags: w.tags.join(', '),
    meetingLink: w.meetingLink || '',
    videoUrl: w.videoUrl || '',
    maxCapacity: w.maxCapacity ? String(w.maxCapacity) : '',
    statusOverride: w.statusOverride || '',
    isPublished: w.isPublished,
    confirmationSubject: w.emailConfig?.confirmationSubject || '',
    confirmationBody: w.emailConfig?.confirmationBody || '',
    reminderEnabled: w.emailConfig?.reminderEnabled || false,
    reminderSubject: w.emailConfig?.reminderSubject || '',
    reminderBody: w.emailConfig?.reminderBody || '',
    postWorkshopEnabled: w.emailConfig?.postWorkshopEnabled || false,
    postWorkshopSubject: w.emailConfig?.postWorkshopSubject || '',
    postWorkshopBody: w.emailConfig?.postWorkshopBody || '',
  };
}

export default function WorkshopEditPage() {
  const { workshopId } = useParams<{ workshopId: string }>();
  const navigate = useNavigate();
  const { success, error: showError } = useToast();
  const isNew = !workshopId;

  const [form, setForm] = useState<FormState>(defaultForm);
  // Sections are NOT flattened into FormState: that is a flat scalar map driven by a
  // single handleChange keyed off e.target.name, which an array cannot ride.
  const [sections, setSections] = useState<WorkshopSection[] | undefined>(undefined);
  // Optimistic-lock stamp. `sections` is written as one whole array with no version
  // history, so without this a second admin saving from another tab would send the
  // array as it was on THEIR load — silently destroying a colleague's page build.
  const [loadedUpdatedAt, setLoadedUpdatedAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  // ── Pasted HTML and the mobile app ──
  // The app renders a Custom HTML section only when the server signed that exact HTML,
  // because anyone signed in can write a workshop document. The rules are in
  // services/workshopHtmlSignatureRules.ts; this page keeps the state they need.
  //
  // The sections as the database holds them, as far as this page knows: set on load and
  // after each write. The notice below is about this copy, never about unsaved edits.
  const [storedSections, setStoredSections] = useState<WorkshopSection[] | undefined>(undefined);
  // Rows (in-memory keys, never section ids) whose STORED HTML has verified with the
  // server's public key at some time since the load. What such a row holds now is proven
  // HTML plus edits made on this page, so a save may sign it. HTML that came from the
  // database without a valid signature is never in here, edited or not: it needs a person
  // to approve it with the button.
  const [verifiedHtmlRows, setVerifiedHtmlRows] = useState<ReadonlySet<string>>(() => new Set<string>());
  // The stored Custom HTML sections that do not count as signed for the app.
  const [notSignedStored, setNotSignedStored] = useState<WorkshopCustomSection[]>([]);
  // What went wrong at the last try to sign, and for which workshop. It carries the id
  // because this page stays mounted when a new workshop moves to its own URL after its
  // first save.
  const [appSigningIssue, setAppSigningIssue] = useState<
    { workshopId: string; text: string; signingFailed: boolean } | null
  >(null);
  const [signingForApp, setSigningForApp] = useState(false);

  useEffect(() => {
    if (workshopId) {
      firestoreWorkshopsApi.get(workshopId).then(w => {
        if (w) {
          setForm(workshopToForm(w));
          // Every loaded section gets a row of its own. Nothing read from the database
          // counts as made on this page, and no row is trusted until its HTML verifies.
          const loaded = adoptLoadedSections(w.sections);
          setSections(loaded);
          setLoadedUpdatedAt(w.updatedAt?.getTime() ?? null);
          setStoredSections(loaded);
          setVerifiedHtmlRows(new Set<string>());
        }
        setLoading(false);
      });
    }
  }, [workshopId]);

  // Check the stored copy with the server's public key (async): which HTML does not count
  // as signed (the notice), and which rows hold HTML that verified (trusted from now on).
  useEffect(() => {
    if (!workshopId) {
      setNotSignedStored([]);
      return;
    }
    let cancelled = false;
    checkStoredHtml(workshopId, storedSections)
      .then((result) => {
        if (cancelled) return;
        setNotSignedStored(result.notSigned);
        setVerifiedHtmlRows(prev => withVerifiedRows(prev, result.verified));
      })
      .catch(() => {
        // Not expected. Fail closed: nothing counts as signed and no row becomes trusted.
        if (!cancelled) setNotSignedStored((storedSections ?? []).filter(isCustomSection));
      });
    return () => {
      cancelled = true;
    };
  }, [workshopId, storedSections]);

  /** Every edit of the sections goes through here, so every section on the page has a row. */
  const handleSectionsChange = (next: WorkshopSection[]) => {
    setSections(ensureRows(next));
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    setForm(prev => ({
      ...prev,
      [name]: type === 'number' ? Number(value) : value,
    }));
  };

  const handleToggle = (field: keyof FormState) => {
    setForm(prev => ({ ...prev, [field]: !prev[field] }));
  };

  const buildWorkshopData = (): CreateWorkshopData => {
    const emailConfig: WorkshopEmailConfig = {
      confirmationSubject: form.confirmationSubject || undefined,
      confirmationBody: form.confirmationBody || undefined,
      reminderEnabled: form.reminderEnabled,
      reminderSubject: form.reminderSubject || undefined,
      reminderBody: form.reminderBody || undefined,
      postWorkshopEnabled: form.postWorkshopEnabled,
      postWorkshopSubject: form.postWorkshopSubject || undefined,
      postWorkshopBody: form.postWorkshopBody || undefined,
    };

    return {
      title: form.title.trim(),
      heroBadge: form.heroBadge.trim() || undefined,
      formatLabel: form.formatLabel.trim() || undefined,
      language: form.language,
      shortDescription: form.shortDescription.trim(),
      description: form.description.trim(),
      thumbnailUrl: form.thumbnailUrl || undefined,
      scheduledDate: new Date(form.scheduledDate),
      durationMinutes: form.durationMinutes,
      instructor: {
        name: form.instructorName.trim(),
        title: form.instructorTitle.trim() || null,
        bio: form.instructorBio.trim() || null,
        avatarUrl: form.instructorAvatarUrl || null,
      },
      coInstructor: form.hasCoInstructor && form.coInstructorName.trim()
        ? {
            name: form.coInstructorName.trim(),
            title: form.coInstructorTitle.trim() || null,
            bio: form.coInstructorBio.trim() || null,
            avatarUrl: form.coInstructorAvatarUrl || null,
          }
        : undefined,
      tags: form.tags.split(',').map(t => t.trim()).filter(Boolean),
      meetingLink: form.meetingLink.trim() || undefined,
      videoUrl: form.videoUrl.trim() || undefined,
      maxCapacity: form.maxCapacity ? Number(form.maxCapacity) : undefined,
      statusOverride: (form.statusOverride as WorkshopStatus) || undefined,
      isPublished: form.isPublished,
      emailConfig,
      // Always sent, so `'sections' in data` in the service is always true and an
      // author who deletes every section actually clears the field. On a legacy
      // workshop this is `undefined`, which the service maps to null and the read
      // path maps back to undefined — a harmless no-op that preserves the
      // never-authored state. Do not "fix" it to `?? []`: that would turn every
      // legacy workshop into an authored-but-empty one and kill the fallback body.
      sections,
    };
  };

  /**
   * Have the server sign `toSign` for the mobile app and store the signatures. `stored` is
   * the sections array as the database holds it, and `toSign` are members of it. Never
   * throws: a failure leaves the workshop saved and shows the notice with the button.
   */
  const signHtmlForApp = async (
    id: string,
    stored: WorkshopSection[] | undefined,
    toSign: WorkshopCustomSection[]
  ) => {
    if (!stored || toSign.length === 0) {
      setStoredSections(stored);
      return;
    }
    try {
      const signedSections = await signWorkshopHtmlForApp(id, stored, toSign);
      setStoredSections(signedSections);
      // Merge, do not replace: the HTML may have been edited again while this ran, and a
      // signature must only sit on the HTML it was made for.
      setSections(prev => mergeHtmlSignatures(prev, signedSections));
      setAppSigningIssue(null);
    } catch (err: unknown) {
      console.error('Error signing workshop HTML for the app:', err);
      const code = err instanceof ApiError ? err.message : '';
      setStoredSections(stored);
      setAppSigningIssue({
        workshopId: id,
        signingFailed: true,
        text:
          code === 'not_a_signer'
            ? 'Your account is not on the list of people who can sign HTML for the app. Ask an administrator.'
            : code === 'token_revoked'
              ? 'Your sign-in is no longer valid for signing. Sign out, sign in again, then save or press the button again.'
              : code === 'signer_check_unavailable'
                ? 'The server could not check your sign-in just now. Try again in a minute.'
                : code === 'signing_not_configured'
                  ? 'Signing is not set up on the server yet.'
                  : code === 'rate_limited'
                    ? 'Too many tries. Wait a minute, then try again.'
                    : 'The signing did not work. Try again.',
      });
    }
  };

  /**
   * The "Sign for the app" button: a person approves stored HTML that has no valid
   * signature. For HTML that came from the database without a valid signature this is the
   * only way to get it signed, also after it was edited on this page.
   */
  const handleSignForApp = async () => {
    if (!workshopId) return;
    if (!window.confirm(SIGN_FOR_APP_CONFIRMATION)) return;
    setSigningForApp(true);
    try {
      const current = await firestoreWorkshopsApi.get(workshopId);
      const currentStamp = current?.updatedAt?.getTime() ?? null;
      // Same guard as handleSave. Signing ends with a write and a new stamp, so going on
      // here would let the next save overwrite a colleague's work without a warning.
      if (loadedUpdatedAt !== null && currentStamp !== null && currentStamp !== loadedUpdatedAt) {
        showError(
          'Someone else saved this workshop',
          'It was changed somewhere else after you opened it. Reload the page to get the latest version, then sign it.'
        );
        return;
      }
      if (!current) {
        setAppSigningIssue({
          workshopId,
          signingFailed: false,
          text: 'The workshop could not be loaded. Check your connection, then try again.',
        });
        return;
      }
      // What is signed is the HTML this page loaded and shows — never the copy just read
      // above. Anyone can write the database, also between the load and this click, and a
      // person can only approve what is on their screen.
      // Never a section whose id another section carries, and never unsaved HTML.
      const { notSigned } = await checkStoredHtml(workshopId, storedSections);
      const toSign = sectionsToApprove(notSigned, storedSections, sections);
      if (toSign.length === 0) {
        setAppSigningIssue({
          workshopId,
          signingFailed: false,
          text: 'No HTML section can be signed now.',
        });
        return;
      }
      await signHtmlForApp(workshopId, storedSections, toSign);
      const saved = await firestoreWorkshopsApi.get(workshopId);
      setLoadedUpdatedAt(saved?.updatedAt?.getTime() ?? null);
    } finally {
      setSigningForApp(false);
    }
  };

  const handleSave = async (asDraft = false) => {
    if (!form.title.trim()) { showError('Validation', 'Title is required'); return; }
    if (!form.scheduledDate) { showError('Validation', 'Scheduled date is required'); return; }
    if (!form.instructorName.trim()) { showError('Validation', 'Host name is required'); return; }
    if (form.hasCoInstructor && !form.coInstructorName.trim()) { showError('Validation', 'Second host name is required — remove the second host if it is not needed'); return; }

    setSaving(true);
    try {
      const data = buildWorkshopData();
      data.isPublished = !asDraft;
      if (isNew) {
        const created = await firestoreWorkshopsApi.create(data);
        // Created first, so it has an id: the signature is bound to that id. Only
        // sections made on this page are signed here.
        await signHtmlForApp(created.id, data.sections, sectionsToAutoSign(data.sections, verifiedHtmlRows));
        success('Workshop Created', asDraft ? 'Saved as draft.' : 'The workshop has been published.');
        // Move to the saved workshop's own URL rather than back to the list, so the
        // section builder survives the first save. `replace` keeps Back sane.
        navigate(`/admin/workshops-admin/${created.id}`, { replace: true });
      } else {
        // Optimistic lock. Re-read before writing: if the document moved since this
        // page loaded, someone else saved in the meantime and our whole `sections`
        // array would overwrite theirs. Refuse rather than silently win — there is
        // no version history to recover from.
        const current = await firestoreWorkshopsApi.get(workshopId!);
        const currentStamp = current?.updatedAt?.getTime() ?? null;
        if (loadedUpdatedAt !== null && currentStamp !== null && currentStamp !== loadedUpdatedAt) {
          showError(
            'Someone else saved this workshop',
            'It was changed somewhere else after you opened it. Reload the page to get the latest version, then reapply your changes — saving now would overwrite theirs.'
          );
          return;
        }
        await firestoreWorkshopsApi.update(workshopId!, data);
        // Signed here: only sections made on this page, and edits of HTML whose stored
        // signature had verified. Before the re-stamp below: storing the signatures is
        // one more write.
        await signHtmlForApp(workshopId!, data.sections, sectionsToAutoSign(data.sections, verifiedHtmlRows));
        // Re-stamp so a second save in the same session is not rejected by our own write.
        const saved = await firestoreWorkshopsApi.get(workshopId!);
        setLoadedUpdatedAt(saved?.updatedAt?.getTime() ?? null);
        success('Workshop Updated', asDraft ? 'Saved as draft.' : 'Changes have been saved.');
        // Deliberately NOT navigating away: this page now hosts the section builder,
        // and bouncing to the list on every save would lose the selected section and
        // the scroll position.
      }
    } catch (err: unknown) {
      console.error('Error saving workshop:', err);
      showError('Save Failed', err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const hostNamesPreview = [form.instructorName, form.hasCoInstructor ? form.coInstructorName : '']
    .map(n => n.trim())
    .filter(Boolean)
    .join(' & ');

  // What the "Sign for the app" button can sign now. A section whose id another section
  // carries is never signed, and neither is HTML with unsaved changes.
  const htmlToApprove = sectionsToApprove(notSignedStored, storedSections, sections);
  const repeatedStoredIds = repeatedSectionIds(storedSections);
  const repeatedShownIds = repeatedSectionIds(sections);
  const htmlBlockedByRepeatedId = notSignedStored.some(
    s => repeatedStoredIds.has(s.id) || repeatedShownIds.has(s.id)
  );

  const emailVariables = ['{{firstName}}', '{{workshopTitle}}', '{{workshopDate}}', '{{meetingLink}}', '{{duration}}', '{{hostNames}}'];

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            to="/admin/workshops-admin"
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          </Link>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            {isNew ? 'Create Workshop' : 'Edit Workshop'}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => handleSave(true)}
            disabled={saving || signingForApp}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors border border-gray-300 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <EyeOff className="w-4 h-4" />}
            Save as Draft
          </button>
          <button
            onClick={() => handleSave(false)}
            disabled={saving || signingForApp}
            className="flex items-center gap-2 px-5 py-2 bg-brand-primary text-white rounded-lg font-medium hover:bg-opacity-90 transition-colors disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? 'Saving...' : isNew ? 'Publish' : 'Save'}
          </button>
        </div>
      </div>

      {/* Basic Info */}
      <section className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Basic Info</h2>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Title *</label>
          <input
            name="title"
            value={form.title}
            onChange={handleChange}
            className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Short Description</label>
          <textarea
            name="shortDescription"
            value={form.shortDescription}
            onChange={handleChange}
            rows={2}
            className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
          />
          <p className="text-xs text-gray-400 mt-1">{form.shortDescription.length} characters</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
          <textarea
            name="description"
            value={form.description}
            onChange={handleChange}
            rows={6}
            className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
          />
          <p className="text-xs text-gray-400 mt-1">
            Keep this filled in even once Page content is built: it is what search engines and
            social previews show, and it is the page body for workshops with no sections yet.
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Tags (comma separated)</label>
          <input
            name="tags"
            value={form.tags}
            onChange={handleChange}
            placeholder="wellness, meditation, health"
            className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Hero badge</label>
            <input
              name="heroBadge"
              value={form.heroBadge}
              onChange={handleChange}
              maxLength={40}
              placeholder="Free Workshop"
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
            <p className="text-xs text-gray-400 mt-1">Small pill above the title. Leave blank to hide it.</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Format label</label>
            <input
              name="formatLabel"
              value={form.formatLabel}
              onChange={handleChange}
              maxLength={40}
              placeholder="Zoom"
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
            <p className="text-xs text-gray-400 mt-1">Shown beside the date and duration. Leave blank to hide it.</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Page language</label>
            <select
              name="language"
              value={form.language}
              onChange={handleChange}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            >
              <option value="en">English</option>
              <option value="es">Español</option>
            </select>
            <p className="text-xs text-gray-400 mt-1">Language of the buttons, form and dates on the public page.</p>
          </div>
        </div>
      </section>

      {/* Page content — the orderable CMS band between the hero and the hosts. */}
      <section className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 shadow-sm">
        {notSignedStored.length > 0 && !isNew && (
          <div
            role="status"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700/50 dark:bg-amber-900/20 dark:text-amber-200"
          >
            <div className="flex min-w-0 flex-1 gap-2">
              <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p>
                  {appSigningIssue?.workshopId === workshopId && appSigningIssue.signingFailed ? 'Saved. ' : ''}
                  The app will show a website link for the HTML section until it is signed.
                </p>
                {htmlBlockedByRepeatedId ? (
                  <p className="mt-1">
                    Two sections share one id. Delete one of them, then save. Until then that HTML
                    cannot be signed.
                  </p>
                ) : (
                  htmlToApprove.length === 0 && (
                    <p className="mt-1">Save the workshop first. The HTML has changes that are not saved yet.</p>
                  )
                )}
                {appSigningIssue?.workshopId === workshopId && <p className="mt-1">{appSigningIssue.text}</p>}
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignForApp}
              disabled={saving || signingForApp || htmlToApprove.length === 0}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-amber-400 px-3 py-2 text-sm font-medium hover:bg-amber-100 disabled:opacity-50 dark:border-amber-600 dark:hover:bg-amber-900/40"
            >
              {signingForApp && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign for the app
            </button>
          </div>
        )}
        <WorkshopSectionsPanel
          sections={sections}
          onChange={handleSectionsChange}
          workshopId={workshopId}
          verifiedHtmlRows={verifiedHtmlRows}
        />
      </section>

      {/* Schedule */}
      <section className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Schedule</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Date & Time *</label>
            <input
              type="datetime-local"
              name="scheduledDate"
              value={form.scheduledDate}
              onChange={handleChange}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Duration (min)</label>
            <input
              type="number"
              name="durationMinutes"
              value={form.durationMinutes}
              onChange={handleChange}
              min={15}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Max Capacity</label>
            <input
              type="number"
              name="maxCapacity"
              value={form.maxCapacity}
              onChange={handleChange}
              placeholder="Unlimited"
              min={1}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
          </div>
        </div>
      </section>

      {/* Hosts */}
      <section className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Hosts</h2>

        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Host 1</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Name *</label>
              <input
                name="instructorName"
                value={form.instructorName}
                onChange={handleChange}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Title</label>
              <input
                name="instructorTitle"
                value={form.instructorTitle}
                onChange={handleChange}
                placeholder="e.g. Wellness Coach"
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Bio</label>
            <textarea
              name="instructorBio"
              value={form.instructorBio}
              onChange={handleChange}
              rows={3}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
          </div>
          <SingleImageUpload
            value={form.instructorAvatarUrl || undefined}
            onChange={url => setForm(prev => ({ ...prev, instructorAvatarUrl: url || '' }))}
            folder="workshops/instructors"
            label="Host Photo"
            aspectRatio="square"
            compact
          />
        </div>

        {form.hasCoInstructor ? (
          <div className="space-y-4 pt-4 border-t border-gray-200 dark:border-dark-border">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Host 2</p>
              <button
                type="button"
                onClick={() => setForm(prev => ({
                  ...prev,
                  hasCoInstructor: false,
                  coInstructorName: '',
                  coInstructorTitle: '',
                  coInstructorBio: '',
                  coInstructorAvatarUrl: '',
                }))}
                className="flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-700 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Name *</label>
                <input
                  name="coInstructorName"
                  value={form.coInstructorName}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Title</label>
                <input
                  name="coInstructorTitle"
                  value={form.coInstructorTitle}
                  onChange={handleChange}
                  placeholder="e.g. Nutritionist"
                  className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Bio</label>
              <textarea
                name="coInstructorBio"
                value={form.coInstructorBio}
                onChange={handleChange}
                rows={3}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              />
            </div>
            <SingleImageUpload
              value={form.coInstructorAvatarUrl || undefined}
              onChange={url => setForm(prev => ({ ...prev, coInstructorAvatarUrl: url || '' }))}
              folder="workshops/instructors"
              label="Host 2 Photo"
              aspectRatio="square"
              compact
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setForm(prev => ({ ...prev, hasCoInstructor: true }))}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-brand-primary dark:text-brand-accent border border-dashed border-gray-300 dark:border-dark-border rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors w-full justify-center"
          >
            <Plus className="w-4 h-4" />
            Add a second host
          </button>
        )}
      </section>

      {/* Links */}
      <section className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Links</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Meeting Link (Zoom, Google Meet)</label>
            <input
              name="meetingLink"
              value={form.meetingLink}
              onChange={handleChange}
              placeholder="https://zoom.us/j/..."
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Recording URL (post-session)</label>
            <input
              name="videoUrl"
              value={form.videoUrl}
              onChange={handleChange}
              placeholder="https://youtube.com/..."
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
          </div>
        </div>
      </section>

      {/* Email Configuration */}
      <section className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Email Configuration</h2>

        <div className="flex items-start gap-2 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-sm text-blue-700 dark:text-blue-300">
          <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <p>Registrants will receive a confirmation email upon registration. Customize the template below or leave blank for the default template.</p>
        </div>

        <div className="flex flex-wrap gap-2 mb-2">
          <span className="text-xs text-gray-500">Available variables:</span>
          {emailVariables.map(v => (
            <code key={v} className="px-1.5 py-0.5 bg-gray-100 dark:bg-dark-bg rounded text-xs text-gray-600 dark:text-gray-400">{v}</code>
          ))}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Confirmation Email Subject</label>
          <input
            name="confirmationSubject"
            value={form.confirmationSubject}
            onChange={handleChange}
            placeholder="You're registered for {{workshopTitle}}"
            className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Confirmation Email Body (HTML)</label>
          <textarea
            name="confirmationBody"
            value={form.confirmationBody}
            onChange={handleChange}
            rows={8}
            placeholder="<p>Hi {{firstName}},</p><p>You're registered for {{workshopTitle}} on {{workshopDate}}.</p>"
            className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white font-mono text-sm focus:ring-2 focus:ring-brand-primary focus:border-transparent"
          />
        </div>

        <Suspense fallback={null}>
          <WorkshopEmailPreview
            emailType="confirmation"
            workshopTitle={form.title}
            scheduledDate={form.scheduledDate}
            durationMinutes={form.durationMinutes}
            meetingLink={form.meetingLink || undefined}
            customSubject={form.confirmationSubject || undefined}
            customBody={form.confirmationBody || undefined}
                hostNames={hostNamesPreview}
          />
        </Suspense>

        <div className="border-t border-gray-200 dark:border-dark-border pt-4">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={form.reminderEnabled}
              onChange={() => handleToggle('reminderEnabled')}
              className="w-4 h-4 rounded border-gray-300 text-brand-primary focus:ring-brand-primary/20"
            />
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Enable Reminder Email (1 hour before)</span>
          </label>
        </div>

        {form.reminderEnabled && (
          <div className="space-y-4 pl-7">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Reminder Subject</label>
              <input
                name="reminderSubject"
                value={form.reminderSubject}
                onChange={handleChange}
                placeholder="{{workshopTitle}} starts in 1 hour!"
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Reminder Body (HTML)</label>
              <textarea
                name="reminderBody"
                value={form.reminderBody}
                onChange={handleChange}
                rows={6}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white font-mono text-sm focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              />
            </div>

            <Suspense fallback={null}>
              <WorkshopEmailPreview
                emailType="reminder"
                workshopTitle={form.title}
                scheduledDate={form.scheduledDate}
                durationMinutes={form.durationMinutes}
                meetingLink={form.meetingLink || undefined}
                customSubject={form.reminderSubject || undefined}
                customBody={form.reminderBody || undefined}
                hostNames={hostNamesPreview}
              />
            </Suspense>
          </div>
        )}

        {/* Post-Workshop Follow-up Email */}
        <div className="border-t border-gray-200 dark:border-dark-border pt-4">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={form.postWorkshopEnabled}
              onChange={() => handleToggle('postWorkshopEnabled')}
              className="w-4 h-4 rounded border-gray-300 text-brand-primary focus:ring-brand-primary/20"
            />
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Enable Post-Workshop Follow-up Email</span>
          </label>
          <p className="text-xs text-gray-400 mt-1 ml-7">Sent to all registrants 2 hours after the workshop ends.</p>
        </div>

        {form.postWorkshopEnabled && (
          <div className="space-y-4 pl-7">
            <div className="flex flex-wrap gap-2 mb-2">
              <span className="text-xs text-gray-500">Additional variables:</span>
              <code className="px-1.5 py-0.5 bg-gray-100 dark:bg-dark-bg rounded text-xs text-gray-600 dark:text-gray-400">{'{{videoUrl}}'}</code>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Post-Workshop Subject</label>
              <input
                name="postWorkshopSubject"
                value={form.postWorkshopSubject}
                onChange={handleChange}
                placeholder="Thank you for attending {{workshopTitle}}"
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Post-Workshop Body (HTML)</label>
              <textarea
                name="postWorkshopBody"
                value={form.postWorkshopBody}
                onChange={handleChange}
                rows={8}
                placeholder="<p>Hi {{firstName}},</p><p>Thank you for attending {{workshopTitle}}!</p><p>Here's the recording: {{videoUrl}}</p>"
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white font-mono text-sm focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              />
            </div>

            <Suspense fallback={null}>
              <WorkshopEmailPreview
                emailType="postWorkshop"
                workshopTitle={form.title}
                scheduledDate={form.scheduledDate}
                durationMinutes={form.durationMinutes}
                videoUrl={form.videoUrl || undefined}
                customSubject={form.postWorkshopSubject || undefined}
                customBody={form.postWorkshopBody || undefined}
                hostNames={hostNamesPreview}
              />
            </Suspense>
          </div>
        )}
      </section>

      {/* Media */}
      <section className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Thumbnail</h2>
        <SingleImageUpload
          value={form.thumbnailUrl || undefined}
          onChange={url => setForm(prev => ({ ...prev, thumbnailUrl: url || '' }))}
          folder="workshops/thumbnails"
          label="Workshop Thumbnail"
          aspectRatio="video"
        />
      </section>

      {/* Status Override */}
      <section className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Advanced</h2>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Status Override</label>
          <select
            name="statusOverride"
            value={form.statusOverride}
            onChange={handleChange}
            className="w-full max-w-xs px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
          >
            <option value="">Auto (based on date/time)</option>
            <option value="upcoming">Upcoming</option>
            <option value="live">Live</option>
            <option value="past">Past</option>
          </select>
          <p className="text-xs text-gray-400 mt-1">Override the automatic status calculation.</p>
        </div>
      </section>

      {/* Bottom save bar */}
      <div className="flex items-center justify-between pb-8">
        <Link to="/admin/workshops-admin" className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200">
          Cancel
        </Link>
        <div className="flex items-center gap-3">
          <button
            onClick={() => handleSave(true)}
            disabled={saving || signingForApp}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors border border-gray-300 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <EyeOff className="w-4 h-4" />}
            Save as Draft
          </button>
          <button
            onClick={() => handleSave(false)}
            disabled={saving || signingForApp}
            className="flex items-center gap-2 px-6 py-2.5 bg-brand-primary text-white rounded-lg font-medium hover:bg-opacity-90 transition-colors disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {isNew ? 'Publish' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
