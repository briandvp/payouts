// API Configuration
// Detecta automáticamente si está en localhost o en producción
const getApiUrl = () => {
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    return 'http://localhost:3000/api';
  }
  // En producción, usar la URL del backend desplegado
  // Cambia esta URL por la de tu backend en producción
  return 'https://tu-backend-url.vercel.app/api';
};

const API_BASE_URL = getApiUrl();

// State
let currentMonth = new Date().getMonth() + 1;
let currentYear = new Date().getFullYear();
let allTransactions = [];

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
                <td colspan="5" class="empty-state">
                    <p>No hay registros para este mes</p>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = transactions.map(transaction => `
        <tr>
            <td>${formatDate(transaction.date)}</td>
            <td>${transaction.description}</td>
            <td>${transaction.category}</td>
            <td><strong>$${parseFloat(transaction.amount).toFixed(2)}</strong></td>
            <td>
                <button class="btn-action" onclick="deleteTransaction(${transaction.id})">
                    Eliminar
                </button>
            </td>
        </tr>
    `).join('');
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
    
    const monthTotal = monthTransactions.reduce((sum, t) => sum + parseFloat(t.amount), 0);
    document.getElementById('total-mes').textContent = `$${monthTotal.toFixed(2)}`;
}

// Update monthly summary
function updateMonthlySummary(transactions) {
    document.getElementById('registros-mes').textContent = transactions.length;
    const total = transactions.reduce((sum, t) => sum + parseFloat(t.amount), 0);
    document.getElementById('total-mes').textContent = `$${total.toFixed(2)}`;
}

// Create new transaction
async function createTransaction() {
    const formData = {
        amount: parseFloat(document.getElementById('amount').value),
        description: document.getElementById('description').value,
        category: document.getElementById('category').value,
        date: document.getElementById('date').value
    };

    try {
        const response = await fetch(`${API_BASE_URL}/transactions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(formData)
        });

        if (response.ok) {
            showMessage('Transacción creada correctamente', 'success');
            // Cerrar el modal después de 1.5 segundos
            setTimeout(() => {
                closeModal();
                loadTransactions();
            }, 1500);
        } else {
            const error = await response.json();
            showMessage(error.error || 'Error al crear la transacción', 'error');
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
    document.getElementById('modal-title').textContent = 'Nuevo Registro';
    document.getElementById('modal-body').innerHTML = '';
    // Resetear el formulario
    document.getElementById('transaction-form').reset();
    document.getElementById('date').value = new Date().toISOString().split('T')[0];
    document.getElementById('category').value = '';
}

function closeModal() {
    const modal = document.getElementById('modal');
    modal.style.display = 'none';
    document.getElementById('transaction-form').reset();
    document.getElementById('date').value = new Date().toISOString().split('T')[0];
    document.getElementById('category').value = '';
    document.getElementById('modal-body').innerHTML = '';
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
