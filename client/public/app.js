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

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initializeDateFilters();
    setupEventListeners();
    loadTransactions();
    updateSummaryCards();
});

// Initialize date filters with current date
function initializeDateFilters() {
    const today = new Date();
    document.getElementById('filter-month').value = today.getMonth() + 1;
    document.getElementById('filter-year').value = today.getFullYear();
    document.getElementById('date').value = today.toISOString().split('T')[0];
    
    currentMonth = today.getMonth() + 1;
    currentYear = today.getFullYear();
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

    // Form submission
    document.getElementById('transaction-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await createTransaction();
    });

    // Modal close - solo con el botón de cerrar
    document.querySelector('.close').addEventListener('click', closeModal);
    // Removido: ya no se cierra al hacer clic fuera del modal
}

// Load all transactions
async function loadTransactions() {
    try {
        const response = await fetch(`${API_BASE_URL}/transactions`);
        allTransactions = await response.json();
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
            const message = editingTransactionId 
                ? 'Transacción actualizada correctamente' 
                : 'Transacción creada correctamente';
            showMessage(message, 'success');
            // Cerrar el modal después de 1.5 segundos
            setTimeout(() => {
                closeModal();
                loadTransactions();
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
        const response = await fetch(`${API_BASE_URL}/transactions/${id}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            showMessage('Transacción eliminada correctamente', 'success');
            loadTransactions();
        } else {
            const error = await response.json();
            showMessage(error.error || 'Error al eliminar la transacción', 'error');
        }
    } catch (error) {
        showMessage('No se pudo conectar con el servidor', 'error');
    }
}

// Export report
async function exportReport(format) {
    try {
        const url = `${API_BASE_URL}/reports/generate/${currentYear}/${currentMonth}/${format}`;
        
        const link = document.createElement('a');
        link.href = url;
        link.download = `reporte-${currentMonth}-${currentYear}.${format}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        showMessage(`Reporte ${format.toUpperCase()} generado correctamente`, 'success');
    } catch (error) {
        showMessage('Error al generar el reporte', 'error');
    }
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

function showMessage(message, type) {
    const modalBody = document.getElementById('modal-body');
    modalBody.innerHTML = `<div class="${type}">${message}</div>`;
    
    setTimeout(() => {
        modalBody.innerHTML = '';
    }, 3000);
}
