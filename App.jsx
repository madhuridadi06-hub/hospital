import { useEffect, useMemo, useState } from 'react';

const initialForm = {
  patientName: '',
  patientPhone: '',
  age: '',
  doctorId: '',
  date: '',
  time: '',
  visitReason: '',
};

const authInitial = {
  name: '',
  email: '',
  password: '',
  role: 'patient',
};

const statusMap = {
  Pending: 'pending',
  Accepted: 'accepted',
  Scheduled: 'scheduled',
};

function App() {
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, accepted: 0, scheduled: 0 });
  const [doctorFilter, setDoctorFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [form, setForm] = useState(initialForm);
  const [doctorForm, setDoctorForm] = useState({ name: '', specialty: '' });
  const [doctorSchedule, setDoctorSchedule] = useState({});
  const [message, setMessage] = useState('');
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('hms-user') || 'null');
    } catch {
      return null;
    }
  });
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState(authInitial);
  const [authMessage, setAuthMessage] = useState('');

  const loadData = async () => {
    const [doctorResponse, appointmentResponse, statsResponse, usersResponse] = await Promise.all([
      fetch('/api/doctors'),
      fetch('/api/appointments'),
      fetch('/api/admin/stats'),
      fetch('/api/users'),
    ]);

    const doctorData = await doctorResponse.json();
    const appointmentData = await appointmentResponse.json();
    const statsData = await statsResponse.json();
    const usersData = await usersResponse.json();

    setDoctors(doctorData);
    setPatients(appointmentData);
    setStats(statsData);
    setUsers(usersData);
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('hms-user', JSON.stringify(currentUser));
    } else {
      localStorage.removeItem('hms-user');
    }
  }, [currentUser]);

  const patientAppointments = useMemo(() => {
    return patients.filter((appointment) => appointment.patientEmail === currentUser?.email);
  }, [patients, currentUser]);

  const filteredAppointments = useMemo(() => {
    return patients.filter((appointment) => {
      const doctorMatch = doctorFilter === 'all' || String(appointment.doctorId) === doctorFilter;
      const statusMatch = statusFilter === 'all' || appointment.status === statusFilter;
      return doctorMatch && statusMatch;
    });
  }, [patients, doctorFilter, statusFilter]);

  const patientAccounts = useMemo(() => users.filter((user) => user.role === 'patient'), [users]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleDoctorFormChange = (event) => {
    const { name, value } = event.target;
    setDoctorForm((current) => ({ ...current, [name]: value }));
  };

  const handleAuthChange = (event) => {
    const { name, value } = event.target;
    setAuthForm((current) => ({ ...current, [name]: value }));
  };

  const handleSignup = async (event) => {
    event.preventDefault();
    const response = await fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(authForm),
    });

    const result = await response.json();
    setAuthMessage(result.message || 'Account created.');

    if (response.ok) {
      setAuthMode('login');
      setAuthForm({ ...authInitial, role: 'patient' });
    }
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: authForm.email, password: authForm.password }),
    });

    const result = await response.json();
    setAuthMessage(result.message || 'Login successful.');

    if (response.ok) {
      setCurrentUser(result.user);
      setAuthForm({ ...authInitial, role: 'patient' });
    }
  };

  const handleBooking = async (event) => {
    event.preventDefault();

    const payload = {
      ...form,
      patientEmail: currentUser?.email || authForm.email || 'guest@demo.com',
    };

    const response = await fetch('/api/appointments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const result = await response.json();
    setMessage(result.message || 'Booked successfully.');
    setForm(initialForm);
    await loadData();
  };

  const updateAppointment = async (id, status, date = '', time = '') => {
    await fetch(`/api/appointments/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, date, time }),
    });
    await loadData();
  };

  const addDoctor = async (event) => {
    event.preventDefault();
    const response = await fetch('/api/doctors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(doctorForm),
    });

    const result = await response.json();
    setMessage(result.message || 'Doctor added.');
    setDoctorForm({ name: '', specialty: '' });
    await loadData();
  };

  const removeDoctor = async (doctorId) => {
    await fetch(`/api/doctors/${doctorId}`, {
      method: 'DELETE',
    });
    await loadData();
  };

  const logout = () => {
    setCurrentUser(null);
    setMessage('');
  };

  if (!currentUser) {
    return (
      <div className="app-shell">
        <header className="hero">
          <div>
            <span className="badge">Care Connect</span>
            <h1>Hospital Management System</h1>
            <p>Secure role-based patient, doctor, and admin workflows.</p>
          </div>
        </header>

        <main className="auth-screen">
          <section className="auth-card">
            <div className="auth-tabs">
              <button className={authMode === 'login' ? 'tab active' : 'tab'} onClick={() => setAuthMode('login')}>Login</button>
              <button className={authMode === 'signup' ? 'tab active' : 'tab'} onClick={() => setAuthMode('signup')}>Signup</button>
            </div>

            {authMode === 'login' ? (
              <form className="auth-form" onSubmit={handleLogin}>
                <input name="email" type="email" placeholder="Email" value={authForm.email} onChange={handleAuthChange} required />
                <input name="password" type="password" placeholder="Password" value={authForm.password} onChange={handleAuthChange} required />
                <button type="submit" className="primary-btn">Login</button>
              </form>
            ) : (
              <form className="auth-form" onSubmit={handleSignup}>
                <input name="name" placeholder="Full name" value={authForm.name} onChange={handleAuthChange} required />
                <input name="email" type="email" placeholder="Email" value={authForm.email} onChange={handleAuthChange} required />
                <input name="password" type="password" placeholder="Password" value={authForm.password} onChange={handleAuthChange} required />
                <select name="role" value={authForm.role} onChange={handleAuthChange}>
                  <option value="patient">Patient</option>
                  <option value="doctor">Doctor</option>
                  <option value="admin">Admin</option>
                </select>
                <button type="submit" className="primary-btn">Create Account</button>
              </form>
            )}

            {authMessage ? <div className="message">{authMessage}</div> : null}
            <div className="demo-accounts">
              <p><strong>Demo accounts:</strong></p>
              <p>Admin: admin@careconnect.com / admin123</p>
              <p>Doctor: doctor@careconnect.com / doctor123</p>
              <p>Patient: patient@careconnect.com / patient123</p>
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="hero">
        <div>
          <span className="badge">Care Connect</span>
          <h1>Hospital Management System</h1>
          <p>Welcome back, {currentUser.name}. Your {currentUser.role} dashboard is ready.</p>
          <button className="logout-btn" onClick={logout}>Logout</button>
        </div>
      </header>

      <main className="dashboard-grid">
        {currentUser.role === 'patient' ? (
          <>
            <section className="panel full-width">
              <h2>Patient Dashboard</h2>
              <p className="subtext">Book new appointments and check the latest doctor response.</p>
              <form className="booking-form" onSubmit={handleBooking}>
                <input name="patientName" value={form.patientName} onChange={handleChange} placeholder="Patient name" required />
                <input name="patientPhone" value={form.patientPhone} onChange={handleChange} placeholder="Phone number" required />
                <input name="age" type="number" value={form.age} onChange={handleChange} placeholder="Age" required />
                <select name="doctorId" value={form.doctorId} onChange={handleChange} required>
                  <option value="">Select doctor</option>
                  {doctors.map((doctor) => (
                    <option key={doctor.id} value={doctor.id}>{doctor.name} - {doctor.specialty}</option>
                  ))}
                </select>
                <input name="date" type="date" value={form.date} onChange={handleChange} required />
                <input name="time" type="time" value={form.time} onChange={handleChange} required />
                <textarea name="visitReason" value={form.visitReason} onChange={handleChange} placeholder="Visit reason" required></textarea>
                <button type="submit" className="primary-btn">Book Appointment</button>
              </form>
              {message ? <div className="message">{message}</div> : null}
            </section>

            <section className="panel full-width">
              <h2>My Appointments</h2>
              <div className="appointment-list">
                {patientAppointments.map((appointment) => (
                  <article key={appointment.id} className="appointment-card">
                    <div className="appointment-top">
                      <strong>{appointment.doctorName}</strong>
                      <span className={`status-pill status-${statusMap[appointment.status]}`}>{appointment.status}</span>
                    </div>
                    <p>{appointment.visitReason}</p>
                    <p>{appointment.appointmentDate} at {appointment.appointmentTime}</p>
                    <p>{appointment.status === 'Scheduled' ? 'Doctor confirmed your slot.' : appointment.status === 'Accepted' ? 'Doctor has accepted your request.' : 'Waiting for doctor response.'}</p>
                  </article>
                ))}
              </div>
            </section>
          </>
        ) : null}

        {currentUser.role === 'doctor' ? (
          <>
            <section className="panel full-width">
              <h2>Doctor Dashboard</h2>
              <p className="subtext">Review incoming appointments and accept or schedule them.</p>
              <div className="filter-row">
                <select value={doctorFilter} onChange={(event) => setDoctorFilter(event.target.value)}>
                  <option value="all">All doctors</option>
                  {doctors.map((doctor) => (
                    <option key={doctor.id} value={doctor.id}>{doctor.name}</option>
                  ))}
                </select>
                <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                  <option value="all">All statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="Accepted">Accepted</option>
                  <option value="Scheduled">Scheduled</option>
                </select>
              </div>

              <div className="appointment-list">
                {filteredAppointments.map((appointment) => (
                  <article key={appointment.id} className="appointment-card">
                    <div className="appointment-top">
                      <strong>{appointment.patientName}</strong>
                      <span className={`status-pill status-${statusMap[appointment.status]}`}>{appointment.status}</span>
                    </div>
                    <p>{appointment.doctorName} • {appointment.specialty}</p>
                    <p>{appointment.visitReason}</p>
                    <div className="schedule-grid">
                      <input
                        type="date"
                        value={doctorSchedule[appointment.id]?.date || appointment.appointmentDate}
                        onChange={(event) => {
                          setDoctorSchedule((current) => ({
                            ...current,
                            [appointment.id]: {
                              ...current[appointment.id],
                              date: event.target.value,
                            },
                          }));
                        }}
                      />
                      <input
                        type="time"
                        value={doctorSchedule[appointment.id]?.time || appointment.appointmentTime}
                        onChange={(event) => {
                          setDoctorSchedule((current) => ({
                            ...current,
                            [appointment.id]: {
                              ...current[appointment.id],
                              time: event.target.value,
                            },
                          }));
                        }}
                      />
                    </div>
                    <div className="button-row">
                      <button onClick={() => updateAppointment(appointment.id, 'Accepted')}>Accept</button>
                      <button onClick={() => updateAppointment(appointment.id, 'Scheduled', doctorSchedule[appointment.id]?.date || appointment.appointmentDate, doctorSchedule[appointment.id]?.time || appointment.appointmentTime)}>Schedule</button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </>
        ) : null}

        {currentUser.role === 'admin' ? (
          <>
            <section className="panel full-width">
              <h2>Admin Dashboard</h2>
              <div className="stats-grid">
                <div className="stat-card"><strong>{stats.total || 0}</strong><span>Total</span></div>
                <div className="stat-card"><strong>{stats.pending || 0}</strong><span>Pending</span></div>
                <div className="stat-card"><strong>{stats.accepted || 0}</strong><span>Accepted</span></div>
                <div className="stat-card"><strong>{stats.scheduled || 0}</strong><span>Scheduled</span></div>
              </div>
            </section>

            <section className="panel full-width">
              <h2>Doctor Management</h2>
              <form className="admin-doctor-form" onSubmit={addDoctor}>
                <input name="name" placeholder="Doctor name" value={doctorForm.name} onChange={handleDoctorFormChange} required />
                <input name="specialty" placeholder="Specialty" value={doctorForm.specialty} onChange={handleDoctorFormChange} required />
                <button type="submit" className="primary-btn">Add Doctor</button>
              </form>
              <div className="compact-list">
                {doctors.map((doctor) => (
                  <div key={doctor.id} className="list-row">
                    <span>{doctor.name} • {doctor.specialty}</span>
                    <button className="danger-btn" onClick={() => removeDoctor(doctor.id)}>Remove</button>
                  </div>
                ))}
              </div>
            </section>

            <section className="panel full-width">
              <h2>Patient Accounts</h2>
              <div className="compact-list">
                {patientAccounts.map((user) => (
                  <div key={user.id} className="list-row">
                    <span>{user.name} • {user.email}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="panel full-width">
              <h2>All Appointments</h2>
              <div className="appointment-list">
                {patients.map((appointment) => (
                  <article key={appointment.id} className="appointment-card">
                    <div className="appointment-top">
                      <strong>{appointment.patientName}</strong>
                      <span className={`status-pill status-${statusMap[appointment.status]}`}>{appointment.status}</span>
                    </div>
                    <p>{appointment.doctorName} • {appointment.specialty}</p>
                    <p>{appointment.appointmentDate} at {appointment.appointmentTime}</p>
                    <p>{appointment.visitReason}</p>
                  </article>
                ))}
              </div>
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}

export default App;
