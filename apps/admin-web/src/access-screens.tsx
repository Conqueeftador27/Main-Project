import { useCallback, useEffect, useState } from 'react';
import {
  api, AccessMatrix, AccessMatrixCell, AccessContext, DemoUser, PolicyList,
  PolicyRow, RoleRow,
} from './api';

interface ScreenProps {
  token: string;
  onAuthed: (token: string) => void;
}

function useApi<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  return api<T>(path, init, token);
}

export default function AccessScreens({ token, onAuthed }: ScreenProps) {
  const [accessCtx, setAccessCtx] = useState<AccessContext | null>(null);
  const [matrix, setMatrix] = useState<AccessMatrix | null>(null);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [policies, setPolicies] = useState<PolicyList | null>(null);
  const [demoUsers, setDemoUsers] = useState<DemoUser[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [newRole, setNewRole] = useState({ code: '', name: '', description: '', rank: '30' });
  const [policyEdits, setPolicyEdits] = useState<Record<string, { roleCode: string; minAmountPeso: string; maxAmountPeso: string; active: boolean; note: string }>>({});

  const refresh = useCallback(async () => {
    try {
      const ctx = await useApi<AccessContext>('/api/v1/access/me', token);
      setAccessCtx(ctx);
      const m = await useApi<AccessMatrix>('/api/v1/access/matrix', token).catch(() => null as AccessMatrix | null);
      setMatrix(m);
      const r = await useApi<RoleRow[]>('/api/v1/access/roles', token).catch(() => [] as RoleRow[]);
      setRoles(r);
      const p = await useApi<PolicyList>('/api/v1/access/policies', token).catch(() => null as PolicyList | null);
      setPolicies(p);
      if (p) {
        setPolicyEdits(Object.fromEntries(p.policies.map((row) => [row.id, {
          roleCode: row.roleCode,
          minAmountPeso: row.minAmountPeso,
          maxAmountPeso: row.maxAmountPeso,
          active: row.active,
          note: row.note ?? '',
        }])));
      }
      const d = await useApi<DemoUser[]>('/api/v1/access/demo-users', token).catch(() => [] as DemoUser[]);
      setDemoUsers(d);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }, [token]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function switchDemo(username: string) {
    const res = await api<{ accessToken?: string }>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ usernameOrEmail: username, password: 'Demo123!' }),
    });
    if (!res.accessToken) throw new Error('Demo login failed');
    onAuthed(res.accessToken);
  }

  async function setModule(roleId: string, moduleKey: string, cell: AccessMatrixCell) {
    try {
      setError('');
      await api(`/api/v1/access/matrix/${roleId}`, {
        method: 'PUT',
        body: JSON.stringify({ moduleKey, level: cell.level, scope: cell.scope }),
      }, token);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  async function createRole() {
    setBusy(true);
    setError('');
    try {
      await api('/api/v1/access/roles', {
        method: 'POST',
        body: JSON.stringify({
          code: newRole.code.trim(),
          name: newRole.name.trim(),
          description: newRole.description.trim() || undefined,
          rank: Number(newRole.rank) || 30,
        }),
      }, token);
      setNewRole({ code: '', name: '', description: '', rank: '30' });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  }

  async function resetDemo() {
    if (!window.confirm('Reset the demo data? Simulated transactions and changes will be discarded and the original SAMPLE dataset restored.')) return;
    setBusy(true);
    setError('');
    try {
      const result = await api<{ message: string }>('/api/v1/access/demo-reset', { method: 'POST', body: JSON.stringify({ confirm: true }) }, token);
      setNotice(result.message);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  }

  async function savePolicy(id: string) {
    const edit = policyEdits[id];
    if (!edit) return;
    setBusy(true);
    setError('');
    try {
      await api(`/api/v1/access/policies/${id}`, {
        method: 'PUT',
        body: JSON.stringify(edit),
      }, token);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="access-layout">
      {error ? <p className="error card-wide" role="alert">{error}</p> : null}
      {notice ? <p className="small card-wide" role="status">{notice}</p> : null}
      <section className="card">
        <h2>Current access context</h2>
        {accessCtx ? (
          <>
            <p className="small">Signed in as <strong>{accessCtx.user.displayName}</strong> · roles: {accessCtx.user.roles.join(', ') || 'none'}</p>
            <h3>Your module access</h3>
            <ul className="access-modules">
              {Object.entries(accessCtx.modules).map(([key, mod]) => (
                <li key={key}>
                  <span className="name">{key.replace(/_/g, ' ')}</span>
                  <span className="pill">{mod.label}</span>
                  <span className="meta">scope: {mod.scope}</span>
                </li>
              ))}
            </ul>
          </>
        ) : <p className="small">Loading…</p>}
      </section>

      <section className="card">
        <h2>Roles ({roles.length})</h2>
        <ul className="role-list">
          {roles.map((role) => (
            <li key={role.id}>
              <span className="role-code">{role.code}</span>
              <span>{role.name}</span>
              <span className="role-meta">rank {role.rank} · {role.userCount} users</span>
            </li>
          ))}
          {roles.length === 0 ? <li><span className="small">No roles visible to your account.</span></li> : null}
        </ul>
        <h3>Create role (SAMPLE)</h3>
        <div className="field-grid">
          <label>Code <input value={newRole.code} onChange={(e) => setNewRole({ ...newRole, code: e.target.value })} placeholder="e.g. release_checker" /></label>
          <label>Name <input value={newRole.name} onChange={(e) => setNewRole({ ...newRole, name: e.target.value })} placeholder="Release Checker" /></label>
          <label>Description <input value={newRole.description} onChange={(e) => setNewRole({ ...newRole, description: e.target.value })} /></label>
          <label>Rank <input type="number" value={newRole.rank} onChange={(e) => setNewRole({ ...newRole, rank: e.target.value })} /></label>
        </div>
        <div className="stack" style={{ marginTop: '.75rem' }}>
          <button className="btn btn-primary" type="button" disabled={busy || !newRole.code.trim() || !newRole.name.trim()} onClick={() => void createRole()}>Create role</button>
          <p className="small">New roles start with no module access; grant access in the matrix.</p>
        </div>
      </section>

      <section className="card">
        <h2>Demo user switcher (SAMPLE, dev-only)</h2>
        <p className="small">These demo accounts are sample-only; password Demo123!. Switch to sign in as a different demo user.</p>
        <div className="stack">
          {demoUsers.map((u) => (
            <button key={u.id} className="btn btn-ghost demo-user-btn" type="button" onClick={() => void switchDemo(u.username)}>
              {u.displayName} ({u.username}) — {u.roleCode}
            </button>
          ))}
          {demoUsers.length === 0 ? <p className="small">Demo users unavailable.</p> : null}
        </div>
      </section>

      <section className="card">
        <h2>Reset demo data</h2>
        <p className="small">
          Restores the original SAMPLE dataset (borrowers, applications, loans, payments, collections,
          complaints, privacy requests, users and role assignments) and discards simulated transactions.
          System configuration and the application code are preserved. Available to demo administrators only.
        </p>
        <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => void resetDemo()}>Reset demo data…</button>
      </section>

      <section className="card card-wide">
        <h2>Role / permission matrix (SAMPLE customization)</h2>
        {!matrix ? <p className="small">The full matrix requires the users:view permission; your role can still see its own module access above.</p> : (
          <div className="table-wrap">
            <table className="matrix-table">
              <thead>
                <tr>
                  <th scope="col">Role</th>
                  {matrix.modules.map((m) => <th scope="col" key={m.key}>{m.name}</th>)}
                </tr>
              </thead>
              <tbody>
                {matrix.rows.map((row) => (
                  <tr key={row.roleId}>
                    <th scope="row">
                      {row.roleCode}
                      <br />
                      <span className="small">{row.roleName}</span>
                    </th>
                    {matrix.modules.map((module) => {
                      const cell = row.modules[module.key];
                      const disabled = row.roleCode === 'super_admin';
                      return (
                        <td key={module.key}>
                          <div className="matrix-cell">
                            <select
                              className="matrix-select"
                              aria-label={`${row.roleCode} ${module.name} access level`}
                              value={cell?.level ?? 'none'}
                              disabled={disabled}
                              onChange={(e) => void setModule(row.roleId, module.key, { ...cell, level: e.target.value, scope: cell?.scope ?? 'own', permissions: [] })}
                            >
                              {matrix.levels.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                            </select>
                            <select
                              className="matrix-select"
                              aria-label={`${row.roleCode} ${module.name} scope`}
                              value={cell?.scope ?? 'own'}
                              disabled={disabled || !cell}
                              onChange={(e) => void setModule(row.roleId, module.key, { ...cell, scope: e.target.value, permissions: [] })}
                            >
                              {matrix.scopes.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                            </select>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="small" style={{ marginTop: '.6rem' }}>Changes apply immediately to backend permission enforcement (permissions derived from level + module actions). Scroll inside the table for more modules.</p>
      </section>

      <section className="card card-wide">
        <h2>Approval authority policies (SAMPLE)</h2>
        {!policies ? <p className="small">Authority policies require the settings:view permission.</p> : (
          <>
            <div className="stack">
              {policies.policies.map((p: PolicyRow) => {
                const edit = policyEdits[p.id];
                return (
                  <div key={p.id} className="policy-row">
                    <p className="small" style={{ margin: 0 }}><strong>{p.kind === 'cash' ? 'Cash loan' : 'Appliance/gadget'} · {p.stage}</strong> {p.note ? `— ${p.note}` : ''}</p>
                    {edit ? (
                      <div className="inline-form">
                        <label>Role
                          <select value={edit.roleCode} onChange={(e) => setPolicyEdits({ ...policyEdits, [p.id]: { ...edit, roleCode: e.target.value } })}>
                            {policies.roles.map((role) => <option key={role.id} value={role.code}>{role.code}</option>)}
                          </select>
                        </label>
                        <label>Min (₱) <input inputMode="decimal" value={edit.minAmountPeso} onChange={(e) => setPolicyEdits({ ...policyEdits, [p.id]: { ...edit, minAmountPeso: e.target.value } })} /></label>
                        <label>Max (₱) <input inputMode="decimal" value={edit.maxAmountPeso} onChange={(e) => setPolicyEdits({ ...policyEdits, [p.id]: { ...edit, maxAmountPeso: e.target.value } })} /></label>
                        <label>Active
                          <input type="checkbox" checked={edit.active} onChange={(e) => setPolicyEdits({ ...policyEdits, [p.id]: { ...edit, active: e.target.checked } })} />
                        </label>
                        <button className="btn btn-primary" type="button" disabled={busy} onClick={() => void savePolicy(p.id)}>Save</button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
            <p className="small" style={{ marginTop: '.6rem' }}>Bands for the same kind may not overlap; a change is validated before it is saved and every change is audited.</p>
          </>
        )}
      </section>
    </div>
  );
}
