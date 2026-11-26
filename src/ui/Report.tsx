import { useSignal } from '@preact/signals';
import { u } from '../content/ui';
import type { Report, ReportField } from '../contracts/sim';
import { notebookEntries } from './host';
import { useUi } from './context';

export function ReportForm() {
  const { host, run } = useUi();
  const review = useSignal(false);
  const signing = useSignal(false);
  const values = host.notes.value.draft;
  const entries = notebookEntries(host.snapshot.value.notebook.entries, host.notes.value);
  const fields = host.reportFields;
  const complete = fields.every(field => values[field.id]) && values.evidence1 !== values.evidence2;

  async function submit() {
    if (signing.value) return;
    signing.value = true;
    const report: Report = {
      answers: {},
      conduct: {},
      evidence: [values.evidence1!, values.evidence2!],
    };
    for (const field of fields) {
      if (field.target === 'answer') report.answers[field.id] = values[field.id]!;
      if (field.character) report.conduct[field.character] = values[field.id]!;
    }
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      await new Promise(resolve => setTimeout(resolve, 390));
    }
    await run({ type: 'report', report });
    signing.value = false;
  }

  function blank(field: ReportField) {
    const value = values[field.id] ?? '';
    const options = field.target === 'evidence'
      ? entries.filter(entry => entry.id !== values[field.id === 'evidence1' ? 'evidence2' : 'evidence1'])
          .map(entry => ({ id: entry.id, label: entry.text }))
      : field.options;
    if (review.value) return <em>{options.find(option => option.id === value)?.label}</em>;
    return <select aria-label={field.label} data-field={field.id} value={value}
      onChange={event => {
        host.notes.value = { ...host.notes.value, draft: { ...values, [field.id]: event.currentTarget.value } };
      }}>
      <option value="">{u.choose}</option>
      {options.map(option => <option value={option.id}>{option.label}</option>)}
    </select>;
  }

  return <>
    <section class="deposition">
      <h3>{u.part1}</h3>
      {fields.filter(field => field.target === 'answer').map(field =>
        <span>{u.deposition[field.id as keyof typeof u.deposition]} {blank(field)} </span>)}
      {u.asRecorded}
    </section>
    <section class="attachments">
      {fields.filter(field => field.target === 'evidence').map(field =>
        <label class="attached-evidence">
          {host.notes.value.photos?.[values[field.id] ?? ''] && (
            <img alt="" src={host.notes.value.photos[values[field.id]!]}/>
          )}
          <span>{field.label}</span>{blank(field)}
        </label>)}
    </section>
    <section class="conduct"><h3>{u.part2}</h3>
      {fields.filter(field => field.target === 'conduct').map(field =>
        <label>{field.label} {blank(field)}</label>)}
    </section>
    <footer>
      {review.value && <button disabled={signing.value} onClick={() => review.value = false}>{u.back}</button>}
      {review.value && <span class="signature">{u.signed}</span>}
      <button class={signing.value ? 'stamp seal' : 'stamp'} disabled={!complete || signing.value}
        onClick={() => review.value ? void submit() : review.value = true}>
        {review.value ? u.submit : u.review}
      </button>
    </footer>
  </>;
}
