
import { useEffect, useState } from "react";
import "./App.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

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

const emptyRoutingForm = {
    packageName: "",
    category: "",
    l1Officer: "",
    l2Officer: "",
    l3Officer: ""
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
    const [selectedGrievance, setSelectedGrievance] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [officerGrievances, setOfficerGrievances] = useState([]);
    const [selectedOfficerGrievance, setSelectedOfficerGrievance] = useState(null);
    const [internalNote, setInternalNote] = useState("");
    const [internalFile, setInternalFile] = useState(null);
    const [internalLoading, setInternalLoading] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [dashboardAnalytics, setDashboardAnalytics] = useState(null);
    const [dashboardLoading, setDashboardLoading] = useState(false);
    const [routings, setRoutings] = useState([]);
    const [holidays, setHolidays] = useState([]);

const [holidayForm, setHolidayForm] = useState({
    name: "",
    date: "",
    description: ""
});

const [holidayLoading, setHolidayLoading] = useState(false);
    const [officers, setOfficers] = useState([]);
    const [routingForm, setRoutingForm] = useState(emptyRoutingForm);
    const [routingLoading, setRoutingLoading] = useState(false);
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

    const openGrievanceDetails = async (trackingId) => {
    setError("");
    setMessage("");
    setDetailLoading(true);

    try {
        const data = await apiRequest(
            `/grievances/track/${trackingId}`
        );

        setSelectedGrievance(data.grievance);
    } catch (err) {
        setError(err.message);
    } finally {
        setDetailLoading(false);
    }
};



    const loadOfficerGrievances = async () => {
    try {
        const data = await apiRequest("/grievances/officer");
        setOfficerGrievances(data.grievances || []);
    } catch (err) {
        setError(err.message);
    }
};

const addOfficerInternalNote = async (grievanceId) => {
    if (!internalNote.trim()) {
        setError("Please enter an internal note");
        return;
    }

    setInternalLoading(true);
    setError("");
    setMessage("");

    try {
        const data = await apiRequest(`/grievances/${grievanceId}/notes`, {
            method: "POST",
            body: JSON.stringify({ message: internalNote })
        });

        setMessage(data.message || "Internal note added successfully");
        setInternalNote("");

        await loadOfficerGrievances();

        const updated = await apiRequest("/grievances/officer");
        const grievance = updated.grievances.find(
            item => item._id === grievanceId
        );

        setSelectedOfficerGrievance(grievance || null);

    } catch (err) {
        setError(err.message);
    } finally {
        setInternalLoading(false);
    }
};

const uploadOfficerInternalAttachment = async (grievanceId) => {
    if (!internalFile) {
        setError("Please select a file first");
        return;
    }

    setInternalLoading(true);
    setError("");
    setMessage("");

    try {
        const formData = new FormData();
        formData.append("attachment", internalFile);

        const response = await fetch(
            `${API}/grievances/${grievanceId}/internal-attachments`,
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: formData
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Upload failed");
        }

        setMessage(data.message || "Attachment uploaded successfully");
        setInternalFile(null);

        await loadOfficerGrievances();

        const updated = await apiRequest("/grievances/officer");
        const grievance = updated.grievances.find(
            item => item._id === grievanceId
        );

        setSelectedOfficerGrievance(grievance || null);

    } catch (err) {
        setError(err.message);
    } finally {
        setInternalLoading(false);
    }
};

const downloadOfficerInternalAttachment = async (grievanceId, index) => {
    try {
        const response = await fetch(
            `${API}/grievances/${grievanceId}/internal-attachments/${index}`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        if (!response.ok) {
            throw new Error("Unable to download attachment");
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = `internal-attachment-${index + 1}`;
        document.body.appendChild(link);
        link.click();
        link.remove();

        window.URL.revokeObjectURL(url);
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

    const loadAdminDashboard = async () => {
        setDashboardLoading(true);
        try {
            const data = await apiRequest("/admin/dashboard");
            setDashboardAnalytics(data);
        } catch (err) {
            setError(err.message);
        } finally {
            setDashboardLoading(false);
        }
    };

    const loadRoutingData = async () => {
        setRoutingLoading(true);
        setError("");
        try {
            const [routingData, officerData] = await Promise.all([
                apiRequest("/admin/routings"),
                apiRequest("/admin/routings/officers")
            ]);
            setRoutings(routingData.routings || []);
            setOfficers(officerData.officers || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setRoutingLoading(false);
        }
    };


const loadHolidays = async () => {
    setHolidayLoading(true);

    try {
        const data = await apiRequest("/admin/holidays");
        setHolidays(data.holidays || []);
    } catch (err) {
        setError(err.message);
    } finally {
        setHolidayLoading(false);
    }
};

const addHoliday = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    try {
        const data = await apiRequest("/admin/holidays", {
            method: "POST",
            body: JSON.stringify(holidayForm)
        });

        setMessage(data.message || "Holiday added successfully");

        setHolidayForm({
            name: "",
            date: "",
            description: ""
        });

        await loadHolidays();
    } catch (err) {
        setError(err.message);
    }
};

const toggleHoliday = async (holiday) => {
    setError("");
    setMessage("");

    try {
        const data = await apiRequest(`/admin/holidays/${holiday._id}`, {
            method: "PATCH",
            body: JSON.stringify({
                isActive: !holiday.isActive
            })
        });

        setMessage(data.message || "Holiday updated successfully");
        await loadHolidays();
    } catch (err) {
        setError(err.message);
    }
};


    const saveRouting = async (e) => {
        e.preventDefault();
        setRoutingLoading(true);
        setError("");
        setMessage("");
        try {
            const data = await apiRequest("/admin/routings", {
                method: "POST",
                body: JSON.stringify(routingForm)
            });
            setMessage(data.message || "Routing saved successfully");
            setRoutingForm(emptyRoutingForm);
            await loadRoutingData();
        } catch (err) {
            setError(err.message);
        } finally {
            setRoutingLoading(false);
        }
    };

    const editRouting = (routing) => {
        setRoutingForm({
            packageName: routing.packageName || "",
            category: routing.category || "",
            l1Officer: routing.l1Officer?._id || "",
            l2Officer: routing.l2Officer?._id || "",
            l3Officer: routing.l3Officer?._id || ""
        });
        setError("");
        setMessage("Edit the officer assignments and save to update this routing.");
        window.scrollTo({ top: 0, behavior: "smooth" });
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
    
    
const closeContractorGrievance = async (grievanceId) => {
    setError("");
    setMessage("");

    try {
        const data = await apiRequest(`/grievances/${grievanceId}/close`, {
            method: "PATCH",
            body: JSON.stringify({
                remarks: "Resolution accepted by contractor"
            })
        });

        setMessage(data.message || "Grievance closed successfully");

        await loadGrievances();
        await openGrievanceDetails(selectedGrievance.trackingId);
    } catch (err) {
        setError(err.message);
    }
};

const reopenContractorGrievance = async (grievanceId) => {
    setError("");
    setMessage("");

    try {
        const data = await apiRequest(`/grievances/${grievanceId}/reopen`, {
            method: "PATCH",
            body: JSON.stringify({
                remarks: "Contractor disputed the resolution"
            })
        });

        setMessage(data.message || "Grievance reopened successfully");

        await loadGrievances();
        await openGrievanceDetails(selectedGrievance.trackingId);
    } catch (err) {
        setError(err.message);
    }
};


    const updateOfficerStatus = async (grievanceId, status) => {
    setError("");
    setMessage("");

    try {
        const data = await apiRequest(`/grievances/${grievanceId}/status`, {
            method: "PATCH",
            body: JSON.stringify({ status })
        });

        setMessage(data.message || "Status updated successfully");
        await loadOfficerGrievances();
    } catch (err) {
        setError(err.message);
    }
};

    useEffect(() => {
    if (!token || !user) return;

    if (user.role === "contractor") {
        loadGrievances();
    } else if (user.role === "officer") {
        loadOfficerGrievances();
    } else if (user.role === "admin") {
        loadAdminDashboard();
    }
}, [token, user?.role]);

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
        setDashboardAnalytics(null);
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
                        <span className="eyebrow">GRIEVANCE REDRESSAL PORTAL</span>
                        <h1>
                            {authMode === "login"
                                ? "Welcome back"
                                : "Create your account"}
                        </h1>
                        <p>
                            {authMode === "login"
                                ? "Sign in to access your grievance workspace."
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
                        <small>
    {user.role === "admin"
        ? "Admin Workspace"
        : user.role === "officer"
            ? "Officer Workspace"
            : "Contractor Workspace"}
</small>
                    </div>
                </div>

                <div className="nav-label">
                    {user.role === "admin" ? "ADMINISTRATION" : "WORKSPACE"}
                </div>

                <button
                    className={`nav-item ${page === "dashboard" ? "active" : ""}`}
                    onClick={() => {
                        setPage("dashboard");
                        setError("");
                        setMessage("");
                        if (user.role === "admin") loadAdminDashboard();
                    }}
                >
                    <span>▦</span> Dashboard
                </button>

                {user.role === "admin" && (
    <button
        className={`nav-item ${page === "routing" ? "active" : ""}`}
        onClick={() => {
            setPage("routing");
            setError("");
            setMessage("");
            loadRoutingData();
        }}
    >
        <span>⇄</span> Routing Management
    </button>
)}

{user.role === "admin" && (
    <button
        className={`nav-item ${page === "holidays" ? "active" : ""}`}
        onClick={() => {
            setPage("holidays");
            setError("");
            setMessage("");
            loadHolidays();
        }}
    >
        <span>▦</span> Holiday Management
    </button>
)}

                {user.role === "officer" && (
    <button
        className={`nav-item ${page === "officer-grievances" ? "active" : ""}`}
        onClick={() => {
            setPage("officer-grievances");
            setError("");
            setMessage("");
            loadOfficerGrievances();
        }}
    >
        <span>▤</span> My Assigned Grievances
    </button>
)}

                {user.role === "contractor" && (
                    <>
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

                    </>
                )}

                <div className="sidebar-bottom">
                    <div className="profile-mini">
                        <div className="avatar">
                            {user.name?.charAt(0)?.toUpperCase()}
                        </div>
                        <div className="profile-details">
                            <strong>{user.name}</strong>
                            <small>
    {user.role === "admin"
        ? "Administrator"
        : user.role === "officer"
            ? `Officer (${user.officerLevel || "L1"})`
            : "Contractor"}
</small>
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
                        <span className="topbar-label">
                            {user.role === "admin"
    ? "ADMIN WORKSPACE"
    : user.role === "officer"
        ? "OFFICER WORKSPACE"
        : "CONTRACTOR WORKSPACE"}
                        </span>
                        <h2>
                            {page === "dashboard"
    ? (user.role === "admin" ? "Dashboard Analytics" : "Dashboard")
    : page === "submit"
        ? "Submit Grievance"
        : page === "grievances"
            ? "My Grievances"
            : page === "routing"
                ? "Routing Management"
                : page === "holidays"
                    ? "Holiday Management"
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

                    {page === "dashboard" && user.role === "admin" && (
                        <AdminDashboard
                            analytics={dashboardAnalytics}
                            loading={dashboardLoading}
                            onRefresh={loadAdminDashboard}
                        />
                    )}

                    {page === "dashboard" && user.role === "contractor" && (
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

                                <GrievanceTable
    grievances={grievances.slice(0, 5)}
    onOpen={(trackingId) => {
        setPage("grievances");
        openGrievanceDetails(trackingId);
    }}
/>
                            </section>
                        </>
                    )}

                    {user.role === "contractor" && page === "submit" && (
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

                    {/* Contractor Grievance Details */}
{user.role === "contractor" &&
    page === "grievances" &&
    selectedGrievance && (
        <section className="panel">
            <div className="panel-heading">
                <div>
                    <h3>Grievance Details</h3>
                    <p>{selectedGrievance.trackingId}</p>
                </div>

                <button
                    className="secondary-btn"
                    onClick={() => setSelectedGrievance(null)}
                >
                    Back to Grievances
                </button>
            </div>

            {detailLoading ? (
                <p>Loading grievance details...</p>
            ) : (
                <div className="detail-grid">
                    <div>
                        <strong>Subject</strong>
                        <p>{selectedGrievance.title}</p>
                    </div>
                    <div>
                        <strong>Category</strong>
                        <p>{selectedGrievance.category}</p>
                    </div>
                    <div>
                        <strong>Package</strong>
                        <p>{selectedGrievance.packageName || "—"}</p>
                    </div>
                    <div>
                        <strong>Status</strong>
                        <p><StatusBadge status={selectedGrievance.status} /></p>
                    </div>
                    <div>
                        <strong>Description</strong>
                        <p>{selectedGrievance.description}</p>
                    </div>
                    <div>
                        <strong>Resolution Remarks</strong>
                        <p>{selectedGrievance.resolutionRemarks || "Not resolved yet"}</p>
                    </div>
                    <div>
                        <strong>Claim Amount</strong>
                        <p>{selectedGrievance.claimAmount || "—"}</p>
                    </div>
                    <div>
                        <strong>Related Reference</strong>
                        <p>{selectedGrievance.relatedReference || "—"}</p>
                    </div>
                </div>
            )}
            
            {selectedGrievance.status === "Resolved" && (
    <div className="detail-actions">
        <button
            className="primary-btn"
            onClick={() => closeContractorGrievance(selectedGrievance._id)}
        >
            Accept Resolution & Close
        </button>

        <button
            className="secondary-btn"
            onClick={() => reopenContractorGrievance(selectedGrievance._id)}
        >
            Dispute Resolution & Reopen
        </button>
    </div>
)}

{selectedGrievance.status === "Closed" && (
    <div className="detail-actions">
        <button
            className="secondary-btn"
            onClick={() => reopenContractorGrievance(selectedGrievance._id)}
        >
            Dispute Resolution & Reopen
        </button>
    </div>
)}

            <div className="panel-heading">
                <h3>Status History</h3>
            </div>

            {(selectedGrievance.statusHistory || []).map((item, index) => (
                <div key={index} className="history-item">
                    <strong>{item.toStatus}</strong>
                    <p>{item.remarks || "Status updated"}</p>
                    <small>
                        {item.changedAt
                            ? new Date(item.changedAt).toLocaleString("en-IN")
                            : ""}
                    </small>
                </div>
            ))}
        </section>
    )}

{/* Contractor Grievance List */}
{user.role === "contractor" &&
    page === "grievances" &&
    !selectedGrievance && (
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

            <GrievanceTable
                grievances={grievances}
                onOpen={openGrievanceDetails}
            />
        </section>
    )}
                    {user.role === "admin" && page === "routing" && (
                        <div className="admin-dashboard">
                            <div className="welcome-section">
                                <div>
                                    <span className="eyebrow">ADMINISTRATION</span>
                                    <h1>Routing Management</h1>
                                    <p>Configure the L1, L2 and L3 officers for each package and grievance category.</p>
                                </div>
                                <button
                                    className="secondary-btn"
                                    onClick={() => {
                                        setRoutingForm(emptyRoutingForm);
                                        setMessage("");
                                        setError("");
                                    }}
                                >
                                    Clear form
                                </button>
                            </div>

                            <section className="panel form-panel">
                                <div className="panel-heading">
                                    <div>
                                        <h3>Create or update routing</h3>
                                        <p>Changes apply to new grievances only. Existing grievances keep their assigned officer.</p>
                                    </div>
                                </div>

                                <form onSubmit={saveRouting}>
                                    <div className="form-grid">
                                        <div className="field">
                                            <label>Package name *</label>
                                            <input
                                                required
                                                value={routingForm.packageName}
                                                onChange={e => setRoutingForm(previous => ({
                                                    ...previous,
                                                    packageName: e.target.value
                                                }))}
                                                placeholder="Enter exact package name"
                                            />
                                        </div>

                                        <div className="field">
                                            <label>Grievance category *</label>
                                            <select
                                                required
                                                value={routingForm.category}
                                                onChange={e => setRoutingForm(previous => ({
                                                    ...previous,
                                                    category: e.target.value
                                                }))}
                                            >
                                                <option value="">Select category</option>
                                                {CATEGORIES.map(category => (
                                                    <option key={category} value={category}>{category}</option>
                                                ))}
                                            </select>
                                        </div>

                                        {[
                                            ["L1 Officer *", "l1Officer", "L1"],
                                            ["L2 Officer *", "l2Officer", "L2"],
                                            ["L3 Officer *", "l3Officer", "L3"]
                                        ].map(([label, fieldName, level]) => (
                                            <div className="field" key={fieldName}>
                                                <label>{label}</label>
                                                <select
                                                    required
                                                    value={routingForm[fieldName]}
                                                    onChange={e => setRoutingForm(previous => ({
                                                        ...previous,
                                                        [fieldName]: e.target.value
                                                    }))}
                                                >
                                                    <option value="">Select {level} officer</option>
                                                    {officers
                                                        .filter(officer => officer.officerLevel === level)
                                                        .map(officer => (
                                                            <option key={officer._id} value={officer._id}>
                                                                {officer.name} ({officer.email})
                                                            </option>
                                                        ))}
                                                </select>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="form-actions">
                                        <button
                                            type="button"
                                            className="secondary-btn"
                                            onClick={() => setRoutingForm(emptyRoutingForm)}
                                        >
                                            Reset
                                        </button>
                                        <button className="primary-btn" disabled={routingLoading}>
                                            {routingLoading ? "Saving..." : "Save routing"}
                                        </button>
                                    </div>
                                </form>
                            </section>

                            <section className="panel">
                                <div className="panel-heading">
                                    <div>
                                        <h3>Configured routing entries</h3>
                                        <p>{routings.length} package/category mappings</p>
                                    </div>
                                    <button className="secondary-btn" onClick={loadRoutingData} disabled={routingLoading}>
                                        Refresh
                                    </button>
                                </div>

                                {routingLoading && routings.length === 0 ? (
                                    <div className="empty-state"><h3>Loading routing entries...</h3></div>
                                ) : routings.length === 0 ? (
                                    <div className="empty-state"><h3>No routing entries configured</h3><p>Create the first package and category mapping above.</p></div>
                                ) : (
                                    <div className="table-wrap">
                                        <table className="analytics-table">
                                            <thead>
                                                <tr>
                                                    <th>Package</th>
                                                    <th>Category</th>
                                                    <th>L1 Officer</th>
                                                    <th>L2 Officer</th>
                                                    <th>L3 Officer</th>
                                                    <th>Action</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {routings.map(routing => (
                                                    <tr key={routing._id}>
                                                        <td><strong>{routing.packageName}</strong></td>
                                                        <td>{routing.category}</td>
                                                        <td>{routing.l1Officer?.name || "—"}</td>
                                                        <td>{routing.l2Officer?.name || "—"}</td>
                                                        <td>{routing.l3Officer?.name || "—"}</td>
                                                        <td>
                                                            <button
                                                                type="button"
                                                                className="text-btn"
                                                                onClick={() => editRouting(routing)}
                                                            >
                                                                Edit
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </section>
                        </div>
                    )}
                    
{user.role === "admin" && page === "holidays" && (
    <div className="admin-dashboard">
        <div className="welcome-section">
            <div>
                <span className="eyebrow">ADMINISTRATION</span>
                <h1>Holiday Management</h1>
                <p>Manage holidays excluded from the working-hour SLA calendar.</p>
            </div>

            <button
                className="secondary-btn"
                onClick={loadHolidays}
                disabled={holidayLoading}
            >
                {holidayLoading ? "Refreshing..." : "Refresh"}
            </button>
        </div>

        <section className="panel form-panel">
            <div className="panel-heading">
                <div>
                    <h3>Add a holiday</h3>
                    <p>Active holidays will be excluded from SLA calculations.</p>
                </div>
            </div>

            <form onSubmit={addHoliday}>
                <div className="form-grid">
                    <div className="field">
                        <label>Holiday name *</label>
                        <input
                            required
                            value={holidayForm.name}
                            onChange={e => setHolidayForm(previous => ({
                                ...previous,
                                name: e.target.value
                            }))}
                            placeholder="e.g. Republic Day"
                        />
                    </div>

                    <div className="field">
                        <label>Holiday date *</label>
                        <input
                            type="date"
                            required
                            value={holidayForm.date}
                            onChange={e => setHolidayForm(previous => ({
                                ...previous,
                                date: e.target.value
                            }))}
                        />
                    </div>

                    <div className="field full">
                        <label>Description (optional)</label>
                        <input
                            value={holidayForm.description}
                            onChange={e => setHolidayForm(previous => ({
                                ...previous,
                                description: e.target.value
                            }))}
                            placeholder="Enter holiday description"
                        />
                    </div>
                </div>

                <div className="form-actions">
                    <button
                        type="button"
                        className="secondary-btn"
                        onClick={() => setHolidayForm({
                            name: "",
                            date: "",
                            description: ""
                        })}
                    >
                        Reset
                    </button>

                    <button
                        className="primary-btn"
                        disabled={holidayLoading}
                    >
                        Add Holiday
                    </button>
                </div>
            </form>
        </section>

        <section className="panel">
            <div className="panel-heading">
                <div>
                    <h3>Configured holidays</h3>
                    <p>{holidays.length} holidays configured</p>
                </div>
            </div>

            {holidayLoading && holidays.length === 0 ? (
                <div className="empty-state">
                    <h3>Loading holidays...</h3>
                </div>
            ) : holidays.length === 0 ? (
                <div className="empty-state">
                    <h3>No holidays added yet</h3>
                    <p>Add a holiday using the form above.</p>
                </div>
            ) : (
                <div className="table-wrap">
                    <table className="analytics-table">
                        <thead>
                            <tr>
                                <th>Holiday</th>
                                <th>Date</th>
                                <th>Description</th>
                                <th>Status</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody>
                            {holidays.map(holiday => (
                                <tr key={holiday._id}>
                                    <td>
                                        <strong>{holiday.name}</strong>
                                    </td>

                                    <td>
                                        {new Date(holiday.date).toLocaleDateString(
                                            "en-IN",
                                            { timeZone: "Asia/Kolkata" }
                                        )}
                                    </td>

                                    <td>{holiday.description || "—"}</td>

                                    <td>
                                        <span className={`status-badge ${
                                            holiday.isActive ? "resolved" : "closed"
                                        }`}>
                                            {holiday.isActive ? "Active" : "Inactive"}
                                        </span>
                                    </td>

                                    <td>
                                        <button
                                            type="button"
                                            className="text-btn"
                                            onClick={() => toggleHoliday(holiday)}
                                        >
                                            {holiday.isActive ? "Deactivate" : "Activate"}
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    </div>
)}



{page === "officer-grievances" && user.role === "officer" && (
    <section className="panel">
        {selectedOfficerGrievance ? (
            <>
                <div className="panel-heading">
                    <div>
                        <h3>Grievance Details</h3>
                        <p>{selectedOfficerGrievance.trackingId}</p>
                    </div>
                    <button
                        className="secondary-btn"
                        onClick={() => setSelectedOfficerGrievance(null)}
                    >
                        Back to Grievances
                    </button>
                </div>

                
<div
    className="detail-grid"
    style={{
        display: "grid",
        gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
        gap: "16px 30px",
        margin: "24px 0"
    }}
>
    <div style={{ display: "flex", gap: "12px", alignItems: "baseline" }}>
        <strong style={{ minWidth: "100px" }}>Subject</strong>
        <span>{selectedOfficerGrievance.title}</span>
    </div>

    <div style={{ display: "flex", gap: "12px", alignItems: "baseline" }}>
        <strong style={{ minWidth: "100px" }}>Contractor</strong>
        <span>{selectedOfficerGrievance.submittedBy?.name || "—"}</span>
    </div>

    <div style={{ display: "flex", gap: "12px", alignItems: "baseline" }}>
        <strong style={{ minWidth: "100px" }}>Category</strong>
        <span>{selectedOfficerGrievance.category}</span>
    </div>

    <div style={{ display: "flex", gap: "12px", alignItems: "baseline" }}>
        <strong style={{ minWidth: "100px" }}>Package</strong>
        <span>{selectedOfficerGrievance.packageName || "—"}</span>
    </div>

    <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
        <strong style={{ minWidth: "100px" }}>Status</strong>
        <StatusBadge status={selectedOfficerGrievance.status} />
    </div>

    <div style={{ gridColumn: "1 / -1" }}>
        <strong>Description</strong>
        <p style={{ margin: "6px 0 0" }}>
            {selectedOfficerGrievance.description}
        </p>
    </div>
</div>

<div
    className="panel-heading"
    style={{ marginTop: "28px", marginBottom: "16px" }}
>
    <h3>Internal Notes (Officer Only)</h3>
</div>

{(selectedOfficerGrievance.internalNotes || []).length === 0 ? (
    <p>No internal notes added yet.</p>
) : (
    selectedOfficerGrievance.internalNotes.map((note, index) => (
        <div
            key={index}
            style={{
                padding: "12px 0",
                borderBottom: "1px solid #e2e8f0",
                marginBottom: "8px"
            }}
        >
            <p style={{ margin: "0 0 6px" }}>{note.message}</p>
            <small>
                {note.addedBy?.name || "Officer"} ·{" "}
                {note.createdAt
                    ? new Date(note.createdAt).toLocaleString("en-IN")
                    : ""}
            </small>
        </div>
    ))
)}

<form
    onSubmit={e => {
        e.preventDefault();
        addOfficerInternalNote(selectedOfficerGrievance._id);
    }}
    style={{ marginTop: "18px" }}
>
    <div className="field">
        <label>Add internal note</label>
        <textarea
            rows="5"
            value={internalNote}
            onChange={e => setInternalNote(e.target.value)}
            placeholder="Enter a private note for officers..."
            style={{ minHeight: "130px" }}
        />
    </div>

    <button
    type="submit"
    className="primary-btn"
    style={{
        width: "auto",
        minWidth: "130px",
        height: "44px",
        padding: "0 24px",
        marginTop: "8px",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center"
    }}
    disabled={internalLoading || !internalNote.trim()}
>
    {internalLoading ? "Submitting..." : "Submit"}
</button>
</form>

<div
    className="panel-heading"
    style={{ marginTop: "28px", marginBottom: "16px" }}
>
    <h3>Internal Attachments (Officer Only)</h3>
</div>

<div className="field">
    <label>Upload internal attachment</label>

    <input
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
        onChange={e => setInternalFile(e.target.files[0] || null)}
    />

    <button
        type="button"
        className="primary-btn"
        disabled={!internalFile || internalLoading}
        onClick={() =>
            uploadOfficerInternalAttachment(selectedOfficerGrievance._id)
        }
    >
        {internalLoading ? "Uploading..." : "Upload Attachment"}
    </button>
</div>

<div className="internal-attachments-list">
    {(selectedOfficerGrievance.internalAttachments || []).length === 0 ? (
        <p>No internal attachments uploaded.</p>
    ) : (
        selectedOfficerGrievance.internalAttachments.map((file, index) => (
            <div
                key={index}
                style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "flex-start",
                    gap: "24px",
                    padding: "8px 12px",
                    marginBottom: "6px"
                }}
            >
                <span>Internal Attachment {index + 1}</span>

                <button
                    type="button"
                    className="text-btn"
                    onClick={() =>
                        downloadOfficerInternalAttachment(
                            selectedOfficerGrievance._id,
                            index
                        )
                    }
                >
                    Download ↓
                </button>
            </div>
        ))
    )}
</div>

</>
        ) : (
            <>
                <div className="panel-heading">
                    <div>
                        <h3>My Assigned Grievances</h3>
                        <p>Review and manage grievances assigned to you.</p>
                    </div>

                    <button
                        className="secondary-btn"
                        onClick={loadOfficerGrievances}
                    >
                        Refresh
                    </button>
                </div>

                {officerGrievances.length === 0 ? (
                    <div className="empty-state">
                        <h3>No assigned grievances</h3>
                        <p>Grievances assigned to your officer account will appear here.</p>
                    </div>
                ) : (
                    <div className="table-wrap">
                        <table>
                            <thead>
                                <tr>
                                    <th>Tracking ID</th>
                                    <th>Subject</th>
                                    <th>Contractor</th>
                                    <th>Category</th>
                                    <th>Status</th>
                                    <th>Update Status</th>
                                </tr>
                            </thead>

                            <tbody>
                                {officerGrievances.map(grievance => (
                                    <tr key={grievance._id}>
                                        <td>
                                            <button
                                                type="button"
                                                className="text-btn"
                                                onClick={() => setSelectedOfficerGrievance(grievance)}
                                            >
                                                {grievance.trackingId}
                                            </button>
                                        </td>
                                        <td>{grievance.title}</td>
                                        <td>{grievance.submittedBy?.name || "—"}</td>
                                        <td>{grievance.category}</td>
                                        <td>
                                            <StatusBadge status={grievance.status} />
                                        </td>
                                        <td>
                                            <select
                                                value=""
                                                onChange={e =>
                                                    updateOfficerStatus(
                                                        grievance._id,
                                                        e.target.value
                                                    )
                                                }
                                            >
                                                <option value="">Change status</option>
                                                <option value="Acknowledged">Acknowledged</option>
                                                <option value="Under Review">Under Review</option>
                                                <option value="Awaiting Contractor">Awaiting Contractor</option>
                                                <option value="Resolved">Resolved</option>
                                            </select>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </>
        )}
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


function AdminDashboard({ analytics, loading, onRefresh }) {
    if (loading && !analytics) {
        return <section className="panel"><div className="empty-state"><h3>Loading dashboard analytics...</h3></div></section>;
    }

    if (!analytics) {
        return (
            <section className="panel">
                <div className="panel-heading">
                    <div>
                        <h3>Dashboard analytics unavailable</h3>
                        <p>Check the admin dashboard API and try again.</p>
                    </div>
                    <button className="primary-btn" onClick={onRefresh}>Retry</button>
                </div>
            </section>
        );
    }

    const summary = analytics.summary || {};
    const buckets = analytics.ageingBuckets || {};
    const levelData = analytics.openByLevelAndCategory || {};
    const officerStats = analytics.breachRatePerOfficer || [];
    const categories = [...new Set(
        Object.values(levelData).flatMap(level => Object.keys(level || {}))
    )];

    const bucketItems = [
        { key: "0-7", label: "0–7 days" },
        { key: "8-15", label: "8–15 days" },
        { key: "16-30", label: "16–30 days" },
        { key: "over-30", label: "Over 30 days" }
    ];
    const maxAgeing = Math.max(1, ...bucketItems.map(item => Number(buckets[item.key] || 0)));

    return (
        <div className="admin-dashboard">
            <div className="welcome-section">
                <div>
                    <span className="eyebrow">ADMIN OVERVIEW</span>
                    <h1>Grievance Analytics</h1>
                    <p>Monitor grievance distribution, ageing and officer performance.</p>
                </div>
                <button className="primary-btn" onClick={onRefresh} disabled={loading}>
                    {loading ? "Refreshing..." : "↻ Refresh data"}
                </button>
            </div>

            <div className="stats-grid admin-stats-grid">
                <div className="stat-card">
                    <span>Total grievances</span>
                    <strong>{summary.totalGrievances ?? 0}</strong>
                    <small>All submitted grievances</small>
                </div>
                <div className="stat-card">
                    <span>Open grievances</span>
                    <strong>{summary.openGrievances ?? 0}</strong>
                    <small>Currently in progress</small>
                </div>
                <div className="stat-card">
                    <span>Resolved / closed</span>
                    <strong>{summary.resolvedOrClosedGrievances ?? 0}</strong>
                    <small>Completed grievances</small>
                </div>
                <div className="stat-card">
                    <span>Breached grievances</span>
                    <strong>{summary.breachedGrievances ?? 0}</strong>
                    <small>Reached Level 3 breach</small>
                </div>
                <div className="stat-card">
                    <span>Average resolution time</span>
                    <strong>{Number(summary.averageResolutionTimeWorkingDays || 0).toFixed(2)}</strong>
                    <small>Working days · {summary.resolvedGrievanceSamples || 0} resolved records</small>
                </div>
            </div>

            <section className="panel">
                <div className="panel-heading">
                    <div>
                        <h3>Open grievances by level and category</h3>
                        <p>Current distribution across officer levels</p>
                    </div>
                </div>
                {categories.length === 0 ? (
                    <div className="empty-state"><h3>No open grievances to display</h3></div>
                ) : (
                    <div className="table-wrap">
                        <table className="analytics-table">
                            <thead>
                                <tr>
                                    <th>Level</th>
                                    {categories.map(category => <th key={category}>{category}</th>)}
                                    <th>Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                {["L1", "L2", "L3", "Unassigned"].map(level => {
                                    const values = levelData[level] || {};
                                    const total = Object.values(values).reduce((sum, value) => sum + Number(value || 0), 0);
                                    return (
                                        <tr key={level}>
                                            <td><strong>{level}</strong></td>
                                            {categories.map(category => (
                                                <td key={category}>{values[category] || 0}</td>
                                            ))}
                                            <td><strong>{total}</strong></td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            <div className="analytics-two-column">
                <section className="panel">
                    <div className="panel-heading">
                        <div>
                            <h3>Grievance ageing</h3>
                            <p>Open grievances by working-day age</p>
                        </div>
                    </div>
                    <div className="ageing-chart">
                        {bucketItems.map(item => {
                            const value = Number(buckets[item.key] || 0);
                            return (
                                <div className="ageing-row" key={item.key}>
                                    <div className="ageing-label">
                                        <span>{item.label}</span>
                                        <strong>{value}</strong>
                                    </div>
                                    <div className="ageing-track">
                                        <div
                                            className="ageing-fill"
                                            style={{ width: `${(value / maxAgeing) * 100}%` }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>

                <section className="panel">
                    <div className="panel-heading">
                        <div>
                            <h3>Resolution performance</h3>
                            <p>Average time for completed grievances</p>
                        </div>
                    </div>
                    <div className="resolution-highlight">
                        <strong>{Number(summary.averageResolutionTimeWorkingDays || 0).toFixed(2)}</strong>
                        <span>working days</span>
                    </div>
                    <p className="analytics-note">
                        Calculated from {summary.resolvedGrievanceSamples || 0} grievances with a recorded resolution time.
                    </p>
                </section>
            </div>

            <section className="panel">
                <div className="panel-heading">
                    <div>
                        <h3>Breach rate per officer</h3>
                        <p>Grievances handled and breached for each officer</p>
                    </div>
                </div>
                {officerStats.length === 0 ? (
                    <div className="empty-state"><h3>No officer records available</h3></div>
                ) : (
                    <div className="table-wrap">
                        <table className="analytics-table">
                            <thead>
                                <tr>
                                    <th>Officer</th>
                                    <th>Level</th>
                                    <th>Total handled</th>
                                    <th>Breached</th>
                                    <th>Breach rate</th>
                                </tr>
                            </thead>
                            <tbody>
                                {officerStats.map(officer => (
                                    <tr key={officer.officerId}>
                                        <td>
                                            <strong>{officer.name}</strong>
                                            <small className="table-subtext">{officer.email}</small>
                                        </td>
                                        <td>{officer.level || "—"}</td>
                                        <td>{officer.totalHandled}</td>
                                        <td>{officer.breached}</td>
                                        <td>
                                            <span className={`rate-pill ${officer.breachRate > 0 ? "rate-warning" : "rate-good"}`}>
                                                {Number(officer.breachRate || 0).toFixed(2)}%
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            <p className="analytics-footnote">
                Ageing and resolution duration are reported in working days. Dashboard data uses the configured working calendar.
            </p>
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

function GrievanceTable({ grievances, onOpen }) {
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
                                <button
                                    type="button"
                                    className="text-btn"
                                    onClick={() => onOpen(grievance.trackingId)}
                                >
                                    {grievance.trackingId}
                                </button>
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
