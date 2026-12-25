import type { FormFieldProps } from './FormField.types.ts'
import { PasswordToggle } from './PasswordToggle.tsx'
import { createElement, useState } from '@navse200/my-react'

export const FormField = ({
    name,
    label,
    type = 'text',
    placeholder,
    value,
    autoComplete,
    error,
    onInput,
    onBlur,
    disabled,
    idPrefix = 'signup',
}: FormFieldProps) => {
    const id = `${idPrefix}-${name}`
    const password = type === 'password'
    const [visible, setVisible] = useState(false)
    return (
        <div className="form-field">
            <label className="form-field__label" htmlFor={id}>
                {label}
            </label>
            <div className={password ? 'password-control' : undefined}>
                <input
                    className="form-field__input"
                    id={id}
                    name={name}
                    type={password && visible ? 'text' : type}
                    placeholder={placeholder}
                    value={value}
                    autoComplete={autoComplete}
                    required
                    disabled={disabled}
                    aria-invalid={error ? 'true' : 'false'}
                    aria-describedby={error ? `${id}-error` : undefined}
                    onInput={onInput}
                    onBlur={onBlur}
                />
                {password && (
                    <PasswordToggle
                        inputId={id}
                        visible={visible}
                        disabled={disabled}
                        onToggle={() => setVisible(!visible)}
                    />
                )}
            </div>
            {error ? (
                <p className="form-field__error" id={`${id}-error`}>
                    {error}
                </p>
            ) : null}
        </div>
    )
}
