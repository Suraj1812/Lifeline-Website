import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Save, Eye, Settings, Zap, Plus } from "lucide-react";
import { firestoreFormsApi } from "../../services/firestoreForms";
import { createEmptyForm, createFormField, generateFormSlug } from "../../types/form";
import type { Form, FormField as FormFieldType, FormFieldType as FieldType } from "../../types/form";
import FormFieldList from "../../components/admin/forms/FormFieldList";
import FormFieldEditor from "../../components/admin/forms/FormFieldEditor";
import FormFieldTypeSelector from "../../components/admin/forms/FormFieldTypeSelector";
import FormSettings from "../../components/admin/forms/FormSettings";
import FormPreview from "../../components/admin/forms/FormPreview";
import FormLogicBuilder from "../../components/admin/forms/FormLogicBuilder";
import { useToast } from "../../contexts/ToastContext";
import { useAuth } from "../../contexts/AuthContext";

type RightPanel = 'editor' | 'settings' | 'preview' | 'logic';

export default function FormEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user } = useAuth();
  const isNew = !id || id === 'new';

  const [form, setForm] = useState<Partial<Form>>(createEmptyForm());
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [showTypeSelector, setShowTypeSelector] = useState(false);
  const [rightPanel, setRightPanel] = useState<RightPanel>('editor');

  useEffect(() => {
    if (!isNew && id) {
      loadForm(id);
    }
  }, [id]);

  const loadForm = async (formId: string) => {
    setLoading(true);
    try {
      const data = await firestoreFormsApi.get(formId);
      setForm(data);
    } catch (error) {
      showToast("Failed to load form", "error");
      navigate("/admin/forms");
    }
    setLoading(false);
  };

  const handleSave = async () => {
    if (!form.name?.trim()) {
      showToast("Form name is required", "error");
      return;
    }

    setSaving(true);
    try {
      if (isNew) {
        const slug = form.slug || generateFormSlug(form.name);
        const created = await firestoreFormsApi.create({
          ...createEmptyForm(),
          ...form,
          slug,
          createdBy: user?.uid,
        } as any);
        showToast("Form created", "success");
        navigate(`/admin/forms/${created.id}`, { replace: true });
      } else {
        await firestoreFormsApi.update(id!, form);
        showToast("Form saved", "success");
      }
    } catch (error: any) {
      showToast(error.message || "Failed to save form", "error");
    }
    setSaving(false);
  };

  const handleAddField = (type: FieldType) => {
    const fields = form.fields || [];
    const newField = createFormField(type, fields.length);
    setForm({ ...form, fields: [...fields, newField] });
    setSelectedFieldId(newField.id);
    setShowTypeSelector(false);
    setRightPanel('editor');
  };

  const handleFieldChange = (fieldId: string, updates: Partial<FormFieldType>) => {
    const fields = (form.fields || []).map(f =>
      f.id === fieldId ? { ...f, ...updates } : f
    );
    setForm({ ...form, fields });
  };

  const handleDeleteField = (fieldId: string) => {
    const fields = (form.fields || []).filter(f => f.id !== fieldId);
    setForm({ ...form, fields });
    if (selectedFieldId === fieldId) setSelectedFieldId(null);
  };

  const handleDuplicateField = (fieldId: string) => {
    const fields = form.fields || [];
    const original = fields.find(f => f.id === fieldId);
    if (!original) return;
    const dup = {
      ...original,
      id: `field_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      key: `${original.key}_copy`,
      order: fields.length,
    };
    setForm({ ...form, fields: [...fields, dup] });
    setSelectedFieldId(dup.id);
  };

  const selectedField = (form.fields || []).find(f => f.id === selectedFieldId);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate("/admin/forms")} className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg">
            <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          </button>
          <div>
            <input
              type="text"
              value={form.name || ""}
              onChange={e => {
                const name = e.target.value;
                const updates: Partial<Form> = { name };
                if (isNew && !form.slug) updates.slug = generateFormSlug(name);
                setForm({ ...form, ...updates });
              }}
              placeholder="Form Name"
              className="text-xl font-bold bg-transparent border-none p-0 text-gray-900 dark:text-white focus:outline-none placeholder-gray-300"
            />
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs text-gray-400">/forms/</span>
              <input
                type="text"
                value={form.slug || ""}
                onChange={e => setForm({ ...form, slug: e.target.value.replace(/[^a-z0-9-]/g, '') })}
                placeholder="form-slug"
                className="text-xs text-gray-500 bg-transparent border-none p-0 focus:outline-none font-mono"
              />
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg font-medium hover:bg-opacity-90 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>

      {/* Description */}
      <input
        type="text"
        value={form.description || ""}
        onChange={e => setForm({ ...form, description: e.target.value })}
        placeholder="Form description (optional)"
        className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
      />

      {/* Panel tabs */}
      <div className="flex gap-1 bg-gray-100 dark:bg-dark-bgTertiary rounded-lg p-1 w-fit">
        {[
          { id: 'editor' as RightPanel, label: 'Editor', icon: null },
          { id: 'settings' as RightPanel, label: 'Settings', icon: Settings },
          { id: 'logic' as RightPanel, label: 'Logic', icon: Zap },
          { id: 'preview' as RightPanel, label: 'Preview', icon: Eye },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setRightPanel(tab.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors
              ${rightPanel === tab.id
                ? 'bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
          >
            {tab.icon && <tab.icon className="w-3.5 h-3.5" />}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Two-panel layout */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left: Field list */}
        <div className="lg:col-span-2 space-y-4">
          <FormFieldList
            fields={form.fields || []}
            selectedId={selectedFieldId}
            onSelect={id => { setSelectedFieldId(id); setRightPanel('editor'); }}
            onReorder={fields => setForm({ ...form, fields })}
            onDelete={handleDeleteField}
            onDuplicate={handleDuplicateField}
          />

          {/* Add field */}
          {showTypeSelector ? (
            <FormFieldTypeSelector
              onSelect={handleAddField}
              onClose={() => setShowTypeSelector(false)}
            />
          ) : (
            <button
              onClick={() => setShowTypeSelector(true)}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-gray-300 dark:border-dark-border rounded-lg text-gray-500 dark:text-gray-400 hover:border-brand-primary hover:text-brand-primary transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Field
            </button>
          )}
        </div>

        {/* Right: Editor/Settings/Preview/Logic */}
        <div className="lg:col-span-3">
          <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-5 sticky top-24">
            {rightPanel === 'editor' && selectedField ? (
              <FormFieldEditor
                field={selectedField}
                onChange={updates => handleFieldChange(selectedField.id, updates)}
              />
            ) : rightPanel === 'editor' && !selectedField ? (
              <div className="text-center py-8 text-gray-400">
                <p className="text-sm">Select a field to edit its properties</p>
              </div>
            ) : rightPanel === 'settings' ? (
              <FormSettings
                settings={form.settings || createEmptyForm().settings}
                theme={form.theme || createEmptyForm().theme}
                onSettingsChange={settings => setForm({ ...form, settings })}
                onThemeChange={theme => setForm({ ...form, theme })}
              />
            ) : rightPanel === 'logic' ? (
              <FormLogicBuilder
                logic={form.logic || []}
                fields={form.fields || []}
                onChange={logic => setForm({ ...form, logic })}
              />
            ) : rightPanel === 'preview' ? (
              <FormPreview form={form} />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
