/**
 * Advanced Todo List Application
 * Features: CRUD, Drag & Drop, Deadline, Filter, Search, LocalStorage, Firebase Sync, Excel Export/Import
 */

// ===== Configuration =====
const CONFIG = {
    STORAGE_KEY: 'advancedTodoList',
    SYNC_ID_KEY: 'todoSyncId',
    ANIMATION_DURATION: 300,
    // Firebase configuration - Ganti dengan config Anda dari Firebase Console
    FIREBASE_CONFIG: {
        apiKey: "AIzaSyDemoKey-GantiDenganAPIKeyAnda",
        authDomain: "your-app.firebaseapp.com",
        databaseURL: "https://your-app-default-rtdb.firebaseio.com",
        projectId: "your-app-id",
        storageBucket: "your-app.appspot.com",
        messagingSenderId: "123456789",
        appId: "1:123456789:web:abc123def456"
    }
};

// ===== State Management =====
let state = {
    tasks: [],
    filter: 'all',
    searchQuery: '',
    editingTaskId: null,
    draggedTaskId: null,
    syncId: null,
    isOnline: false,
    lastSyncTime: null
};

// Firebase references
let firebaseApp = null;
let database = null;
let tasksRef = null;

// ===== DOM Elements =====
const DOM = {
    addTaskForm: document.getElementById('addTaskForm'),
    taskInput: document.getElementById('taskInput'),
    deadlineInput: document.getElementById('deadlineInput'),
    searchInput: document.getElementById('searchInput'),
    filterButtons: document.querySelectorAll('.filter-btn'),
    tasksContainer: document.getElementById('tasksContainer'),
    emptyState: document.getElementById('emptyState'),
    noResultsState: document.getElementById('noResultsState'),
    totalTasks: document.getElementById('totalTasks'),
    completedTasks: document.getElementById('completedTasks'),
    countAll: document.getElementById('countAll'),
    countPending: document.getElementById('countPending'),
    countCompleted: document.getElementById('countCompleted'),
    editModal: document.getElementById('editModal'),
    editTaskForm: document.getElementById('editTaskForm'),
    editTaskInput: document.getElementById('editTaskInput'),
    editDeadlineInput: document.getElementById('editDeadlineInput'),
    closeModalBtn: document.getElementById('closeModalBtn'),
    cancelEditBtn: document.getElementById('cancelEditBtn'),
    syncModal: document.getElementById('syncModal'),
    syncIdInput: document.getElementById('syncIdInput'),
    generateIdBtn: document.getElementById('generateIdBtn'),
    saveSyncBtn: document.getElementById('saveSyncBtn'),
    cancelSyncBtn: document.getElementById('cancelSyncBtn'),
    closeSyncModalBtn: document.getElementById('closeSyncModalBtn'),
    connectionStatus: document.getElementById('connectionStatus'),
    lastSyncTime: document.getElementById('lastSyncTime'),
    syncBtn: document.getElementById('syncBtn'),
    syncStatus: document.getElementById('syncStatus'),
    exportExcelBtn: document.getElementById('exportExcelBtn'),
    importExcelBtn: document.getElementById('importExcelBtn'),
    excelFileInput: document.getElementById('excelFileInput'),
    deleteAllBtn: document.getElementById('deleteAllBtn'),
    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toastMessage')
};

// ===== Utility Functions =====
const generateId = () => Date.now().toString(36) + Math.random().toString(36).substr(2);
const generateSyncId = () => 'todo_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 9);

const formatDeadline = (deadline) => {
    if (!deadline) return '';
    const date = new Date(deadline);
    return date.toLocaleDateString('id-ID', {
        day: 'numeric', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });
};

const isOverdue = (deadline) => deadline && new Date(deadline) < new Date();

const showToast = (message) => {
    DOM.toastMessage.textContent = message;
    DOM.toast.classList.add('show');
    setTimeout(() => DOM.toast.classList.remove('show'), 3000);
};

// ===== LocalStorage Functions =====
const saveToLocalStorage = () => {
    try {
        localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(state.tasks));
    } catch (error) {
        console.error('LocalStorage save error:', error);
    }
};

const loadFromLocalStorage = () => {
    try {
        const stored = localStorage.getItem(CONFIG.STORAGE_KEY);
        if (stored) state.tasks = JSON.parse(stored);
    } catch (error) {
        console.error('LocalStorage load error:', error);
    }
};

