// API Configuration
// Detecta automáticamente si está en localhost o en producción
const getApiUrl = () => {
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    return 'http://localhost:3000/api';
  }
  // En producción Vercel, el API está en el mismo dominio con /api
  return '/api';
};

const API_BASE_URL = getApiUrl();

// State
let currentMonth = new Date().getMonth() + 1;
let currentYear = new Date().getFullYear();
let allTransactions = [];
let editingTransactionId = null;
let previousTransactionData = null; // Para guardar datos antes de editar

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initializeDateFilters();
    setupEventListeners();
    setupNavigation();
    loadTransactions();
    updateSummaryCards();
});

// Initialize date filters with current date
function initializeDateFilters() {
    const today = new Date();
    const currentMonthValue = today.getMonth() + 1;
    const currentYearValue = today.getFullYear();
    
    // Inicio filters
    const filterMonth = document.getElementById('filter-month');
    const filterYear = document.getElementById('filter-year');
    if (filterMonth) filterMonth.value = currentMonthValue;
    if (filterYear) filterYear.value = currentYearValue;
    
    // Liquidaciones filters
    const liquidacionesMonth = document.getElementById('liquidaciones-month');
    const liquidacionesYear = document.getElementById('liquidaciones-year');
    if (liquidacionesMonth) liquidacionesMonth.value = currentMonthValue;
    if (liquidacionesYear) liquidacionesYear.value = currentYearValue;
    
    // Date input
    document.getElementById('date').value = today.toISOString().split('T')[0];
    
    currentMonth = currentMonthValue;
    currentYear = currentYearValue;
}

// Setup event listeners
function setupEventListeners() {
    // New transaction button
    document.getElementById('new-transaction-btn').addEventListener('click', () => {
        openModal();
    });

    // Filter changes
    document.getElementById('filter-month').addEventListener('change', (e) => {
        currentMonth = parseInt(e.target.value);
        filterTransactions();
    });

    document.getElementById('filter-year').addEventListener('change', (e) => {
        currentYear = parseInt(e.target.value);
        filterTransactions();
    });

    // Export buttons
    document.getElementById('export-csv-btn').addEventListener('click', () => {
        exportReport('csv');
    });

    document.getElementById('export-pdf-btn').addEventListener('click', () => {
        exportReport('pdf');
    });

    // Liquidaciones filters
    const liquidacionesMonth = document.getElementById('liquidaciones-month');
    const liquidacionesYear = document.getElementById('liquidaciones-year');
    if (liquidacionesMonth) {
        liquidacionesMonth.addEventListener('change', () => loadLiquidaciones());
    }
    if (liquidacionesYear) {
        liquidacionesYear.addEventListener('change', () => loadLiquidaciones());
    }

    // Liquidaciones export buttons
    const liquidacionesExportCsv = document.getElementById('liquidaciones-export-csv');
    const liquidacionesExportPdf = document.getElementById('liquidaciones-export-pdf');
    if (liquidacionesExportCsv) {
        liquidacionesExportCsv.addEventListener('click', () => {
            const month = parseInt(document.getElementById('liquidaciones-month').value);
            const year = parseInt(document.getElementById('liquidaciones-year').value);
            exportReport('csv', year, month);
        });
    }
    if (liquidacionesExportPdf) {
        liquidacionesExportPdf.addEventListener('click', () => {
            const month = parseInt(document.getElementById('liquidaciones-month').value);
            const year = parseInt(document.getElementById('liquidaciones-year').value);
            exportReport('pdf', year, month);
        });
    }

    // Historial filters
    const historialMonth = document.getElementById('historial-month');
    const historialYear = document.getElementById('historial-year');
    const historialAction = document.getElementById('historial-action');
    if (historialMonth) {
        historialMonth.addEventListener('change', () => loadHistorial());
    }
    if (historialYear) {
        historialYear.addEventListener('change', () => loadHistorial());
    }
    if (historialAction) {
        historialAction.addEventListener('change', () => loadHistorial());
    }

    // Form submission
    document.getElementById('transaction-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await createTransaction();
    });

    // Modal close - solo con el botón de cerrar
    document.querySelector('.close').addEventListener('click', closeModal);
    // Removido: ya no se cierra al hacer clic fuera del modal
}

