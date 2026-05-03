import { useEffect, useMemo, useState } from "react";
import client from "../api/client";

const cardStyle = {
  background: "#111827",
  border: "1px solid #1f2937",
  borderRadius: "12px",
  padding: "16px",
};

const inputStyle = {
  width: "100%",
  padding: "10px",
  borderRadius: "8px",
  border: "1px solid #334155",
  background: "#0b1220",
  color: "white",
};

const btnStyle = (bg = "#1f2937") => ({
  padding: "8px 12px",
  borderRadius: 8,
  border: "none",
  background: bg,
  color: "#fff",
  cursor: "pointer",
  fontWeight: 600,
});

const th = {
  textAlign: "left",
  borderBottom: "1px solid #334155",
  padding: "8px",
};

const td = {
  borderBottom: "1px solid #1f2937",
  padding: "8px",
  verticalAlign: "top",
};

const formatDateTime = (d) => {
  if (!d) return "-";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "-";
  return dt.toLocaleString("en-IN");
};

const badgeStyle = (workStatus) => {
  if (workStatus === "ASSIGNED") {
    return {
      background: "rgba(22,163,74,0.2)",
      color: "#4ade80",
      border: "1px solid rgba(22,163,74,0.6)",
    };
  }
  if (workStatus === "ABSENT") {
    return {
      background: "rgba(220,38,38,0.2)",
      color: "#f87171",
      border: "1px solid rgba(220,38,38,0.6)",
    };
  }
  return {
    background: "rgba(202,138,4,0.2)",
    color: "#fbbf24",
    border: "1px solid rgba(202,138,4,0.6)",
  };
};

