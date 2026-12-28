/**
 * AutomationBuilder Component
 * Visual rule builder for creating CRM automations with if/else branching
 */
import { useState } from "react";
import type { ElementType } from "react";
import {
  Plus,
  Trash2,
  ArrowDown,
  Clock,
  Mail,
  Tag,
  ArrowRightCircle,
  ArrowRight,
  UserCheck,
  MessageSquare,
  MessageCircle,
  GitBranch,
  Timer,
  Globe,
  ChevronDown,
  ChevronUp,
  Variable,
} from "lucide-react";
import type {
  CRMAutomation,
  AutomationAction,
  AutomationTrigger,
  AutomationTriggerType,
  AutomationActionType,
  AutomationCondition,
  ConditionOperator,
} from "../../../types/automation";
import {
  TRIGGER_TYPES,
  ACTION_TYPES,
  AUTOMATION_TEMPLATES,
  CONDITION_FIELDS,
  EMAIL_VARIABLES,
  formatWaitDuration,
} from "../../../types/automation";
import { LEAD_STAGES, LEAD_SOURCES } from "../../../types/lead";

interface AutomationBuilderProps {
  automation: Partial<CRMAutomation>;
  onChange: (automation: Partial<CRMAutomation>) => void;
  disabled?: boolean;
}

const ACTION_ICONS: Record<AutomationActionType, ElementType> = {
  "send-email": Mail,
  "send-sms": MessageSquare,
  "send-whatsapp": MessageCircle,
  "add-tag": Tag,
  "remove-tag": Tag,
  "change-stage": ArrowRight,
  "assign-to": UserCheck,
  "create-task": Clock,
  "wait": Timer,
  "check-condition": GitBranch,
  "webhook": Globe,
};