// Setup navigation
function setupNavigation() {
    const navButtons = document.querySelectorAll('.nav-btn');
    navButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const section = btn.getAttribute('data-section');
            switchSection(section);
        });
    });
}

// Switch between sections
function switchSection(sectionName) {
    // Hide all sections
    document.querySelectorAll('.app-section').forEach(section => {
        section.classList.remove('active');
    });

    // Remove active class from all nav buttons
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });

    // Show selected section
    const targetSection = document.getElementById(`section-${sectionName}`);
    if (targetSection) {
        targetSection.classList.add('active');
    }

    // Add active class to clicked button
    const activeBtn = document.querySelector(`[data-section="${sectionName}"]`);
    if (activeBtn) {
        activeBtn.classList.add('active');
    }

    // Load section-specific data
    switch(sectionName) {
        case 'inicio':
            filterTransactions();
            break;
        case 'liquidaciones':
            loadLiquidaciones();
            break;
        case 'swap':
            loadSwap();
            break;
        case 'historial':
            loadHistorial();
            break;
    }
}

// Load all transactions
async function loadTransactions() {
    try {
        const response = await fetch(`${API_BASE_URL}/transactions`);
        allTransactions = await response.json();
        
        // Sincronizar transacciones existentes con el historial
        syncExistingTransactionsToHistorial();
        
        filterTransactions();
        updateSummaryCards();
    } catch (error) {
        console.error('Error loading transactions:', error);
        showMessage('Error al cargar las transacciones', 'error');
    }
}

// Filter transactions by month and year
function filterTransactions() {
    const filtered = allTransactions.filter(t => {
        const date = new Date(t.date);
        return date.getMonth() + 1 === currentMonth && 
               date.getFullYear() === currentYear;
    });

    displayTransactions(filtered);
    updateMonthlySummary(filtered);
}