const saveSyncId = (syncId) => {
    localStorage.setItem(CONFIG.SYNC_ID_KEY, syncId);
    state.syncId = syncId;
};

const loadSyncId = () => {
    const syncId = localStorage.getItem(CONFIG.SYNC_ID_KEY);
    if (syncId) state.syncId = syncId;
    return syncId;
};

// ===== Firebase Functions =====
const initializeFirebase = () => {
    try {
        if (typeof firebase !== 'undefined' && !firebase.apps.length) {
            firebaseApp = firebase.initializeApp(CONFIG.FIREBASE_CONFIG);
            database = firebase.database();
            console.log('✅ Firebase initialized');
        }
    } catch (error) {
        console.error('❌ Firebase init error:', error);
        console.log('💡 Mode offline - data tersimpan lokal saja');
    }
};

const connectToFirebase = (syncId) => {
    if (!database) return;
    
    try {
        tasksRef = database.ref('todos/' + syncId);
        
        tasksRef.on('value', (snapshot) => {
            const data = snapshot.val();
            if (data?.tasks) {
                state.tasks = data.tasks;
                state.lastSyncTime = new Date();
                saveToLocalStorage();
                renderTasks();
                updateStats();
                updateSyncStatus(true);
            }
        });
        
        database.ref('.info/connected').on('value', (snap) => {
            state.isOnline = snap.val() === true;
            updateSyncStatus(state.isOnline);
        });
        
        syncToFirebase();
    } catch (error) {
        console.error('Firebase connection error:', error);
        updateSyncStatus(false);
    }
};

const disconnectFromFirebase = () => {
    if (tasksRef) {
        tasksRef.off();
        tasksRef = null;
    }
    state.isOnline = false;
    updateSyncStatus(false);
};

const syncToFirebase = () => {
    if (!tasksRef || !state.isOnline) return;
    
    DOM.syncBtn.classList.add('syncing');
    tasksRef.set({
        tasks: state.tasks,
        lastModified: new Date().toISOString()
    }).then(() => {
        state.lastSyncTime = new Date();
        updateLastSyncTime();
        DOM.syncBtn.classList.remove('syncing');
    }).catch(() => {
        DOM.syncBtn.classList.remove('syncing');
    });
};

const updateSyncStatus = (connected) => {
    if (connected) {
        DOM.syncBtn.classList.add('connected');
        DOM.syncStatus.classList.add('connected');
        DOM.connectionStatus.textContent = 'Terhubung';
        DOM.connectionStatus.classList.add('connected');
    } else {
        DOM.syncBtn.classList.remove('connected');
        DOM.syncStatus.classList.remove('connected');
        DOM.connectionStatus.textContent = 'Terputus';
        DOM.connectionStatus.classList.remove('connected');
    }
};

const updateLastSyncTime = () => {
    if (state.lastSyncTime) {
        DOM.lastSyncTime.textContent = formatDeadline(state.lastSyncTime.toISOString());
    }
};

// ===== Sync Modal Functions =====
const openSyncModal = () => {
    if (state.syncId) DOM.syncIdInput.value = state.syncId;
    updateLastSyncTime();
    DOM.syncModal.classList.add('active');
    DOM.syncIdInput.focus();
};

const closeSyncModal = () => DOM.syncModal.classList.remove('active');

const saveAndSync = () => {
    const syncId = DOM.syncIdInput.value.trim();
    if (!syncId) {
        showToast('Masukkan Sync ID terlebih dahulu');
        return;
    }
    
    if (tasksRef) disconnectFromFirebase();
    saveSyncId(syncId);
    connectToFirebase(syncId);
    closeSyncModal();
    showToast('Sync berhasil diaktifkan!');
};

const generateNewSyncId = () => {
    DOM.syncIdInput.value = generateSyncId();
    showToast('Sync ID baru dibuat. Simpan untuk mengaktifkan.');
};