const AdminAttendance = () => {
  const [employees, setEmployees] = useState([]);
  const [statusRows, setStatusRows] = useState([]);

  const [loadingEmployees, setLoadingEmployees] = useState(true);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [savingAssignment, setSavingAssignment] = useState(false);

  const [msg, setMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  const [filter, setFilter] = useState("ALL"); // ALL | ASSIGNED | NO_WORK_ASSIGNED | ABSENT
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));

  const [form, setForm] = useState({
    employeeId: "",
    date: new Date().toISOString().slice(0, 10),
    status: "present",
    checkIn: "",
    checkOut: "",
    note: "",
  });

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignTarget, setAssignTarget] = useState(null); // employee row
  const [assignForm, setAssignForm] = useState({
    title: "",
    siteName: "",
    siteLat: "",
    siteLng: "",
  });

  const fetchEmployees = async () => {
    try {
      setLoadingEmployees(true);
      const { data } = await client.get("/users?role=employee");
      const list = data?.users || data || [];
      setEmployees(Array.isArray(list) ? list : []);
    } catch (err) {
      console.log("Employees fetch error:", err?.response?.data || err.message);
      setMsg("Failed to load employees");
    } finally {
      setLoadingEmployees(false);
    }
  };

  const fetchEmployeeStatus = async (dateValue = selectedDate) => {
    try {
      setLoadingStatus(true);
      const { data } = await client.get("/attendance/admin/employee-status", {
        params: { date: dateValue },
      });
      setStatusRows(data?.data || []);
      setStatusMsg("");
    } catch (err) {
      setStatusMsg(err?.response?.data?.message || "Failed to load employee status");
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  useEffect(() => {
    fetchEmployeeStatus(selectedDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate]);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const submitAttendance = async (e) => {
    e.preventDefault();
    setMsg("");

    if (!form.employeeId || !form.date || !form.status) {
      setMsg("employee, date and status are required");
      return;
    }

    try {
      setSavingAttendance(true);

      const payload = {
        employeeId: form.employeeId,
        date: form.date,
        status: form.status,
        checkIn: form.checkIn,
        checkOut: form.checkOut,
        note: form.note,
      };

      const { data } = await client.post("/attendance", payload);
      setMsg(data?.message || "Attendance saved successfully");

      // auto refresh admin status list for same date
      if (form.date === selectedDate) {
        fetchEmployeeStatus(selectedDate);
      }
    } catch (err) {
      setMsg(err?.response?.data?.message || "Failed to save attendance");
    } finally {
      setSavingAttendance(false);
    }
  };

  const openAssignModal = (row) => {
    setAssignTarget(row);
    setAssignForm({
      title: row?.assignment?.title || "",
      siteName: row?.assignment?.siteName || "",
      siteLat:
        typeof row?.assignment?.siteLat === "number" ? String(row.assignment.siteLat) : "",
      siteLng:
        typeof row?.assignment?.siteLng === "number" ? String(row.assignment.siteLng) : "",
    });
    setAssignModalOpen(true);
  };

  const closeAssignModal = () => {
    setAssignModalOpen(false);
    setAssignTarget(null);
    setAssignForm({
      title: "",
      siteName: "",
      siteLat: "",
      siteLng: "",
    });
  };

  const submitAssignment = async (e) => {
    e.preventDefault();
    if (!assignTarget?.employee?._id) return;
    if (!assignForm.title.trim()) {
      setStatusMsg("Task title is required");
      return;
    }

    try {
      setSavingAssignment(true);
      setStatusMsg("");

      const payload = {
        employeeId: assignTarget.employee._id,
        title: assignForm.title.trim(),
        siteName: assignForm.siteName.trim(),
        dateKey: selectedDate,
        siteLat: assignForm.siteLat === "" ? null : Number(assignForm.siteLat),
        siteLng: assignForm.siteLng === "" ? null : Number(assignForm.siteLng),
      };

      await client.post("/work/assign", payload);

      closeAssignModal();
      await fetchEmployeeStatus(selectedDate);
      setStatusMsg("Work assigned successfully");
    } catch (err) {
      setStatusMsg(err?.response?.data?.message || "Failed to assign work");
    } finally {
      setSavingAssignment(false);
    }
  };

  const counts = useMemo(() => {
    const obj = { ASSIGNED: 0, NO_WORK_ASSIGNED: 0, ABSENT: 0 };
    for (const r of statusRows) {
      if (r?.workStatus === "ASSIGNED") obj.ASSIGNED += 1;
      else if (r?.workStatus === "ABSENT") obj.ABSENT += 1;
      else obj.NO_WORK_ASSIGNED += 1;
    }
    return obj;
  }, [statusRows]);

  const filteredRows = useMemo(() => {
    if (filter === "ALL") return statusRows;
    return statusRows.filter((r) => r?.workStatus === filter);
  }, [statusRows, filter]);

  return (
    <div className="container" style={{ padding: "20px" }}>
      <h2>Admin Attendance Panel</h2>
      <p>Mark / update employee attendance + assign work</p>

      <div style={{ ...cardStyle, marginTop: "16px", maxWidth: "760px" }}>
        {loadingEmployees ? (
          <p>Loading employees...</p>
        ) : (
          <form onSubmit={submitAttendance} style={{ display: "grid", gap: "12px" }}>
            <div>
              <label>Employee</label>
              <select
                name="employeeId"
                value={form.employeeId}
                onChange={handleChange}
                style={inputStyle}
                required
              >
                <option value="">-- Select Employee --</option>
                {employees.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {emp.name} ({emp.userId || "N/A"})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label>Date</label>
              <input
                type="date"
                name="date"
                value={form.date}
                onChange={handleChange}
                style={inputStyle}
                required
              />
            </div>

            <div>
              <label>Status</label>
              <select
                name="status"
                value={form.status}
                onChange={handleChange}
                style={inputStyle}
                required
              >
                <option value="present">Present</option>
                <option value="absent">Absent</option>
                <option value="leave">Leave</option>
              </select>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div>
                <label>Check In</label>
                <input
                  type="time"
                  name="checkIn"
                  value={form.checkIn}
                  onChange={handleChange}
                  style={inputStyle}
                />
              </div>

              <div>
                <label>Check Out</label>
                <input
                  type="time"
                  name="checkOut"
                  value={form.checkOut}
                  onChange={handleChange}
                  style={inputStyle}
                />
              </div>
            </div>

            <div>
              <label>Note</label>
              <textarea
                name="note"
                value={form.note}
                onChange={handleChange}
                rows={3}
                style={inputStyle}
              />
            </div>

            <button
              type="submit"
              disabled={savingAttendance}
              style={{
                padding: "10px 14px",
                border: "none",
                borderRadius: "8px",
                background: savingAttendance ? "#64748b" : "#22c55e",
                color: "white",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {savingAttendance ? "Saving..." : "Save Attendance"}
            </button>
          </form>
        )}

        {msg && <p style={{ marginTop: "12px", color: "#93c5fd" }}>{msg}</p>}
      </div>

      <div style={{ ...cardStyle, marginTop: 16 }}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <div>
            <label style={{ display: "block", marginBottom: 6 }}>Status Date</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              style={{ ...inputStyle, minWidth: 180 }}
            />
          </div>

          <button onClick={() => fetchEmployeeStatus(selectedDate)} style={btnStyle("#334155")}>
            Refresh
          </button>

          <button
            onClick={() => setFilter("ALL")}
            style={btnStyle(filter === "ALL" ? "#1d4ed8" : "#1f2937")}
          >
            ALL ({statusRows.length})
          </button>
          <button
            onClick={() => setFilter("ASSIGNED")}
            style={btnStyle(filter === "ASSIGNED" ? "#15803d" : "#1f2937")}
          >
            ASSIGNED ({counts.ASSIGNED})
          </button>
          <button
            onClick={() => setFilter("NO_WORK_ASSIGNED")}
            style={btnStyle(filter === "NO_WORK_ASSIGNED" ? "#a16207" : "#1f2937")}
          >
            NO WORK ({counts.NO_WORK_ASSIGNED})
          </button>
          <button
            onClick={() => setFilter("ABSENT")}
            style={btnStyle(filter === "ABSENT" ? "#b91c1c" : "#1f2937")}
          >
            ABSENT ({counts.ABSENT})
          </button>
        </div>

        {statusMsg && <p style={{ marginTop: 10, color: "#93c5fd" }}>{statusMsg}</p>}

        <div style={{ overflowX: "auto", marginTop: 14 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", color: "#e5e7eb" }}>
            <thead>
              <tr>
                <th style={th}>Employee</th>
                <th style={th}>User ID</th>
                <th style={th}>Attendance</th>
                <th style={th}>Check In</th>
                <th style={th}>Check Out</th>
                <th style={th}>Work Status</th>
                <th style={th}>Assigned Task</th>
                <th style={th}>Site</th>
                <th style={th}>Assignment Status</th>
                <th style={th}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loadingStatus ? (
                <tr>
                  <td colSpan={10} style={td}>
                    Loading employee status...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={10} style={td}>
                    No records for selected filter.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const emp = row?.employee || {};
                  const att = row?.attendance || {};
                  const assignment = row?.assignment;

                  return (
                    <tr key={String(emp._id)}>
                      <td style={td}>{emp.name || "-"}</td>
                      <td style={td}>{emp.userId || "-"}</td>
                      <td style={td}>{String(att.status || "not_marked").toUpperCase()}</td>
                      <td style={td}>{att.checkIn || "-"}</td>
                      <td style={td}>{att.checkOut || "-"}</td>
                      <td style={td}>
                        <span
                          style={{
                            ...badgeStyle(row?.workStatus),
                            display: "inline-block",
                            padding: "4px 8px",
                            borderRadius: 999,
                            fontWeight: 700,
                            fontSize: 12,
                          }}
                        >
                          {row?.workStatus || "NO_WORK_ASSIGNED"}
                        </span>
                      </td>
                      <td style={td}>{assignment?.title || "No Work Assigned"}</td>
                      <td style={td}>{assignment?.siteName || "-"}</td>
                      <td style={td}>{assignment?.status || "-"}</td>
                      <td style={td}>
                        <button
                          style={btnStyle(assignment ? "#2563eb" : "#16a34a")}
                          onClick={() => openAssignModal(row)}
                        >
                          {assignment ? "Reassign" : "Assign"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {assignModalOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(2,6,23,0.7)",
            display: "grid",
            placeItems: "center",
            zIndex: 1000,
            padding: 16,
          }}
          onClick={closeAssignModal}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 560,
              background: "#0f172a",
              border: "1px solid #334155",
              borderRadius: 12,
              padding: 16,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginTop: 0 }}>
              {assignTarget?.assignment ? "Reassign Work" : "Assign Work"}
            </h3>
            <p style={{ marginTop: 0, color: "#93c5fd" }}>
              Employee: <b>{assignTarget?.employee?.name || "-"}</b>
            </p>

            <form onSubmit={submitAssignment} style={{ display: "grid", gap: 10 }}>
              <div>
                <label>Task Title *</label>
                <input
                  type="text"
                  value={assignForm.title}
                  onChange={(e) =>
                    setAssignForm((p) => ({ ...p, title: e.target.value }))
                  }
                  style={inputStyle}
                  placeholder="e.g. Fiber line inspection"
                  required
                />
              </div>

              <div>
                <label>Site Name</label>
                <input
                  type="text"
                  value={assignForm.siteName}
                  onChange={(e) =>
                    setAssignForm((p) => ({ ...p, siteName: e.target.value }))
                  }
                  style={inputStyle}
                  placeholder="e.g. Hazratganj Tower"
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div>
                  <label>Site Latitude</label>
                  <input
                    type="number"
                    step="any"
                    value={assignForm.siteLat}
                    onChange={(e) =>
                      setAssignForm((p) => ({ ...p, siteLat: e.target.value }))
                    }
                    style={inputStyle}
                    placeholder="26.8467"
                  />
                </div>
                <div>
                  <label>Site Longitude</label>
                  <input
                    type="number"
                    step="any"
                    value={assignForm.siteLng}
                    onChange={(e) =>
                      setAssignForm((p) => ({ ...p, siteLng: e.target.value }))
                    }
                    style={inputStyle}
                    placeholder="80.9462"
                  />
                </div>
              </div>

              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 6 }}>
                <button type="button" style={btnStyle("#475569")} onClick={closeAssignModal}>
                  Cancel
                </button>
                <button type="submit" style={btnStyle("#16a34a")} disabled={savingAssignment}>
                  {savingAssignment ? "Saving..." : "Save Assignment"}
                </button>
              </div>
            </form>

            <p style={{ marginTop: 10, color: "#94a3b8", fontSize: 12 }}>
              Date key used for assignment: {selectedDate} | Current time: {formatDateTime(new Date())}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminAttendance;