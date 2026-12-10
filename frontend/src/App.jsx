import { useState, useEffect, useMemo, useContext, createContext } from "react";
import { Routes, Route, Navigate, Link, useNavigate, useLocation } from "react-router-dom";
import "./App.css";

// Dev: Vite runs on :5173, API on :5000. Production build: the backend
// serves this frontend from the same origin, so API calls are relative.
// VITE_API_URL still overrides everything when set.
const API_URL = (
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000" : "")
).replace(/\/$/, "");

async function api(endpoint, options = {}) {
  const token = localStorage.getItem("token");
  const headers = {
    "Content-Type": "application/json",
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers
  };

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || "Something went wrong");
  }
  return data;
}

// ============================================
// AUTH CONTEXT (verifies stored token with /api/auth/me on load)
// ============================================
const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      setLoading(false);
      return;
    }
    api("/api/auth/me")
      .then((data) => setUser({ token, ...(data.user || {}) }))
      .catch(() => {
        localStorage.removeItem("token");
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = (token, profile) => {
    localStorage.setItem("token", token);
    setUser({ token, ...(profile || {}) });
  };

  const logout = () => {
    localStorage.removeItem("token");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

// ============================================
// SHARED HELPERS
// ============================================
const COURSE_SUGGESTIONS = ["BCA", "MCA", "B.Tech", "M.Tech", "B.Sc", "M.Sc", "B.Com", "MBA"];
const AVATAR_COLORS = ["#6366f1", "#8b5cf6", "#ec4899", "#f59e0b", "#10b981", "#3b82f6", "#ef4444", "#14b8a6"];
const COURSE_COLORS = ["#e0e7ff:#3730a3", "#ede9fe:#5b21b6", "#fce7f3:#9d174d", "#fef3c7:#92400e", "#d1fae5:#065f46", "#dbeafe:#1e40af", "#fee2e2:#991b1b", "#ccfbf1:#115e59"];

function initials(name) {
  return (name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
}

function pickColor(value, palette) {
  let hash = 0;
  for (let i = 0; i < (value || "").length; i++) hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  return palette[hash % palette.length];
}

function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function csvCell(value) {
  const text = value === undefined || value === null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function useToast() {
  const [toast, setToast] = useState(null);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);
  return [toast, setToast];
}

// ============================================
// COMPONENTS
// ============================================

// Login Page
function Login() {
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const notice = location.state?.notice || "";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const data = await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(formData)
      });
      login(data.token, data.user);
      navigate("/students");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-box">
        <p className="auth-eyebrow">Atharva's CRUD App</p>
        <h2>Student Management System</h2>
        <h3>Login to your dashboard</h3>
        {notice && <p className="success-banner">{notice}</p>}
        <form onSubmit={handleSubmit}>
          <input
            type="email"
            name="email"
            placeholder="Email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            required
          />
          <div className="password-row">
            <input
              type={showPassword ? "text" : "password"}
              name="password"
              placeholder="Password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              required
            />
            <button type="button" className="eye-btn" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          <button type="submit" disabled={busy}>{busy ? "Logging in…" : "Login"}</button>
        </form>
        {error && <p className="error">{error}</p>}
        <p>Don't have an account? <Link to="/register">Register</Link></p>
      </div>
    </div>
  );
}

// Register Page
function Register() {
  const [formData, setFormData] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api("/api/auth/register", {
        method: "POST",
        body: JSON.stringify(formData)
      });
      navigate("/login", { state: { notice: "Registration successful! Please login." } });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-box">
        <p className="auth-eyebrow">Atharva's CRUD App</p>
        <h2>Student Management System</h2>
        <h3>Create your account</h3>
        <form onSubmit={handleSubmit}>
          <input
            type="text"
            name="name"
            placeholder="Full name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
          />
          <input
            type="email"
            name="email"
            placeholder="Email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            required
          />
          <div className="password-row">
            <input
              type={showPassword ? "text" : "password"}
              name="password"
              placeholder="Password (min 6 chars)"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              required
              minLength={6}
            />
            <button type="button" className="eye-btn" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          <button type="submit" disabled={busy}>{busy ? "Creating account…" : "Register"}</button>
        </form>
        {error && <p className="error">{error}</p>}
        <p>Already have an account? <Link to="/login">Login</Link></p>
      </div>
    </div>
  );
}

// Protected Route Wrapper
function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) return <div className="loading">Loading…</div>;

  return user ? children : <Navigate to="/login" />;
}

