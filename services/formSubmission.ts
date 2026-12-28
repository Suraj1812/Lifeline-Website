/**
 * Form Submission Service
 * Handles public form submission: validation, file upload, and data persistence
 */
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage } from "./firebase";
import { firestoreFormsApi } from "./firestoreForms";
import { validateFormFields, computeVisibleFields } from "./formValidation";
import { captureUTMParams } from "@/services/journeySession";
import type { Form, FormSubmissionFile } from "../types/form";

export interface SubmissionResult {
  success: boolean;
  submissionId?: string;
  errors?: Record<string, string>;
  message?: string;
}

export async function submitForm(
  form: Form,
  values: Record<string, any>,
  fileInputs: { fieldKey: string; file: File }[]
): Promise<SubmissionResult> {
  // Compute visible fields for validation
  const visibleFields = computeVisibleFields(form.fields, form.logic, values);

  // Validate
  const fieldErrors = validateFormFields(form.fields, values, visibleFields);
  if (fieldErrors.length > 0) {
    const errors: Record<string, string> = {};
    fieldErrors.forEach(e => { errors[e.fieldKey] = e.message; });
    return { success: false, errors };
  }

  // Upload files
  const uploadedFiles: FormSubmissionFile[] = [];
  for (const { fieldKey, file } of fileInputs) {
    const storagePath = `form_submissions/${form.id}/${Date.now()}_${file.name}`;
    if (storage) {
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, file);
      const downloadUrl = await getDownloadURL(storageRef);
      uploadedFiles.push({
        fieldKey,
        storagePath,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type,
        downloadUrl,
      });
    }
  }

  // Find email value
  const emailField = form.fields.find(f => f.type === 'email');
  const submitterEmail = emailField ? String(values[emailField.key]).toLowerCase().trim() : undefined;

  // Get UTM params (uses sessionStorage persistence for SPA navigation)
  const utmParams = captureUTMParams();

  // Create submission
  const submission = await firestoreFormsApi.createSubmission({
    formId: form.id,
    formName: form.name,
    data: values,
    files: uploadedFiles,
    status: 'complete',
    submittedAt: new Date().toISOString(),
    submitterEmail,
    utmSource: utmParams.utmSource || undefined,
    utmMedium: utmParams.utmMedium || undefined,
    utmCampaign: utmParams.utmCampaign || undefined,
  });

  return { success: true, submissionId: submission.id };
}