// ===== Excel Export/Import Functions =====
const exportToExcel = () => {
    if (state.tasks.length === 0) {
        showToast('Tidak ada task untuk di-export');
        return;
    }
    
    try {
        const excelData = state.tasks.map(task => ({
            'ID': task.id,
            'Task': task.text,
            'Status': task.completed ? 'Selesai' : 'Pending',
            'Deadline': task.deadline ? formatDeadline(task.deadline) : '-',
            'Deadline_ISO': task.deadline || '',
            'Dibuat': formatDeadline(task.createdAt),
            'Urutan': task.order
        }));
        
        const ws = XLSX.utils.json_to_sheet(excelData);
        ws['!cols'] = [
            { wch: 25 }, { wch: 40 }, { wch: 12 }, 
            { wch: 25 }, { wch: 20 }, { wch: 25 }, { wch: 10 }
        ];
        
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Tasks');
        
        const date = new Date().toISOString().split('T')[0];
        XLSX.writeFile(wb, `TodoList_${date}.xlsx`);
        
        showToast(`Berhasil export ${state.tasks.length} task`);
    } catch (error) {
        console.error('Export error:', error);
        showToast('Gagal export ke Excel');
    }
};

const importFromExcel = (file) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
        try {
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array' });
            const worksheet = workbook.Sheets[workbook.SheetNames[0]];
            const jsonData = XLSX.utils.sheet_to_json(worksheet);
            
            if (jsonData.length === 0) {
                showToast('File Excel kosong');
                return;
            }
            
            if (!confirm(`Import ${jsonData.length} task dari Excel?\nData akan digabungkan.`)) {
                return;
            }
            
            let imported = 0;
            jsonData.forEach(row => {
                if (!row.Task?.trim()) return;
                
                const task = {
                    id: row.ID || generateId(),
                    text: row.Task.trim(),
                    completed: row.Status === 'Selesai',
                    deadline: row.Deadline_ISO || null,
                    createdAt: new Date().toISOString(),
                    order: state.tasks.length + imported
                };
                
                const existingIndex = state.tasks.findIndex(t => t.id === task.id);
                if (existingIndex >= 0) {
                    state.tasks[existingIndex] = task;
                } else {
                    state.tasks.push(task);
                }
                imported++;
            });
            
            saveToLocalStorage();
            if (state.isOnline) syncToFirebase();
            renderTasks();
            updateStats();
            showToast(`Berhasil import ${imported} task`);
        } catch (error) {
            console.error('Import error:', error);
            showToast('Gagal import. Pastikan format benar.');
        }
    };
    
    reader.readAsArrayBuffer(file);
};

// ===== Task Management Functions =====
const addTask = (text, deadline) => {
    const task = {
        id: generateId(),
        text: text.trim(),
        completed: false,
        deadline: deadline || null,
        createdAt: new Date().toISOString(),
        order: state.tasks.length
    };
    
    state.tasks.push(task);
    saveToLocalStorage();
    if (state.isOnline) syncToFirebase();
    renderTasks();
    updateStats();
    showToast('Task ditambahkan');
};

const editTask = (id, text, deadline) => {
    const task = state.tasks.find(t => t.id === id);
    if (task) {
        task.text = text.trim();
        task.deadline = deadline || null;
        saveToLocalStorage();
        if (state.isOnline) syncToFirebase();
        renderTasks();
        showToast('Task diupdate');
    }
};

const deleteTask = (id) => {
    const taskElement = document.querySelector(`[data-task-id="${id}"]`);
    if (taskElement) {
        taskElement.classList.add('removing');
        setTimeout(() => {
            state.tasks = state.tasks.filter(t => t.id !== id);
            saveToLocalStorage();
            if (state.isOnline) syncToFirebase();
            renderTasks();
            updateStats();
            showToast('Task dihapus');
        }, CONFIG.ANIMATION_DURATION);
    }
};

const toggleTask = (id) => {
    const task = state.tasks.find(t => t.id === id);
    if (task) {
        task.completed = !task.completed;
        saveToLocalStorage();
        if (state.isOnline) syncToFirebase();
        renderTasks();
        updateStats();
        showToast(`Task ${task.completed ? 'selesai' : 'pending'}`);
    }
};

const deleteAllTasks = () => {
    if (state.tasks.length === 0 || !confirm('Hapus semua task?')) return;
    state.tasks = [];
    saveToLocalStorage();
    if (state.isOnline) syncToFirebase();
    renderTasks();
    updateStats();
    showToast('Semua task dihapus');
};

