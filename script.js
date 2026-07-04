// Firebase configuration placeholder.
// Replace these values with your Firebase project settings.
const firebaseConfig = {
  apiKey: "AIzaSyCFXV82gc-8esw9hvGxFMD45PXxBjsbYV0",
  authDomain: "teacher-availability-status.firebaseapp.com",
  databaseURL: "https://teacher-availability-status-default-rtdb.firebaseio.com",
  projectId: "teacher-availability-status",
  storageBucket: "teacher-availability-status.firebasestorage.app",
  messagingSenderId: "275470380896",
  appId: "1:275470380896:web:5df79fb0ef882d8946b805"
};

// Initialize Firebase only when the configuration is ready.
let database;

if (
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.databaseURL &&
  firebaseConfig.projectId
) {
  firebase.initializeApp(firebaseConfig);
  database = firebase.database();
} else {
  console.warn('Firebase configuration is incomplete. Update the placeholder values in script.js.');
}

const facultyGrid = document.getElementById('facultyGrid');
const searchInput = document.getElementById('searchInput');
const statusSummary = document.getElementById('statusSummary');
const liveClock = document.getElementById('liveClock');

const statusStyles = {
  'in cabin': 'status-in-cabin',
  'taking class': 'status-taking-class',
  'meeting': 'status-meeting',
  'lunch break': 'status-lunch-break',
  'offline': 'status-offline'
};

const statusLabels = {
  'in cabin': 'In Cabin',
  'taking class': 'Taking Class',
  'meeting': 'Meeting',
  'lunch break': 'Lunch Break',
  'offline': 'Offline'
};

const statusIcons = {
  'in cabin': '🏠',
  'taking class': '🎓',
  'meeting': '🤝',
  'lunch break': '🍽️',
  'offline': '🌐'
};

let facultyList = [];
let searchTerm = '';

function formatTime(value) {
  if (!value) {
    return 'Not available';
  }

  const timestamp = Number(value);

  if (!Number.isNaN(timestamp)) {
    return new Date(timestamp).toLocaleString();
  }

  return value;
}

function normalizeStatus(value) {
  if (!value) {
    return 'offline';
  }

  const normalized = String(value).trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(statusLabels, normalized)
    ? normalized
    : normalized.replace(/\s+/g, ' ');
}

function getBadgeClass(status) {
  const normalized = normalizeStatus(status);
  return statusStyles[normalized] || 'status-offline';
}

function getDisplayStatus(status) {
  const normalized = normalizeStatus(status);
  return statusLabels[normalized] || status;
}

function getStatusIcon(status) {
  const normalized = normalizeStatus(status);
  return statusIcons[normalized] || '🌐';
}

function getTeacherValue(teacher, keys, fallback = '') {
  for (const key of keys) {
    const value = teacher?.[key];
    if (value !== undefined && value !== null && value !== '') {
      return value;
    }
  }

  return fallback;
}

function createFacultyCard(teacher, id) {
  const card = document.createElement('article');
  card.className = 'faculty-card';

  const teacherName = getTeacherValue(teacher, ['name', 'teacherName', 'fullName', 'facultyName'], 'Unnamed Teacher');
  const cabinValue = getTeacherValue(teacher, ['cabinNumber', 'cabin', 'cabinNo', 'cabin_no', 'roomNumber', 'roomNo', 'office'], 'Pending');
  const statusValue = getTeacherValue(teacher, ['status', 'availability', 'state'], 'offline');
  const lastUpdatedValue = getTeacherValue(teacher, ['lastUpdated', 'updatedAt', 'timestamp', 'time'], 'Not available');
  const displayStatus = getDisplayStatus(statusValue);
  const badgeClass = getBadgeClass(statusValue);

  card.innerHTML = `
    <div class="card-top">
      <h2 class="teacher-name">${teacherName}</h2>
      <span class="status-badge ${badgeClass}"><span class="status-icon">${getStatusIcon(statusValue)}</span>${displayStatus}</span>
    </div>
    <div class="card-detail">
      <span>Cabin</span>
      <strong>${cabinValue}</strong>
    </div>
    <div class="card-detail">
      <span>Status</span>
      <strong>${displayStatus}</strong>
    </div>
    <div class="last-updated">Last updated: ${formatTime(lastUpdatedValue)}</div>
  `;

  return card;
}

function renderFacultyList() {
  const filtered = facultyList.filter((teacher) => {
    const searchValue = searchTerm.trim().toLowerCase();
    if (!searchValue) {
      return true;
    }

    return (teacher.name || '').toLowerCase().includes(searchValue);
  });

  facultyGrid.innerHTML = '';

  if (!database) {
    facultyGrid.innerHTML = `
      <div class="empty-state">
        <h3>Firebase is not configured yet</h3>
        <p>Update the placeholder values in script.js with your Firebase project settings.</p>
      </div>
    `;
    return;
  }

  if (!filtered.length) {
    facultyGrid.innerHTML = `
      <div class="empty-state">
        <h3>No matching faculty found</h3>
        <p>Try a different search term or check the Firebase data.</p>
      </div>
    `;
    return;
  }

  const fragment = document.createDocumentFragment();

  filtered.forEach((teacher) => {
    fragment.appendChild(createFacultyCard(teacher, teacher.id));
  });

  facultyGrid.appendChild(fragment);
}

function updateSummary() {
  const total = facultyList.length;
  const inCabin = facultyList.filter((teacher) => normalizeStatus(getTeacherValue(teacher, ['status', 'availability', 'state'], 'offline')) === 'in cabin').length;

  if (!total) {
    statusSummary.textContent = 'No faculty records yet';
    return;
  }

  statusSummary.textContent = `${inCabin} of ${total} faculty members are currently in cabin`;
}

function loadFacultyData() {
  if (!database) {
    return;
  }

  const facultyRef = database.ref('faculty');

  facultyRef.on(
    'value',
    (snapshot) => {
      const data = snapshot.val();

      facultyList = [];

      if (data) {
        Object.entries(data).forEach(([id, teacher]) => {
          facultyList.push({
            id,
            ...teacher
          });
        });
      }

      facultyList.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      updateSummary();
      renderFacultyList();
    },
    (error) => {
      console.error('Firebase read failed:', error);
      facultyList = [];
      statusSummary.textContent = 'Unable to load faculty data. Check Firebase Realtime Database rules.';
      facultyGrid.innerHTML = `
        <div class="empty-state">
          <h3>Unable to load faculty data</h3>
          <p>${error?.message || 'Please verify that your database rules allow read access for this app.'}</p>
        </div>
      `;
    }
  );
}

function updateLiveClock() {
  if (!liveClock) {
    return;
  }

  const now = new Date();
  liveClock.textContent = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

searchInput.addEventListener('input', (event) => {
  searchTerm = event.target.value;
  renderFacultyList();
});

window.addEventListener('DOMContentLoaded', () => {
  updateLiveClock();
  setInterval(updateLiveClock, 1000);
  loadFacultyData();
});
