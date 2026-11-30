import { useEffect, useId, useState } from 'react';
import { relDay, todayKey, uid } from '../lib/dates';
import { useStore } from '../lib/store';
import { matchProject, projectsOf, todoTags } from '../lib/todoTags';
import type { Todo } from '../lib/types';
import { Check, Sheet } from './ui';

export function sortTodos(list: Todo[]) {
  return [...list].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    if (a.done) return (b.doneAt ?? 0) - (a.doneAt ?? 0);
    const ad = a.due ?? '9999', bd = b.due ?? '9999';
    return ad.localeCompare(bd) || a.createdAt - b.createdAt;
  });
}

/** `hide` drops the tag / project chips when the list is already grouped or filtered by them. */
export function TodoRow({ t, onDelete, onEdit, hide }: { t: Todo; onDelete?: () => void; onEdit?: () => void; hide?: { tag?: boolean; project?: boolean } }) {
  const { put } = useStore();
  const overdue = !t.done && t.due && t.due < todayKey();
  const tag = !hide?.tag && t.tag;
  const project = !hide?.project && t.project;
  const body = (
    <>
      <div className={t.done ? 'done-text' : ''}>{t.text}</div>
      {((t.due && !t.done) || tag || project) && (
        <div className="todo-meta">
          {t.due && !t.done && <span className={`tiny ${overdue ? '' : 'muted'}`} style={overdue ? { color: 'var(--red)' } : undefined}>📅 {relDay(t.due)}</span>}
          {tag && <span className="chip">{tag}</span>}
          {project && <span className="chip blue">{project}</span>}
        </div>
      )}
    </>
  );
  return (
    <div className="list-row">
      <Check round on={t.done} label={`Done: ${t.text}`} onClick={() => put('todos', t.id, { ...t, done: !t.done, doneAt: t.done ? undefined : Date.now() })} />
      {onEdit
        ? <button className="grow todo-body" onClick={onEdit} title="Edit">{body}</button>
        : <div className="grow" style={{ minWidth: 0 }}>{body}</div>}
      {onDelete && <button className="icon-btn" onClick={onDelete} aria-label="Delete">✕</button>}
    </div>
  );
}

function TagSelect({ value, onChange, tags }: { value: string; onChange: (v: string) => void; tags: string[] }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Tag">
      <option value="">No tag</option>
      {tags.map((t) => <option key={t} value={t}>{t}</option>)}
      {value && !tags.includes(value) && <option value={value}>{value}</option>}
    </select>
  );
}

function ProjectInput({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: string[] }) {
  const id = useId();
  return (
    <>
      <input list={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder="Project (optional)" aria-label="Project" />
      <datalist id={id}>{options.map((p) => <option key={p} value={p} />)}</datalist>
    </>
  );
}

/** The tag/project a new to-do gets: the To-dos page passes the filter that is open. */
export function QuickAdd({ placeholder = 'Add a to-do…', full, tag: initialTag = null, project: initialProject = null }: {
  placeholder?: string; full?: boolean; tag?: string | null; project?: string | null;
}) {
  const { data, put, settings } = useStore();
  const [text, setText] = useState('');
  const [due, setDue] = useState('');
  const [tag, setTag] = useState(initialTag ?? '');
  const [project, setProject] = useState(initialProject ?? '');
  useEffect(() => { setTag(initialTag ?? ''); setProject(initialProject ?? ''); }, [initialTag, initialProject]);
  const all = Object.values(data.todos);
  const add = () => {
    const v = text.trim();
    if (!v) return;
    const id = uid();
    const p = project.trim() ? matchProject(project, projectsOf(all)) : null;
    put('todos', id, { id, text: v, done: false, createdAt: Date.now(), due: due || null, tag: tag || null, project: p } satisfies Todo);
    setText(''); setDue('');
  };
  if (!full) {
    return (
      <form className="row" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label="New to-do" />
        <button className="btn primary" type="submit" disabled={!text.trim()}>Add</button>
      </form>
    );
  }
  return (
    <form className="todo-add" onSubmit={(e) => { e.preventDefault(); add(); }}>
      <input className="full" value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label="New to-do" />
      <TagSelect value={tag} onChange={setTag} tags={todoTags(settings)} />
      <ProjectInput value={project} onChange={setProject} options={projectsOf(all, tag || null)} />
      <input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due date" />
      <button className="btn primary" type="submit" disabled={!text.trim()}>Add</button>
    </form>
  );
}

export function TodoEditor({ t, onClose }: { t: Todo; onClose: () => void }) {
  const { data, put, settings } = useStore();
  const [text, setText] = useState(t.text);
  const [tag, setTag] = useState(t.tag ?? '');
  const [project, setProject] = useState(t.project ?? '');
  const [due, setDue] = useState(t.due ?? '');
  const all = Object.values(data.todos);
  const save = () => {
    const v = text.trim();
    if (!v) return;
    const p = project.trim() ? matchProject(project, projectsOf(all)) : null;
    put('todos', t.id, { ...t, text: v, tag: tag || null, project: p, due: due || null });
    onClose();
  };
  return (
    <Sheet title="Edit to-do" onClose={onClose}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="field"><label>To-do</label><input value={text} onChange={(e) => setText(e.target.value)} /></div>
        <div className="form-grid">
          <div className="field"><label>Tag</label><TagSelect value={tag} onChange={setTag} tags={todoTags(settings)} /></div>
          <div className="field"><label>Project</label><ProjectInput value={project} onChange={setProject} options={projectsOf(all, tag || null)} /></div>
        </div>
        <div className="field"><label>Due</label><input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></div>
        <button className="btn primary" type="submit" disabled={!text.trim()}>Save</button>
      </form>
    </Sheet>
  );
}

export default function TodoPreview({ limit = 5 }: { limit?: number }) {
  const { data } = useStore();
  const open = sortTodos(Object.values(data.todos).filter((t) => !t.done));
  return (
    <div className="stack" style={{ gap: '0.4rem' }}>
      <div className="list">
        {open.slice(0, limit).map((t) => <TodoRow key={t.id} t={t} />)}
        {!open.length && <div className="empty">🎉 All done</div>}
      </div>
      {open.length > limit && <div className="small muted">+ {open.length - limit} more</div>}
      <QuickAdd />
    </div>
  );
}
