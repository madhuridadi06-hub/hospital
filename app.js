const doctorSelect = document.getElementById('doctor-select');
const doctorFilter = document.getElementById('doctor-filter');
const statusFilter = document.getElementById('status-filter');
const bookingForm = document.getElementById('appointment-form');
const bookingMessage = document.getElementById('booking-message');
const doctorList = document.getElementById('doctor-list');
const adminStats = document.getElementById('admin-stats');
const adminAppointments = document.getElementById('admin-appointments');

async function fetchJson(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  return response.json();
}

function renderDoctorOptions(doctors) {
  doctorSelect.innerHTML = doctors.map((doctor) => `<option value="${doctor.id}">${doctor.name} - ${doctor.specialty}</option>`).join('');
  doctorFilter.innerHTML = `<option value="all">All doctors</option>${doctors.map((doctor) => `<option value="${doctor.id}">${doctor.name}</option>`).join('')}`;
}

function renderAdminStats(stats) {
  adminStats.innerHTML = `
    <div class="stat"><strong>${stats.total}</strong>Total Appointments</div>
    <div class="stat"><strong>${stats.pending}</strong>Pending</div>
    <div class="stat"><strong>${stats.accepted}</strong>Accepted</div>
    <div class="stat"><strong>${stats.scheduled}</strong>Scheduled</div>
  `;
}

function renderAppointments(appointments, targetElement) {
  if (!appointments.length) {
    targetElement.innerHTML = '<p>No appointments found.</p>';
    return;
  }

  targetElement.innerHTML = appointments.map((appointment) => `
    <article class="appointment-item">
      <div class="meta">
        <span>${appointment.patientName} • ${appointment.patientPhone}</span>
        <span>${appointment.date} at ${appointment.time}</span>
      </div>
      <p><strong>${appointment.doctorName}</strong> • ${appointment.specialty}</p>
      <p>${appointment.visitReason}</p>
      <div class="meta">
        <span>Age: ${appointment.age}</span>
        <span class="status-pill status-${appointment.status.toLowerCase()}">${appointment.status}</span>
      </div>
      <div class="inline-actions">
        <button data-id="${appointment.id}" data-status="Accepted">Accept</button>
        <button data-id="${appointment.id}" data-status="Scheduled">Schedule</button>
      </div>
    </article>
  `).join('');
}

async function loadInitialData() {
  const [doctors, appointments, stats] = await Promise.all([
    fetchJson('/api/doctors'),
    fetchJson('/api/appointments'),
    fetchJson('/api/admin/stats')
  ]);

  renderDoctorOptions(doctors);
  renderAppointments(appointments, doctorList);
  renderAppointments(appointments, adminAppointments);
  renderAdminStats(stats);
}

bookingForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const formData = new FormData(bookingForm);
  const payload = Object.fromEntries(formData.entries());

  try {
    const result = await fetchJson('/api/appointments', {
      method: 'POST',
      body: JSON.stringify(payload)
    });

    bookingMessage.textContent = result.message;
    bookingForm.reset();
    await loadInitialData();
  } catch (error) {
    bookingMessage.textContent = 'Unable to book appointment right now.';
  }
});

function bindDoctorActionEvents() {
  doctorList.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-id]');
    if (!button) return;

    const id = Number(button.dataset.id);
    const status = button.dataset.status;

    await fetchJson(`/api/appointments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });

    await loadInitialData();
  });

  doctorFilter.addEventListener('change', applyFilters);
  statusFilter.addEventListener('change', applyFilters);
}

function applyFilters() {
  const doctorId = doctorFilter.value;
  const status = statusFilter.value;

  fetchJson('/api/appointments').then((appointments) => {
    const filtered = appointments.filter((item) => {
      const doctorMatches = doctorId === 'all' || String(item.doctorId) === doctorId;
      const statusMatches = status === 'all' || item.status === status;
      return doctorMatches && statusMatches;
    });

    renderAppointments(filtered, doctorList);
  });
}

bindDoctorActionEvents();
loadInitialData();
