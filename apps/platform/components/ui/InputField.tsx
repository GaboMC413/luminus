import React from 'react';
import { Eye, EyeOff } from 'lucide-react';

export interface InputFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  variant?: 'clean' | 'bordered';
  showPassword?: boolean;
  onTogglePassword?: () => void;
  textAlign?: 'left' | 'center' | 'right';
  enterKeyHint?: 'enter' | 'done' | 'go' | 'next' | 'previous' | 'search' | 'send';
  rightIcon?: React.ReactNode;
  leftPrefix?: string;
  error?: string;
}

export const InputField = React.forwardRef<HTMLInputElement, InputFieldProps>(({ 
  id,
  label,
  className = '', 
  type, 
  variant = 'bordered',
  showPassword, 
  onTogglePassword,
  textAlign = 'left',
  rightIcon,
  leftPrefix,
  error,
  ...props 
}, ref) => {
  const isPassword = type === 'password';
  const errorId = id ? `${id}-error` : undefined;
  const describedBy = [props['aria-describedby'], errorId].filter(Boolean).join(' ') || undefined;

  const defaultStyles = variant === 'bordered'
    ? `w-full h-11 px-3.5 bg-white border ${
        error ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500' : 'border-slate-200 focus:border-slate-400 focus:ring-1 focus:ring-slate-400/20'
      } rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none transition-colors text-input disabled:bg-slate-50 disabled:border-slate-200/90 disabled:text-slate-600 disabled:cursor-default [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#ffffff] [&:-webkit-autofill]:[-webkit-text-fill-color:#0f172a]`
    : 'w-full h-11 border-b border-input-border text-base text-primary placeholder:text-placeholder focus:outline-none focus:border-primary transition-colors bg-transparent';

  const alignmentClasses = {
    left: 'text-left',
    center: 'text-center',
    right: 'text-right'
  };

  return (
    <div className="w-full flex flex-col gap-1.5">
      {label && (
        <label
          htmlFor={id}
          className="text-form-label"
        >
          {label}
        </label>
      )}
      <div className="relative w-full">
        {leftPrefix && variant === 'bordered' ? (
          <div
            className={`w-full h-11 flex items-stretch bg-white border ${
              error
                ? 'border-rose-500 focus-within:border-rose-500 focus-within:ring-1 focus-within:ring-rose-500'
                : 'border-slate-200 focus-within:border-slate-400 focus-within:ring-1 focus-within:ring-slate-400/20'
            } rounded-xl overflow-hidden transition-colors`}
          >
            <span className="px-3 bg-slate-50 border-r border-slate-200 text-slate-500 font-sans text-xs sm:text-sm flex items-center select-none shrink-0">
              {leftPrefix}
            </span>
            <input
              id={id}
              ref={ref}
              type={isPassword && showPassword ? 'text' : type}
              {...props}
              aria-invalid={error ? true : props['aria-invalid']}
              aria-describedby={describedBy}
              className={`flex-1 min-w-0 h-full px-3 bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none text-input disabled:bg-slate-50 disabled:text-slate-600 disabled:cursor-default ${alignmentClasses[textAlign]} ${className}`}
            />
          </div>
        ) : (
          <input
            id={id}
            ref={ref}
            type={isPassword && showPassword ? 'text' : type}
            {...props}
            aria-invalid={error ? true : props['aria-invalid']}
            aria-describedby={describedBy}
            className={`${defaultStyles} ${alignmentClasses[textAlign]} ${className} ${
              isPassword && onTogglePassword ? 'pr-9.5' : rightIcon ? 'pr-9.5' : ''
            }`}
          />
        )}
        {rightIcon && !isPassword && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none text-slate-400">
            {rightIcon}
          </div>
        )}
        {isPassword && onTogglePassword && (
          <button 
            type="button"
            onClick={onTogglePassword}
            className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 text-slate-400 hover:text-slate-700 transition-colors rounded-lg hover:bg-slate-50 bg-transparent border-none cursor-pointer flex items-center justify-center"
            aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            title={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
          >
            {showPassword ? (
              <EyeOff className="w-4 h-4 text-slate-400" />
            ) : (
              <Eye className="w-4 h-4 text-slate-400" />
            )}
          </button>
        )}
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-rose-600 mt-0.5 px-0.5">
          {error}
        </p>
      )}
    </div>
  );
});

InputField.displayName = 'InputField';
export default InputField;