export default function AutomationBuilder({
  automation,
  onChange,
  disabled = false,
}: AutomationBuilderProps) {
  const [showTemplates, setShowTemplates] = useState(false);
  const [showVariables, setShowVariables] = useState<string | null>(null);

  const updateTrigger = (updates: Partial<AutomationTrigger>) => {
    onChange({
      ...automation,
      trigger: { ...automation.trigger!, ...updates },
    });
  };

  const addCondition = () => {
    updateTrigger({
      conditions: [...(automation.trigger?.conditions || []), { field: "source", operator: "equals" as ConditionOperator, value: "" }],
    });
  };

  const updateCondition = (index: number, updates: Partial<AutomationCondition>) => {
    const conditions = [...(automation.trigger?.conditions || [])];
    conditions[index] = { ...conditions[index], ...updates };
    updateTrigger({ conditions });
  };

  const removeCondition = (index: number) => {
    const conditions = [...(automation.trigger?.conditions || [])];
    conditions.splice(index, 1);
    updateTrigger({ conditions });
  };

  const addAction = (type: AutomationActionType) => {
    const newAction: AutomationAction = {
      id: `action_${Date.now()}`,
      type,
      config: getDefaultConfig(type),
      order: automation.actions?.length || 0,
    };
    onChange({ ...automation, actions: [...(automation.actions || []), newAction] });
  };

  const updateAction = (index: number, updates: Partial<AutomationAction>) => {
    const actions = [...(automation.actions || [])];
    actions[index] = { ...actions[index], ...updates };
    onChange({ ...automation, actions });
  };

  const removeAction = (index: number) => {
    const actions = [...(automation.actions || [])];
    actions.splice(index, 1);
    onChange({ ...automation, actions });
  };

  const loadTemplate = (templateId: string) => {
    const template = AUTOMATION_TEMPLATES.find(t => t.id === templateId);
    if (template) {
      onChange({
        ...automation,
        name: template.name,
        description: template.description,
        trigger: template.trigger,
        actions: template.actions.map((a, i) => ({ ...a, id: `action_${Date.now()}_${i}` })),
      });
      setShowTemplates(false);
    }
  };

  const getDefaultConfig = (type: AutomationActionType): Record<string, unknown> => {
    switch (type) {
      case "send-email": return { subject: "", body: "" };
      case "send-whatsapp": return { templateId: "", templateName: "" };
      case "add-tag": case "remove-tag": return { tagName: "" };
      case "change-stage": return { toStage: "contacted" };
      case "assign-to": return { userId: "", userName: "" };
      case "wait": return { minutes: 60, unit: "hours", displayValue: 1 };
      case "check-condition": return { field: "tags", operator: "has-tag", value: "", trueBranch: [], falseBranch: [] };
      case "webhook": return { url: "", method: "POST" };
      default: return {};
    }
  };

  return (
    <div className="space-y-6">
      {/* Template selector */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setShowTemplates(!showTemplates)}
          disabled={disabled}
          className="text-sm text-brand-primary hover:underline disabled:opacity-50"
        >
          Load from template
        </button>
        {showTemplates && (
          <select
            onChange={(e) => e.target.value && loadTemplate(e.target.value)}
            className="text-sm px-2 py-1 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg"
          >
            <option value="">Select template...</option>
            {AUTOMATION_TEMPLATES.map(t => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        )}
      </div>

      {/* ─── TRIGGER Section ─── */}
      <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
        <h3 className="font-medium text-blue-900 dark:text-blue-300 mb-3 text-sm uppercase tracking-wide">
          When (Trigger)
        </h3>

        <div className="space-y-3">
          <select
            value={automation.trigger?.type || "lead-created"}
            onChange={(e) => updateTrigger({ type: e.target.value as AutomationTriggerType })}
            disabled={disabled}
            className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
              bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm
              focus:outline-none focus:ring-2 focus:ring-blue-500/50 disabled:opacity-50"
          >
            {TRIGGER_TYPES.map(type => (
              <option key={type.id} value={type.id}>{type.label} - {type.description}</option>
            ))}
          </select>

          {/* Conditions */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-gray-600 dark:text-gray-400">Conditions (optional)</span>
              <button
                type="button"
                onClick={addCondition}
                disabled={disabled}
                className="text-xs text-blue-600 hover:underline disabled:opacity-50"
              >
                + Add condition
              </button>
            </div>
            {(automation.trigger?.conditions || []).map((condition, index) => (
              <ConditionRow
                key={index}
                condition={condition}
                onChange={(updates) => updateCondition(index, updates)}
                onRemove={() => removeCondition(index)}
                disabled={disabled}
                triggerType={automation.trigger?.type}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="flex justify-center"><ArrowDown className="w-5 h-5 text-gray-300" /></div>

      {/* ─── ACTIONS Section ─── */}
      <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
        <h3 className="font-medium text-green-900 dark:text-green-300 mb-3 text-sm uppercase tracking-wide">
          Then (Actions)
        </h3>

        <div className="space-y-3">
          {(automation.actions || []).map((action, index) => (
            <ActionItem
              key={action.id}
              action={action}
              onUpdate={(updates) => updateAction(index, updates)}
              onRemove={() => removeAction(index)}
              disabled={disabled}
              showVariables={showVariables}
              setShowVariables={setShowVariables}
            />
          ))}

          {/* Add action buttons */}
          <div className="flex flex-wrap gap-2 pt-2">
            {ACTION_TYPES.filter(a => a.id !== 'send-sms' && a.id !== 'create-task').map(actionType => {
              const Icon = ACTION_ICONS[actionType.id];
              return (
                <button
                  key={actionType.id}
                  type="button"
                  onClick={() => addAction(actionType.id)}
                  disabled={disabled}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-white dark:bg-dark-bg
                    border border-gray-200 dark:border-dark-border rounded-lg
                    hover:border-green-500 hover:text-green-600 transition-colors disabled:opacity-50"
                >
                  <Plus className="w-3 h-3" />
                  <Icon className="w-3 h-3" />
                  {actionType.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Sub-components ───

function ConditionRow({
  condition,
  onChange,
  onRemove,
  disabled,
  triggerType,
}: {
  condition: AutomationCondition;
  onChange: (updates: Partial<AutomationCondition>) => void;
  onRemove: () => void;
  disabled?: boolean;
  triggerType?: AutomationTriggerType;
}) {
  // For tag-added trigger, show tagAdded field option
  const fields = triggerType === 'tag-added'
    ? [{ value: 'tagAdded', label: 'Tag Added', type: 'string' as const }, ...CONDITION_FIELDS]
    : triggerType === 'stage-changed'
      ? [{ value: 'toStage', label: 'To Stage', type: 'string' as const }, { value: 'fromStage', label: 'From Stage', type: 'string' as const }, ...CONDITION_FIELDS]
      : CONDITION_FIELDS;

  return (
    <div className="flex gap-2 mb-2 items-center">
      <select
        value={condition.field}
        onChange={(e) => onChange({ field: e.target.value })}
        disabled={disabled}
        className="px-2 py-1 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-xs"
      >
        {fields.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
      </select>
      <select
        value={condition.operator}
        onChange={(e) => onChange({ operator: e.target.value as ConditionOperator })}
        disabled={disabled}
        className="px-2 py-1 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-xs"
      >
        <option value="equals">equals</option>
        <option value="not-equals">not equals</option>
        <option value="contains">contains</option>
        <option value="has-tag">has tag</option>
        <option value="not-has-tag">not has tag</option>
        <option value="in">in</option>
        <option value="greater-than">greater than</option>
        <option value="less-than">less than</option>
      </select>
      {condition.field === "source" || condition.field === "stage" || condition.field === "toStage" || condition.field === "fromStage" ? (
        <select
          value={condition.value as string}
          onChange={(e) => onChange({ value: e.target.value })}
          disabled={disabled}
          className="flex-1 px-2 py-1 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-xs"
        >
          <option value="">Select...</option>
          {(condition.field === "source" ? LEAD_SOURCES : LEAD_STAGES).map(s => (
            <option key={s.id} value={s.id}>{s.label}</option>
          ))}
        </select>
      ) : (
        <input
          type="text"
          value={condition.value as string}
          onChange={(e) => onChange({ value: e.target.value })}
          disabled={disabled}
          placeholder="Value"
          className="flex-1 px-2 py-1 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-xs"
        />
      )}
      <button type="button" onClick={onRemove} disabled={disabled} className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded">
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

function ActionItem({
  action,
  onUpdate,
  onRemove,
  disabled,
  showVariables,
  setShowVariables,
  indent = 0,
}: {
  action: AutomationAction;
  onUpdate: (updates: Partial<AutomationAction>) => void;
  onRemove: () => void;
  disabled?: boolean;
  showVariables: string | null;
  setShowVariables: (id: string | null) => void;
  indent?: number;
}) {
  const Icon = ACTION_ICONS[action.type] || Clock;
  const actionConfig = ACTION_TYPES.find(a => a.id === action.type);
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="rounded-lg border border-gray-200 dark:border-dark-border overflow-hidden" style={{ marginLeft: indent * 20 }}>
      <div className="p-3 bg-white dark:bg-dark-bg">
        <div className="flex items-start gap-3">
          <div className="p-1.5 bg-green-100 dark:bg-green-900/30 rounded">
            <Icon className="w-3.5 h-3.5 text-green-600" />
          </div>
          <div className="flex-1 space-y-2 min-w-0">
            <div className="flex items-center justify-between">
              <span className="font-medium text-sm text-gray-900 dark:text-white">
                {actionConfig?.label || action.type}
              </span>
              <div className="flex items-center gap-1">
                {action.type === 'check-condition' && (
                  <button type="button" onClick={() => setCollapsed(!collapsed)} className="p-1 text-gray-400 hover:text-gray-600 rounded">
                    {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                  </button>
                )}
                <button type="button" onClick={onRemove} disabled={disabled} className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {!collapsed && (
              <>
                {/* Email config */}
                {action.type === "send-email" && (
                  <div className="space-y-2">
                    <div className="relative">
                      <input
                        type="text"
                        value={(action.config as any).subject || ""}
                        onChange={(e) => onUpdate({ config: { ...action.config, subject: e.target.value } })}
                        disabled={disabled}
                        placeholder="Email subject (use {{firstName}}, {{programName}}, etc.)"
                        className="w-full px-2 py-1.5 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm"
                      />
                    </div>
                    <div className="relative">
                      <textarea
                        value={(action.config as any).body || ""}
                        onChange={(e) => onUpdate({ config: { ...action.config, body: e.target.value } })}
                        disabled={disabled}
                        placeholder="Email body..."
                        rows={4}
                        className="w-full px-2 py-1.5 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm resize-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowVariables(showVariables === action.id ? null : action.id)}
                        className="absolute top-1 right-1 p-1 text-gray-400 hover:text-brand-primary rounded"
                        title="Insert variable"
                      >
                        <Variable className="w-4 h-4" />
                      </button>
                    </div>
                    {showVariables === action.id && (
                      <div className="flex flex-wrap gap-1">
                        {EMAIL_VARIABLES.map(v => (
                          <button
                            key={v.key}
                            type="button"
                            onClick={() => {
                              const body = ((action.config as any).body || '') + v.key;
                              onUpdate({ config: { ...action.config, body } });
                            }}
                            className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-dark-bgSecondary rounded hover:bg-brand-primary/10 hover:text-brand-primary"
                          >
                            {v.key}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* WhatsApp config */}
                {action.type === "send-whatsapp" && (
                  <div className="space-y-3">
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      WhatsApp template will be sent when this action triggers.
                      Configure templates in the WhatsApp Templates manager.
                    </p>
                    <input
                      type="text"
                      placeholder="Template ID"
                      value={(action.config as Record<string, unknown>)?.templateId as string || ''}
                      onChange={(e) => onUpdate({ config: { ...action.config, templateId: e.target.value } })}
                      disabled={disabled}
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm"
                    />
                  </div>
                )}

                {/* Tag config */}
                {(action.type === "add-tag" || action.type === "remove-tag") && (
                  <input
                    type="text"
                    value={(action.config as any).tagName || ""}
                    onChange={(e) => onUpdate({ config: { tagName: e.target.value } })}
                    disabled={disabled}
                    placeholder="Tag name"
                    className="w-full px-2 py-1.5 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm"
                  />
                )}

                {/* Stage config */}
                {action.type === "change-stage" && (
                  <select
                    value={(action.config as any).toStage || ""}
                    onChange={(e) => onUpdate({ config: { toStage: e.target.value } })}
                    disabled={disabled}
                    className="w-full px-2 py-1.5 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm"
                  >
                    {LEAD_STAGES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                )}

                {/* Wait config */}
                {action.type === "wait" && (
                  <WaitPicker
                    config={action.config as any}
                    onChange={(config) => onUpdate({ config })}
                    disabled={disabled}
                  />
                )}

                {/* Check condition (if/else) */}
                {action.type === "check-condition" && (
                  <CheckConditionBuilder
                    config={action.config as any}
                    onChange={(config) => onUpdate({ config })}
                    disabled={disabled}
                    showVariables={showVariables}
                    setShowVariables={setShowVariables}
                  />
                )}

                {/* Webhook config */}
                {action.type === "webhook" && (
                  <div className="space-y-2">
                    <input
                      type="url"
                      value={(action.config as any).url || ""}
                      onChange={(e) => onUpdate({ config: { ...action.config, url: e.target.value } })}
                      disabled={disabled}
                      placeholder="https://..."
                      className="w-full px-2 py-1.5 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm"
                    />
                  </div>
                )}

                {/* Delay for non-wait actions */}
                {action.type !== "wait" && action.type !== "check-condition" && (
                  <div className="flex items-center gap-2 pt-2 border-t border-gray-100 dark:border-dark-border">
                    <Timer className="w-3.5 h-3.5 text-gray-400" />
                    <span className="text-xs text-gray-500">Delay:</span>
                    <input
                      type="number"
                      value={action.delayMinutes || 0}
                      onChange={(e) => onUpdate({ delayMinutes: parseInt(e.target.value) || 0 })}
                      disabled={disabled}
                      min={0}
                      className="w-16 px-2 py-0.5 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-xs"
                    />
                    <span className="text-xs text-gray-500">min</span>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function WaitPicker({ config, onChange, disabled }: { config: any; onChange: (config: any) => void; disabled?: boolean }) {
  const unit = config.unit || 'hours';
  const displayValue = config.displayValue || (unit === 'days' ? Math.floor((config.minutes || 60) / 1440) : unit === 'hours' ? Math.floor((config.minutes || 60) / 60) : config.minutes || 60);

  const handleChange = (newValue: number, newUnit: string) => {
    let minutes = newValue;
    if (newUnit === 'hours') minutes = newValue * 60;
    if (newUnit === 'days') minutes = newValue * 1440;
    onChange({ minutes, unit: newUnit, displayValue: newValue });
  };

  return (
    <div className="flex items-center gap-2">
      <input
        type="number"
        value={displayValue}
        onChange={(e) => handleChange(parseInt(e.target.value) || 1, unit)}
        disabled={disabled}
        min={1}
        className="w-20 px-2 py-1.5 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm"
      />
      <select
        value={unit}
        onChange={(e) => handleChange(displayValue, e.target.value)}
        disabled={disabled}
        className="px-2 py-1.5 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm"
      >
        <option value="minutes">minutes</option>
        <option value="hours">hours</option>
        <option value="days">days</option>
      </select>
      <span className="text-xs text-gray-400">= {formatWaitDuration(config.minutes || 60)}</span>
    </div>
  );
}

function CheckConditionBuilder({
  config,
  onChange,
  disabled,
  showVariables,
  setShowVariables,
}: {
  config: any;
  onChange: (config: any) => void;
  disabled?: boolean;
  showVariables: string | null;
  setShowVariables: (id: string | null) => void;
}) {
  return (
    <div className="space-y-3">
      {/* Condition */}
      <div className="flex flex-wrap gap-2 items-center">
        <span className="text-xs font-medium text-gray-600 dark:text-gray-400">IF</span>
        <select
          value={config.field || "tags"}
          onChange={(e) => onChange({ ...config, field: e.target.value })}
          disabled={disabled}
          className="px-2 py-1 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-xs"
        >
          {CONDITION_FIELDS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
        </select>
        <select
          value={config.operator || "has-tag"}
          onChange={(e) => onChange({ ...config, operator: e.target.value })}
          disabled={disabled}
          className="px-2 py-1 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-xs"
        >
          <option value="equals">equals</option>
          <option value="not-equals">not equals</option>
          <option value="has-tag">has tag</option>
          <option value="not-has-tag">not has tag</option>
          <option value="contains">contains</option>
          <option value="greater-than">&gt;</option>
          <option value="less-than">&lt;</option>
        </select>
        <input
          type="text"
          value={config.value || ""}
          onChange={(e) => onChange({ ...config, value: e.target.value })}
          disabled={disabled}
          placeholder="Value"
          className="flex-1 min-w-[120px] px-2 py-1 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-xs"
        />
      </div>

      {/* True branch */}
      <div className="ml-4 pl-3 border-l-2 border-green-300 dark:border-green-700">
        <span className="text-xs font-medium text-green-600 dark:text-green-400">TRUE branch ({(config.trueBranch || []).length} actions)</span>
        <p className="text-xs text-gray-400 mt-0.5">
          {(config.trueBranch || []).length === 0
            ? "Empty - automation stops here if condition is true"
            : (config.trueBranch || []).map((a: any) => a.type.replace('-', ' ')).join(' → ')}
        </p>
      </div>

      {/* False branch */}
      <div className="ml-4 pl-3 border-l-2 border-red-300 dark:border-red-700">
        <span className="text-xs font-medium text-red-600 dark:text-red-400">FALSE branch ({(config.falseBranch || []).length} actions)</span>
        <p className="text-xs text-gray-400 mt-0.5">
          {(config.falseBranch || []).length === 0
            ? "Empty - automation stops here if condition is false"
            : (config.falseBranch || []).map((a: any) => a.type.replace('-', ' ')).join(' → ')}
        </p>
      </div>

      <p className="text-xs text-gray-400 italic">
        Branches are configured in templates. Use "Load from template" for pre-built branching logic.
      </p>
    </div>
  );
}