// ===== Filter & Search =====
const getFilteredTasks = () => {
    let filtered = [...state.tasks];
    if (state.filter === 'completed') filtered = filtered.filter(t => t.completed);
    else if (state.filter === 'pending') filtered = filtered.filter(t => !t.completed);
    if (state.searchQuery) {
        const query = state.searchQuery.toLowerCase();
        filtered = filtered.filter(t => t.text.toLowerCase().includes(query));
    }
    return filtered.sort((a, b) => a.order - b.order);
};

const setFilter = (filter) => {
    state.filter = filter;
    DOM.filterButtons.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.filter === filter);
    });
    renderTasks();
};

const setSearchQuery = (query) => {
    state.searchQuery = query;
    renderTasks();
};

// ===== Drag & Drop =====
const handleDragStart = (e) => {
    const item = e.target.closest('.task-item');
    if (item) {
        state.draggedTaskId = item.dataset.taskId;
        item.classList.add('dragging');
    }
};

const handleDragOver = (e) => {
    e.preventDefault();
    const item = e.target.closest('.task-item');
    if (item && item.dataset.taskId !== state.draggedTaskId) {
        const dragging = document.querySelector('.dragging');
        const after = getDragAfterElement(DOM.tasksContainer, e.clientY);
        if (!after) DOM.tasksContainer.appendChild(dragging);
        else DOM.tasksContainer.insertBefore(dragging, after);
    }
};

const handleDragEnd = (e) => {
    e.target.closest('.task-item')?.classList.remove('dragging');
    updateTaskOrder();
    state.draggedTaskId = null;
};

const getDragAfterElement = (container, y) => {
    const elements = [...container.querySelectorAll('.task-item:not(.dragging)')];
    return elements.reduce((closest, child) => {
        const box = child.getBoundingClientRect();
        const offset = y - box.top - box.height / 2;
        return (offset < 0 && offset > closest.offset) 
            ? { offset, element: child } 
            : closest;
    }, { offset: Number.NEGATIVE_INFINITY }).element;
};

const updateTaskOrder = () => {
    const elements = DOM.tasksContainer.querySelectorAll('.task-item');
    elements.forEach((el, i) => {
        const task = state.tasks.find(t => t.id === el.dataset.taskId);
        if (task) task.order = i;
    });
    saveToLocalStorage();
    if (state.isOnline) syncToFirebase();
};

// ===== Modal Functions =====
const openEditModal = (id) => {
    const task = state.tasks.find(t => t.id === id);
    if (task) {
        state.editingTaskId = id;
        DOM.editTaskInput.value = task.text;
        DOM.editDeadlineInput.value = task.deadline || '';
        DOM.editModal.classList.add('active');
        DOM.editTaskInput.focus();
    }
};

const closeEditModal = () => {
    DOM.editModal.classList.remove('active');
    state.editingTaskId = null;
    DOM.editTaskForm.reset();
};

// ===== Render Functions =====
const escapeHtml = (text) => {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
};

const createTaskHTML = (task) => {
    const overdue = !task.completed && isOverdue(task.deadline);
    return `
        <div class="task-item ${task.completed ? 'completed' : ''} ${overdue ? 'overdue' : ''}" 
             data-task-id="${task.id}" draggable="true">
            <div class="task-header">
                <div class="drag-handle">
                    <span class="drag-dot"></span>
                    <span class="drag-dot"></span>
                    <span class="drag-dot"></span>
                </div>
                <div class="checkbox-wrapper">
                    <div class="task-checkbox ${task.completed ? 'checked' : ''}" 
                         onclick="toggleTask('${task.id}')">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                            <polyline points="20 6 9 17 4 12"/>
                        </svg>
                    </div>
                </div>
                <div class="task-content">
                    <div class="task-text">${escapeHtml(task.text)}</div>
                    ${task.deadline ? `
                        <div class="task-deadline ${overdue ? 'overdue' : ''}">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="12" cy="12" r="10"/>
                                <polyline points="12 6 12 12 16 14"/>
                            </svg>
                            ${formatDeadline(task.deadline)}
                        </div>
                    ` : ''}
                </div>
                <div class="task-actions">
                    <button class="action-btn edit-btn" onclick="openEditModal('${task.id}')">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                        </svg>
                    </button>
                    <button class="action-btn delete-btn" onclick="deleteTask('${task.id}')">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3 6 5 6 21 6"/>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                        </svg>
                    </button>
                </div>
            </div>
        </div>
    `;
};

