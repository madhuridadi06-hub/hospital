import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';

const app = express();
const port = process.env.PORT || 5000;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'hospital_db',
  waitForConnections: true,
  connectionLimit: 10,
};

const pool = mysql.createPool(dbConfig);
let mysqlReady = false;

const doctors = [
  { id: 1, name: 'Dr. Amina', specialty: 'Cardiology' },
  { id: 2, name: 'Dr. Joseph', specialty: 'Neurology' },
  { id: 3, name: 'Dr. Sana', specialty: 'Orthopedics' },
];

const inMemoryUsers = [
  { id: 1, name: 'Admin User', email: 'admin@careconnect.com', password: 'admin123', role: 'admin' },
  { id: 2, name: 'Dr. Amina', email: 'doctor@careconnect.com', password: 'doctor123', role: 'doctor' },
  { id: 3, name: 'Sarah Nair', email: 'patient@careconnect.com', password: 'patient123', role: 'patient' },
];

const inMemoryAppointments = [
  {
    id: 1,
    patientName: 'Sarah Nair',
    patientPhone: '9876543210',
    age: 34,
    patientEmail: 'patient@careconnect.com',
    doctorId: 1,
    doctorName: 'Dr. Amina',
    specialty: 'Cardiology',
    visitReason: 'Heart check-up',
    appointmentDate: '2026-07-16',
    appointmentTime: '09:30:00',
    status: 'Pending',
  },
  {
    id: 2,
    patientName: 'Rahul Kumar',
    patientPhone: '9123456780',
    age: 41,
    patientEmail: 'rahul@example.com',
    doctorId: 2,
    doctorName: 'Dr. Joseph',
    specialty: 'Neurology',
    visitReason: 'Migraine review',
    appointmentDate: '2026-07-16',
    appointmentTime: '11:00:00',
    status: 'Accepted',
  },
];

async function initializeDatabase() {
  try {
    await pool.query('SELECT 1');
    mysqlReady = true;
    console.log('MySQL connection successful.');

    await pool.query(`
      CREATE TABLE IF NOT EXISTS doctors (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        specialty VARCHAR(100) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(150) NOT NULL UNIQUE,
        password VARCHAR(150) NOT NULL,
        role ENUM('patient', 'doctor', 'admin') NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS appointments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        patientName VARCHAR(100) NOT NULL,
        patientPhone VARCHAR(20) NOT NULL,
        age INT NOT NULL,
        patientEmail VARCHAR(150) NOT NULL,
        doctorId INT NOT NULL,
        visitReason TEXT NOT NULL,
        appointmentDate DATE NOT NULL,
        appointmentTime TIME NOT NULL,
        status ENUM('Pending', 'Accepted', 'Scheduled') NOT NULL DEFAULT 'Pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (doctorId) REFERENCES doctors(id)
      )
    `);

    await pool.query(`
      INSERT IGNORE INTO doctors (id, name, specialty) VALUES
        (1, 'Dr. Amina', 'Cardiology'),
        (2, 'Dr. Joseph', 'Neurology'),
        (3, 'Dr. Sana', 'Orthopedics')
    `);

    await pool.query(`
      INSERT IGNORE INTO users (id, name, email, password, role) VALUES
        (1, 'Admin User', 'admin@careconnect.com', 'admin123', 'admin'),
        (2, 'Dr. Amina', 'doctor@careconnect.com', 'doctor123', 'doctor'),
        (3, 'Sarah Nair', 'patient@careconnect.com', 'patient123', 'patient')
    `);
  } catch (error) {
    console.error('MySQL is not available. Running in fallback mode.', error.message);
  }
}

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ ok: true, mysql: mysqlReady ? 'connected' : 'offline' });
});