// Student List Page
function StudentsPage() {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ name: "", email: "", age: "", course: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [toast, setToast] = useToast();
  const { user, logout } = useAuth();

  const fetchStudents = async () => {
    try {
      const data = await api("/api/students");
      setStudents(data.data || []);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, []);

  const courses = useMemo(
    () => [...new Set(students.map((s) => s.course).filter(Boolean))].sort(),
    [students]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = students.filter((s) => {
      const matchesQuery = !q || [s.name, s.course, s.email].some((v) => (v || "").toLowerCase().includes(q));
      const matchesCourse = courseFilter === "all" || s.course === courseFilter;
      return matchesQuery && matchesCourse;
    });
    const sorted = [...filtered];
    if (sortBy === "name") sorted.sort((a, b) => a.name.localeCompare(b.name));
    else if (sortBy === "course") sorted.sort((a, b) => a.course.localeCompare(b.course) || a.name.localeCompare(b.name));
    else if (sortBy === "age") sorted.sort((a, b) => (a.age || 0) - (b.age || 0));
    else sorted.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    return sorted;
  }, [students, query, courseFilter, sortBy]);

  const stats = useMemo(() => {
    const ages = students.map((s) => Number(s.age)).filter((n) => Number.isFinite(n) && n > 0);
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return {
      total: students.length,
      courses: courses.length,
      avgAge: ages.length ? Math.round((ages.reduce((a, b) => a + b, 0) / ages.length) * 10) / 10 : "—",
      thisWeek: students.filter((s) => s.createdAt && new Date(s.createdAt).getTime() >= weekAgo).length
    };
  }, [students, courses]);

  function resetFormState() {
    setShowForm(false);
    setFormData({ name: "", email: "", age: "", course: "" });
    setEditingId(null);
    setFieldErrors({});
  }

  function validate() {
    const errors = {};
    if (!formData.name.trim() || formData.name.trim().length < 3) errors.name = "Name needs at least 3 characters.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) errors.email = "Enter a valid email address.";
    const age = Number(formData.age);
    if (!formData.age || Number.isNaN(age) || age < 18 || age > 60) errors.age = "Age must be between 18 and 60.";
    if (!formData.course.trim()) errors.course = "Course is required.";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setError("");
    const payload = {
      name: formData.name.trim(),
      email: formData.email.trim().toLowerCase(),
      age: Number(formData.age),
      course: formData.course.trim()
    };
    try {
      if (editingId) {
        await api(`/api/students/${editingId}`, { method: "PUT", body: JSON.stringify(payload) });
        setToast("Student updated.");
      } else {
        await api("/api/students", { method: "POST", body: JSON.stringify(payload) });
        setToast("Student added.");
      }
      resetFormState();
      fetchStudents();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleEdit = (student) => {
    setFormData({
      name: student.name,
      email: student.email,
      age: student.age,
      course: student.course
    });
    setEditingId(student._id);
    setFieldErrors({});
    setShowForm(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api(`/api/students/${deleteTarget._id}`, { method: "DELETE" });
      setToast(`Deleted ${deleteTarget.name}.`);
      setDeleteTarget(null);
      fetchStudents();
    } catch (err) {
      setError(err.message);
      setDeleteTarget(null);
    }
  };

  function exportCsv() {
    const rows = [["Name", "Email", "Age", "Course", "Added"]];
    visible.forEach((s) => rows.push([s.name, s.email, s.age ?? "", s.course, s.createdAt || ""]));
    const csv = rows.map((r) => r.map(csvCell).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "students.csv";
    a.click();
    URL.revokeObjectURL(url);
    setToast(`Exported ${visible.length} student(s) to CSV.`);
  }

  return (
    <div className="dashboard">
      <header className="dash-header">
        <div>
          <p className="auth-eyebrow light">Atharva's CRUD App</p>
          <h1>Student Dashboard</h1>
          <p className="who-line">
            Signed in as <b>{user?.name || user?.email || "User"}</b>
            {user?.name && user?.email ? ` · ${user.email}` : ""}
          </p>
        </div>
        <div className="header-actions">
          <button onClick={exportCsv} className="btn-secondary" disabled={!visible.length}>Export CSV</button>
          <button onClick={() => { setShowForm(true); setEditingId(null); setFormData({ name: "", email: "", age: "", course: "" }); setFieldErrors({}); }} className="btn-primary">
            + Add Student
          </button>
          <button onClick={logout} className="btn-ghost-dark">Logout</button>
        </div>
      </header>

      <section className="stats" aria-label="Summary">
        <div className="stat-card"><span>Total students</span><b>{stats.total}</b></div>
        <div className="stat-card"><span>Courses</span><b>{stats.courses}</b></div>
        <div className="stat-card"><span>Average age</span><b>{stats.avgAge}</b></div>
        <div className="stat-card"><span>Added this week</span><b>{stats.thisWeek}</b></div>
      </section>

      {error && <div className="error-banner">{error}</div>}

      <section className="toolbar" aria-label="Search and filters">
        <input
          className="search"
          type="search"
          placeholder="Search name, course or email…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search students"
        />
        <select value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} aria-label="Filter by course">
          <option value="all">All courses</option>
          {courses.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort students">
          <option value="newest">Newest first</option>
          <option value="name">Name A–Z</option>
          <option value="course">Course A–Z</option>
          <option value="age">Age (youngest)</option>
        </select>
        <span className="count">{visible.length} shown</span>
      </section>

      {showForm && (
        <div className="modal-overlay" onClick={resetFormState}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h3>{editingId ? "Edit Student" : "Add Student"}</h3>
            <form onSubmit={handleSubmit} noValidate>
              <label>
                Full name *
                <input type="text" name="name" placeholder="e.g. Sneha Patil" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} />
                {fieldErrors.name && <span className="field-error">{fieldErrors.name}</span>}
              </label>
              <label>
                Email *
                <input type="email" name="email" placeholder="sneha@example.com" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} />
                {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
              </label>
              <div className="form-row">
                <label>
                  Age *
                  <input type="number" name="age" placeholder="21" min={18} max={60} value={formData.age} onChange={(e) => setFormData({ ...formData, age: e.target.value })} />
                  {fieldErrors.age && <span className="field-error">{fieldErrors.age}</span>}
                </label>
                <label>
                  Course *
                  <input type="text" name="course" placeholder="e.g. BCA" list="course-suggestions" value={formData.course} onChange={(e) => setFormData({ ...formData, course: e.target.value })} />
                  <datalist id="course-suggestions">
                    {COURSE_SUGGESTIONS.map((c) => <option key={c} value={c} />)}
                  </datalist>
                  {fieldErrors.course && <span className="field-error">{fieldErrors.course}</span>}
                </label>
              </div>
              <div className="form-actions">
                <button type="button" onClick={resetFormState} className="btn-secondary">Cancel</button>
                <button type="submit" className="btn-primary">{editingId ? "Update" : "Add"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="panel">
        {loading ? (
          <p className="empty-state">Loading students…</p>
        ) : students.length === 0 ? (
          <div className="empty-state">
            <h2>No students yet</h2>
            <p>Click “Add Student” to create your first record.</p>
          </div>
        ) : visible.length === 0 ? (
          <div className="empty-state">
            <h2>No matches found</h2>
            <p>Try a different search or clear the filters.</p>
            <button className="btn-secondary" onClick={() => { setQuery(""); setCourseFilter("all"); }}>Clear filters</button>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Age</th>
                  <th>Course</th>
                  <th>Added</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((student) => {
                  const [bg, fg] = pickColor(student.course, COURSE_COLORS).split(":");
                  return (
                    <tr key={student._id}>
                      <td>
                        <div className="student-cell">
                          <span className="avatar" style={{ background: pickColor(student.name, AVATAR_COLORS) }}>{initials(student.name)}</span>
                          <span>
                            <strong>{student.name}</strong>
                            <small>{student.email}</small>
                          </span>
                        </div>
                      </td>
                      <td>{student.age}</td>
                      <td><span className="chip" style={{ background: bg, color: fg }}>{student.course}</span></td>
                      <td>{formatDate(student.createdAt)}</td>
                      <td>
                        <button onClick={() => handleEdit(student)} className="btn-icon">Edit</button>{" "}
                        <button onClick={() => setDeleteTarget(student)} className="btn-icon btn-delete">Delete</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {deleteTarget && (
        <div className="modal-overlay" onClick={() => setDeleteTarget(null)}>
          <div className="modal small" onClick={(e) => e.stopPropagation()} role="alertdialog" aria-modal="true">
            <h3>Delete student?</h3>
            <p className="modal-note">“{deleteTarget.name}” ({deleteTarget.course}) will be permanently removed.</p>
            <div className="form-actions">
              <button type="button" onClick={() => setDeleteTarget(null)} className="btn-secondary">Keep</button>
              <button type="button" onClick={handleDelete} className="btn-danger-solid">Delete</button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

// Main App with Routes
function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route
          path="/students"
          element={
            <ProtectedRoute>
              <StudentsPage />
            </ProtectedRoute>
          }
        />
        <Route path="/" element={<Navigate to="/students" replace />} />
        <Route path="*" element={<Navigate to="/students" replace />} />
      </Routes>
    </AuthProvider>
  );
}

export default App;