const renderTasks = () => {
    const filtered = getFilteredTasks();
    DOM.tasksContainer.innerHTML = '';
    
    if (state.tasks.length === 0) {
        DOM.emptyState.style.display = 'block';
        DOM.noResultsState.style.display = 'none';
        return;
    }
    
    if (filtered.length === 0) {
        DOM.emptyState.style.display = 'none';
        DOM.noResultsState.style.display = 'block';
        return;
    }
    
    DOM.emptyState.style.display = 'none';
    DOM.noResultsState.style.display = 'none';
    
    filtered.forEach(task => {
        DOM.tasksContainer.insertAdjacentHTML('beforeend', createTaskHTML(task));
    });
    
    DOM.tasksContainer.querySelectorAll('.task-item').forEach(item => {
        item.addEventListener('dragstart', handleDragStart);
        item.addEventListener('dragover', handleDragOver);
        item.addEventListener('dragend', handleDragEnd);
    });
};

const updateStats = () => {
    const total = state.tasks.length;
    const completed = state.tasks.filter(t => t.completed).length;
    DOM.totalTasks.textContent = total;
    DOM.completedTasks.textContent = completed;
    DOM.countAll.textContent = total;
    DOM.countPending.textContent = total - completed;
    DOM.countCompleted.textContent = completed;
};

// ===== Event Listeners =====
const initializeEventListeners = () => {
    DOM.addTaskForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (DOM.taskInput.value.trim()) {
            addTask(DOM.taskInput.value, DOM.deadlineInput.value);
            DOM.addTaskForm.reset();
            DOM.taskInput.focus();
        }
    });
    
    DOM.editTaskForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (DOM.editTaskInput.value.trim() && state.editingTaskId) {
            editTask(state.editingTaskId, DOM.editTaskInput.value, DOM.editDeadlineInput.value);
            closeEditModal();
        }
    });
    
    DOM.closeModalBtn.addEventListener('click', closeEditModal);
    DOM.cancelEditBtn.addEventListener('click', closeEditModal);
    DOM.editModal.addEventListener('click', (e) => {
        if (e.target === DOM.editModal) closeEditModal();
    });
    
    DOM.syncBtn.addEventListener('click', openSyncModal);
    DOM.closeSyncModalBtn.addEventListener('click', closeSyncModal);
    DOM.cancelSyncBtn.addEventListener('click', closeSyncModal);
    DOM.saveSyncBtn.addEventListener('click', saveAndSync);
    DOM.generateIdBtn.addEventListener('click', generateNewSyncId);
    DOM.syncModal.addEventListener('click', (e) => {
        if (e.target === DOM.syncModal) closeSyncModal();
    });
    
    DOM.exportExcelBtn.addEventListener('click', exportToExcel);
    DOM.importExcelBtn.addEventListener('click', () => DOM.excelFileInput.click());
    DOM.excelFileInput.addEventListener('change', (e) => {
        if (e.target.files[0]) {
            importFromExcel(e.target.files[0]);
            e.target.value = '';
        }
    });
    
    DOM.filterButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const filter = e.target.closest('.filter-btn')?.dataset.filter;
            if (filter) setFilter(filter);
        });
    });
    
    DOM.searchInput.addEventListener('input', (e) => setSearchQuery(e.target.value));
    DOM.deleteAllBtn.addEventListener('click', deleteAllTasks);
    
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (DOM.editModal.classList.contains('active')) closeEditModal();
            if (DOM.syncModal.classList.contains('active')) closeSyncModal();
        }
    });
};

// ===== Initialize App =====
const initializeApp = () => {
    loadFromLocalStorage();
    initializeFirebase();
    
    const syncId = loadSyncId();
    if (syncId && database) connectToFirebase(syncId);
    
    initializeEventListeners();
    renderTasks();
    updateStats();
    DOM.taskInput.focus();
    
    console.log('✅ Todo List Ready!');
    console.log(`📊 ${state.tasks.length} tasks loaded`);
    if (syncId) console.log(`🔄 Sync: ${syncId}`);
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeApp);
} else {
    initializeApp();
}

// Global functions
window.toggleTask = toggleTask;
window.openEditModal = openEditModal;
window.deleteTask = deleteTask;