// ============================================================
// app.js - Kalender Akademik Interaktif
// Teknologi: Firebase Firestore + Auth (Email/Password)
// ============================================================

import { db, auth } from './firebase-config.js';
import {
    collection, getDocs, addDoc, updateDoc, deleteDoc, doc,
    query, orderBy, onSnapshot, where, Timestamp
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import {
    createUserWithEmailAndPassword, signInWithEmailAndPassword,
    signOut, onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js';

// ============================================================
// 1. STATE
// ============================================================
let currentMonth = new Date().getMonth();
let currentYear = new Date().getFullYear();
let allEvents = [];
let filteredEvents = [];
let currentFilter = 'all';
let isAdmin = false;
let currentUser = null;

// Untuk modal swipe
let modalEvents = [];
let modalIndex = 0;

// ============================================================
// 2. DOM REFS
// ============================================================
const grid = document.getElementById('calendarGrid');
const monthYear = document.getElementById('monthYear');
const prevBtn = document.getElementById('prevMonth');
const nextBtn = document.getElementById('nextMonth');
const adminBtn = document.getElementById('adminBtn');
const adminBtnText = document.getElementById('adminBtnText');

// Modal
const eventModal = document.getElementById('eventModal');
const modalContent = document.getElementById('modalContent');
const closeModal = document.getElementById('closeModal');
const prevEventBtn = document.getElementById('prevEvent');
const nextEventBtn = document.getElementById('nextEvent');
const eventCounter = document.getElementById('eventCounter');

// Admin Panel
const adminPanel = document.getElementById('adminPanel');
const closeAdmin = document.getElementById('closeAdmin');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const adminDashboard = document.getElementById('adminDashboard');
const loginEmail = document.getElementById('loginEmail');
const loginPassword = document.getElementById('loginPassword');
const loginBtn = document.getElementById('loginBtn');
const registerEmail = document.getElementById('registerEmail');
const registerPassword = document.getElementById('registerPassword');
const registerBtn = document.getElementById('registerBtn');
const showRegister = document.getElementById('showRegister');
const showLogin = document.getElementById('showLogin');
const logoutBtn = document.getElementById('logoutBtn');
const adminEmail = document.getElementById('adminEmail');

// Event Form
const eventForm = document.getElementById('eventForm');
const eventTitle = document.getElementById('eventTitle');
const eventDate = document.getElementById('eventDate');
const eventDateEnd = document.getElementById('eventDateEnd');
const eventDivision = document.getElementById('eventDivision');
const eventExecutor = document.getElementById('eventExecutor');
const eventParticipants = document.getElementById('eventParticipants');
const eventDescription = document.getElementById('eventDescription');
const eventList = document.getElementById('eventList');
const eventCount = document.getElementById('eventCount');

// Import
const fileInput = document.getElementById('fileInput');
const importBtn = document.getElementById('importBtn');
const downloadTemplate = document.getElementById('downloadTemplate');

// Filter
const filterBtns = document.querySelectorAll('.filter-btn');

// Dark Mode
const darkModeToggle = document.getElementById('darkModeToggle');
const darkIcon = document.getElementById('darkIcon');

// Toast
const toast = document.getElementById('toast');
const toastMessage = document.getElementById('toastMessage');
let toastTimeout = null;

// PDF & ICS
const exportPDF = document.getElementById('exportPDF');
const exportICS = document.getElementById('exportICS');

// ============================================================
// 3. UTILITY FUNCTIONS
// ============================================================

function formatDate(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    });
}

function formatDateShort(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short'
    });
}

function showToast(msg, duration = 3000) {
    toastMessage.textContent = msg;
    toast.classList.remove('hidden');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
        toast.classList.add('hidden');
    }, duration);
}

function getDivisionColor(division) {
    const colors = {
        'Pengasuhan': 'blue-400',
        'TMI': 'emerald-400',
        'Sekpim': 'purple-400',
        'PPSB': 'amber-400',
        'Humas': 'orange-400',
        'Kesekretariatan': 'pink-400',
        'Lainnya': 'gray-400'
    };
    return colors[division] || 'gray-400';
}

function getDivisionBadgeClass(division) {
    return `division-${division.replace(/\s/g, '')}`;
}

// ============================================================
// 4. DARK MODE
// ============================================================

