
import { useEffect, useState } from "react";
import "./App.css";

const API = "http://localhost:5000/api";

const CATEGORIES = [
    "Payment Delay",
    "RFI/Inspection Delay",
    "Drawing Approval Delay",
    "Land/Site Hindrance",
    "Utility Shifting",
    "Extension of Time",
    "Other"
];

const emptyForm = {
    title: "",
    description: "",
    category: "",
    packageName: "",
    claimAmount: "",
    relatedReference: "",
    priority: "Medium"
};

function App() {
    const [token, setToken] = useState(
        localStorage.getItem("grievanceToken") || ""
    );

    const [user, setUser] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem("grievanceUser")) || null;
        } catch {
            return null;
        }
    });

    const [authMode, setAuthMode] = useState("login");
    const [authForm, setAuthForm] = useState({
        name: "",
        email: "",
        password: "",
        phone: ""
    });

    const [page, setPage] = useState("dashboard");
    const [form, setForm] = useState(emptyForm);
    const [grievances, setGrievances] = useState([]);
    const [notifications, setNotifications] = useState([]);
    const [duplicates, setDuplicates] = useState([]);
    const [selectedDuplicate, setSelectedDuplicate] = useState("");
    const [duplicatePending, setDuplicatePending] = useState(false);

    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const headers = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
    };

    const apiRequest = async (endpoint, options = {}) => {
        const response = await fetch(`${API}${endpoint}`, {
            ...options,
            headers: {
                ...headers,
                ...(options.headers || {})
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Something went wrong");
        }

        return data;
    };

    const loadGrievances = async () => {
        try {
            const data = await apiRequest("/grievances/my-grievances");
            setGrievances(data.grievances || []);
        } catch (err) {
            setError(err.message);
        }
    };

    const loadNotifications = async () => {
        try {
            const data = await apiRequest("/notifications");
            setNotifications(data.notifications || []);
        } catch (err) {
            setError(err.message);
        }
    };

    const markNotificationRead = async (notificationId) => {
        try {
            await apiRequest(`/notifications/${notificationId}/read`, {
                method: "PATCH"
            });

            setNotifications(previous =>
                previous.map(item =>
                    item._id === notificationId
                        ? { ...item, read: true }
                        : item
                )
            );
        } catch (err) {
            setError(err.message);
        }
    };

    useEffect(() => {
        if (token && user?.role === "contractor") {
            loadGrievances();
        }
    }, [token]);

    const handleAuth = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError("");

        try {
            const endpoint = authMode === "login"
                ? "/auth/login"
                : "/auth/register";

            const data = await fetch(`${API}${endpoint}`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(authForm)
            }).then(async response => {
                const result = await response.json();
                if (!response.ok) {
                    throw new Error(result.message || "Authentication failed");
                }
                return result;
            });

            if (data.user.role !== "contractor") {
                throw new Error(
                    "This interface is for contractor accounts only."
                );
            }

            localStorage.setItem("grievanceToken", data.token);
            localStorage.setItem("grievanceUser", JSON.stringify(data.user));

            setToken(data.token);
            setUser(data.user);
            setMessage(data.message);
            setAuthForm({
                name: "",
                email: "",
                password: "",
                phone: ""
            });

        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const logout = () => {
        localStorage.removeItem("grievanceToken");
        localStorage.removeItem("grievanceUser");

        setToken("");
        setUser(null);
        setGrievances([]);
        setNotifications([]);
        setPage("dashboard");
        setMessage("");
        setError("");
    };

    const updateForm = (e) => {
        const { name, value } = e.target;
        setForm(previous => ({
            ...previous,
            [name]: value
        }));
    };

    const submitGrievance = async (e, duplicateId = null) => {
        e.preventDefault();
        setLoading(true);
        setError("");
        setMessage("");

        try {
            const payload = {
                ...form,
                claimAmount: form.claimAmount
                    ? Number(form.claimAmount)
                    : null
            };

            if (duplicateId) {
                payload.duplicateOf = duplicateId;
            }

            const data = await apiRequest("/grievances/submit", {
                method: "POST",
                body: JSON.stringify(payload)
            });

            if (data.duplicateFound) {
                setDuplicates(data.duplicates || []);
                setDuplicatePending(true);
                setSelectedDuplicate("");
                setMessage(data.message);
                return;
            }

            setMessage(data.message);
            setDuplicates([]);
            setDuplicatePending(false);
            setSelectedDuplicate("");
            setForm(emptyForm);
            setPage("grievances");

            await loadGrievances();

        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const linkDuplicate = async () => {
        if (!selectedDuplicate) {
            setError("Please select an earlier grievance to link.");
            return;
        }

        const fakeEvent = {
            preventDefault: () => {}
        };

        await submitGrievance(fakeEvent, selectedDuplicate);
    };

    const openSubmitPage = () => {
        setPage("submit");
        setForm(emptyForm);
        setDuplicates([]);
        setDuplicatePending(false);
        setSelectedDuplicate("");
        setMessage("");
        setError("");
    };

    if (!token || !user) {
        return (
            <div className="auth-page">
                <div className="auth-brand">
                    <div className="brand-icon">GR</div>
                    <span>Grievance Portal</span>
                </div>

                <div className="auth-card">
                    <div className="auth-heading">
                        <span className="eyebrow">CONTRACTOR PORTAL</span>
                        <h1>
                            {authMode === "login"
                                ? "Welcome back"
                                : "Create your account"}
                        </h1>
                        <p>
                            {authMode === "login"
                                ? "Sign in to manage your grievances."
                                : "Register to raise and track grievances."}
                        </p>
                    </div>

                    {error && <div className="alert error">{error}</div>}

                    <form onSubmit={handleAuth}>
                        {authMode === "register" && (
                            <>
                                <label>Full name</label>
                                <input
                                    required
                                    placeholder="Enter your name"
                                    value={authForm.name}
                                    onChange={e => setAuthForm({
                                        ...authForm,
                                        name: e.target.value
                                    })}
                                />

                                <label>Phone number</label>
                                <input
                                    placeholder="Enter phone number"
                                    value={authForm.phone}
                                    onChange={e => setAuthForm({
                                        ...authForm,
                                        phone: e.target.value
                                    })}
                                />
                            </>
                        )}

                        <label>Email address</label>
                        <input
                            type="email"
                            required
                            placeholder="you@example.com"
                            value={authForm.email}
                            onChange={e => setAuthForm({
                                ...authForm,
                                email: e.target.value
                            })}
                        />

                        <label>Password</label>
                        <input
                            type="password"
                            required
                            placeholder="Enter password"
                            value={authForm.password}
                            onChange={e => setAuthForm({
                                ...authForm,
                                password: e.target.value
                            })}
                        />

                        <button className="primary-btn full-btn" disabled={loading}>
                            {loading
                                ? "Please wait..."
                                : authMode === "login"
                                    ? "Sign in"
                                    : "Create account"}
                        </button>
                    </form>

                    <div className="auth-switch">
                        {authMode === "login"
                            ? "Don't have an account?"
                            : "Already have an account?"}

                        <button
                            onClick={() => {
                                setAuthMode(
                                    authMode === "login" ? "register" : "login"
                                );
                                setError("");
                            }}
                        >
                            {authMode === "login" ? "Register" : "Sign in"}
                        </button>
                    </div>
                </div>
                <p className="auth-footer">
                    Contractor Grievance Redressal System
                </p>
            </div>
        );
    }

    const openCount = grievances.filter(g =>
        !["Closed", "Resolved"].includes(g.status)
    ).length;

    const resolvedCount = grievances.filter(g =>
        ["Resolved", "Closed"].includes(g.status)
    ).length;

    const unreadNotificationCount = notifications.filter(
        notification => !notification.read
    ).length;

    return (
        <div className="app-shell">
            <aside className="sidebar">
                <div className="brand">
                    <div className="brand-icon">GR</div>
                    <div>
                        <strong>Grievance Portal</strong>
                        <small>Contractor Workspace</small>
                    </div>
                </div>

                <div className="nav-label">WORKSPACE</div>

                <button
                    className={`nav-item ${page === "dashboard" ? "active" : ""}`}
                    onClick={() => {
                        setPage("dashboard");
                        setError("");
                        setMessage("");
                    }}
                >
                    <span>▦</span> Dashboard
                </button>

                <button
                    className={`nav-item ${page === "submit" ? "active" : ""}`}
                    onClick={openSubmitPage}
                >
                    <span>＋</span> Submit Grievance
                </button>

                <button
                    className={`nav-item ${page === "grievances" ? "active" : ""}`}
                    onClick={() => {
                        setPage("grievances");
                        setError("");
                        setMessage("");
                        loadGrievances();
                    }}
                >
                    <span>▤</span> My Grievances
                </button>

                <button
                    className={`nav-item ${page === "notifications" ? "active" : ""}`}
                    onClick={() => {
                        setPage("notifications");
                        setError("");
                        setMessage("");
                        loadNotifications();
                    }}
                >
                    <span>♢</span> Notifications
                    {unreadNotificationCount > 0 && (
                        <span className="notification-count">
                            {unreadNotificationCount}
                        </span>
                    )}
                </button>

                <div className="sidebar-bottom">
                    <div className="profile-mini">
                        <div className="avatar">
                            {user.name?.charAt(0)?.toUpperCase()}
                        </div>
                        <div className="profile-details">
                            <strong>{user.name}</strong>
                            <small>Contractor</small>
                        </div>
                    </div>

                    <button className="logout-btn" onClick={logout}>
                        ↪ Sign out
                    </button>
                </div>
            </aside>

            <main className="main-area">
                <header className="topbar">
                    <div>
                        <span className="topbar-label">CONTRACTOR WORKSPACE</span>
                        <h2>
                            {page === "dashboard"
                                ? "Dashboard"
                                : page === "submit"
                                    ? "Submit Grievance"
                                    : page === "grievances"
                                        ? "My Grievances"
                                        : "Notifications"}
                        </h2>
                    </div>
                    <div className="topbar-user">
                        <span className="status-dot"></span>
                        {user.name}
                    </div>
                </header>

                <div className="content">
                    {error && <div className="alert error">{error}</div>}
                    {message && <div className="alert success">{message}</div>}

                    {page === "dashboard" && (
                        <>
                            <div className="welcome-section">
                                <div>
                                    <span className="eyebrow">OVERVIEW</span>
                                    <h1>Hello, {user.name}</h1>
                                    <p>
                                        View and manage your submitted grievances.
                                    </p>
                                </div>
                                <button
                                    className="primary-btn"
                                    onClick={openSubmitPage}
                                >
                                    + Submit Grievance
                                </button>
                            </div>

                            <div className="stats-grid">
                                <div className="stat-card">
                                    <span>Total grievances</span>
                                    <strong>{grievances.length}</strong>
                                    <small>All submissions</small>
                                </div>
                                <div className="stat-card">
                                    <span>Open grievances</span>
                                    <strong>{openCount}</strong>
                                    <small>Currently in progress</small>
                                </div>
                                <div className="stat-card">
                                    <span>Resolved grievances</span>
                                    <strong>{resolvedCount}</strong>
                                    <small>Resolved or closed</small>
                                </div>
                            </div>

                            <section className="panel">
                                <div className="panel-heading">
                                    <div>
                                        <h3>Recent grievances</h3>
                                        <p>Your latest submissions</p>
                                    </div>
                                    <button
                                        className="text-btn"
                                        onClick={() => {
                                            setPage("grievances");
                                            loadGrievances();
                                        }}
                                    >
                                        View all →
                                    </button>
                                </div>

                                <GrievanceTable grievances={grievances.slice(0, 5)} />
                            </section>
                        </>
                    )}

                    {page === "submit" && (
                        <section className="panel form-panel">
                            <div className="panel-heading">
                                <div>
                                    <h3>Grievance details</h3>
                                    <p>
                                        Provide the details of the issue you want to report.
                                    </p>
                                </div>
                            </div>

                            {!duplicatePending ? (
                                <form onSubmit={submitGrievance}>
                                    <div className="form-grid">
                                        <div className="field full">
                                            <label>Subject *</label>
                                            <input
                                                name="title"
                                                required
                                                value={form.title}
                                                onChange={updateForm}
                                                placeholder="Briefly describe your grievance"
                                            />
                                        </div>

                                        <div className="field">
                                            <label>Package *</label>
                                            <input
                                                name="packageName"
                                                required
                                                value={form.packageName}
                                                onChange={updateForm}
                                                placeholder="Enter package name"
                                            />
                                        </div>

                                        <div className="field">
                                            <label>Category *</label>
                                            <select
                                                name="category"
                                                required
                                                value={form.category}
                                                onChange={updateForm}
                                            >
                                                <option value="">Select category</option>
                                                {CATEGORIES.map(category => (
                                                    <option key={category} value={category}>
                                                        {category}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div className="field">
                                            <label>Claim amount (optional)</label>
                                            <input
                                                type="number"
                                                min="0"
                                                name="claimAmount"
                                                value={form.claimAmount}
                                                onChange={updateForm}
                                                placeholder="Enter amount"
                                            />
                                        </div>

                                        <div className="field">
                                            <label>Related reference (optional)</label>
                                            <input
                                                name="relatedReference"
                                                value={form.relatedReference}
                                                onChange={updateForm}
                                                placeholder="Bill / RFI number"
                                            />
                                        </div>

                                        <div className="field">
                                            <label>Priority</label>
                                            <select
                                                name="priority"
                                                value={form.priority}
                                                onChange={updateForm}
                                            >
                                                <option>Low</option>
                                                <option>Medium</option>
                                                <option>High</option>
                                            </select>
                                        </div>

                                        <div className="field full">
                                            <label>Description *</label>
                                            <textarea
                                                name="description"
                                                required
                                                rows="5"
                                                value={form.description}
                                                onChange={updateForm}
                                                placeholder="Explain the grievance in detail..."
                                            />
                                        </div>
                                    </div>

                                    <div className="form-actions">
                                        <button
                                            type="button"
                                            className="secondary-btn"
                                            onClick={() => setPage("dashboard")}
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            className="primary-btn"
                                            disabled={loading}
                                        >
                                            {loading
                                                ? "Checking..."
                                                : "Submit Grievance"}
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <div className="duplicate-section">
                                    <div className="duplicate-heading">
                                        <div className="warning-icon">!</div>
                                        <div>
                                            <h3>Similar grievances found</h3>
                                            <p>
                                                We found earlier grievances with a similar
                                                subject, package and category.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="duplicate-list">
                                        {duplicates.map(item => (
                                            <label
                                                className={`duplicate-card ${
                                                    selectedDuplicate === item._id
                                                        ? "selected"
                                                        : ""
                                                }`}
                                                key={item._id}
                                            >
                                                <input
                                                    type="radio"
                                                    name="duplicate"
                                                    value={item._id}
                                                    checked={
                                                        selectedDuplicate === item._id
                                                    }
                                                    onChange={e =>
                                                        setSelectedDuplicate(e.target.value)
                                                    }
                                                />
                                                <div className="duplicate-info">
                                                    <strong>{item.title}</strong>
                                                    <span>{item.trackingId}</span>
                                                    <small>
                                                        {item.category} · {item.packageName}
                                                    </small>
                                                </div>
                                                <StatusBadge status={item.status} />
                                            </label>
                                        ))}
                                    </div>

                                    <div className="form-actions">
                                        <button
                                            className="secondary-btn"
                                            onClick={() => {
                                                setDuplicatePending(false);
                                                setDuplicates([]);
                                                setSelectedDuplicate("");
                                                setMessage("");
                                            }}
                                        >
                                            Go back
                                        </button>
                                        
                                        <button
                                            className="primary-btn"
                                            onClick={linkDuplicate}
                                            disabled={loading || !selectedDuplicate}
                                        >
                                            {loading ? "Linking..." : "Link to selected"}
                                        </button>
                                    </div>
                                </div>
                            )}
                        </section>
                    )}

                    {page === "grievances" && (
                        <section className="panel">
                            <div className="panel-heading">
                                <div>
                                    <h3>All grievances</h3>
                                    <p>Grievances submitted by your account</p>
                                </div>
                                <button
                                    className="primary-btn"
                                    onClick={openSubmitPage}
                                >
                                    + New grievance
                                </button>
                            </div>

                            <GrievanceTable grievances={grievances} />
                        </section>
                    )}

                    {page === "notifications" && (
                        <section className="panel">
                            <div className="panel-heading">
                                <div>
                                    <h3>Your notifications</h3>
                                    <p>
                                        Updates about grievance submissions,
                                        status changes and escalations
                                    </p>
                                </div>
                                <button
                                    className="secondary-btn"
                                    onClick={loadNotifications}
                                >
                                    Refresh
                                </button>
                            </div>

                            {notifications.length === 0 ? (
                                <div className="empty-state">
                                    <div className="empty-icon">♢</div>
                                    <h3>No notifications yet</h3>
                                    <p>
                                        Notifications about your grievances
                                        will appear here.
                                    </p>
                                </div>
                            ) : (
                                <div className="notifications-list">
                                    {notifications.map(notification => (
                                        <article
                                            className={`notification-card ${
                                                notification.read ? "read" : "unread"
                                            }`}
                                            key={notification._id}
                                        >
                                            <div className="notification-card-top">
                                                <div>
                                                    <strong>{notification.subject}</strong>
                                                    <span className={`notification-status ${
                                                        notification.read ? "is-read" : "is-unread"
                                                    }`}>
                                                        {notification.read ? "Read" : "Unread"}
                                                    </span>
                                                </div>
                                                <small>
                                                    {new Date(notification.createdAt).toLocaleString("en-IN")}
                                                </small>
                                            </div>

                                            <p>{notification.message}</p>

                                            <div className="notification-meta">
                                                <span>
                                                    Tracking ID:{" "}
                                                    <strong>
                                                        {notification.trackingId ||
                                                            notification.grievance?.trackingId ||
                                                            "—"}
                                                    </strong>
                                                </span>
                                                <span>
                                                    {notification.type === "email"
                                                        ? "Email outbox"
                                                        : "In-app"}
                                                </span>
                                            </div>

                                            {!notification.read && (
                                                <button
                                                    className="text-btn"
                                                    onClick={() =>
                                                        markNotificationRead(notification._id)
                                                    }
                                                >
                                                    Mark as read
                                                </button>
                                            )}
                                        </article>
                                    ))}
                                </div>
                            )}
                        </section>
                    )}
                </div>
            </main>
        </div>
    );
}

function StatusBadge({ status }) {
    const statusClass = status?.toLowerCase().replace(/\s+/g, "-");

    return (
        <span className={`status-badge ${statusClass}`}>
            {status}
        </span>
    );
}

function GrievanceTable({ grievances }) {
    if (!grievances.length) {
        return (
            <div className="empty-state">
                <div className="empty-icon">▤</div>
                <h3>No grievances yet</h3>
                <p>Your submitted grievances will appear here.</p>
            </div>
        );
    }

    return (
        <div className="table-wrap">
            <table>
                <thead>
                    <tr>
                        <th>Tracking ID</th>
                        <th>Subject</th>
                        <th>Category</th>
                        <th>Package</th>
                        <th>Status</th>
                        <th>Date</th>
                    </tr>
                </thead>
                <tbody>
                    {grievances.map(grievance => (
                        <tr key={grievance._id}>
                            <td className="tracking-id">
                                {grievance.trackingId}
                            </td>
                            <td>{grievance.title}</td>
                            <td>{grievance.category}</td>
                            <td>{grievance.packageName || "—"}</td>
                            <td>
                                <StatusBadge status={grievance.status} />
                            </td>
                            <td>
                                {grievance.submittedAt
                                    ? new Date(grievance.submittedAt).toLocaleDateString("en-IN")
                                    : new Date(grievance.createdAt).toLocaleDateString("en-IN")}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export default App;
