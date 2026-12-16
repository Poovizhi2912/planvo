import { jsx as _jsx } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
export function InlineEditableText({ value, onCommit, className, inputClassName, title = 'Double-click to rename', }) {
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState(value);
    const inputRef = useRef(null);
    useEffect(() => setDraft(value), [value]);
    useEffect(() => {
        if (editing)
            inputRef.current?.select();
    }, [editing]);
    const commit = () => {
        setEditing(false);
        const trimmed = draft.trim();
        if (trimmed && trimmed !== value)
            onCommit(trimmed);
        else
            setDraft(value);
    };
    if (editing) {
        return (_jsx("input", { ref: inputRef, className: inputClassName ?? className, value: draft, onChange: (e) => setDraft(e.target.value), onBlur: commit, onKeyDown: (e) => {
                if (e.key === 'Enter')
                    commit();
                if (e.key === 'Escape') {
                    setDraft(value);
                    setEditing(false);
                }
            }, onClick: (e) => e.stopPropagation(), onDoubleClick: (e) => e.stopPropagation() }));
    }
    return (_jsx("span", { className: className, title: title, onDoubleClick: (e) => {
            e.stopPropagation();
            setEditing(true);
        }, children: value }));
}