app.post('/api/auth/signup', async (req, res) => {
  const { name, email, password, role } = req.body;

  if (!name || !email || !password || !role) {
    return res.status(400).json({ message: 'Please fill in all sign-up fields.' });
  }

  if (mysqlReady) {
    const [existingRows] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existingRows.length) {
      return res.status(409).json({ message: 'An account with that email already exists.' });
    }

    const [result] = await pool.query(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
      [name, email, password, role]
    );

    const [rows] = await pool.query('SELECT id, name, email, role FROM users WHERE id = ?', [result.insertId]);
    return res.status(201).json({ message: 'Account created successfully.', user: rows[0] });
  }

  const existingUser = inMemoryUsers.find((user) => user.email.toLowerCase() === String(email).toLowerCase());
  if (existingUser) {
    return res.status(409).json({ message: 'An account with that email already exists.' });
  }

  const user = {
    id: inMemoryUsers.length ? inMemoryUsers[inMemoryUsers.length - 1].id + 1 : 1,
    name,
    email,
    password,
    role,
  };

  inMemoryUsers.push(user);
  return res.status(201).json({ message: 'Account created successfully.', user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;

  if (mysqlReady) {
    const [rows] = await pool.query('SELECT id, name, email, role FROM users WHERE email = ? AND password = ?', [email, password]);
    if (!rows.length) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    return res.json({ message: 'Login successful.', user: rows[0] });
  }

  const user = inMemoryUsers.find(
    (item) => item.email.toLowerCase() === String(email).toLowerCase() && item.password === password
  );

  if (!user) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }

  return res.json({ message: 'Login successful.', user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

app.get('/api/doctors', async (req, res) => {
  if (mysqlReady) {
    const [rows] = await pool.query('SELECT * FROM doctors ORDER BY id');
    return res.json(rows);
  }

  return res.json(doctors);
});

app.post('/api/doctors', async (req, res) => {
  const { name, specialty } = req.body;

  if (!name || !specialty) {
    return res.status(400).json({ message: 'Please provide doctor name and specialty.' });
  }

  if (mysqlReady) {
    const [result] = await pool.query('INSERT INTO doctors (name, specialty) VALUES (?, ?)', [name, specialty]);
    const [rows] = await pool.query('SELECT * FROM doctors WHERE id = ?', [result.insertId]);
    return res.status(201).json({ message: 'Doctor added successfully.', doctor: rows[0] });
  }

  const doctor = {
    id: doctors.length ? doctors[doctors.length - 1].id + 1 : 1,
    name,
    specialty,
  };

  doctors.push(doctor);
  return res.status(201).json({ message: 'Doctor added successfully.', doctor });
});

app.delete('/api/doctors/:id', async (req, res) => {
  const doctorId = Number(req.params.id);

  if (mysqlReady) {
    await pool.query('DELETE FROM appointments WHERE doctorId = ?', [doctorId]);
    await pool.query('DELETE FROM doctors WHERE id = ?', [doctorId]);
    return res.json({ message: 'Doctor removed successfully.' });
  }

  const doctorIndex = doctors.findIndex((item) => item.id === doctorId);
  if (doctorIndex === -1) {
    return res.status(404).json({ message: 'Doctor not found.' });
  }

  doctors.splice(doctorIndex, 1);
  for (let i = inMemoryAppointments.length - 1; i >= 0; i -= 1) {
    if (inMemoryAppointments[i].doctorId === doctorId) {
      inMemoryAppointments.splice(i, 1);
    }
  }

  return res.json({ message: 'Doctor removed successfully.' });
});

app.get('/api/users', async (req, res) => {
  const role = req.query.role;

  if (mysqlReady) {
    const [rows] = await pool.query(
      role
        ? 'SELECT id, name, email, role FROM users WHERE role = ? ORDER BY id'
        : 'SELECT id, name, email, role FROM users ORDER BY id',
      role ? [role] : []
    );
    return res.json(rows);
  }

  const users = role ? inMemoryUsers.filter((item) => item.role === role) : inMemoryUsers;
  return res.json(users.map(({ id, name, email, role }) => ({ id, name, email, role })));
});

app.get('/api/appointments', async (req, res) => {
  if (mysqlReady) {
    const [rows] = await pool.query(`
      SELECT a.*, d.name AS doctorName, d.specialty
      FROM appointments a
      JOIN doctors d ON d.id = a.doctorId
      ORDER BY a.id DESC
    `);
    return res.json(rows);
  }

  return res.json(inMemoryAppointments);
});

app.post('/api/appointments', async (req, res) => {
  const { patientName, patientPhone, age, patientEmail, doctorId, date, time, visitReason } = req.body;

  if (!patientName || !patientPhone || !age || !patientEmail || !doctorId || !date || !time || !visitReason) {
    return res.status(400).json({ message: 'Please complete all required fields.' });
  }

  if (mysqlReady) {
    const [result] = await pool.query(
      `INSERT INTO appointments (patientName, patientPhone, age, patientEmail, doctorId, visitReason, appointmentDate, appointmentTime, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`,
      [patientName, patientPhone, age, patientEmail, doctorId, visitReason, date, time]
    );

    const [rows] = await pool.query(
      `SELECT a.*, d.name AS doctorName, d.specialty
       FROM appointments a
       JOIN doctors d ON d.id = a.doctorId
       WHERE a.id = ?`,
      [result.insertId]
    );

    return res.status(201).json({ message: 'Appointment requested successfully.', appointment: rows[0] });
  }

  const doctor = doctors.find((item) => item.id === Number(doctorId));
  const appointment = {
    id: inMemoryAppointments.length ? inMemoryAppointments[0].id + 1 : 1,
    patientName,
    patientPhone,
    age: Number(age),
    patientEmail,
    doctorId: Number(doctorId),
    doctorName: doctor?.name || 'Unknown',
    specialty: doctor?.specialty || 'General',
    visitReason,
    appointmentDate: date,
    appointmentTime: time,
    status: 'Pending',
  };

  inMemoryAppointments.unshift(appointment);
  return res.status(201).json({ message: 'Appointment requested successfully.', appointment });
});

app.patch('/api/appointments/:id', async (req, res) => {
  const appointmentId = Number(req.params.id);
  const { status, date, time, visitReason } = req.body;

  if (mysqlReady) {
    await pool.query(
      `UPDATE appointments
       SET status = COALESCE(?, status), appointmentDate = COALESCE(?, appointmentDate), appointmentTime = COALESCE(?, appointmentTime), visitReason = COALESCE(?, visitReason)
       WHERE id = ?`,
      [status, date, time, visitReason, appointmentId]
    );

    const [rows] = await pool.query(
      `SELECT a.*, d.name AS doctorName, d.specialty
       FROM appointments a
       JOIN doctors d ON d.id = a.doctorId
       WHERE a.id = ?`,
      [appointmentId]
    );

    return res.json({ message: 'Appointment updated.', appointment: rows[0] });
  }

  const appointment = inMemoryAppointments.find((item) => item.id === appointmentId);
  if (!appointment) {
    return res.status(404).json({ message: 'Appointment not found.' });
  }

  if (status) appointment.status = status;
  if (date) appointment.appointmentDate = date;
  if (time) appointment.appointmentTime = time;
  if (visitReason) appointment.visitReason = visitReason;

  return res.json({ message: 'Appointment updated.', appointment });
});

app.get('/api/admin/stats', async (req, res) => {
  if (mysqlReady) {
    const [rows] = await pool.query(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN status = 'Accepted' THEN 1 ELSE 0 END) AS accepted,
        SUM(CASE WHEN status = 'Scheduled' THEN 1 ELSE 0 END) AS scheduled
      FROM appointments
    `);

    return res.json(rows[0]);
  }

  return res.json({
    total: inMemoryAppointments.length,
    pending: inMemoryAppointments.filter((item) => item.status === 'Pending').length,
    accepted: inMemoryAppointments.filter((item) => item.status === 'Accepted').length,
    scheduled: inMemoryAppointments.filter((item) => item.status === 'Scheduled').length,
  });
});

app.use(express.static(path.join(__dirname, 'client', 'dist')));
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'client', 'dist', 'index.html'));
});

await initializeDatabase();

app.listen(port, () => {
  console.log(`Hospital API running on http://localhost:${port}`);
});
