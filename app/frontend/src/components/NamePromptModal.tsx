import { FormEvent, useEffect, useState } from 'react';

type NamePromptModalProps = {
  open: boolean;
  defaultValue?: string;
  onSubmit: (name: string) => Promise<void> | void;
  onCancel?: () => void;
};

const NamePromptModal = ({ open, defaultValue = '', onSubmit, onCancel }: NamePromptModalProps) => {
  const [name, setName] = useState(defaultValue);
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setName(defaultValue);
      setError(undefined);
    }
  }, [open, defaultValue]);

  if (!open) {
    return null;
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter a name to continue.');
      return;
    }
    try {
      setSubmitting(true);
      setError(undefined);
      await onSubmit(trimmed);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to continue.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = () => {
    if (submitting) {
      return;
    }
    if (onCancel) {
      onCancel();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4" onClick={handleCancel}>
      <div
        className="w-full max-w-md rounded-2xl bg-slate-900 p-6 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 className="text-xl font-semibold text-white">Choose a name</h2>
        <p className="mt-1 text-sm text-slate-300">Pick a name so other players know who you are.</p>
        <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
          <input
            type="text"
            value={name}
            maxLength={24}
            onChange={(event) => setName(event.target.value)}
            placeholder="Your name"
            className="w-full rounded-lg bg-slate-800/80 px-4 py-2 text-white outline-none ring-emerald-400 focus:ring"
            autoFocus
          />
          {error && <p className="text-sm text-red-400">{error}</p>}
          <div className="flex justify-end gap-3">
            {onCancel && (
              <button
                type="button"
                className="rounded-lg border border-slate-600 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-slate-700/40"
                onClick={handleCancel}
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={submitting}
            >
              {submitting ? 'Saving...' : 'Continue'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default NamePromptModal;
