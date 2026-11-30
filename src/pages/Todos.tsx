import { useState, type ReactNode } from 'react';
import { QuickAdd, sortTodos, TodoEditor, TodoRow } from '../components/Todos';
import { Card, PageHead, Sheet } from '../components/ui';
import { useStore } from '../lib/store';
import { DEFAULT_TODO_TAGS, projectsOf, todoTags } from '../lib/todoTags';
import type { Todo } from '../lib/types';

// Filters: tag null = all tags, '' = no tag; project null = all projects, '' = no project.
const tagOf = (t: Todo) => t.tag ?? '';
const projectOf = (t: Todo) => t.project ?? '';
// The open filter survives a reload of the tab (not shared between devices).
const remembered = (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } };
function remember(k: string, v: string | null) {
  try { v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch { /* storage unavailable */ }
}

function Chip({ on, onClick, children, n }: { on: boolean; onClick: () => void; children: ReactNode; n: number }) {
  return <button className={`chip ${on ? 'on' : ''}`} onClick={onClick} aria-pressed={on}>{children} <span className="n">{n}</span></button>;
}

export default function TodosPage() {
  const { data, put, putMany, settings, saveSettings } = useStore();
  const [showDone, setShowDone] = useState(false);
  const [tag, setTag] = useState<string | null>(() => remembered('todos.tag'));
  const [project, setProject] = useState<string | null>(() => remembered('todos.project'));
  const [editing, setEditing] = useState<Todo | null>(null);
  const [editTags, setEditTags] = useState(false);

  const pick = (tg: string | null, p: string | null = null) => {
    setTag(tg); setProject(p);
    remember('todos.tag', tg); remember('todos.project', p);
  };

  const tags = todoTags(settings);
  const all = sortTodos(Object.values(data.todos));
  const open = all.filter((t) => !t.done);
  const done = all.filter((t) => t.done);
  // Settings' tags first, then any other tag a to-do still has (e.g. after a tag was removed from the list).
  const shownTags = [...tags, ...new Set(open.map(tagOf).filter((x) => x && !tags.includes(x)))];
  const untagged = open.filter((t) => !t.tag).length;
  const inTag = tag === null ? open : open.filter((t) => tagOf(t) === tag);
  const projects = tag === null ? [] : projectsOf(inTag);
  const noProject = inTag.filter((t) => !t.project).length;
  const shown = project === null ? inTag : inTag.filter((t) => projectOf(t) === project);

  const row = (t: Todo, hide?: { tag?: boolean; project?: boolean }) =>
    <TodoRow key={t.id} t={t} hide={hide} onEdit={() => setEditing(t)} onDelete={() => put('todos', t.id, null)} />;

  // All tags: grouped by tag. One tag: grouped by project, if it has any. One project: a plain list.
  let body: ReactNode;
  const group = (key: string, title: string, items: Todo[], onOpen: () => void, hide: { tag?: boolean; project?: boolean }) => items.length > 0 && (
    <div key={key}>
      <button className="group-head" onClick={onOpen}><span>{title}</span><span className="faint">{items.length} ›</span></button>
      {items.map((t) => row(t, hide))}
    </div>
  );
  if (tag === null && open.length > untagged) {
    body = [
      ...shownTags.map((tg) => group(tg, tg, open.filter((t) => tagOf(t) === tg), () => pick(tg), { tag: true })),
      group('', 'No tag', open.filter((t) => !t.tag), () => pick(''), { tag: true }),
    ];
  } else if (tag !== null && project === null && projects.length > 0) {
    body = [
      ...projects.map((p) => group(p, p, inTag.filter((t) => projectOf(t) === p), () => pick(tag, p), { tag: true, project: true })),
      group('', 'No project', inTag.filter((t) => !t.project), () => pick(tag, ''), { tag: true, project: true }),
    ];
  } else {
    body = shown.map((t) => row(t, { tag: tag !== null, project: project !== null }));
  }

  const title = tag === null ? 'Open' : `${tag || 'No tag'}${project === null ? '' : ` › ${project || 'No project'}`}`;

  return (
    <>
      <PageHead title="To-dos" sub={`${open.length} open`} action={<button className="btn small" onClick={() => setEditTags(true)}>🏷️ Tags</button>} />

      <div className="chips-row" role="group" aria-label="Filter by tag">
        <Chip on={tag === null} onClick={() => pick(null)} n={open.length}>All</Chip>
        {shownTags.map((tg) => <Chip key={tg} on={tag === tg} onClick={() => pick(tg)} n={open.filter((t) => tagOf(t) === tg).length}>{tg}</Chip>)}
        {untagged > 0 && <Chip on={tag === ''} onClick={() => pick('')} n={untagged}>No tag</Chip>}
      </div>
      {tag !== null && projects.length > 0 && (
        <div className="chips-row sub" role="group" aria-label="Filter by project">
          <Chip on={project === null} onClick={() => pick(tag)} n={inTag.length}>All projects</Chip>
          {projects.map((p) => <Chip key={p} on={project === p} onClick={() => pick(tag, p)} n={inTag.filter((t) => projectOf(t) === p).length}>{p}</Chip>)}
          {noProject > 0 && <Chip on={project === ''} onClick={() => pick(tag, '')} n={noProject}>No project</Chip>}
        </div>
      )}

      <Card><QuickAdd full tag={tag || null} project={project || null} /></Card>
      <Card title={title}>
        <div className="list">
          {body}
          {!shown.length && <div className="empty">🎉 Nothing to do</div>}
        </div>
      </Card>
      {done.length > 0 && (
        <Card title={`Done (${done.length})`} action={
          <div className="row">
            <button className="link small" style={{ color: 'var(--teal)' }} onClick={() => setShowDone((s) => !s)}>{showDone ? 'Hide' : 'Show'}</button>
            <button className="link small" style={{ color: 'var(--red)' }} onClick={() => confirm('Clear all done to-dos?') && putMany(done.map((t) => ({ col: 'todos', id: t.id, value: null })))}>Clear</button>
          </div>
        }>
          {showDone && <div className="list">{done.map((t) => row(t))}</div>}
        </Card>
      )}

      {editing && <TodoEditor t={editing} onClose={() => setEditing(null)} />}
      {editTags && (
        <Sheet title="To-do tags" onClose={() => setEditTags(false)}>
          <div className="field"><label>Tags (one per line, emoji first)</label>
            <textarea rows={6} defaultValue={tags.join('\n')} id="todo-tags" autoFocus />
          </div>
          <div className="small muted">Renaming a tag moves its to-dos with it. Projects (e.g. one per work project) are set on each to-do.</div>
          <button className="btn primary" onClick={() => {
            const list = [...new Set((document.getElementById('todo-tags') as HTMLTextAreaElement).value.split('\n').map((s) => s.trim()).filter(Boolean))];
            const next = list.length ? list : DEFAULT_TODO_TAGS;
            // Same number of lines and one changed in place = a rename: move its to-dos too.
            const renames = next.length === tags.length ? tags.map((old, i) => [old, next[i]] as const).filter(([o, n]) => o !== n && !next.includes(o)) : [];
            const moved = renames.flatMap(([o, n]) => Object.values(data.todos).filter((t) => t.tag === o).map((t) => ({ col: 'todos' as const, id: t.id, value: { ...t, tag: n } })));
            if (moved.length) putMany(moved);
            saveSettings({ todoTags: next });
            if (tag && renames.some(([o]) => o === tag)) pick(renames.find(([o]) => o === tag)![1]);
            setEditTags(false);
          }}>Save</button>
        </Sheet>
      )}
    </>
  );
}
