import React, { useState, useEffect, useRef } from "react";
import { COUNTRY_CODES, DEFAULT_COUNTRY_CODE } from "@/constants/countryCodes";
import { validatePhoneNumber, parsePastedPhone, formatPhoneForStorage } from "@/services/phoneValidation";

interface PhoneInputProps {
  value: string;
  onChange: (phone: string) => void;
  onRawChange?: (code: string, number: string) => void;
  required?: boolean;
  error?: string;
  label?: string;
  placeholder?: string;
  size?: "sm" | "md";
  className?: string;
  /** Language of the field's own error text (workshop pages); English by default. */
  lang?: "en" | "es";
  /** Browser autofill hint for the number field; none by default. */
  autoComplete?: string;
}

export default function PhoneInput({
  value,
  onChange,
  onRawChange,
  required,
  error,
  label = "Phone Number",
  placeholder = "Phone number",
  size = "md",
  className = "",
  lang = "en",
  autoComplete,
}: PhoneInputProps) {
  const [countryCode, setCountryCode] = useState(DEFAULT_COUNTRY_CODE);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [internalError, setInternalError] = useState<string | null>(null);
  const rawInputRef = useRef("");
  const initializedRef = useRef(false);

  // Parse initial value into country code + number
  useEffect(() => {
    if (value && !initializedRef.current) {
      initializedRef.current = true;
      const match = value.match(/^(\+\d{1,3})\s*(.*)$/);
      if (match) {
        setCountryCode(match[1]);
        setPhoneNumber(match[2].replace(/[^\d]/g, ""));
      } else {
        // No country code prefix, just set as number
        setPhoneNumber(value.replace(/[^\d]/g, ""));
      }
    }
  }, [value]);

  const emitChange = (code: string, num: string) => {
    const formatted = formatPhoneForStorage(code, num);
    onChange(formatted);
    onRawChange?.(code, num.replace(/[^\d]/g, ""));
  };

  const handleCountryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newCode = e.target.value;
    setCountryCode(newCode);
    setInternalError(null);
    if (phoneNumber) {
      emitChange(newCode, phoneNumber);
    }
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    rawInputRef.current = raw;
    const num = raw.replace(/[^\d]/g, "");
    setPhoneNumber(num);
    setInternalError(null);
    if (num) {
      emitChange(countryCode, num);
    } else {
      onChange("");
      onRawChange?.(countryCode, "");
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pastedText = e.clipboardData.getData("text");
    // Only intercept if pasted text looks like it has a country code
    if (pastedText.trim().startsWith("+") || pastedText.trim().startsWith("00")) {
      e.preventDefault();
      const parsed = parsePastedPhone(pastedText, countryCode);
      setCountryCode(parsed.countryCode);
      setPhoneNumber(parsed.number);
      setInternalError(null);
      rawInputRef.current = parsed.number;
      if (parsed.number) {
        emitChange(parsed.countryCode, parsed.number);
      }
    }
  };

  const handleBlur = () => {
    if (!phoneNumber && !required) {
      setInternalError(null);
      return;
    }

    // Check if user typed ISD code in the field
    const raw = rawInputRef.current;
    if (raw.trimStart().startsWith("+") || raw.trimStart().startsWith("00")) {
      setInternalError(validatePhoneNumber(raw, countryCode, lang).error);
      return;
    }

    if (phoneNumber) {
      const result = validatePhoneNumber(phoneNumber, countryCode, lang);
      setInternalError(result.error);
    } else if (required) {
      setInternalError(validatePhoneNumber("", countryCode, lang).error);
    }
  };

  const displayError = error || internalError;
  const sizeClasses = size === "sm" ? "py-1.5 text-base sm:text-sm" : "py-2";

  return (
    <div className={`space-y-1 ${className}`}>
      {label && (
        <label className="block text-sm font-medium text-gray-700300">
          {label}
          {required && <span className="text-red-500 ml-1">*</span>}
        </label>
      )}
      <div className="flex gap-2 min-w-0">
        <select
          value={countryCode}
          onChange={handleCountryChange}
          className={`
            px-2 ${sizeClasses} rounded-xl
            border border-gray-300
            bg-white
            text-gray-900
            focus:outline-none focus:ring-2 focus:ring-brand-primary focus:border-transparent
            text-base sm:text-sm w-28 sm:w-32 shrink-0
            ${displayError ? "border-red-500 focus:ring-red-500" : ""}
          `}
        >
          {COUNTRY_CODES.map((cc, idx) => (
            <option key={`${cc.country}-${idx}`} value={cc.code}>
              {cc.flag} {cc.label}
            </option>
          ))}
        </select>
        <input
          type="tel"
          value={phoneNumber}
          onChange={handlePhoneChange}
          onPaste={handlePaste}
          onBlur={handleBlur}
          autoComplete={autoComplete}
          placeholder={placeholder}
          required={required}
          className={`
            flex-1 min-w-0 px-4 ${sizeClasses} rounded-xl
            border border-gray-300
            bg-white
            text-gray-900
            placeholder-gray-400500
            focus:outline-none focus:ring-2 focus:ring-brand-primary focus:border-transparent
            ${displayError ? "border-red-500 focus:ring-red-500" : ""}
          `}
        />
      </div>
      {displayError && <p className="text-sm text-red-500">{displayError}</p>}
    </div>
  );
}