function initDarkMode() {
    // Auto-detect dari sistem
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const saved = localStorage.getItem('darkMode');
    
    if (saved !== null) {
        if (saved === 'true') {
            document.body.classList.add('dark-mode');
            darkIcon.className = 'fas fa-sun';
        } else {
            document.body.classList.remove('dark-mode');
            darkIcon.className = 'fas fa-moon';
        }
    } else if (prefersDark) {
        document.body.classList.add('dark-mode');
        darkIcon.className = 'fas fa-sun';
        localStorage.setItem('darkMode', 'true');
    }
}

darkModeToggle.addEventListener('click', () => {
    const isDark = document.body.classList.toggle('dark-mode');
    localStorage.setItem('darkMode', String(isDark));
    darkIcon.className = isDark ? 'fas fa-sun' : 'fas fa-moon';
});

// ============================================================
// 5. RENDER KALENDER
// ============================================================

function renderCalendar() {
    const firstDay = new Date(currentYear, currentMonth, 1).getDay();
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const today = new Date();
    
    // Sesuaikan ke Senin (Indonesia)
    let startOffset = (firstDay === 0) ? 6 : firstDay - 1;
    
    // Data events untuk bulan ini
    const monthStr = String(currentMonth + 1).padStart(2, '0');
    const yearStr = String(currentYear);
    const eventsThisMonth = allEvents.filter(ev => {
        const evDate = new Date(ev.date + 'T00:00:00');
        return evDate.getMonth() === currentMonth && evDate.getFullYear() === currentYear;
    });
    
    // Kelompokkan events per tanggal
    const eventsByDate = {};
    eventsThisMonth.forEach(ev => {
        if (!eventsByDate[ev.date]) eventsByDate[ev.date] = [];
        eventsByDate[ev.date].push(ev);
    });
    
    let html = '';
    
    // Empty cells sebelum hari pertama
    for (let i = 0; i < startOffset; i++) {
        html += `<div class="date-cell opacity-30"></div>`;
    }
    
    // Loop hari
    for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${currentYear}-${monthStr}-${String(d).padStart(2, '0')}`;
        const dayEvents = eventsByDate[dateStr] || [];
        const isToday = (d === today.getDate() && currentMonth === today.getMonth() && currentYear === today.getFullYear());
        const isOtherMonth = false;
        
        // Filter
        const filteredDayEvents = currentFilter === 'all' 
            ? dayEvents 
            : dayEvents.filter(ev => ev.division === currentFilter);
        
        const hasEvents = filteredDayEvents.length > 0;
        const isMany = filteredDayEvents.length > 2;
        
        html += `<div class="date-cell ${hasEvents ? 'has-event' : ''} ${isMany ? 'has-many' : ''}" data-date="${dateStr}">`;
        html += `<div class="date-number ${isToday ? 'today' : ''} ${isOtherMonth ? 'other-month' : ''}">${d}</div>`;
        
        // Tampilkan max 3 badge, sisanya "+N"
        const maxBadges = 3;
        const showEvents = filteredDayEvents.slice(0, maxBadges);
        const remaining = filteredDayEvents.length - maxBadges;
        
        showEvents.forEach(ev => {
            const badgeClass = getDivisionBadgeClass(ev.division);
            html += `<div class="event-badge ${badgeClass}" data-eventid="${ev.id}" onclick="window.showEventDetail('${ev.id}')" title="${ev.title}">
                ${ev.title.length > 18 ? ev.title.substring(0, 16) + '…' : ev.title}
            </div>`;
        });
        
        if (remaining > 0) {
            html += `<div class="event-badge division-Lainnya text-center text-[0.5rem] opacity-60" style="background:rgba(156,163,175,0.2);">
                +${remaining} lagi
            </div>`;
        }
        
        html += `</div>`;
    }
    
    grid.innerHTML = html;
    
    // Update bulan/tahun
    monthYear.textContent = `${new Date(currentYear, currentMonth).toLocaleString('id-ID', { month: 'long' })} ${currentYear}`;
}

// ============================================================
// 6. MODAL DETAIL + SWIPE
// ============================================================

window.showEventDetail = function(eventId) {
    // Cari event di semua data
    const ev = allEvents.find(e => e.id === eventId);
    if (!ev) return;
    
    // Kumpulkan semua event di tanggal yang sama
    const sameDateEvents = allEvents.filter(e => e.date === ev.date);
    modalEvents = sameDateEvents;
    modalIndex = sameDateEvents.findIndex(e => e.id === eventId);
    if (modalIndex === -1) modalIndex = 0;
    
    renderModal();
    eventModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
};

function renderModal() {
    if (modalEvents.length === 0) return;
    const ev = modalEvents[modalIndex];
    if (!ev) return;
    
    const badgeClass = getDivisionBadgeClass(ev.division);
    const colorClass = getDivisionColor(ev.division);
    
    const dateDisplay = ev.dateEnd && ev.dateEnd !== ev.date 
        ? `${formatDate(ev.date)} - ${formatDate(ev.dateEnd)}`
        : formatDate(ev.date);
    
    modalContent.innerHTML = `
        <div class="flex items-start gap-3 mb-4">
            <div class="w-1 h-full min-h-[60px] rounded-full bg-${colorClass}"></div>
            <div class="flex-1">
                <h2 class="text-xl md:text-2xl font-bold text-gray-800 dark:text-white leading-tight">
                    ${ev.title}
                </h2>
                <span class="inline-block text-xs px-2.5 py-0.5 rounded-full ${badgeClass} mt-1.5">
                    ${ev.division}
                </span>
            </div>
        </div>
        
        <div class="space-y-2 text-gray-700 dark:text-gray-300 text-sm md:text-base">
            <p class="flex items-start gap-2">
                <i class="fas fa-calendar-day text-blue-500 w-5 mt-0.5"></i>
                <span>${dateDisplay}</span>
            </p>
            ${ev.executor ? `
            <p class="flex items-start gap-2">
                <i class="fas fa-user text-emerald-500 w-5 mt-0.5"></i>
                <span>Pelaksana: ${ev.executor}</span>
            </p>` : ''}
            ${ev.participants ? `
            <p class="flex items-start gap-2">
                <i class="fas fa-users text-purple-500 w-5 mt-0.5"></i>
                <span>Peserta: ${ev.participants}</span>
            </p>` : ''}
            ${ev.description ? `
            <div class="mt-3 p-3 rounded-xl bg-white/30 dark:bg-gray-800/30 border border-white/20 dark:border-gray-700/20">
                <p class="text-sm">${ev.description}</p>
            </div>` : ''}
        </div>
    `;
    
    // Update counter
    eventCounter.textContent = `${modalIndex + 1} / ${modalEvents.length}`;
    
    // Update tombol navigasi
    prevEventBtn.style.visibility = modalIndex > 0 ? 'visible' : 'hidden';
    nextEventBtn.style.visibility = modalIndex < modalEvents.length - 1 ? 'visible' : 'hidden';
}

// Navigasi modal
prevEventBtn.addEventListener('click', () => {
    if (modalIndex > 0) {
        modalIndex--;
        renderModal();
    }
});

nextEventBtn.addEventListener('click', () => {
    if (modalIndex < modalEvents.length - 1) {
        modalIndex++;
        renderModal();
    }
});

// Tutup modal
closeModal.addEventListener('click', () => {
    eventModal.classList.add('hidden');
    document.body.style.overflow = 'auto';
});

eventModal.addEventListener('click', (e) => {
    if (e.target === eventModal) {
        eventModal.classList.add('hidden');
        document.body.style.overflow = 'auto';
    }
});

// Keyboard shortcut: panah kiri/kanan
document.addEventListener('keydown', (e) => {
    if (eventModal.classList.contains('hidden')) return;
    if (e.key === 'ArrowLeft') prevEventBtn.click();
    if (e.key === 'ArrowRight') nextEventBtn.click();
    if (e.key === 'Escape') closeModal.click();
});

// ============================================================
// 7. NAVIGASI BULAN
// ============================================================

prevBtn.addEventListener('click', () => {
    if (currentMonth === 0) { currentMonth = 11; currentYear--; }
    else currentMonth--;
    renderCalendar();
});

nextBtn.addEventListener('click', () => {
    if (currentMonth === 11) { currentMonth = 0; currentYear++; }
    else currentMonth++;
    renderCalendar();
});

// ============================================================
// 8. FILTER
// ============================================================

const filterSelect = document.getElementById('filterSelect');

filterSelect.addEventListener('change', () => {
    currentFilter = filterSelect.value;
    renderCalendar();
});

// ============================================================
// 9. FIREBASE: REALTIME EVENTS
// ============================================================

const eventsRef = collection(db, 'events');
const eventsQuery = query(eventsRef, orderBy('date', 'asc'));

onSnapshot(eventsQuery, (snapshot) => {
    allEvents = [];
    snapshot.forEach(doc => {
        const data = doc.data();
        allEvents.push({
            id: doc.id,
            ...data,
            // Pastikan dateEnd ada
            dateEnd: data.dateEnd || data.date
        });
    });
    renderCalendar();
    if (isAdmin) renderAdminList();
});

// ============================================================
// 10. AUTH ADMIN (Email/Password)
// ============================================================

// Toggle admin panel
adminBtn.addEventListener('click', () => {
    if (isAdmin) {
        adminPanel.classList.toggle('hidden');
    } else {
        adminPanel.classList.remove('hidden');
        loginForm.classList.remove('hidden');
        registerForm.classList.add('hidden');
        adminDashboard.classList.add('hidden');
    }
});

closeAdmin.addEventListener('click', () => {
    adminPanel.classList.add('hidden');
});

// Toggle login/register
showRegister.addEventListener('click', (e) => {
    e.preventDefault();
    loginForm.classList.add('hidden');
    registerForm.classList.remove('hidden');
});

showLogin.addEventListener('click', (e) => {
    e.preventDefault();
    registerForm.classList.add('hidden');
    loginForm.classList.remove('hidden');
});

// Login
loginBtn.addEventListener('click', async () => {
    const email = loginEmail.value.trim();
    const password = loginPassword.value.trim();
    if (!email || !password) {
        showToast('Mohon isi email dan password');
        return;
    }
    try {
        await signInWithEmailAndPassword(auth, email, password);
        showToast('Login berhasil!');
        loginEmail.value = '';
        loginPassword.value = '';
    } catch (err) {
        showToast('Login gagal: ' + err.message);
    }
});

// Register
registerBtn.addEventListener('click', async () => {
    const email = registerEmail.value.trim();
    const password = registerPassword.value.trim();
    if (!email || !password) {
        showToast('Mohon isi email dan password');
        return;
    }
    if (password.length < 6) {
        showToast('Password minimal 6 karakter');
        return;
    }
    try {
        await createUserWithEmailAndPassword(auth, email, password);
        showToast('Akun berhasil dibuat!');
        registerEmail.value = '';
        registerPassword.value = '';
    } catch (err) {
        showToast('Gagal daftar: ' + err.message);
    }
});

// Logout
logoutBtn.addEventListener('click', async () => {
    await signOut(auth);
    showToast('Logout berhasil');
});

// Auth state observer
onAuthStateChanged(auth, (user) => {
    if (user) {
        isAdmin = true;
        currentUser = user;
        adminBtnText.textContent = 'Dashboard';
        adminBtn.classList.add('text-blue-600', 'dark:text-blue-400');
        
        // Tampilkan dashboard
        loginForm.classList.add('hidden');
        registerForm.classList.add('hidden');
        adminDashboard.classList.remove('hidden');
        adminEmail.textContent = user.email;
        
        renderAdminList();
    } else {
        isAdmin = false;
        currentUser = null;
        adminBtnText.textContent = 'Admin';
        adminBtn.classList.remove('text-blue-600', 'dark:text-blue-400');
        adminDashboard.classList.add('hidden');
        loginForm.classList.remove('hidden');
        registerForm.classList.add('hidden');
    }
});

// ============================================================
// 11. ADMIN: CRUD EVENT
// ============================================================

eventForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!isAdmin) {
        showToast('Anda harus login sebagai admin');
        return;
    }
    
    const title = eventTitle.value.trim();
    const date = eventDate.value;
    const dateEnd = eventDateEnd.value || date;
    const division = eventDivision.value;
    const executor = eventExecutor.value.trim();
    const participants = eventParticipants.value.trim();
    const description = eventDescription.value.trim();
    
    if (!title || !date) {
        showToast('Judul dan Tanggal wajib diisi!');
        return;
    }
    
    try {
        await addDoc(collection(db, 'events'), {
            title,
            date,
            dateEnd,
            division,
            executor,
            participants,
            description,
            createdAt: Timestamp.now()
        });
        showToast('Event berhasil ditambahkan!');
        eventForm.reset();
        eventDate.value = '';
        eventDateEnd.value = '';
    } catch (err) {
        showToast('Gagal menambahkan: ' + err.message);
    }
});

// Render daftar event di admin panel
function renderAdminList() {
    if (!eventList) return;
    eventList.innerHTML = '';
    
    const sorted = [...allEvents].sort((a, b) => a.date.localeCompare(b.date));
    eventCount.textContent = `(${sorted.length} event)`;
    
    if (sorted.length === 0) {
        eventList.innerHTML = `<p class="text-sm text-gray-500 dark:text-gray-400 text-center py-4">Belum ada event</p>`;
        return;
    }
    
    sorted.forEach(ev => {
        const div = document.createElement('div');
        div.className = 'flex justify-between items-center p-2.5 rounded-xl bg-white/30 dark:bg-gray-800/30 hover:bg-white/50 dark:hover:bg-gray-800/50 transition';
        const badgeClass = getDivisionBadgeClass(ev.division);
        div.innerHTML = `
            <div class="flex-1 min-w-0">
                <span class="text-xs text-gray-500 dark:text-gray-400">${formatDateShort(ev.date)}</span>
                <span class="text-sm font-medium text-gray-800 dark:text-white ml-2 truncate">${ev.title}</span>
                <span class="text-xs px-1.5 py-0.5 rounded-full ${badgeClass} ml-2">${ev.division}</span>
            </div>
            <div class="flex items-center gap-1 flex-shrink-0">
                <button onclick="window.editEvent('${ev.id}')" class="text-blue-500 hover:text-blue-700 p-1.5 rounded-lg hover:bg-blue-50/50 transition" title="Edit">
                    <i class="fas fa-pen text-sm"></i>
                </button>
                <button onclick="window.deleteEvent('${ev.id}')" class="text-red-400 hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50/50 transition" title="Hapus">
                    <i class="fas fa-trash text-sm"></i>
                </button>
            </div>
        `;
        eventList.appendChild(div);
    });
}

// Delete event (exposed ke global)
window.deleteEvent = async (id) => {
    if (!isAdmin) return;
    if (!confirm('Yakin ingin menghapus event ini?')) return;
    try {
        await deleteDoc(doc(db, 'events', id));
        showToast('Event dihapus');
    } catch (err) {
        showToast('Gagal hapus: ' + err.message);
    }
};

// Edit event (exposed ke global)
window.editEvent = async (id) => {
    if (!isAdmin) return;
    const ev = allEvents.find(e => e.id === id);
    if (!ev) return;
    
    // Isi form dengan data event
    eventTitle.value = ev.title;
    eventDate.value = ev.date;
    eventDateEnd.value = ev.dateEnd || ev.date;
    eventDivision.value = ev.division;
    eventExecutor.value = ev.executor || '';
    eventParticipants.value = ev.participants || '';
    eventDescription.value = ev.description || '';
    
    // Ubah tombol submit menjadi update
    const submitBtn = eventForm.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<i class="fas fa-sync mr-2"></i> Update Event';
    submitBtn.classList.remove('bg-blue-500', 'hover:bg-blue-600');
    submitBtn.classList.add('bg-amber-500', 'hover:bg-amber-600');
    
    // Simpan ID untuk update
    const editingId = id;
    
    // Override submit untuk update
    const originalSubmit = eventForm.onsubmit;
    eventForm.onsubmit = async (e) => {
        e.preventDefault();
        try {
            await updateDoc(doc(db, 'events', editingId), {
                title: eventTitle.value.trim(),
                date: eventDate.value,
                dateEnd: eventDateEnd.value || eventDate.value,
                division: eventDivision.value,
                executor: eventExecutor.value.trim(),
                participants: eventParticipants.value.trim(),
                description: eventDescription.value.trim(),
                updatedAt: Timestamp.now()
            });
            showToast('Event berhasil diupdate!');
            eventForm.reset();
            eventDate.value = '';
            eventDateEnd.value = '';
            // Kembalikan tombol
            submitBtn.innerHTML = originalText;
            submitBtn.classList.remove('bg-amber-500', 'hover:bg-amber-600');
            submitBtn.classList.add('bg-blue-500', 'hover:bg-blue-600');
            eventForm.onsubmit = originalSubmit;
        } catch (err) {
            showToast('Gagal update: ' + err.message);
        }
    };
    
    // Scroll ke form
    eventForm.scrollIntoView({ behavior: 'smooth' });
    showToast('Edit event: ' + ev.title);
};

// ============================================================
// 12. IMPORT EXCEL (dengan SheetJS)
// ============================================================

// Load SheetJS dari CDN
const script = document.createElement('script');
script.src = 'https://cdn.sheetjs.com/xlsx-0.20.0/package/dist/xlsx.full.min.js';
script.onload = () => console.log('📊 SheetJS loaded');
document.head.appendChild(script);

importBtn.addEventListener('click', async () => {
    if (!isAdmin) {
        showToast('Login sebagai admin dulu!');
        return;
    }
    const file = fileInput.files[0];
    if (!file) {
        showToast('Pilih file Excel terlebih dahulu');
        return;
    }
    
    try {
        const data = await file.arrayBuffer();
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(firstSheet);
        
        if (rows.length === 0) {
            showToast('File kosong!');
            return;
        }
        
        let added = 0;
        let errors = 0;
        
        for (const row of rows) {
            // Mapping kolom: Tanggal, Tanggal Akhir, Kegiatan, Divisi, Pelaksana, Peserta, Deskripsi
            const title = row['Kegiatan'] || row['kegiatan'] || row['Judul'] || '';
            const date = row['Tanggal'] || row['tanggal'] || '';
            const dateEnd = row['Tanggal Akhir'] || row['tanggal akhir'] || row['TanggalAkhir'] || date;
            const division = row['Divisi'] || row['divisi'] || 'Lainnya';
            const executor = row['Pelaksana'] || row['pelaksana'] || '';
            const participants = row['Peserta'] || row['peserta'] || '';
            const description = row['Deskripsi'] || row['deskripsi'] || '';
            
            if (!title || !date) {
                errors++;
                continue;
            }
            
            try {
                await addDoc(collection(db, 'events'), {
                    title: String(title).trim(),
                    date: String(date).trim(),
                    dateEnd: String(dateEnd).trim() || String(date).trim(),
                    division: String(division).trim() || 'Lainnya',
                    executor: String(executor).trim(),
                    participants: String(participants).trim(),
                    description: String(description).trim(),
                    createdAt: Timestamp.now()
                });
                added++;
            } catch (err) {
                errors++;
            }
        }
        
        showToast(`✅ ${added} event berhasil diimport, ${errors} gagal`);
        fileInput.value = '';
        
    } catch (err) {
        showToast('Gagal baca file: ' + err.message);
    }
});

// Download template Excel
downloadTemplate.addEventListener('click', (e) => {
    e.preventDefault();
    const template = [
        ['Tanggal', 'Tanggal Akhir', 'Kegiatan', 'Divisi', 'Pelaksana', 'Peserta', 'Deskripsi'],
        ['2026-07-03', '2026-07-03', 'Kedatangan Pengabdian', 'Pengasuhan', 'Kepala Divisi', 'Seluruh Pengabdian', ''],
        ['2026-07-22', '2026-07-26', 'Perlombaan Olimpiade', 'Pengasuhan', 'Pengasuhan', 'Seluruh Santri', 'Event tahunan']
    ];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(template);
    XLSX.utils.book_append_sheet(wb, ws, 'Kalender');
    XLSX.writeFile(wb, 'Template_Import_Kalender.xlsx');
    showToast('Template berhasil diunduh!');
});

// ============================================================
// 13. EXPORT PDF (menggunakan html2canvas + jsPDF)
// ============================================================

// Load libraries
const pdfScript1 = document.createElement('script');
pdfScript1.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
document.head.appendChild(pdfScript1);

const pdfScript2 = document.createElement('script');
pdfScript2.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
document.head.appendChild(pdfScript2);

exportPDF.addEventListener('click', async () => {
    showToast('🔄 Menyiapkan PDF...');
    
    // Buat elemen sementara untuk PDF
    const container = document.createElement('div');
    container.style.cssText = 'padding:20px; background:white; font-family:Inter, sans-serif; max-width:1000px; margin:auto;';
    container.innerHTML = `
        <h1 style="font-size:24px; font-weight:bold; color:#1e293b; text-align:center; margin-bottom:4px;">
            Kalender Akademik 2026-2027
        </h1>
        <p style="text-align:center; color:#64748b; margin-bottom:16px;">
            Pondok Pesantren Modern Nurul Fajri Al-Islami
        </p>
        <table style="width:100%; border-collapse:collapse; font-size:10px; border:1px solid #e2e8f0;">
            <thead>
                <tr style="background:#f1f5f9;">
                    <th style="border:1px solid #e2e8f0; padding:6px 8px; text-align:left; font-weight:600;">Tanggal</th>
                    <th style="border:1px solid #e2e8f0; padding:6px 8px; text-align:left; font-weight:600;">Kegiatan</th>
                    <th style="border:1px solid #e2e8f0; padding:6px 8px; text-align:left; font-weight:600;">Divisi</th>
                    <th style="border:1px solid #e2e8f0; padding:6px 8px; text-align:left; font-weight:600;">Pelaksana</th>
                    <th style="border:1px solid #e2e8f0; padding:6px 8px; text-align:left; font-weight:600;">Peserta</th>
                </tr>
            </thead>
            <tbody>
                ${allEvents.sort((a,b) => a.date.localeCompare(b.date)).map(ev => `
                    <tr>
                        <td style="border:1px solid #e2e8f0; padding:4px 6px;">${formatDate(ev.date)}${ev.dateEnd && ev.dateEnd !== ev.date ? ' - ' + formatDate(ev.dateEnd) : ''}</td>
                        <td style="border:1px solid #e2e8f0; padding:4px 6px; font-weight:500;">${ev.title}</td>
                        <td style="border:1px solid #e2e8f0; padding:4px 6px;">${ev.division}</td>
                        <td style="border:1px solid #e2e8f0; padding:4px 6px;">${ev.executor || '-'}</td>
                        <td style="border:1px solid #e2e8f0; padding:4px 6px;">${ev.participants || '-'}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
        <p style="text-align:center; color:#94a3b8; font-size:9px; margin-top:12px;">
            Dicetak dari Kalender Akademik Interaktif • ${new Date().toLocaleDateString('id-ID')}
        </p>
    `;
    
    document.body.appendChild(container);
    
    // Tunggu render
    await new Promise(r => setTimeout(r, 300));
    
    try {
        const canvas = await html2canvas(container, {
            scale: 2,
            useCORS: true,
            logging: false,
            backgroundColor: '#ffffff'
        });
        const imgData = canvas.toDataURL('image/png');
        
        // Buat PDF
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
        
        let heightLeft = pdfHeight;
        let position = 0;
        
        while (heightLeft > 0) {
            pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
            heightLeft -= pdf.internal.pageSize.getHeight();
            if (heightLeft > 0) {
                pdf.addPage();
                position = -pdf.internal.pageSize.getHeight() * (pdfHeight / pdfHeight - 1);
            }
        }
        
        pdf.save('Kalender_Akademik_2026-2027.pdf');
        showToast('✅ PDF berhasil diunduh!');
    } catch (err) {
        showToast('Gagal generate PDF: ' + err.message);
    }
    
    document.body.removeChild(container);
});

// ============================================================
// 14. EXPORT ICS (Google Calendar)
// ============================================================

exportICS.addEventListener('click', () => {
    if (allEvents.length === 0) {
        showToast('Belum ada event untuk diexport');
        return;
    }
    
    let ics = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Kalender Akademik//ID',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH'
    ];
    
    allEvents.forEach(ev => {
        const startDate = ev.date.replace(/-/g, '');
        const endDate = (ev.dateEnd && ev.dateEnd !== ev.date) 
            ? ev.dateEnd.replace(/-/g, '') 
            : startDate;
        
        ics.push('BEGIN:VEVENT');
        ics.push(`SUMMARY:${ev.title}`);
        ics.push(`DTSTART;VALUE=DATE:${startDate}`);
        ics.push(`DTEND;VALUE=DATE:${endDate}`);
        ics.push(`DESCRIPTION:Divisi: ${ev.division}\\nPelaksana: ${ev.executor || '-'}\\nPeserta: ${ev.participants || '-'}\\n${ev.description || ''}`);
        ics.push(`LOCATION:${ev.division}`);
        ics.push('END:VEVENT');
    });
    
    ics.push('END:VCALENDAR');
    
    const blob = new Blob([ics.join('\n')], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Kalender_Akademik.ics';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    showToast('✅ File .ics berhasil diunduh! Bisa di-import ke Google Calendar');
});

// ============================================================
// 15. INIT
// ============================================================

initDarkMode();
renderCalendar();

console.log('📅 Kalender Akademik siap!');
console.log(`📊 ${allEvents.length} event dimuat`);