// Display transactions in table
function displayTransactions(transactions) {
    const tbody = document.getElementById('transactions-table-body');
    
    if (transactions.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-state">
                    <p>No hay registros para este mes</p>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = transactions.map(transaction => {
        const discountPercentage = transaction.discountPercentage || 0;
        const discountAmount = transaction.discountAmount || (parseFloat(transaction.amount) * discountPercentage / 100);
        const finalAmount = transaction.finalAmount || (parseFloat(transaction.amount) - discountAmount);
        
        return `
        <tr>
            <td>${formatDate(transaction.date)}</td>
            <td>${transaction.description}</td>
            <td>${transaction.category}</td>
            <td><strong>$${parseFloat(transaction.amount).toFixed(2)}</strong></td>
            <td>${discountPercentage > 0 ? `${discountPercentage.toFixed(2)}% ($${discountAmount.toFixed(2)})` : '-'}</td>
            <td><strong>$${finalAmount.toFixed(2)}</strong></td>
            <td>
                <button class="btn-action btn-edit" onclick="editTransaction(${transaction.id})">
                    Editar
                </button>
                <button class="btn-action" onclick="deleteTransaction(${transaction.id})">
                    Eliminar
                </button>
            </td>
        </tr>
    `;
    }).join('');
}

// Update summary cards
function updateSummaryCards() {
    const total = allTransactions.length;
    document.getElementById('total-registros').textContent = total;
    
    const today = new Date();
    const monthTransactions = allTransactions.filter(t => {
        const date = new Date(t.date);
        return date.getMonth() + 1 === today.getMonth() + 1 && 
               date.getFullYear() === today.getFullYear();
    });
    
    document.getElementById('registros-mes').textContent = monthTransactions.length;
    
    const monthTotal = monthTransactions.reduce((sum, t) => {
        const finalAmount = t.finalAmount || (parseFloat(t.amount) - (t.discountAmount || 0));
        return sum + finalAmount;
    }, 0);
    document.getElementById('total-mes').textContent = `$${monthTotal.toFixed(2)}`;
    
    const totalProfit = monthTransactions.reduce((sum, t) => {
        const discountAmount = t.discountAmount || (parseFloat(t.amount) * (t.discountPercentage || 0) / 100);
        return sum + discountAmount;
    }, 0);
    document.getElementById('total-rentabilidad').textContent = `$${totalProfit.toFixed(2)}`;
}

// Update monthly summary
function updateMonthlySummary(transactions) {
    document.getElementById('registros-mes').textContent = transactions.length;
    const total = transactions.reduce((sum, t) => {
        const finalAmount = t.finalAmount || (parseFloat(t.amount) - (t.discountAmount || 0));
        return sum + finalAmount;
    }, 0);
    document.getElementById('total-mes').textContent = `$${total.toFixed(2)}`;
    
    const totalProfit = transactions.reduce((sum, t) => {
        const discountAmount = t.discountAmount || (parseFloat(t.amount) * (t.discountPercentage || 0) / 100);
        return sum + discountAmount;
    }, 0);
    document.getElementById('total-rentabilidad').textContent = `$${totalProfit.toFixed(2)}`;
}

// Edit transaction
async function editTransaction(id) {
    try {
        const response = await fetch(`${API_BASE_URL}/transactions/${id}`);
        if (!response.ok) {
            showMessage('Error al cargar la transacción', 'error');
            return;
        }
        
        const transaction = await response.json();
        editingTransactionId = id;
        
        // Guardar datos anteriores para el historial
        previousTransactionData = {
            id: transaction.id,
            amount: transaction.amount,
            description: transaction.description,
            category: transaction.category,
            date: transaction.date,
            discountPercentage: transaction.discountPercentage || 0
        };
        
        // Llenar el formulario con los datos de la transacción
        document.getElementById('amount').value = transaction.amount;
        document.getElementById('description').value = transaction.description;
        document.getElementById('category').value = transaction.category;
        document.getElementById('date').value = transaction.date.split('T')[0];
        document.getElementById('discountPercentage').value = transaction.discountPercentage || 0;
        
        // Cambiar el título del modal
        document.getElementById('modal-title').textContent = 'Editar Registro';
        
        // Abrir el modal
        openModal();
    } catch (error) {
        showMessage('No se pudo conectar con el servidor', 'error');
    }
}

// Create or update transaction
async function createTransaction() {
    const formData = {
        amount: parseFloat(document.getElementById('amount').value),
        description: document.getElementById('description').value,
        category: document.getElementById('category').value,
        date: document.getElementById('date').value,
        discountPercentage: parseFloat(document.getElementById('discountPercentage').value) || 0
    };

    try {
        let response;
        if (editingTransactionId) {
            // Actualizar transacción existente
            response = await fetch(`${API_BASE_URL}/transactions/${editingTransactionId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(formData)
            });
        } else {
            // Crear nueva transacción
            response = await fetch(`${API_BASE_URL}/transactions`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(formData)
            });
        }

        if (response.ok) {
            const transaction = await response.json();
            const message = editingTransactionId 
                ? 'Transacción actualizada correctamente' 
                : 'Transacción creada correctamente';
            showMessage(message, 'success');
            
            // Registrar acción en el historial
            if (editingTransactionId) {
                // Registrar edición
                registerAction('editar', previousTransactionData, transaction);
                previousTransactionData = null;
            } else {
                // Registrar creación
                registerAction('crear', null, transaction);
            }
            
            // Cerrar el modal después de 1.5 segundos
            setTimeout(() => {
                closeModal();
                loadTransactions();
                // Reload current section if needed
                const activeSection = document.querySelector('.app-section.active');
                if (activeSection) {
                    const sectionId = activeSection.id;
                    if (sectionId === 'section-liquidaciones') {
                        loadLiquidaciones();
                    } else if (sectionId === 'section-historial') {
                        loadHistorial();
                    }
                }
            }, 1500);
        } else {
            const error = await response.json();
            const errorMessage = editingTransactionId 
                ? 'Error al actualizar la transacción' 
                : 'Error al crear la transacción';
            showMessage(error.error || errorMessage, 'error');
        }
    } catch (error) {
        showMessage('No se pudo conectar con el servidor', 'error');
    }
}

// Delete transaction
async function deleteTransaction(id) {
    if (!confirm('¿Está seguro de eliminar esta transacción?')) {
        return;
    }

    try {
        // Obtener datos de la transacción antes de eliminarla
        const getResponse = await fetch(`${API_BASE_URL}/transactions/${id}`);
        let transactionData = null;
        if (getResponse.ok) {
            transactionData = await getResponse.json();
        }

        const response = await fetch(`${API_BASE_URL}/transactions/${id}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            // Registrar eliminación en el historial
            if (transactionData) {
                registerAction('eliminar', transactionData, null);
            }
            
            showMessage('Transacción eliminada correctamente', 'success');
            loadTransactions();
            // Reload current section if needed
            const activeSection = document.querySelector('.app-section.active');
            if (activeSection) {
                const sectionId = activeSection.id;
                if (sectionId === 'section-liquidaciones') {
                    loadLiquidaciones();
                } else if (sectionId === 'section-historial') {
                    loadHistorial();
                }
            }
        } else {
            const error = await response.json();
            showMessage(error.error || 'Error al eliminar la transacción', 'error');
        }
    } catch (error) {
        showMessage('No se pudo conectar con el servidor', 'error');
    }
}

// Export report
async function exportReport(format, year = null, month = null) {
    try {
        const reportYear = year || currentYear;
        const reportMonth = month || currentMonth;
        const url = `${API_BASE_URL}/reports/generate/${reportYear}/${reportMonth}/${format}`;
        
        const link = document.createElement('a');
        link.href = url;
        link.download = `reporte-${reportMonth}-${reportYear}.${format}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        showMessage(`Reporte ${format.toUpperCase()} generado correctamente`, 'success');
    } catch (error) {
        showMessage('Error al generar el reporte', 'error');
    }
}

// Load Liquidaciones
async function loadLiquidaciones() {
    try {
        const month = parseInt(document.getElementById('liquidaciones-month').value);
        const year = parseInt(document.getElementById('liquidaciones-year').value);
        
        const response = await fetch(`${API_BASE_URL}/transactions`);
        const transactions = await response.json();
        
        const filtered = transactions.filter(t => {
            const date = new Date(t.date);
            return date.getMonth() + 1 === month && 
                   date.getFullYear() === year;
        });

        displayLiquidaciones(filtered);
    } catch (error) {
        console.error('Error loading liquidaciones:', error);
        showMessage('Error al cargar las liquidaciones', 'error');
    }
}

// Display Liquidaciones
function displayLiquidaciones(transactions) {
    const tbody = document.getElementById('liquidaciones-table-body');
    
    if (transactions.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-state">
                    <p>No hay liquidaciones para este mes</p>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = transactions.map(transaction => {
        const discountPercentage = transaction.discountPercentage || 0;
        const discountAmount = transaction.discountAmount || (parseFloat(transaction.amount) * discountPercentage / 100);
        const finalAmount = transaction.finalAmount || (parseFloat(transaction.amount) - discountAmount);
        const estado = finalAmount > 0 ? 'Pendiente' : 'Liquidado';
        
        return `
        <tr>
            <td>${formatDate(transaction.date)}</td>
            <td>${transaction.description}</td>
            <td>${transaction.category}</td>
            <td><strong>$${parseFloat(transaction.amount).toFixed(2)}</strong></td>
            <td>${discountPercentage > 0 ? `${discountPercentage.toFixed(2)}% ($${discountAmount.toFixed(2)})` : '-'}</td>
            <td><strong>$${finalAmount.toFixed(2)}</strong></td>
            <td><span class="estado-badge ${estado.toLowerCase()}">${estado}</span></td>
        </tr>
    `;
    }).join('');
}

// Load Swap
async function loadSwap() {
    // Por ahora, Swap mostrará un mensaje de que está en desarrollo
    // En el futuro se puede implementar una funcionalidad específica
    const tbody = document.getElementById('swap-table-body');
    tbody.innerHTML = `
        <tr>
            <td colspan="7" class="empty-state">
                <p>No hay swaps registrados</p>
                <p style="font-size: 0.9em; margin-top: 10px; color: #999;">
                    La funcionalidad de Swap estará disponible próximamente
                </p>
            </td>
        </tr>
    `;
}

// Historial de acciones - Funciones de almacenamiento
function getHistorialActions() {
    const historial = localStorage.getItem('historialActions');
    return historial ? JSON.parse(historial) : [];
}

function saveHistorialAction(action) {
    const historial = getHistorialActions();
    historial.unshift(action); // Agregar al inicio
    // Limitar a 1000 registros para no llenar el localStorage
    if (historial.length > 1000) {
        historial.pop();
    }
    localStorage.setItem('historialActions', JSON.stringify(historial));
}

function registerAction(type, oldData, newData, customTimestamp = null) {
    const action = {
        id: Date.now(),
        timestamp: customTimestamp || new Date().toISOString(),
        type: type, // 'crear', 'editar', 'eliminar'
        oldData: oldData,
        newData: newData
    };
    saveHistorialAction(action);
}

// Sincronizar transacciones existentes con el historial
function syncExistingTransactionsToHistorial() {
    const historial = getHistorialActions();
    const syncedIds = new Set();
    
    // Obtener IDs de transacciones ya registradas en el historial (solo acciones de crear)
    historial.forEach(action => {
        if (action.type === 'crear' && action.newData && action.newData.id) {
            syncedIds.add(action.newData.id);
        }
    });
    
    // Verificar si ya se hizo la sincronización inicial
    const syncDone = localStorage.getItem('historialSyncDone');
    
    // Si ya se hizo la sincronización, no hacer nada más
    if (syncDone) {
        return;
    }
    
    // Registrar transacciones que no están en el historial
    let syncedCount = 0;
    allTransactions.forEach(transaction => {
        if (!syncedIds.has(transaction.id)) {
            // Usar la fecha de la transacción como timestamp, o la fecha actual si no tiene
            const transactionDate = transaction.date ? new Date(transaction.date).toISOString() : new Date().toISOString();
            
            registerAction('crear', null, transaction, transactionDate);
            syncedCount++;
        }
    });
    
    // Marcar que la sincronización inicial se ha completado
    if (syncedCount > 0 || allTransactions.length === 0) {
        localStorage.setItem('historialSyncDone', 'true');
    }
}

// Load Historial
function loadHistorial() {
    try {
        const month = parseInt(document.getElementById('historial-month').value);
        const year = parseInt(document.getElementById('historial-year').value);
        const actionType = document.getElementById('historial-action').value;
        
        let actions = getHistorialActions();
        
        // Filter by month if selected
        if (month > 0) {
            actions = actions.filter(a => {
                const date = new Date(a.timestamp);
                return date.getMonth() + 1 === month;
            });
        }
        
        // Filter by year if selected
        if (year > 0) {
            actions = actions.filter(a => {
                const date = new Date(a.timestamp);
                return date.getFullYear() === year;
            });
        }
        
        // Filter by action type if selected
        if (actionType) {
            actions = actions.filter(a => a.type === actionType);
        }

        // Sort by timestamp (newest first)
        actions.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

        displayHistorial(actions);
    } catch (error) {
        console.error('Error loading historial:', error);
        showMessage('Error al cargar el historial', 'error');
    }
}

// Display Historial
function displayHistorial(actions) {
    const tbody = document.getElementById('historial-table-body');
    
    if (actions.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    <p>No hay movimientos que coincidan con los filtros</p>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = actions.map(action => {
        const data = action.newData || action.oldData;
        const isDeleted = action.type === 'eliminar';
        const isEdited = action.type === 'editar';
        
        let actionLabel = '';
        let actionClass = '';
        let details = '';
        
        if (action.type === 'crear') {
            actionLabel = 'Creado';
            actionClass = 'action-crear';
            details = 'Nueva transacción creada';
        } else if (action.type === 'editar') {
            actionLabel = 'Modificado';
            actionClass = 'action-editar';
            // Mostrar cambios
            const changes = [];
            if (action.oldData && action.newData) {
                if (action.oldData.description !== action.newData.description) {
                    changes.push(`Descripción: "${action.oldData.description}" → "${action.newData.description}"`);
                }
                if (action.oldData.amount !== action.newData.amount) {
                    changes.push(`Monto: $${action.oldData.amount} → $${action.newData.amount}`);
                }
                if (action.oldData.category !== action.newData.category) {
                    changes.push(`Categoría: ${action.oldData.category} → ${action.newData.category}`);
                }
            }
            details = changes.length > 0 ? changes.join(', ') : 'Transacción modificada';
        } else if (action.type === 'eliminar') {
            actionLabel = 'Eliminado';
            actionClass = 'action-eliminar';
            details = 'Transacción eliminada';
        }
        
        const discountPercentage = data?.discountPercentage || 0;
        const discountAmount = data?.discountAmount || (parseFloat(data?.amount || 0) * discountPercentage / 100);
        const finalAmount = data?.finalAmount || (parseFloat(data?.amount || 0) - discountAmount);
        
        return `
        <tr class="historial-row ${actionClass}">
            <td>${formatDateTime(action.timestamp)}</td>
            <td><span class="action-badge ${actionClass}">${actionLabel}</span></td>
            <td>${data?.description || '-'}</td>
            <td>${data?.category || '-'}</td>
            <td><strong>${data?.amount ? `$${parseFloat(data.amount).toFixed(2)}` : '-'}</strong></td>
            <td class="historial-details">${details}</td>
        </tr>
    `;
    }).join('');
}

// Modal functions
function openModal() {
    const modal = document.getElementById('modal');
    modal.style.display = 'block';
    if (!editingTransactionId) {
        document.getElementById('modal-title').textContent = 'Nuevo Registro';
        document.getElementById('modal-body').innerHTML = '';
        // Resetear el formulario solo si no estamos editando
        document.getElementById('transaction-form').reset();
        document.getElementById('date').value = new Date().toISOString().split('T')[0];
        document.getElementById('category').value = '';
        document.getElementById('discountPercentage').value = 0;
    }
}

function closeModal() {
    const modal = document.getElementById('modal');
    modal.style.display = 'none';
    document.getElementById('transaction-form').reset();
    document.getElementById('date').value = new Date().toISOString().split('T')[0];
    document.getElementById('category').value = '';
    document.getElementById('discountPercentage').value = 0;
    document.getElementById('modal-body').innerHTML = '';
    editingTransactionId = null; // Resetear el ID de edición
    previousTransactionData = null; // Resetear datos anteriores
}

// Utility functions
function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('es-ES', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    });
}

function formatDateTime(dateString) {
    const date = new Date(dateString);
    return date.toLocaleString('es-ES', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
}

function showMessage(message, type) {
    const modalBody = document.getElementById('modal-body');
    modalBody.innerHTML = `<div class="${type}">${message}</div>`;
    
    setTimeout(() => {
        modalBody.innerHTML = '';
    }, 3000);
}
