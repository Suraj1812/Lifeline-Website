import { Plus, Trash2 } from "lucide-react";
import type { FormField, FormLogicRule } from "../../../types/form";
import { isDisplayField } from "../../../types/form";

interface FormLogicBuilderProps {
  logic: FormLogicRule[];
  fields: FormField[];
  onChange: (logic: FormLogicRule[]) => void;
}

export default function FormLogicBuilder({ logic, fields, onChange }: FormLogicBuilderProps) {
  const dataFields = fields.filter(f => !isDisplayField(f.type));

  const addRule = () => {
    const rule: FormLogicRule = {
      id: `rule_${Date.now()}`,
      name: `Rule ${logic.length + 1}`,
      condition: {
        fieldKey: dataFields[0]?.key || '',
        operator: 'equals',
        value: '',
      },
      actions: [{
        type: 'show',
        targetFieldKey: dataFields[1]?.key || dataFields[0]?.key || '',
      }],
    };
    onChange([...logic, rule]);
  };

  const updateRule = (index: number, updates: Partial<FormLogicRule>) => {
    const updated = logic.map((r, i) => i === index ? { ...r, ...updates } : r);
    onChange(updated);
  };

  const removeRule = (index: number) => {
    onChange(logic.filter((_, i) => i !== index));
  };

  const addAction = (ruleIndex: number) => {
    const rule = logic[ruleIndex];
    const newAction: FormLogicRule['actions'][0] = {
      type: 'show',
      targetFieldKey: dataFields[0]?.key || '',
    };
    updateRule(ruleIndex, { actions: [...rule.actions, newAction] });
  };

  const updateAction = (ruleIndex: number, actionIndex: number, updates: Partial<FormLogicRule['actions'][0]>) => {
    const rule = logic[ruleIndex];
    const actions = rule.actions.map((a, i) => i === actionIndex ? { ...a, ...updates } : a);
    updateRule(ruleIndex, { actions });
  };

  const removeAction = (ruleIndex: number, actionIndex: number) => {
    const rule = logic[ruleIndex];
    updateRule(ruleIndex, { actions: rule.actions.filter((_, i) => i !== actionIndex) });
  };

  const selectClasses = "px-2 py-1.5 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/50";
  const inputClasses = "px-2 py-1.5 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/50";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Conditional Logic</h3>
        <button onClick={addRule} className="flex items-center gap-1 text-sm text-brand-primary hover:text-brand-primary/80">
          <Plus className="w-4 h-4" /> Add Rule
        </button>
      </div>

      {logic.length === 0 && (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          No logic rules yet. Add rules to show/hide fields based on other field values.
        </p>
      )}

      <div className="space-y-4">
        {logic.map((rule, ruleIndex) => (
          <div key={rule.id} className="bg-gray-50 dark:bg-dark-bg rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <input
                type="text"
                value={rule.name}
                onChange={e => updateRule(ruleIndex, { name: e.target.value })}
                className="text-sm font-medium bg-transparent border-none p-0 text-gray-900 dark:text-white focus:outline-none"
              />
              <button onClick={() => removeRule(ruleIndex)} className="p-1 text-gray-400 hover:text-red-500">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            {/* Condition */}
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-gray-500 dark:text-gray-400">If</span>
              <select
                value={rule.condition.fieldKey}
                onChange={e => updateRule(ruleIndex, { condition: { ...rule.condition, fieldKey: e.target.value } })}
                className={selectClasses}
              >
                {dataFields.map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
              </select>
              <select
                value={rule.condition.operator}
                onChange={e => updateRule(ruleIndex, { condition: { ...rule.condition, operator: e.target.value as any } })}
                className={selectClasses}
              >
                <option value="equals">equals</option>
                <option value="not-equals">does not equal</option>
                <option value="contains">contains</option>
                <option value="not-empty">is not empty</option>
                <option value="empty">is empty</option>
                <option value="greater-than">greater than</option>
                <option value="less-than">less than</option>
              </select>
              {!['not-empty', 'empty'].includes(rule.condition.operator) && (
                <input
                  type="text"
                  value={String(rule.condition.value || '')}
                  onChange={e => updateRule(ruleIndex, { condition: { ...rule.condition, value: e.target.value } })}
                  placeholder="value"
                  className={`${inputClasses} w-32`}
                />
              )}
            </div>

            {/* Actions */}
            <div className="space-y-2 pl-4 border-l-2 border-brand-primary/30">
              {rule.actions.map((action, actionIndex) => (
                <div key={actionIndex} className="flex items-center gap-2 text-sm">
                  <span className="text-gray-500 dark:text-gray-400">Then</span>
                  <select
                    value={action.type}
                    onChange={e => updateAction(ruleIndex, actionIndex, { type: e.target.value as any })}
                    className={selectClasses}
                  >
                    <option value="show">Show</option>
                    <option value="hide">Hide</option>
                    <option value="require">Require</option>
                    <option value="unrequire">Unrequire</option>
                  </select>
                  <select
                    value={action.targetFieldKey}
                    onChange={e => updateAction(ruleIndex, actionIndex, { targetFieldKey: e.target.value })}
                    className={selectClasses}
                  >
                    {dataFields.map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
                  </select>
                  {rule.actions.length > 1 && (
                    <button onClick={() => removeAction(ruleIndex, actionIndex)} className="p-1 text-gray-400 hover:text-red-500">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
              <button onClick={() => addAction(ruleIndex)} className="text-xs text-brand-primary hover:text-brand-primary/80">
                + Add action
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
