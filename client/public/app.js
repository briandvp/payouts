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

// Helper para headers de autenticación
const getAuthHeaders = () => {
    const headers = {
        'Content-Type': 'application/json'
    };
    const userEmail = localStorage.getItem('userEmail');
    if (userEmail) {
        headers['X-User-Id'] = userEmail;
    }
    return headers;
};

// State
let currentMonth = new Date().getMonth() + 1;
let currentYear = new Date().getFullYear();
let allTransactions = [];
let editingTransactionId = null;
let previousTransactionData = null; // Para guardar datos antes de editar
let editingSwapId = null; // Para editar swaps
let previousSwapData = null; // Para guardar datos de swap antes de editar

// Default categories (no se pueden eliminar)
const DEFAULT_CATEGORIES = ['Alimentos', 'Transporte', 'Servicios', 'Materiales', 'Salud', 'Construcción'];

// Pagination state
const paginationState = {
    inicio: { currentPage: 1, itemsPerPage: 10, searchTerm: '' },
    liquidaciones: { currentPage: 1, itemsPerPage: 10, searchTerm: '' },
    swap: { currentPage: 1, itemsPerPage: 10, searchTerm: '' },
    historial: { currentPage: 1, itemsPerPage: 10, searchTerm: '' }
};

// Verificar autenticación antes de inicializar
function checkAuthentication() {
    const isAuthenticated = localStorage.getItem('isAuthenticated') === 'true';
    const authExpiry = localStorage.getItem('authExpiry');

    if (!isAuthenticated) {
        // No está autenticado, redirigir al login
        window.location.href = '/lg';
        return false;
    }

    if (authExpiry) {
        const now = new Date().getTime();
        if (now >= parseInt(authExpiry)) {
            // La sesión expiró
            handleLogout();
            return false;
        }
    }

    return true;
}

// Manejar logout
function handleLogout() {
    // Guardar el email actualizado antes de limpiar
    const currentEmail = localStorage.getItem('userEmail');
    if (currentEmail) {
        localStorage.setItem('userEmailUpdated', currentEmail);
    }

    // Limpiar datos de autenticación
    localStorage.removeItem('isAuthenticated');
    localStorage.removeItem('authExpiry');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('authToken');

    // Redirigir al login
    window.location.href = '/lg';
}

// Cargar información del usuario (expuesta globalmente)
window.loadUserInfo = function loadUserInfo() {
    const userEmail = localStorage.getItem('userEmail');

    if (userEmail) {
        // Mapeo de emails a datos de usuario (debe coincidir con config.js)
        const userDataMap = {
            'brian7u7ramdon@gmail.com': {
                name: 'Brian Gamarra',
                email: 'brian7u7ramdon@gmail.com'
            },
            'admin@payouts.com': {
                name: 'Administrador',
                email: 'admin@payouts.com'
            },
            'test@test.com': {
                name: 'Usuario Test',
                email: 'test@test.com'
            }
        };

        // Obtener datos del usuario o usar valores por defecto
        const defaultUserInfo = userDataMap[userEmail.toLowerCase()] || {
            name: userEmail.split('@')[0].charAt(0).toUpperCase() + userEmail.split('@')[0].slice(1),
            email: userEmail
        };

        // Verificar si hay datos editados guardados en localStorage
        const savedName = localStorage.getItem('userName');
        const savedEmail = localStorage.getItem('userEmail');

        const userInfo = {
            name: savedName || defaultUserInfo.name,
            email: savedEmail || defaultUserInfo.email
        };

        // Actualizar nombre en la navbar
        const navbarUserName = document.getElementById('navbar-user-name');
        if (navbarUserName) {
            navbarUserName.textContent = userInfo.name;
        }

        // Actualizar información en el dropdown
        const dropdownUserName = document.getElementById('dropdown-user-name');
        const dropdownUserEmail = document.getElementById('dropdown-user-email');

        if (dropdownUserName) {
            dropdownUserName.textContent = userInfo.name;
        }

        if (dropdownUserEmail) {
            dropdownUserEmail.textContent = userInfo.email;
        }
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    // No ejecutar si estamos en la página de login
    if (window.location.pathname === '/lg' || window.location.pathname.startsWith('/login/')) {
        return;
    }

    // Verificar autenticación primero
    if (!checkAuthentication()) {
        return; // No continuar si no está autenticado
    }

    loadUserInfo();
    initializeDateFilters();
    setupEventListeners();
    setupNavigation();
    loadTransactions();
    updateSummaryCards();
    initializeCategories(); // Initialize category management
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

    // Swap button
    const newSwapBtn = document.getElementById('new-swap-btn');
    if (newSwapBtn) {
        newSwapBtn.addEventListener('click', () => {
            openSwapModal();
        });
    }

    // Swap form submission
    const swapForm = document.getElementById('swap-form');
    if (swapForm) {
        swapForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await saveSwap();
        });

        // Calcular en tiempo real
        const swapAmount = document.getElementById('swap-amount');
        const swapResult = document.getElementById('swap-result');
        const swapFrom = document.getElementById('swap-from');
        const swapTo = document.getElementById('swap-to');

        const updateSwapCalculations = () => {
            const amount = parseFloat(swapAmount.value) || 0;
            let result = parseFloat(swapResult.value) || 0;

            // Si el usuario ingresa cantidad, calcular resultado basado en una tasa estimada
            // Por ahora, usaremos una tasa simple (1:1 para mismo tipo, o una tasa fija)
            // En producción, esto vendría de una API de tasas de cambio
            if (amount > 0 && result === 0) {
                // Tasa estimada simple (puedes mejorarlo con una API real)
                const estimatedRate = getEstimatedRate(swapFrom.value, swapTo.value);
                result = amount * estimatedRate;
                if (swapResult) {
                    swapResult.value = result.toFixed(2);
                }
            }

            // Calcular tasa real
            let rate = 0;
            if (amount > 0 && result > 0) {
                rate = result / amount;
            }

            // Actualizar displays
            const rateDisplay = document.getElementById('swap-rate-display');
            const valueDisplay = document.getElementById('swap-value-display');
            const totalDisplay = document.getElementById('swap-total-display');
            const submitBtn = document.getElementById('btn-swap-submit');

            if (rateDisplay) {
                rateDisplay.textContent = rate > 0 ? `1 ${swapFrom.value} = ${rate.toFixed(6)} ${swapTo.value}` : '-';
            }

            if (valueDisplay) {
                valueDisplay.textContent = amount > 0 ? `${amount} ${swapFrom.value}` : '-';
            }

            if (totalDisplay) {
                totalDisplay.textContent = result > 0 ? `${result.toFixed(2)} ${swapTo.value}` : `0.00 ${swapTo.value}`;
            }

            // Habilitar botón si hay datos válidos
            if (submitBtn) {
                const isValid = amount > 0 && result > 0 && swapFrom.value && swapTo.value && swapFrom.value !== swapTo.value;
                submitBtn.disabled = !isValid;
            }
        };

        // Función para obtener tasa estimada (puedes conectarla a una API real)
        function getEstimatedRate(from, to) {
            // Tasas de ejemplo - en producción esto vendría de una API
            const rates = {
                'USD-ARS': 1000,
                'ARS-USD': 0.001,
                'USD-BTC': 0.000025,
                'BTC-USD': 40000,
                'USD-MXN': 20,
                'MXN-USD': 0.05,
                'USD-EUR': 0.92,
                'EUR-USD': 1.09
            };

            const key = `${from}-${to}`;
            return rates[key] || 1; // Default 1:1 si no hay tasa definida
        }

        // Hacer getEstimatedRate disponible globalmente
        window.getEstimatedRate = getEstimatedRate;

        if (swapAmount) {
            swapAmount.addEventListener('input', updateSwapCalculations);
        }

        if (swapResult) {
            swapResult.addEventListener('input', updateSwapCalculations);
        }

        if (swapFrom) {
            swapFrom.addEventListener('change', () => {
                updateSwapCalculations();
                // Limpiar resultado cuando cambia la moneda origen
                if (swapResult) swapResult.value = '';
            });
        }

        if (swapTo) {
            swapTo.addEventListener('change', () => {
                updateSwapCalculations();
                // Recalcular resultado cuando cambia la moneda destino
                if (swapAmount && swapAmount.value) {
                    updateSwapCalculations();
                }
            });
        }

        // Botón MAX
        const btnMax = document.getElementById('btn-max-amount');
        if (btnMax && swapAmount) {
            btnMax.addEventListener('click', () => {
                const balance = parseFloat(document.getElementById('swap-from-balance').textContent) || 0;
                swapAmount.value = balance;
                updateSwapCalculations();
            });
        }
    }

    // Swap modal close
    const swapModalClose = document.querySelector('#swap-modal .close');
    if (swapModalClose) {
        swapModalClose.addEventListener('click', closeSwapModal);
    }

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

    // Search inputs - Event listeners
    const searchInicio = document.getElementById('search-inicio');
    const searchLiquidaciones = document.getElementById('search-liquidaciones');
    const searchSwap = document.getElementById('search-swap');
    const searchHistorial = document.getElementById('search-historial');

    if (searchInicio) {
        searchInicio.addEventListener('input', (e) => {
            paginationState.inicio.searchTerm = e.target.value.toLowerCase();
            paginationState.inicio.currentPage = 1;
            filterTransactions();
        });
    }

    if (searchLiquidaciones) {
        searchLiquidaciones.addEventListener('input', (e) => {
            paginationState.liquidaciones.searchTerm = e.target.value.toLowerCase();
            paginationState.liquidaciones.currentPage = 1;
            loadLiquidaciones();
        });
    }

    if (searchSwap) {
        searchSwap.addEventListener('input', (e) => {
            paginationState.swap.searchTerm = e.target.value.toLowerCase();
            paginationState.swap.currentPage = 1;
            loadSwap();
        });
    }

    if (searchHistorial) {
        searchHistorial.addEventListener('input', (e) => {
            paginationState.historial.searchTerm = e.target.value.toLowerCase();
            paginationState.historial.currentPage = 1;
            loadHistorial();
        });
    }

    // Statistics filters and exports
    const statsYear = document.getElementById('stats-year');
    if (statsYear) {
        const currentYear = new Date().getFullYear();
        const currentYearOption = statsYear.querySelector(`option[value="${currentYear}"]`);
        if (currentYearOption) {
            currentYearOption.selected = true;
        }

        statsYear.addEventListener('change', () => {
            loadStatistics();
        });
    }

    const exportStatsExcel = document.getElementById('export-stats-excel');
    const exportStatsPdf = document.getElementById('export-stats-pdf');
    if (exportStatsExcel) {
        exportStatsExcel.addEventListener('click', exportStatisticsExcel);
    }
    if (exportStatsPdf) {
        exportStatsPdf.addEventListener('click', exportStatisticsPDF);
    }

    // Form submission
    document.getElementById('transaction-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await createTransaction();
    });

    // Category change - mostrar/ocultar campos de construcción y manejar crear categoría
    const categorySelect = document.getElementById('category');
    if (categorySelect) {
        categorySelect.addEventListener('change', (e) => {
            const selectedValue = e.target.value;

            // Si se selecciona "Crear categoría", abrir el modal
            if (selectedValue === '__CREATE_CATEGORY__') {
                e.target.value = ''; // Resetear el select
                openCreateCategoryModal();
            } else {
                toggleConstructionFields(selectedValue === 'Construcción');
            }
        });
    }

    // Calcular total de construcción en tiempo real
    const quantityInput = document.getElementById('quantity');
    const unitPriceInput = document.getElementById('unitPrice');
    const amountInput = document.getElementById('amount');

    if (quantityInput && unitPriceInput && amountInput) {
        const calculateConstructionTotal = () => {
            const category = document.getElementById('category').value;
            if (category === 'Construcción') {
                const quantity = parseFloat(quantityInput.value) || 0;
                const unitPrice = parseFloat(unitPriceInput.value) || 0;
                const total = quantity * unitPrice;

                const totalDisplay = document.getElementById('construction-total');
                if (totalDisplay) {
                    totalDisplay.textContent = `$${total.toFixed(2)}`;
                }

                // Actualizar el campo de monto automáticamente
                amountInput.value = total.toFixed(2);
            }
        };

        quantityInput.addEventListener('input', calculateConstructionTotal);
        unitPriceInput.addEventListener('input', calculateConstructionTotal);
    }

    // Modal close - solo con el botón de cerrar
    document.querySelector('.close').addEventListener('click', closeModal);
    // Removido: ya no se cierra al hacer clic fuera del modal
}

// Toggle construction fields
function toggleConstructionFields(show) {
    const constructionFields = document.getElementById('construction-fields');
    const amountInput = document.getElementById('amount');
    const amountHelp = document.getElementById('amount-help');

    if (constructionFields) {
        constructionFields.style.display = show ? 'block' : 'none';
    }

    if (amountInput) {
        if (show) {
            amountInput.readOnly = true;
            amountInput.style.background = '#f5f5f5';
            amountInput.style.cursor = 'not-allowed';
        } else {
            amountInput.readOnly = false;
            amountInput.style.background = 'white';
            amountInput.style.cursor = 'text';
        }
    }

    if (amountHelp) {
        amountHelp.style.display = show ? 'block' : 'none';
    }
}

// Setup navigation
function setupNavigation() {
    // Navbar links
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const section = link.getAttribute('data-section');
            switchSection(section);
        });
    });

    // Logo click - go to inicio
    const logo = document.querySelector('.logo-text');
    if (logo) {
        logo.addEventListener('click', () => {
            switchSection('inicio');
        });
    }

    // Config link - ahora es un enlace directo a configuracion.html, no necesita evento

    // Logout functionality
    const logoutLinks = document.querySelectorAll('.user-dropdown-item.logout');
    logoutLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            handleLogout();
        });
    });

    // User menu toggle
    const userMenu = document.querySelector('.user-menu');
    if (userMenu) {
        userMenu.addEventListener('click', (e) => {
            e.stopPropagation();
            const dropdown = userMenu.querySelector('.user-dropdown');
            if (dropdown) {
                const isVisible = dropdown.style.display === 'block';
                // Close all dropdowns first
                document.querySelectorAll('.user-dropdown').forEach(d => {
                    d.style.display = 'none';
                });
                // Toggle current dropdown
                if (!isVisible) {
                    dropdown.style.display = 'block';
                }
            }
        });
    }

    // Close dropdown when clicking outside
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.user-menu')) {
            document.querySelectorAll('.user-dropdown').forEach(dropdown => {
                dropdown.style.display = 'none';
            });
        }
    });

    // Prevent dropdown from closing when clicking inside
    document.querySelectorAll('.user-dropdown').forEach(dropdown => {
        dropdown.addEventListener('click', (e) => {
            e.stopPropagation();
        });
    });
}

// Switch between sections
function switchSection(sectionName) {
    // Hide all sections
    document.querySelectorAll('.app-section').forEach(section => {
        section.classList.remove('active');
    });

    // Show selected section
    const targetSection = document.getElementById(`section-${sectionName}`);
    if (targetSection) {
        targetSection.classList.add('active');
    }

    // Remove active class from all nav buttons and links
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });

    // Add active class to clicked button/link
    const activeBtn = document.querySelector(`[data-section="${sectionName}"]`);
    if (activeBtn) {
        activeBtn.classList.add('active');
    }

    // Also update navbar links
    document.querySelectorAll('.nav-link').forEach(link => {
        if (link.getAttribute('data-section') === sectionName) {
            link.classList.add('active');
        } else {
            link.classList.remove('active');
        }
    });

    // Load section-specific data
    switch (sectionName) {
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

// Pagination functions
function paginateData(data, section) {
    const state = paginationState[section];
    const itemsPerPage = state.itemsPerPage;
    const currentPage = state.currentPage;
    const totalPages = Math.ceil(data.length / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const paginatedData = data.slice(startIndex, endIndex);

    return {
        data: paginatedData,
        currentPage: currentPage,
        totalPages: totalPages,
        totalItems: data.length
    };
}

function renderPagination(section, totalPages, currentPage) {
    const container = document.getElementById(`pagination-${section}`);
    if (!container) return;

    if (totalPages <= 1) {
        container.innerHTML = '';
        return;
    }

    let html = '';

    // Previous button
    html += `<button class="pagination-btn" onclick="changePage('${section}', ${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''}>
        ← Anterior
    </button>`;

    // Page numbers
    const maxVisible = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let endPage = Math.min(totalPages, startPage + maxVisible - 1);

    if (endPage - startPage < maxVisible - 1) {
        startPage = Math.max(1, endPage - maxVisible + 1);
    }

    if (startPage > 1) {
        html += `<button class="pagination-btn" onclick="changePage('${section}', 1)">1</button>`;
        if (startPage > 2) {
            html += `<span class="pagination-info">...</span>`;
        }
    }

    for (let i = startPage; i <= endPage; i++) {
        html += `<button class="pagination-btn ${i === currentPage ? 'active' : ''}" onclick="changePage('${section}', ${i})">
            ${i}
        </button>`;
    }

    if (endPage < totalPages) {
        if (endPage < totalPages - 1) {
            html += `<span class="pagination-info">...</span>`;
        }
        html += `<button class="pagination-btn" onclick="changePage('${section}', ${totalPages})">${totalPages}</button>`;
    }

    // Next button
    html += `<button class="pagination-btn" onclick="changePage('${section}', ${currentPage + 1})" ${currentPage === totalPages ? 'disabled' : ''}>
        Siguiente →
    </button>`;

    // Info
    const state = paginationState[section];
    const startItem = (currentPage - 1) * state.itemsPerPage + 1;
    const endItem = Math.min(currentPage * state.itemsPerPage, state.totalItems || 0);
    html += `<span class="pagination-info">Mostrando ${startItem}-${endItem} de ${state.totalItems || 0}</span>`;

    container.innerHTML = html;
}

function changePage(section, page) {
    const state = paginationState[section];
    const totalPages = Math.ceil((state.totalItems || 0) / state.itemsPerPage);

    if (page < 1 || page > totalPages) return;

    state.currentPage = page;

    // Reload section data
    switch (section) {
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

// Make functions global for onclick handlers
window.editSwap = editSwap;
window.deleteSwap = deleteSwap;
window.reverseSwap = reverseSwap;
window.changePage = changePage;
window.closeConfigModal = closeConfigModal;
window.saveConfig = saveConfig;

// Load all transactions
async function loadTransactions() {
    try {
        const response = await fetch(`${API_BASE_URL}/transactions`, {
            headers: getAuthHeaders()
        });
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
    let filtered = allTransactions.filter(t => {
        const date = new Date(t.date);
        return date.getMonth() + 1 === currentMonth &&
            date.getFullYear() === currentYear;
    });

    // Apply search filter
    const searchTerm = paginationState.inicio.searchTerm;
    if (searchTerm) {
        filtered = filtered.filter(t => {
            const description = (t.description || '').toLowerCase();
            const category = (t.category || '').toLowerCase();
            return description.includes(searchTerm) || category.includes(searchTerm);
        });
    }

    // Store total items for pagination
    paginationState.inicio.totalItems = filtered.length;

    // Apply pagination
    const paginated = paginateData(filtered, 'inicio');
    displayTransactions(paginated.data);
    renderPagination('inicio', paginated.totalPages, paginated.currentPage);
    updateMonthlySummary(filtered); // Use all filtered for summary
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

        // Información adicional para construcción
        let constructionInfo = '';
        if (transaction.category === 'Construcción' && transaction.quantity && transaction.unitPrice) {
            constructionInfo = `<br><small style="color: #666;">${transaction.quantity} × $${parseFloat(transaction.unitPrice).toFixed(2)}</small>`;
        }

        return `
        <tr>
            <td>${formatDate(transaction.date)}</td>
            <td>${transaction.description}${constructionInfo}</td>
            <td>${transaction.category}</td>
            <td><strong>$${parseFloat(transaction.amount).toFixed(2)}</strong></td>
            <td>${discountPercentage > 0 ? `${discountPercentage.toFixed(2)}% ($${discountAmount.toFixed(2)})` : '-'}</td>
            <td><strong>$${finalAmount.toFixed(2)}</strong></td>
            <td>
                <div class="actions-container">
                    <button class="btn-action-icon btn-details" onclick="viewTransactionDetails(${transaction.id})" title="Ver detalles">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                            <circle cx="12" cy="12" r="3"></circle>
                        </svg>
                    </button>
                    <button class="btn-action-icon btn-edit" onclick="editTransaction(${transaction.id})" title="Editar">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                        </svg>
                    </button>
                    <button class="btn-action-icon btn-delete" onclick="deleteTransaction(${transaction.id})" title="Eliminar">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                        </svg>
                    </button>
                </div>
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
        // Descuento a nivel de transacción
        let discountAmount = t.discountAmount || (parseFloat(t.amount) * (t.discountPercentage || 0) / 100);

        // Descuentos de productos individuales (en details)
        if (t.details && t.details.products && Array.isArray(t.details.products)) {
            const productDiscounts = t.details.products.reduce((productSum, p) => {
                const discount = p.discount || 0;
                const quantity = p.quantity || 1;
                return productSum + (discount * quantity);
            }, 0);
            discountAmount += productDiscounts;
        }

        // También verificar si hay totalDiscount en details
        if (t.details && t.details.totalDiscount) {
            discountAmount += t.details.totalDiscount;
        }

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
        // Descuento a nivel de transacción
        let discountAmount = t.discountAmount || (parseFloat(t.amount) * (t.discountPercentage || 0) / 100);

        // Descuentos de productos individuales (en details)
        if (t.details && t.details.products && Array.isArray(t.details.products)) {
            const productDiscounts = t.details.products.reduce((productSum, p) => {
                const discount = p.discount || 0;
                const quantity = p.quantity || 1;
                return productSum + (discount * quantity);
            }, 0);
            discountAmount += productDiscounts;
        }

        // También verificar si hay totalDiscount en details
        if (t.details && t.details.totalDiscount) {
            discountAmount += t.details.totalDiscount;
        }

        return sum + discountAmount;
    }, 0);
    document.getElementById('total-rentabilidad').textContent = `$${totalProfit.toFixed(2)}`;
}

// Edit transaction
async function editTransaction(id) {
    try {
        const response = await fetch(`${API_BASE_URL}/transactions/${id}`, {
            headers: getAuthHeaders()
        });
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
            discountPercentage: transaction.discountPercentage || 0,
            quantity: transaction.quantity,
            unitPrice: transaction.unitPrice
        };

        // Llenar el formulario con los datos de la transacción
        document.getElementById('amount').value = transaction.amount;
        document.getElementById('description').value = transaction.description;
        document.getElementById('category').value = transaction.category;
        document.getElementById('date').value = transaction.date.split('T')[0];
        document.getElementById('discountPercentage').value = transaction.discountPercentage || 0;

        // Mostrar/ocultar campos de construcción
        toggleConstructionFields(transaction.category === 'Construcción');

        // Llenar campos de construcción si aplica
        if (transaction.category === 'Construcción') {
            document.getElementById('quantity').value = transaction.quantity || '';
            document.getElementById('unitPrice').value = transaction.unitPrice || '';
            // Recalcular total
            const quantity = parseFloat(transaction.quantity) || 0;
            const unitPrice = parseFloat(transaction.unitPrice) || 0;
            const total = quantity * unitPrice;
            document.getElementById('construction-total').textContent = `$${total.toFixed(2)}`;
        }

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

    // Add parsed details if available (from paste summary)
    if (window.parsedSummaryDetails) {
        formData.details = window.parsedSummaryDetails;
        // Clear after use
        window.parsedSummaryDetails = null;
    }

    try {
        let response;
        if (editingTransactionId) {
            // Actualizar transacción existente
            response = await fetch(`${API_BASE_URL}/transactions/${editingTransactionId}`, {
                method: 'PUT',
                headers: getAuthHeaders(),
                body: JSON.stringify(formData)
            });
        } else {
            // Crear nueva transacción
            response = await fetch(`${API_BASE_URL}/transactions`, {
                method: 'POST',
                headers: getAuthHeaders(),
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
        const getResponse = await fetch(`${API_BASE_URL}/transactions/${id}`, {
            headers: getAuthHeaders()
        });
        let transactionData = null;
        if (getResponse.ok) {
            transactionData = await getResponse.json();
        }

        const response = await fetch(`${API_BASE_URL}/transactions/${id}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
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

        const response = await fetch(url, {
            headers: getAuthHeaders()
        });

        if (!response.ok) throw new Error('Error generando reporte');

        const blob = await response.blob();
        const downloadUrl = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.download = `reporte-${reportMonth}-${reportYear}.${format}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(downloadUrl);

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

        const response = await fetch(`${API_BASE_URL}/transactions`, {
            headers: getAuthHeaders()
        });
        const transactions = await response.json();

        let filtered = transactions.filter(t => {
            const date = new Date(t.date);
            return date.getMonth() + 1 === month &&
                date.getFullYear() === year;
        });

        // Apply search filter
        const searchTerm = paginationState.liquidaciones.searchTerm;
        if (searchTerm) {
            filtered = filtered.filter(t => {
                const description = (t.description || '').toLowerCase();
                const category = (t.category || '').toLowerCase();
                return description.includes(searchTerm) || category.includes(searchTerm);
            });
        }

        // Store total items for pagination
        paginationState.liquidaciones.totalItems = filtered.length;

        // Apply pagination
        const paginated = paginateData(filtered, 'liquidaciones');
        displayLiquidaciones(paginated.data);
        renderPagination('liquidaciones', paginated.totalPages, paginated.currentPage);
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

// Swap functions - API Storage
let allSwapsData = [];

async function getSwapsFromAPI() {
    try {
        const response = await fetch(`${API_BASE_URL}/swaps`, {
            headers: getAuthHeaders()
        });
        if (response.ok) {
            allSwapsData = await response.json();
            return allSwapsData;
        }
        return [];
    } catch (error) {
        console.error('Error fetching swaps:', error);
        return [];
    }
}

function getSwaps() {
    return allSwapsData;
}

function saveSwaps(swaps) {
    allSwapsData = swaps;
}

async function saveSwapToAPI(swapData) {
    try {
        const response = await fetch(`${API_BASE_URL}/swaps`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(swapData)
        });
        if (response.ok) {
            return await response.json();
        }
        throw new Error('Error al guardar swap');
    } catch (error) {
        console.error('Error saving swap:', error);
        throw error;
    }
}

async function updateSwapInAPI(id, swapData) {
    try {
        const response = await fetch(`${API_BASE_URL}/swaps/${id}`, {
            method: 'PUT',
            headers: getAuthHeaders(),
            body: JSON.stringify(swapData)
        });
        if (response.ok) {
            return await response.json();
        }
        throw new Error('Error al actualizar swap');
    } catch (error) {
        console.error('Error updating swap:', error);
        throw error;
    }
}

async function deleteSwapFromAPI(id) {
    try {
        const response = await fetch(`${API_BASE_URL}/swaps/${id}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        return response.ok;
    } catch (error) {
        console.error('Error deleting swap:', error);
        return false;
    }
}

// Load Swap (now async)
async function loadSwap() {
    let swaps = await getSwapsFromAPI();

    // Apply search filter
    const searchTerm = paginationState.swap.searchTerm;
    if (searchTerm) {
        swaps = swaps.filter(s => {
            const from = (s.from || '').toLowerCase();
            const to = (s.to || '').toLowerCase();
            const amount = (s.amount || '').toString();
            return from.includes(searchTerm) || to.includes(searchTerm) || amount.includes(searchTerm);
        });
    }

    // Store total items for pagination
    paginationState.swap.totalItems = swaps.length;

    // Apply pagination
    const paginated = paginateData(swaps, 'swap');
    displaySwaps(paginated.data);
    renderPagination('swap', paginated.totalPages, paginated.currentPage);
}

// Display Swaps
function displaySwaps(swaps) {
    const tbody = document.getElementById('swap-table-body');

    if (swaps.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-state">
                    <p>No hay swaps registrados</p>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = swaps.map(swap => {
        const result = parseFloat(swap.amount) * parseFloat(swap.rate);
        return `
        <tr>
            <td>${formatDate(swap.date)}</td>
            <td><strong>${swap.from}</strong></td>
            <td><strong>${swap.to}</strong></td>
            <td>${parseFloat(swap.amount).toFixed(2)}</td>
            <td>${parseFloat(swap.rate).toFixed(6)}</td>
            <td><strong>$${result.toFixed(2)}</strong></td>
            <td>
                <div class="actions-container">
                    <button class="btn-action-icon btn-edit" onclick="editSwap(${swap.id})" title="Editar">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                        </svg>
                    </button>
                    <button class="btn-action-icon btn-delete" onclick="deleteSwap(${swap.id})" title="Eliminar">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                        </svg>
                    </button>
                </div>
            </td>
        </tr>
    `;
    }).join('');
}

// Swap Modal functions
function openSwapModal() {
    const modal = document.getElementById('swap-modal');
    modal.style.display = 'block';

    if (!editingSwapId) {
        document.getElementById('swap-modal-title').textContent = 'Comprar / Vender';
        document.getElementById('swap-form').reset();
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('swap-date').value = today;
        document.getElementById('swap-amount').value = '';
        document.getElementById('swap-result').value = '';
        document.getElementById('swap-rate-display').textContent = '-';
        document.getElementById('swap-value-display').textContent = '-';
        document.getElementById('swap-total-display').textContent = '$0.00';
        document.getElementById('btn-swap-submit').disabled = true;
    }
}

function closeSwapModal() {
    const modal = document.getElementById('swap-modal');
    modal.style.display = 'none';
    document.getElementById('swap-form').reset();
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('swap-date').value = today;
    document.getElementById('swap-amount').value = '';
    document.getElementById('swap-result').value = '';
    document.getElementById('swap-rate-display').textContent = '-';
    document.getElementById('swap-value-display').textContent = '-';
    document.getElementById('swap-total-display').textContent = '$0.00';
    document.getElementById('btn-swap-submit').disabled = true;
    editingSwapId = null;
    previousSwapData = null;
}

// Reverse swap (intercambiar De y A)
function reverseSwap() {
    const fromSelect = document.getElementById('swap-from');
    const toSelect = document.getElementById('swap-to');
    const amountInput = document.getElementById('swap-amount');
    const resultInput = document.getElementById('swap-result');

    // Intercambiar valores
    const tempFrom = fromSelect.value;
    fromSelect.value = toSelect.value;
    toSelect.value = tempFrom;

    // Intercambiar cantidades
    const tempAmount = amountInput.value;
    amountInput.value = resultInput.value;
    resultInput.value = tempAmount;

    // Recalcular
    const event = new Event('input');
    amountInput.dispatchEvent(event);
}

// Save Swap
async function saveSwap() {
    const amount = parseFloat(document.getElementById('swap-amount').value);
    const result = parseFloat(document.getElementById('swap-result').value);
    const rate = amount > 0 && result > 0 ? result / amount : 0;

    const formData = {
        date: document.getElementById('swap-date').value,
        from: document.getElementById('swap-from').value,
        to: document.getElementById('swap-to').value,
        amount: amount,
        rate: rate
    };

    try {
        if (editingSwapId) {
            // Actualizar swap existente via API
            await updateSwapInAPI(editingSwapId, formData);

            // Registrar en historial
            registerAction('editar', previousSwapData, { ...formData, type: 'swap' });

            showSwapMessage('Swap actualizado correctamente', 'success');
        } else {
            // Crear nuevo swap via API
            const newSwap = await saveSwapToAPI(formData);

            // Registrar en historial
            registerAction('crear', null, { ...newSwap, type: 'swap' });

            showSwapMessage('Swap creado correctamente', 'success');
        }

        setTimeout(() => {
            closeSwapModal();
            loadSwap();
        }, 1500);
    } catch (error) {
        showSwapMessage('Error al guardar el swap', 'error');
    }
}

// Edit Swap
function editSwap(id) {
    const swaps = getSwaps();
    const swap = swaps.find(s => s.id === id);

    if (!swap) {
        showSwapMessage('Swap no encontrado', 'error');
        return;
    }

    editingSwapId = id;
    previousSwapData = { ...swap };

    // Llenar el formulario
    document.getElementById('swap-date').value = swap.date;
    document.getElementById('swap-from').value = swap.from;
    document.getElementById('swap-to').value = swap.to;
    document.getElementById('swap-amount').value = swap.amount;

    // Calcular resultado
    const result = parseFloat(swap.amount) * parseFloat(swap.rate);
    document.getElementById('swap-result').value = result.toFixed(2);

    // Cambiar título
    document.getElementById('swap-modal-title').textContent = 'Editar Swap';

    // Actualizar cálculos
    const event = new Event('input');
    document.getElementById('swap-amount').dispatchEvent(event);

    // Abrir modal
    openSwapModal();
}

// Delete Swap
async function deleteSwap(id) {
    if (!confirm('¿Está seguro de eliminar este swap?')) {
        return;
    }

    const swaps = getSwaps();
    const swap = swaps.find(s => s.id === id);

    try {
        const deleted = await deleteSwapFromAPI(id);
        if (deleted) {
            // Registrar eliminación en historial
            if (swap) {
                registerAction('eliminar', { ...swap, type: 'swap' }, null);
            }
            showSwapMessage('Swap eliminado correctamente', 'success');
            loadSwap();
        } else {
            showSwapMessage('Error al eliminar el swap', 'error');
        }
    } catch (error) {
        showSwapMessage('Error al eliminar el swap', 'error');
    }
}

// Show Swap Message
function showSwapMessage(message, type) {
    const modalBody = document.getElementById('swap-modal-body');
    modalBody.innerHTML = `<div class="${type}">${message}</div>`;

    setTimeout(() => {
        modalBody.innerHTML = '';
    }, 3000);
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

        // Apply search filter
        const searchTerm = paginationState.historial.searchTerm;
        if (searchTerm) {
            actions = actions.filter(a => {
                const description = ((a.newData || a.oldData)?.description || '').toLowerCase();
                const category = ((a.newData || a.oldData)?.category || '').toLowerCase();
                const actionType = (a.type || '').toLowerCase();
                const details = (a.newData || a.oldData || {}).type === 'swap'
                    ? `${(a.newData || a.oldData)?.from || ''} ${(a.newData || a.oldData)?.to || ''}`.toLowerCase()
                    : '';
                return description.includes(searchTerm) ||
                    category.includes(searchTerm) ||
                    actionType.includes(searchTerm) ||
                    details.includes(searchTerm);
            });
        }

        // Store total items for pagination
        paginationState.historial.totalItems = actions.length;

        // Apply pagination
        const paginated = paginateData(actions, 'historial');
        displayHistorial(paginated.data);
        renderPagination('historial', paginated.totalPages, paginated.currentPage);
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
        const isSwap = data?.type === 'swap';

        let actionLabel = '';
        let actionClass = '';
        let details = '';

        if (action.type === 'crear') {
            actionLabel = 'Creado';
            actionClass = 'action-crear';
            if (isSwap) {
                details = `Swap: ${data.from} → ${data.to}`;
            } else {
                details = 'Nueva transacción creada';
            }
        } else if (action.type === 'editar') {
            actionLabel = 'Modificado';
            actionClass = 'action-editar';
            // Mostrar cambios
            const changes = [];
            if (action.oldData && action.newData) {
                if (isSwap) {
                    if (action.oldData.from !== action.newData.from || action.oldData.to !== action.newData.to) {
                        changes.push(`Swap: ${action.oldData.from}→${action.oldData.to} → ${action.newData.from}→${action.newData.to}`);
                    }
                    if (action.oldData.amount !== action.newData.amount) {
                        changes.push(`Cantidad: ${action.oldData.amount} → ${action.newData.amount}`);
                    }
                    if (action.oldData.rate !== action.newData.rate) {
                        changes.push(`Tasa: ${action.oldData.rate} → ${action.newData.rate}`);
                    }
                } else {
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
            }
            details = changes.length > 0 ? changes.join(', ') : (isSwap ? 'Swap modificado' : 'Transacción modificada');
        } else if (action.type === 'eliminar') {
            actionLabel = 'Eliminado';
            actionClass = 'action-eliminar';
            if (isSwap) {
                details = `Swap eliminado: ${data.from} → ${data.to}`;
            } else {
                details = 'Transacción eliminada';
            }
        }

        // Mostrar información según el tipo
        let description = '-';
        let category = '-';
        let amount = '-';

        if (isSwap) {
            description = `Swap ${data?.from || '-'} → ${data?.to || '-'}`;
            category = 'Swap';
            const swapResult = (data?.amount || 0) * (data?.rate || 0);
            amount = `$${swapResult.toFixed(2)}`;
        } else {
            description = data?.description || '-';
            category = data?.category || '-';
            const discountPercentage = data?.discountPercentage || 0;
            const discountAmount = data?.discountAmount || (parseFloat(data?.amount || 0) * discountPercentage / 100);
            const finalAmount = data?.finalAmount || (parseFloat(data?.amount || 0) - discountAmount);
            amount = data?.amount ? `$${finalAmount.toFixed(2)}` : '-';
        }

        return `
        <tr class="historial-row ${actionClass}">
            <td>${formatDateTime(action.timestamp)}</td>
            <td><span class="action-badge ${actionClass}">${actionLabel}</span></td>
            <td>${description}</td>
            <td>${category}</td>
            <td><strong>${amount}</strong></td>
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
        // Ocultar campos de construcción
        toggleConstructionFields(false);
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
    // Ocultar campos de construcción y resetear
    toggleConstructionFields(false);
    document.getElementById('quantity').value = '';
    document.getElementById('unitPrice').value = '';
    document.getElementById('construction-total').textContent = '$0.00';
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
    if (modalBody) {
        modalBody.innerHTML = `<div class="${type}">${message}</div>`;

        setTimeout(() => {
            modalBody.innerHTML = '';
        }, 3000);
    } else {
        // Fallback si no hay modal-body (para uso fuera de modales)
        alert(message);
    }
}

// Exponer showMessage globalmente para que los módulos de configuración puedan usarla
window.showMessage = showMessage;

// Config Modal functions
function openConfigModal() {
    const modal = document.getElementById('config-modal');
    if (!modal) return;
    modal.style.display = 'block';
    loadConfig();

    // Setup tab switching
    const tabs = document.querySelectorAll('.config-tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const tabName = tab.getAttribute('data-tab');
            switchConfigTab(tabName);
        });
    });

    // Setup action buttons
    const exportBtn = document.getElementById('btn-export-data');
    const clearCacheBtn = document.getElementById('btn-clear-cache');
    const resetDataBtn = document.getElementById('btn-reset-data');

    if (exportBtn) {
        exportBtn.onclick = exportAllData;
    }
    if (clearCacheBtn) {
        clearCacheBtn.onclick = clearCache;
    }
    if (resetDataBtn) {
        resetDataBtn.onclick = resetData;
    }
}

function closeConfigModal() {
    const modal = document.getElementById('config-modal');
    if (modal) {
        modal.style.display = 'none';
    }
}

function switchConfigTab(tabName) {
    // Remove active from all tabs and contents
    document.querySelectorAll('.config-tab').forEach(tab => {
        tab.classList.remove('active');
    });
    document.querySelectorAll('.config-tab-content').forEach(content => {
        content.classList.remove('active');
    });

    // Add active to selected tab
    const selectedTab = document.querySelector(`[data-tab="${tabName}"]`);
    const selectedContent = document.getElementById(`config-${tabName}`);

    if (selectedTab) selectedTab.classList.add('active');
    if (selectedContent) selectedContent.classList.add('active');
}

// Config storage
function getConfig() {
    const config = localStorage.getItem('appConfig');
    return config ? JSON.parse(config) : {
        dateFormat: 'dd/mm/yyyy',
        currencyFormat: 'ARS',
        itemsPerPage: 10,
        showConstructionInfo: true,
        showDiscounts: true,
        compactView: false,
        theme: 'light',
        autoSync: false
    };
}

function saveConfig() {
    const config = {
        dateFormat: document.getElementById('config-date-format').value,
        currencyFormat: document.getElementById('config-currency-format').value,
        itemsPerPage: parseInt(document.getElementById('config-items-per-page').value),
        showConstructionInfo: document.getElementById('config-show-construction-info').checked,
        showDiscounts: document.getElementById('config-show-discounts').checked,
        compactView: document.getElementById('config-compact-view').checked,
        theme: document.getElementById('config-theme').value,
        autoSync: document.getElementById('config-auto-sync').checked
    };

    localStorage.setItem('appConfig', JSON.stringify(config));

    // Apply config changes
    applyConfig(config);

    // Show success message
    alert('Configuración guardada correctamente');
    closeConfigModal();
}

function loadConfig() {
    const config = getConfig();

    const dateFormat = document.getElementById('config-date-format');
    const currencyFormat = document.getElementById('config-currency-format');
    const itemsPerPage = document.getElementById('config-items-per-page');
    const showConstructionInfo = document.getElementById('config-show-construction-info');
    const showDiscounts = document.getElementById('config-show-discounts');
    const compactView = document.getElementById('config-compact-view');
    const theme = document.getElementById('config-theme');
    const autoSync = document.getElementById('config-auto-sync');

    if (dateFormat) dateFormat.value = config.dateFormat;
    if (currencyFormat) currencyFormat.value = config.currencyFormat;
    if (itemsPerPage) itemsPerPage.value = config.itemsPerPage;
    if (showConstructionInfo) showConstructionInfo.checked = config.showConstructionInfo;
    if (showDiscounts) showDiscounts.checked = config.showDiscounts;
    if (compactView) compactView.checked = config.compactView;
    if (theme) theme.value = config.theme;
    if (autoSync) autoSync.checked = config.autoSync;
}

function applyConfig(config) {
    // Apply items per page
    Object.keys(paginationState).forEach(section => {
        paginationState[section].itemsPerPage = config.itemsPerPage;
    });

    // Apply theme
    if (config.theme === 'dark') {
        document.body.classList.add('dark-theme');
    } else {
        document.body.classList.remove('dark-theme');
    }

    // Reload current section to apply changes
    const activeSection = document.querySelector('.app-section.active');
    if (activeSection) {
        const sectionId = activeSection.id;
        if (sectionId === 'section-inicio') {
            filterTransactions();
        } else if (sectionId === 'section-liquidaciones') {
            loadLiquidaciones();
        } else if (sectionId === 'section-swap') {
            loadSwap();
        } else if (sectionId === 'section-historial') {
            loadHistorial();
        }
    }
}

function exportAllData() {
    const data = {
        transactions: allTransactions,
        swaps: getSwaps(),
        historial: getHistorialActions(),
        config: getConfig(),
        exportDate: new Date().toISOString()
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `payouts-backup-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);

    alert('Datos exportados correctamente');
}

function clearCache() {
    if (confirm('¿Está seguro de limpiar la caché? Esto eliminará los swaps y el historial local.')) {
        localStorage.removeItem('swaps');
        localStorage.removeItem('historialActions');
        alert('Caché limpiada correctamente');
        // Reload current section
        const activeSection = document.querySelector('.app-section.active');
        if (activeSection) {
            const sectionId = activeSection.id;
            if (sectionId === 'section-swap') {
                loadSwap();
            } else if (sectionId === 'section-historial') {
                loadHistorial();
            }
        }
    }
}

function resetData() {
    if (confirm('⚠️ ADVERTENCIA: ¿Está seguro de restablecer todos los datos? Esta acción no se puede deshacer.')) {
        if (confirm('Esta acción eliminará TODOS los datos locales. ¿Continuar?')) {
            localStorage.clear();
            alert('Datos restablecidos. La página se recargará.');
            location.reload();
        }
    }
}

// Statistics functions
let statsCharts = {
    monthlyExpenses: null,
    categoryPie: null,
    trendLine: null,
    topCategories: null
};

function loadStatistics() {
    try {
        const selectedYear = parseInt(document.getElementById('stats-year').value);

        let transactions = allTransactions;

        // Filter by year if selected
        if (selectedYear > 0) {
            transactions = transactions.filter(t => {
                const date = new Date(t.date);
                return date.getFullYear() === selectedYear;
            });
        }

        if (transactions.length === 0) {
            showEmptyStatistics();
            return;
        }

        // Calculate statistics using lodash
        const stats = calculateStatistics(transactions);

        if (!stats) {
            showEmptyStatistics();
            return;
        }

        // Update summary cards
        updateStatsSummaryCards(stats);

        // Update charts
        updateCharts(stats, transactions);

        // Update detailed tables
        updateStatsTables(stats, transactions);

    } catch (error) {
        console.error('Error loading statistics:', error);
        showMessage('Error al cargar las estadísticas', 'error');
    }
}

function calculateStatistics(transactions) {
    if (!window._) {
        console.error('Lodash no está disponible');
        return null;
    }

    const _ = window._;

    // Calculate final amounts
    const transactionsWithFinal = transactions.map(t => {
        const discountPercentage = t.discountPercentage || 0;
        const discountAmount = t.discountAmount || (parseFloat(t.amount) * discountPercentage / 100);
        const finalAmount = t.finalAmount || (parseFloat(t.amount) - discountAmount);
        return { ...t, finalAmount };
    });

    // Total spent
    const totalSpent = _.sumBy(transactionsWithFinal, 'finalAmount');

    // Group by month
    const byMonth = _.groupBy(transactionsWithFinal, t => {
        const date = new Date(t.date);
        return date.getMonth() + 1;
    });

    const monthlyTotals = _.mapValues(byMonth, monthTrans => _.sumBy(monthTrans, 'finalAmount'));
    const monthlyAverages = _.mapValues(byMonth, monthTrans => _.meanBy(monthTrans, 'finalAmount'));
    const monthlyCounts = _.mapValues(byMonth, monthTrans => monthTrans.length);

    // Group by category
    const byCategory = _.groupBy(transactionsWithFinal, 'category');
    const categoryTotals = _.mapValues(byCategory, catTrans => _.sumBy(catTrans, 'finalAmount'));
    const categoryCounts = _.mapValues(byCategory, catTrans => catTrans.length);
    const categoryAverages = _.mapValues(byCategory, catTrans => _.meanBy(catTrans, 'finalAmount'));

    // Top category
    const topCategory = _.maxBy(_.keys(categoryTotals), cat => categoryTotals[cat]);

    // Statistics
    const mean = _.meanBy(transactionsWithFinal, 'finalAmount');
    const median = _.medianBy(transactionsWithFinal, 'finalAmount');
    const min = _.minBy(transactionsWithFinal, 'finalAmount');
    const max = _.maxBy(transactionsWithFinal, 'finalAmount');

    // Calculate standard deviation
    const variance = _.meanBy(transactionsWithFinal, t => Math.pow(t.finalAmount - mean, 2));
    const stdDev = Math.sqrt(variance);

    // Monthly average
    const activeMonths = _.keys(byMonth).length || 1;
    const monthlyAvg = totalSpent / activeMonths;

    // Previous period comparison
    const currentMonth = new Date().getMonth() + 1;
    const previousMonth = currentMonth === 1 ? 12 : currentMonth - 1;
    const currentMonthTotal = monthlyTotals[currentMonth] || 0;
    const previousMonthTotal = monthlyTotals[previousMonth] || 0;
    const monthChange = previousMonthTotal > 0
        ? ((currentMonthTotal - previousMonthTotal) / previousMonthTotal * 100)
        : 0;

    return {
        totalSpent,
        totalTransactions: transactions.length,
        monthlyAvg,
        monthlyTotals,
        monthlyAverages,
        monthlyCounts,
        categoryTotals,
        categoryCounts,
        categoryAverages,
        topCategory,
        topCategoryAmount: categoryTotals[topCategory] || 0,
        mean,
        median,
        min: min?.finalAmount || 0,
        max: max?.finalAmount || 0,
        stdDev,
        monthChange,
        byMonth,
        byCategory
    };
}

function updateStatsSummaryCards(stats) {
    if (!stats) return;

    document.getElementById('metric-total-spent').textContent = `$${stats.totalSpent.toFixed(2)}`;
    document.getElementById('metric-monthly-avg').textContent = `$${stats.monthlyAvg.toFixed(2)}`;
    document.getElementById('metric-top-category').textContent = stats.topCategory || '-';
    document.getElementById('metric-total-transactions').textContent = stats.totalTransactions;

    // Total change
    const totalChangeEl = document.getElementById('metric-total-change');
    const totalChangeIndicator = totalChangeEl.querySelector('.change-indicator');
    if (stats.monthChange > 0) {
        totalChangeIndicator.textContent = `↑ ${stats.monthChange.toFixed(1)}% vs mes anterior`;
        totalChangeIndicator.className = 'change-indicator positive';
    } else if (stats.monthChange < 0) {
        totalChangeIndicator.textContent = `↓ ${Math.abs(stats.monthChange).toFixed(1)}% vs mes anterior`;
        totalChangeIndicator.className = 'change-indicator negative';
    } else {
        totalChangeIndicator.textContent = 'Sin cambios';
        totalChangeIndicator.className = 'change-indicator';
    }

    // Category amount
    const categoryAmountEl = document.getElementById('metric-category-amount');
    const categoryAmountIndicator = categoryAmountEl.querySelector('.change-indicator');
    if (stats.topCategoryAmount > 0) {
        categoryAmountIndicator.textContent = `$${stats.topCategoryAmount.toFixed(2)}`;
        categoryAmountIndicator.className = 'change-indicator';
    } else {
        categoryAmountIndicator.textContent = '-';
    }
}

function updateCharts(stats, transactions) {
    if (!stats || !window.Chart) return;

    // Destroy existing charts
    Object.values(statsCharts).forEach(chart => {
        if (chart) chart.destroy();
    });

    // Monthly Expenses Chart
    const monthlyCtx = document.getElementById('chart-monthly-expenses');
    if (monthlyCtx) {
        const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
        const monthlyData = monthNames.map((_, index) => stats.monthlyTotals[index + 1] || 0);

        statsCharts.monthlyExpenses = new Chart(monthlyCtx, {
            type: 'bar',
            data: {
                labels: monthNames,
                datasets: [{
                    label: 'Gastos por Mes',
                    data: monthlyData,
                    backgroundColor: 'rgba(102, 126, 234, 0.8)',
                    borderColor: 'rgba(102, 126, 234, 1)',
                    borderWidth: 2,
                    borderRadius: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: 'rgba(0, 0, 0, 0.8)',
                        padding: 12,
                        titleFont: { size: 14, weight: 'bold' },
                        bodyFont: { size: 13 }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: function (value) {
                                return '$' + value.toFixed(0);
                            }
                        },
                        grid: {
                            color: 'rgba(0, 0, 0, 0.05)'
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        }
                    }
                }
            }
        });
    }

    // Category Pie Chart
    const pieCtx = document.getElementById('chart-category-pie');
    if (pieCtx) {
        const categories = Object.keys(stats.categoryTotals);
        const amounts = Object.values(stats.categoryTotals);
        const colors = [
            'rgba(102, 126, 234, 0.8)',
            'rgba(245, 87, 108, 0.8)',
            'rgba(79, 172, 254, 0.8)',
            'rgba(67, 233, 123, 0.8)',
            'rgba(255, 193, 7, 0.8)',
            'rgba(156, 39, 176, 0.8)',
            'rgba(255, 152, 0, 0.8)'
        ];

        statsCharts.categoryPie = new Chart(pieCtx, {
            type: 'doughnut',
            data: {
                labels: categories,
                datasets: [{
                    data: amounts,
                    backgroundColor: colors.slice(0, categories.length),
                    borderWidth: 3,
                    borderColor: '#fff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 15,
                            font: { size: 12 }
                        }
                    },
                    tooltip: {
                        backgroundColor: 'rgba(0, 0, 0, 0.8)',
                        padding: 12,
                        callbacks: {
                            label: function (context) {
                                const label = context.label || '';
                                const value = context.parsed || 0;
                                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                const percentage = ((value / total) * 100).toFixed(1);
                                return `${label}: $${value.toFixed(2)} (${percentage}%)`;
                            }
                        }
                    }
                }
            }
        });
    }

    // Trend Line Chart
    const trendCtx = document.getElementById('chart-trend-line');
    if (trendCtx) {
        const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
        const monthlyData = monthNames.map((_, index) => stats.monthlyTotals[index + 1] || 0);

        statsCharts.trendLine = new Chart(trendCtx, {
            type: 'line',
            data: {
                labels: monthNames,
                datasets: [{
                    label: 'Tendencia',
                    data: monthlyData,
                    borderColor: 'rgba(102, 126, 234, 1)',
                    backgroundColor: 'rgba(102, 126, 234, 0.1)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 5,
                    pointHoverRadius: 7,
                    pointBackgroundColor: '#fff',
                    pointBorderColor: 'rgba(102, 126, 234, 1)',
                    pointBorderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: 'rgba(0, 0, 0, 0.8)',
                        padding: 12
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: function (value) {
                                return '$' + value.toFixed(0);
                            }
                        },
                        grid: {
                            color: 'rgba(0, 0, 0, 0.05)'
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        }
                    }
                }
            }
        });
    }

    // Top Categories Chart
    const topCtx = document.getElementById('chart-top-categories');
    if (topCtx) {
        const sortedCategories = Object.entries(stats.categoryTotals)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);

        statsCharts.topCategories = new Chart(topCtx, {
            type: 'bar',
            data: {
                labels: sortedCategories.map(c => c[0]),
                datasets: [{
                    label: 'Total',
                    data: sortedCategories.map(c => c[1]),
                    backgroundColor: 'rgba(79, 172, 254, 0.8)',
                    borderColor: 'rgba(79, 172, 254, 1)',
                    borderWidth: 2,
                    borderRadius: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                indexAxis: 'y',
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: 'rgba(0, 0, 0, 0.8)',
                        padding: 12
                    }
                },
                scales: {
                    x: {
                        beginAtZero: true,
                        ticks: {
                            callback: function (value) {
                                return '$' + value.toFixed(0);
                            }
                        },
                        grid: {
                            color: 'rgba(0, 0, 0, 0.05)'
                        }
                    },
                    y: {
                        grid: {
                            display: false
                        }
                    }
                }
            }
        });
    }
}

function updateStatsTables(stats, transactions) {
    if (!stats) return;

    // General Statistics Table
    const generalTable = document.getElementById('stats-general-table');
    if (generalTable) {
        generalTable.innerHTML = `
            <tr>
                <td><strong>Total de Transacciones</strong></td>
                <td>${stats.totalTransactions}</td>
            </tr>
            <tr>
                <td><strong>Gasto Total</strong></td>
                <td>$${stats.totalSpent.toFixed(2)}</td>
            </tr>
            <tr>
                <td><strong>Promedio por Transacción</strong></td>
                <td>$${stats.mean.toFixed(2)}</td>
            </tr>
            <tr>
                <td><strong>Mediana</strong></td>
                <td>$${stats.median.toFixed(2)}</td>
            </tr>
            <tr>
                <td><strong>Gasto Mínimo</strong></td>
                <td>$${stats.min.toFixed(2)}</td>
            </tr>
            <tr>
                <td><strong>Gasto Máximo</strong></td>
                <td>$${stats.max.toFixed(2)}</td>
            </tr>
            <tr>
                <td><strong>Desviación Estándar</strong></td>
                <td>$${stats.stdDev.toFixed(2)}</td>
            </tr>
        `;
    }

    // Category Table
    const categoryTable = document.getElementById('stats-category-table');
    if (categoryTable) {
        const sortedCategories = Object.entries(stats.categoryTotals)
            .sort((a, b) => b[1] - a[1])
            .map(([category, total]) => {
                const percentage = (total / stats.totalSpent * 100).toFixed(1);
                const avg = stats.categoryAverages[category].toFixed(2);
                return `
                    <tr>
                        <td><strong>${category}</strong></td>
                        <td>$${total.toFixed(2)}</td>
                        <td>${percentage}%</td>
                        <td>$${avg}</td>
                    </tr>
                `;
            }).join('');

        categoryTable.innerHTML = sortedCategories || '<tr><td colspan="4" class="empty-state">No hay datos</td></tr>';
    }

    // Temporal Analysis Table
    const temporalTable = document.getElementById('stats-temporal-table');
    if (temporalTable) {
        const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
            'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
        const temporalData = Object.entries(stats.monthlyTotals)
            .sort((a, b) => parseInt(a[0]) - parseInt(b[0]))
            .map(([month, total]) => {
                const monthName = monthNames[parseInt(month) - 1];
                const avg = stats.monthlyAverages[month] || 0;
                const count = stats.monthlyCounts[month] || 0;
                return `
                    <tr>
                        <td><strong>${monthName}</strong></td>
                        <td>$${total.toFixed(2)}</td>
                        <td>$${avg.toFixed(2)}</td>
                        <td>${count}</td>
                    </tr>
                `;
            }).join('');

        temporalTable.innerHTML = temporalData || '<tr><td colspan="4" class="empty-state">No hay datos</td></tr>';
    }
}

function showEmptyStatistics() {
    document.getElementById('metric-total-spent').textContent = '$0.00';
    document.getElementById('metric-monthly-avg').textContent = '$0.00';
    document.getElementById('metric-top-category').textContent = '-';
    document.getElementById('metric-total-transactions').textContent = '0';

    // Destroy charts
    Object.values(statsCharts).forEach(chart => {
        if (chart) chart.destroy();
    });

    // Clear tables
    const generalTable = document.getElementById('stats-general-table');
    const categoryTable = document.getElementById('stats-category-table');
    const temporalTable = document.getElementById('stats-temporal-table');

    if (generalTable) generalTable.innerHTML = '<tr><td colspan="2" class="empty-state">No hay datos</td></tr>';
    if (categoryTable) categoryTable.innerHTML = '<tr><td colspan="4" class="empty-state">No hay datos</td></tr>';
    if (temporalTable) temporalTable.innerHTML = '<tr><td colspan="4" class="empty-state">No hay datos</td></tr>';
}

function exportStatisticsExcel() {
    try {
        if (!window.XLSX) {
            alert('La librería de Excel no está disponible');
            return;
        }

        const selectedYear = parseInt(document.getElementById('stats-year').value);
        let transactions = allTransactions;

        if (selectedYear > 0) {
            transactions = transactions.filter(t => {
                const date = new Date(t.date);
                return date.getFullYear() === selectedYear;
            });
        }

        if (transactions.length === 0) {
            alert('No hay datos para exportar');
            return;
        }

        const stats = calculateStatistics(transactions);
        if (!stats) return;

        // Create workbook
        const wb = XLSX.utils.book_new();

        // Sheet 1: Resumen
        const summaryData = [
            ['ESTADÍSTICAS GENERALES'],
            [''],
            ['Total de Transacciones', stats.totalTransactions],
            ['Gasto Total', stats.totalSpent],
            ['Promedio Mensual', stats.monthlyAvg],
            ['Promedio por Transacción', stats.mean],
            ['Mediana', stats.median],
            ['Gasto Mínimo', stats.min],
            ['Gasto Máximo', stats.max],
            ['Desviación Estándar', stats.stdDev],
            [''],
            ['CATEGORÍA PRINCIPAL', stats.topCategory],
            ['Monto de Categoría Principal', stats.topCategoryAmount]
        ];
        const ws1 = XLSX.utils.aoa_to_sheet(summaryData);
        XLSX.utils.book_append_sheet(wb, ws1, 'Resumen');

        // Sheet 2: Por Categoría
        const categoryData = [['Categoría', 'Total', 'Porcentaje', 'Promedio', 'Cantidad']];
        Object.entries(stats.categoryTotals)
            .sort((a, b) => b[1] - a[1])
            .forEach(([category, total]) => {
                const percentage = (total / stats.totalSpent * 100).toFixed(2);
                const avg = stats.categoryAverages[category];
                const count = stats.categoryCounts[category];
                categoryData.push([category, total, `${percentage}%`, avg, count]);
            });
        const ws2 = XLSX.utils.aoa_to_sheet(categoryData);
        XLSX.utils.book_append_sheet(wb, ws2, 'Por Categoría');

        // Sheet 3: Por Mes
        const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
            'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
        const monthlyData = [['Mes', 'Total', 'Promedio', 'Transacciones']];
        Object.entries(stats.monthlyTotals)
            .sort((a, b) => parseInt(a[0]) - parseInt(b[0]))
            .forEach(([month, total]) => {
                const monthName = monthNames[parseInt(month) - 1];
                const avg = stats.monthlyAverages[month] || 0;
                const count = stats.monthlyCounts[month] || 0;
                monthlyData.push([monthName, total, avg, count]);
            });
        const ws3 = XLSX.utils.aoa_to_sheet(monthlyData);
        XLSX.utils.book_append_sheet(wb, ws3, 'Por Mes');

        // Sheet 4: Transacciones Detalladas
        const transactionsData = [['Fecha', 'Descripción', 'Categoría', 'Monto', 'Descuento', 'Final']];
        transactions.forEach(t => {
            const discountPercentage = t.discountPercentage || 0;
            const discountAmount = t.discountAmount || (parseFloat(t.amount) * discountPercentage / 100);
            const finalAmount = t.finalAmount || (parseFloat(t.amount) - discountAmount);
            transactionsData.push([
                formatDate(t.date),
                t.description,
                t.category,
                t.amount,
                discountPercentage > 0 ? `${discountPercentage}%` : '-',
                finalAmount
            ]);
        });
        const ws4 = XLSX.utils.aoa_to_sheet(transactionsData);
        XLSX.utils.book_append_sheet(wb, ws4, 'Transacciones');

        // Export
        const yearText = selectedYear > 0 ? selectedYear : 'Todos';
        XLSX.writeFile(wb, `estadisticas-${yearText}.xlsx`);

        showMessage('Excel exportado correctamente', 'success');
    } catch (error) {
        console.error('Error exporting Excel:', error);
        alert('Error al exportar a Excel');
    }
}

async function exportStatisticsPDF() {
    try {
        const selectedYear = parseInt(document.getElementById('stats-year').value);
        const year = selectedYear > 0 ? selectedYear : new Date().getFullYear();
        const currentMonth = new Date().getMonth() + 1;

        // Use the existing report endpoint
        const url = `${API_BASE_URL}/reports/generate/${year}/${currentMonth}/pdf`;
        const link = document.createElement('a');
        link.href = url;
        link.download = `estadisticas-${year}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        showMessage('PDF exportado correctamente', 'success');
    } catch (error) {
        console.error('Error exporting PDF:', error);
        alert('Error al exportar a PDF');
    }
}

// ==================== Categories Management ====================

// Load custom categories from localStorage
function loadCustomCategories() {
    const savedCategories = localStorage.getItem('customCategories');
    if (savedCategories) {
        try {
            return JSON.parse(savedCategories);
        } catch (e) {
            console.error('Error parsing custom categories:', e);
            return [];
        }
    }
    return [];
}

// Save custom categories to localStorage
function saveCustomCategories(categories) {
    localStorage.setItem('customCategories', JSON.stringify(categories));
}

// Get all categories (default + custom)
function getAllCategories() {
    return [...DEFAULT_CATEGORIES, ...loadCustomCategories()];
}

// Check if a category is default (cannot be deleted)
function isDefaultCategory(categoryName) {
    return DEFAULT_CATEGORIES.some(cat =>
        cat.toLowerCase() === categoryName.toLowerCase()
    );
}

// Add a new category
function addCategory(categoryName) {
    console.log('[CATEGORY] Iniciando creación de categoría');
    console.log('[CATEGORY] Nombre recibido:', categoryName);

    if (!categoryName || !categoryName.trim()) {
        console.log('[CATEGORY] ❌ Error: Nombre vacío');
        showMessage('El nombre de la categoría no puede estar vacío', 'error');
        return false;
    }

    const trimmedName = categoryName.trim();
    console.log('[CATEGORY] Nombre procesado:', trimmedName);

    const allCategories = getAllCategories();
    console.log('[CATEGORY] Categorías actuales:', allCategories);

    // Check if category already exists (case-insensitive)
    const categoryExists = allCategories.some(cat =>
        cat.toLowerCase() === trimmedName.toLowerCase()
    );

    if (categoryExists) {
        console.log('[CATEGORY] ❌ Error: Categoría ya existe');
        showMessage('Esta categoría ya existe', 'error');
        return false;
    }

    // Add new category to custom categories
    const customCategories = loadCustomCategories();
    console.log('[CATEGORY] Categorías personalizadas antes:', customCategories);
    customCategories.push(trimmedName);
    console.log('[CATEGORY] Categorías personalizadas después:', customCategories);

    saveCustomCategories(customCategories);
    console.log('[CATEGORY] ✅ Categoría guardada en localStorage');

    // Verify it was saved
    const verifyCategories = loadCustomCategories();
    console.log('[CATEGORY] Verificación - categorías cargadas:', verifyCategories);

    // Update UI
    updateCategoriesList();
    updateCategorySelect();
    console.log('[CATEGORY] ✅ UI actualizada');

    // Return true - the success popup will be shown by the form handler
    // after closing the create category modal
    return true;
}

// Delete a category (only custom categories)
function deleteCategory(categoryName) {
    if (isDefaultCategory(categoryName)) {
        showMessage('No se pueden eliminar las categorías predeterminadas', 'error');
        return false;
    }

    const customCategories = loadCustomCategories();

    // Check if category is in use
    const categoryInUse = allTransactions.some(t =>
        t.category && t.category.toLowerCase() === categoryName.toLowerCase()
    );

    if (categoryInUse) {
        const count = allTransactions.filter(t =>
            t.category && t.category.toLowerCase() === categoryName.toLowerCase()
        ).length;
        if (!confirm(`La categoría "${categoryName}" está siendo usada en ${count} transacción(es). ¿Deseas eliminarla de todas formas?`)) {
            return false;
        }
    }

    // Remove category from custom categories
    const updatedCategories = customCategories.filter(cat =>
        cat.toLowerCase() !== categoryName.toLowerCase()
    );

    saveCustomCategories(updatedCategories);

    // Update UI - updateCategorySelect will refresh the select
    updateCategorySelect();

    // Note: updateCategoriesList is called from deleteCategoryFromModal if needed
    // This function is used internally, so we don't update the modal list here

    showMessage(`Categoría "${categoryName}" eliminada correctamente`, 'success');
    return true;
}

// Update categories list in modal (with search filter)
function updateCategoriesList(searchTerm = '') {
    const categoriesList = document.getElementById('categories-list');
    if (!categoriesList) return;

    const allCategories = getAllCategories();

    // Filter categories by search term
    const searchLower = searchTerm.toLowerCase().trim();
    const filteredDefaultCats = allCategories.filter(cat =>
        isDefaultCategory(cat) && (searchLower === '' || cat.toLowerCase().includes(searchLower))
    );
    const filteredCustomCats = allCategories.filter(cat =>
        !isDefaultCategory(cat) && (searchLower === '' || cat.toLowerCase().includes(searchLower))
    );

    if (filteredDefaultCats.length === 0 && filteredCustomCats.length === 0) {
        categoriesList.innerHTML = '<p style="color: #666; padding: 1rem; text-align: center;">No se encontraron categorías que coincidan con la búsqueda</p>';
        return;
    }

    let html = '';

    // Default categories section
    if (filteredDefaultCats.length > 0) {
        html += '<div style="margin-bottom: 1.5rem;">';
        html += '<h4 style="margin-bottom: 0.75rem; color: #666; font-size: 0.9rem; font-weight: 500;">Categorías Predeterminadas (no se pueden eliminar):</h4>';
        html += '<div style="display: flex; flex-wrap: wrap; gap: 0.5rem;">';
        filteredDefaultCats.forEach(category => {
            html += `
                <div class="category-badge" style="
                    display: inline-flex;
                    align-items: center;
                    gap: 0.5rem;
                    padding: 0.5rem 1rem;
                    background: #e8f4f8;
                    border: 1px solid #b3d9e6;
                    border-radius: 20px;
                    font-size: 0.9rem;
                    color: #2c5f7d;
                ">
                    <span>${category}</span>
                    <span style="color: #999; font-size: 0.75rem;">🔒</span>
                </div>
            `;
        });
        html += '</div></div>';
    }

    // Custom categories section
    if (filteredCustomCats.length > 0) {
        html += '<div>';
        html += '<h4 style="margin-bottom: 0.75rem; color: #666; font-size: 0.9rem; font-weight: 500;">Categorías Personalizadas:</h4>';
        html += '<div style="display: flex; flex-wrap: wrap; gap: 0.5rem;">';
        filteredCustomCats.forEach(category => {
            const escapedCategory = category.replace(/'/g, "\\'").replace(/"/g, '&quot;');
            html += `
                <div class="category-badge" style="
                    display: inline-flex;
                    align-items: center;
                    gap: 0.5rem;
                    padding: 0.5rem 1rem;
                    background: #f0f0f0;
                    border: 1px solid #ddd;
                    border-radius: 20px;
                    font-size: 0.9rem;
                ">
                    <span>${category}</span>
                    <button 
                        class="btn-delete-category" 
                        onclick="window.deleteCategoryFromModal('${escapedCategory}')"
                        style="
                            background: #ff4444;
                            color: white;
                            border: none;
                            border-radius: 50%;
                            width: 22px;
                            height: 22px;
                            cursor: pointer;
                            font-size: 0.85rem;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            padding: 0;
                            line-height: 1;
                            transition: background 0.2s;
                        "
                        onmouseover="this.style.background='#cc0000'"
                        onmouseout="this.style.background='#ff4444'"
                        title="Eliminar categoría"
                    >×</button>
                </div>
            `;
        });
        html += '</div></div>';
    } else if (searchLower !== '') {
        html += '<p style="color: #999; padding: 1rem; text-align: center; font-style: italic;">No hay categorías personalizadas que coincidan con la búsqueda.</p>';
    } else if (allCategories.filter(cat => !isDefaultCategory(cat)).length === 0) {
        html += '<p style="color: #999; padding: 1rem; text-align: center; font-style: italic;">No hay categorías personalizadas. Crea una nueva desde el formulario de transacciones.</p>';
    }

    categoriesList.innerHTML = html;
}

// Delete category from modal (with UI update)
function deleteCategoryFromModal(categoryName) {
    if (deleteCategory(categoryName)) {
        // Get current search term
        const searchInput = document.getElementById('search-category-input');
        const searchTerm = searchInput ? searchInput.value : '';
        // Update list with current search
        updateCategoriesList(searchTerm);
    }
}

// Update category select in transaction form
function updateCategorySelect() {
    const categorySelect = document.getElementById('category');
    if (!categorySelect) return;

    const currentValue = categorySelect.value;
    const allCategories = getAllCategories();

    // Clear and repopulate
    categorySelect.innerHTML = '<option value="">Selecciona una categoría</option>';

    // Add default categories first
    DEFAULT_CATEGORIES.forEach(category => {
        const option = document.createElement('option');
        option.value = category;
        option.textContent = category;
        categorySelect.appendChild(option);
    });

    // Add custom categories
    const customCategories = loadCustomCategories();
    if (customCategories.length > 0) {
        // Add separator
        const separator = document.createElement('option');
        separator.disabled = true;
        separator.textContent = '──────────';
        categorySelect.appendChild(separator);

        customCategories.forEach(category => {
            const option = document.createElement('option');
            option.value = category;
            option.textContent = category;
            categorySelect.appendChild(option);
        });
    }

    // Add "Create category" option at the end
    const createOption = document.createElement('option');
    createOption.value = '__CREATE_CATEGORY__';
    createOption.textContent = '➕ Crear categoría';
    categorySelect.appendChild(createOption);

    // Restore previous value if it still exists
    if (currentValue && allCategories.includes(currentValue)) {
        categorySelect.value = currentValue;
    }
}

// Open create category modal
function openCreateCategoryModal() {
    const modal = document.getElementById('create-category-modal');
    if (modal) {
        modal.style.display = 'block';
        // Focus on input
        const input = document.getElementById('new-category-name');
        if (input) {
            setTimeout(() => input.focus(), 100);
        }
    }
}

// Close create category modal
function closeCreateCategoryModal() {
    console.log('[CATEGORY] Cerrando modal de crear categoría');
    const modal = document.getElementById('create-category-modal');
    if (modal) {
        modal.style.display = 'none';
        modal.style.zIndex = '1000'; // Reset z-index
        console.log('[CATEGORY] Modal de crear categoría cerrado');
        // Clear input
        const input = document.getElementById('new-category-name');
        if (input) {
            input.value = '';
        }
    } else {
        console.warn('[CATEGORY] ⚠️ Modal de crear categoría no encontrado');
    }
}

// Open categories management modal
function openCategoriesModal() {
    const modal = document.getElementById('categories-modal');
    if (modal) {
        modal.style.display = 'block';
        // Clear search input first
        const searchInput = document.getElementById('search-category-input');
        if (searchInput) {
            searchInput.value = '';
        }
        // Then update list with empty search
        updateCategoriesList('');
        // Focus on search input
        if (searchInput) {
            setTimeout(() => searchInput.focus(), 100);
        }
    }
}

// Close categories management modal
function closeCategoriesModal() {
    const modal = document.getElementById('categories-modal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// Initialize categories management
function initializeCategories() {
    // Update category select with saved categories
    updateCategorySelect();

    // Create category modal handlers
    const createCategoryForm = document.getElementById('create-category-form');
    if (createCategoryForm) {
        console.log('[CATEGORY] Formulario de crear categoría encontrado');
        createCategoryForm.addEventListener('submit', (e) => {
            e.preventDefault();
            console.log('[CATEGORY] Formulario enviado');
            const categoryNameInput = document.getElementById('new-category-name');
            const categoryName = categoryNameInput ? categoryNameInput.value.trim() : '';
            console.log('[CATEGORY] Nombre del input:', categoryName);

            if (categoryName) {
                console.log('[CATEGORY] Llamando a addCategory...');
                if (addCategory(categoryName)) {
                    console.log('[CATEGORY] ✅ Categoría creada exitosamente, cerrando modal');
                    closeCreateCategoryModal();

                    // Select the newly created category
                    const categorySelect = document.getElementById('category');
                    if (categorySelect) {
                        categorySelect.value = categoryName;
                        toggleConstructionFields(categoryName === 'Construcción');
                        console.log('[CATEGORY] ✅ Categoría seleccionada en el select');
                    }

                    // Show success popup after a short delay to ensure modal is closed
                    setTimeout(() => {
                        console.log('[CATEGORY] Mostrando popup de éxito después de cerrar modal');
                        try {
                            showCategorySuccessPopup(categoryName);
                            console.log('[CATEGORY] ✅ showCategorySuccessPopup llamado');
                        } catch (error) {
                            console.error('[CATEGORY] ❌ Error al mostrar popup:', error);
                            alert(`✅ Categoría "${categoryName}" creada exitosamente!`);
                        }
                    }, 500);
                } else {
                    console.log('[CATEGORY] ❌ Error al crear categoría');
                }
            } else {
                console.log('[CATEGORY] ❌ Nombre de categoría vacío');
            }
        });
    }

    // Close create category modal buttons
    const closeCreateModalBtn = document.getElementById('close-create-category-modal');
    const cancelCreateBtn = document.getElementById('cancel-create-category-btn');
    if (closeCreateModalBtn) {
        closeCreateModalBtn.addEventListener('click', closeCreateCategoryModal);
    }
    if (cancelCreateBtn) {
        cancelCreateBtn.addEventListener('click', closeCreateCategoryModal);
    }

    // Close create category modal when clicking outside
    const createModal = document.getElementById('create-category-modal');
    if (createModal) {
        createModal.addEventListener('click', (e) => {
            if (e.target === createModal) {
                closeCreateCategoryModal();
            }
        });
    }

    // Close categories management modal buttons
    const closeModalBtn = document.getElementById('close-categories-modal');
    const closeModalBtn2 = document.getElementById('close-categories-modal-btn');
    if (closeModalBtn) {
        closeModalBtn.addEventListener('click', closeCategoriesModal);
    }
    if (closeModalBtn2) {
        closeModalBtn2.addEventListener('click', closeCategoriesModal);
    }

    // Close categories management modal when clicking outside
    const categoriesModal = document.getElementById('categories-modal');
    if (categoriesModal) {
        categoriesModal.addEventListener('click', (e) => {
            if (e.target === categoriesModal) {
                closeCategoriesModal();
            }
        });
    }

    // Search category input
    const searchCategoryInput = document.getElementById('search-category-input');
    if (searchCategoryInput) {
        searchCategoryInput.addEventListener('input', (e) => {
            const searchTerm = e.target.value;
            updateCategoriesList(searchTerm);
        });
    }

    // Close success modal button
    const closeSuccessBtn = document.getElementById('close-success-modal-btn');
    if (closeSuccessBtn) {
        closeSuccessBtn.addEventListener('click', closeCategorySuccessModal);
    }

    // Close success modal when clicking outside
    const successModal = document.getElementById('category-success-modal');
    if (successModal) {
        successModal.addEventListener('click', (e) => {
            if (e.target === successModal) {
                closeCategorySuccessModal();
            }
        });
    }
}

// Show success popup for category creation
function showCategorySuccessPopup(categoryName) {
    console.log('[CATEGORY] Mostrando popup de éxito para:', categoryName);
    console.log('[CATEGORY] Buscando modal con ID: category-success-modal');

    const modal = document.getElementById('category-success-modal');
    const categoryNameEl = document.getElementById('success-category-name');

    console.log('[CATEGORY] Modal encontrado:', modal ? 'Sí' : 'No');
    console.log('[CATEGORY] Elemento nombre encontrado:', categoryNameEl ? 'Sí' : 'No');

    if (!modal) {
        console.error('[CATEGORY] ❌ Modal no encontrado en el DOM');
        alert(`✅ Categoría "${categoryName}" creada exitosamente!`);
        return;
    }

    if (!categoryNameEl) {
        console.error('[CATEGORY] ❌ Elemento de nombre no encontrado');
        alert(`✅ Categoría "${categoryName}" creada exitosamente!`);
        return;
    }

    try {
        categoryNameEl.textContent = categoryName;
        console.log('[CATEGORY] Nombre asignado al elemento');

        // Force display and z-index
        modal.style.display = 'block';
        modal.style.zIndex = '10001';
        modal.style.position = 'fixed';
        modal.style.top = '0';
        modal.style.left = '0';
        modal.style.width = '100%';
        modal.style.height = '100%';

        console.log('[CATEGORY] Modal display establecido a block');
        console.log('[CATEGORY] Modal style.display actual:', modal.style.display);
        console.log('[CATEGORY] Modal computed style:', window.getComputedStyle(modal).display);
        console.log('[CATEGORY] Modal z-index:', modal.style.zIndex);

        // Verify it's visible
        setTimeout(() => {
            const isVisible = window.getComputedStyle(modal).display !== 'none';
            console.log('[CATEGORY] Modal visible después de 100ms:', isVisible);
            if (!isVisible) {
                console.error('[CATEGORY] ❌ Modal no es visible, usando alert como fallback');
                alert(`✅ ¡Categoría "${categoryName}" creada exitosamente!`);
            }
        }, 100);

        // Auto close after 3 seconds
        setTimeout(() => {
            console.log('[CATEGORY] Cerrando modal automáticamente');
            closeCategorySuccessModal();
        }, 3000);
    } catch (error) {
        console.error('[CATEGORY] ❌ Error al mostrar popup:', error);
        alert(`✅ Categoría "${categoryName}" creada exitosamente!`);
    }
}

// Close category success modal
function closeCategorySuccessModal() {
    const modal = document.getElementById('category-success-modal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// Make deleteCategoryFromModal available globally
window.deleteCategoryFromModal = deleteCategoryFromModal;

// Make deleteCategory available globally for onclick handlers
window.deleteCategory = deleteCategory;

// Helper function to parse amount from format "$107.796,17" to 107796.17
function parseAmount(amountString) {
    // Remove $ sign and spaces
    let cleaned = amountString.replace(/\$/g, '').replace(/\s/g, '').trim();

    // Find the comma (decimal separator)
    const commaIndex = cleaned.lastIndexOf(',');

    if (commaIndex !== -1) {
        // Split into integer and decimal parts
        const integerPart = cleaned.substring(0, commaIndex).replace(/\./g, ''); // Remove thousands separators
        const decimalPart = cleaned.substring(commaIndex + 1);
        // Combine: integerPart.decimalPart
        cleaned = integerPart + '.' + decimalPart;
    } else {
        // No comma found, just remove dots (thousands separators)
        cleaned = cleaned.replace(/\./g, '');
    }

    return parseFloat(cleaned);
}

// Function to add Diarco purchase transaction
async function addDiarcoPurchase() {
    try {
        // Step 1: Add "diarco" category if it doesn't exist
        const categoryName = 'diarco';
        const allCategories = getAllCategories();
        const categoryExists = allCategories.some(cat =>
            cat.toLowerCase() === categoryName.toLowerCase()
        );

        if (!categoryExists) {
            console.log('Creando categoría "diarco"...');
            const success = addCategory(categoryName);
            if (success) {
                console.log('✅ Categoría "diarco" creada exitosamente');
            } else {
                console.log('⚠️ La categoría "diarco" ya existe o hubo un error');
            }
        } else {
            console.log('✅ La categoría "diarco" ya existe');
        }

        // Step 2: Create the transaction with detailed information
        const transactionData = {
            amount: parseAmount('107.796,17'), // Total a Pagar
            description: 'Compra Diarco - Gamarra Mamani Martha (DNI 93964259) - 46 artículos - Mercado Pago 139331481128',
            category: categoryName,
            date: '2025-12-24', // 24/12/2025
            discountPercentage: 0, // El descuento ya está incluido en el total
            details: {
                client: 'Gamarra Mamani Martha',
                dni: '93964259',
                paymentMethod: 'Mercado Pago',
                paymentNumber: '139331481128',
                itemsCount: 46,
                totalDiscount: 4919.40,
                taxes: {
                    iva: 18708.43,
                    otros: 0
                },
                receipt: {
                    cae: '75529214342149',
                    number: '0010090031518',
                    expiry: '03/01/2026'
                },
                products: [
                    { name: 'Alimento Para Gatos Sabrositos Mix 3Kg', quantity: 2, unitPrice: 8199.00, discount: 2459.70 },
                    { name: 'Aceite Cocinero Girasol 900 Ml', quantity: 2, unitPrice: 3078.89 },
                    { name: 'Aceite Cocinero Mezcla 900 Ml', quantity: 1, unitPrice: 2308.90 },
                    { name: 'Arroz Okita Grano Largo 1 Kg', quantity: 1, unitPrice: 7989.99 },
                    { name: 'Azúcar Chango 1 Kg', quantity: 3, unitPrice: 1142.99 },
                    { name: 'Cacao Nesquik 360 Gr', quantity: 1, unitPrice: 3397.91 },
                    { name: 'Jabón Líquido para Ropa Querubin Doy Pack 3 lt', quantity: 1, unitPrice: 6774.79 },
                    { name: 'Dentífrico Colgate Total Whitening 90 gr', quantity: 1, unitPrice: 5244.20 },
                    { name: 'Detergente Odex Ultra Limón 750 ml', quantity: 1, unitPrice: 2636.99 },
                    { name: 'Esponja de Acero Okey Estropajo', quantity: 1, unitPrice: 446.49 },
                    { name: 'Fideos La Providencia Rigatti 500 Gr', quantity: 1, unitPrice: 5295.00 },
                    { name: 'Fideos La Providencia Spaghetti 500 Gr', quantity: 1, unitPrice: 529.00 },
                    { name: 'Insecticida Raid Azul MMx 360/380ml', quantity: 1, unitPrice: 4800.00 },
                    { name: 'Leche LS Ultra Entera Fortificada con vitaminas 3 Sachet 1L', quantity: 2, unitPrice: 1774.38 },
                    { name: 'Mayonesa Hellmann\'s Doy Pack 475 gr Nva', quantity: 1, unitPrice: 1736.89 },
                    { name: 'Mostaza Savora Doy Pack 250 gr Nva', quantity: 1, unitPrice: 1123.99 },
                    { name: 'Pan Dulce Marcolia con frutas 500 Gr', quantity: 2, unitPrice: 2999.00 },
                    { name: 'Rollo de Cocina Okey 3x100 Paños LP', quantity: 1, unitPrice: 2804.48 },
                    { name: 'Sal Dos Estrellas Fina 500 gr', quantity: 3, unitPrice: 561.98 },
                    { name: 'Sal Anichas Swift 6 Un', quantity: 1, unitPrice: 1901.99 },
                    { name: 'Salchichas Swift 6 Un', quantity: 1, unitPrice: 1901.99 },
                    { name: 'Shampoo Dove Regeneración 750 ml', quantity: 1, unitPrice: 9899.00 },
                    { name: 'Toallas Femeninas Nosotras B/N Curva Max 16 Un', quantity: 1, unitPrice: 6284.99 },
                    { name: 'Yerba Mate Cbse Hierbas Serranas Lgc 500 Gr', quantity: 3, unitPrice: 1399.00 }
                ]
            }
        };

        console.log('Creando transacción...', transactionData);

        const response = await fetch(`${API_BASE_URL}/transactions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(transactionData)
        });

        if (response.ok) {
            const transaction = await response.json();
            console.log('✅ Transacción creada exitosamente:', transaction);
            showMessage('Compra de Diarco agregada correctamente', 'success');

            // Reload transactions
            loadTransactions();

            // Update category select if form is open
            updateCategorySelect();

            return transaction;
        } else {
            const error = await response.json();
            console.error('❌ Error al crear la transacción:', error);
            showMessage(error.error || 'Error al crear la transacción', 'error');
            return null;
        }
    } catch (error) {
        console.error('❌ Error:', error);
        showMessage('No se pudo conectar con el servidor', 'error');
        return null;
    }
}

// Make function available globally
window.addDiarcoPurchase = addDiarcoPurchase;

// ============================================
// Transaction Details Functions
// ============================================

let currentTransactionDetails = null;

// View transaction details
async function viewTransactionDetails(id) {
    try {
        const response = await fetch(`${API_BASE_URL}/transactions/${id}`);
        if (!response.ok) {
            showMessage('Error al cargar los detalles de la transacción', 'error');
            return;
        }

        const transaction = await response.json();
        currentTransactionDetails = transaction;

        const modal = document.getElementById('transaction-details-modal');
        const content = document.getElementById('transaction-details-content');
        const title = document.getElementById('details-modal-title');

        title.textContent = `Detalles de Transacción #${transaction.id}`;

        // Build details HTML
        let html = `
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem; margin-bottom: 1.5rem;">
                <div style="background: #f8f9fa; padding: 1rem; border-radius: 8px;">
                    <h4 style="margin: 0 0 0.5rem 0; color: #667eea;">Información Básica</h4>
                    <div style="display: flex; flex-direction: column; gap: 0.5rem;">
                        <div><strong>Fecha:</strong> ${formatDate(transaction.date)}</div>
                        <div><strong>Categoría:</strong> ${transaction.category}</div>
                        <div><strong>Monto:</strong> $${parseFloat(transaction.amount).toFixed(2)}</div>
                        ${transaction.discountPercentage > 0 ? `
                            <div><strong>Descuento:</strong> ${transaction.discountPercentage}% ($${transaction.discountAmount?.toFixed(2) || '0.00'})</div>
                        ` : ''}
                        <div><strong>Total Final:</strong> $${transaction.finalAmount?.toFixed(2) || parseFloat(transaction.amount).toFixed(2)}</div>
                    </div>
                </div>
                <div style="background: #f8f9fa; padding: 1rem; border-radius: 8px;">
                    <h4 style="margin: 0 0 0.5rem 0; color: #667eea;">Descripción</h4>
                    <p style="margin: 0; word-wrap: break-word;">${transaction.description}</p>
                </div>
            </div>
        `;

        // Add detailed information if available
        if (transaction.details) {
            const details = transaction.details;
            html += `
                <div style="background: #f8f9fa; padding: 1.5rem; border-radius: 8px; margin-bottom: 1.5rem;">
                    <h4 style="margin: 0 0 1rem 0; color: #667eea;">Información Detallada</h4>
            `;

            // Client information
            if (details.client || details.dni) {
                html += `
                    <div style="margin-bottom: 1rem; padding-bottom: 1rem; border-bottom: 1px solid #ddd;">
                        <h5 style="margin: 0 0 0.5rem 0;">Cliente</h5>
                        ${details.client ? `<div><strong>Nombre:</strong> ${details.client}</div>` : ''}
                        ${details.dni ? `<div><strong>DNI:</strong> ${details.dni}</div>` : ''}
                    </div>
                `;
            }

            // Payment information
            if (details.paymentMethod || details.paymentNumber) {
                html += `
                    <div style="margin-bottom: 1rem; padding-bottom: 1rem; border-bottom: 1px solid #ddd;">
                        <h5 style="margin: 0 0 0.5rem 0;">Medio de Pago</h5>
                        ${details.paymentMethod ? `<div><strong>Método:</strong> ${details.paymentMethod}</div>` : ''}
                        ${details.paymentNumber ? `<div><strong>Número:</strong> ${details.paymentNumber}</div>` : ''}
                    </div>
                `;
            }

            // Items count
            if (details.itemsCount) {
                html += `<div style="margin-bottom: 1rem;"><strong>Cantidad de Artículos:</strong> ${details.itemsCount} unidades</div>`;
            }

            // Products list
            if (details.products && Array.isArray(details.products) && details.products.length > 0) {
                html += `
                    <div style="margin-bottom: 1rem;">
                        <h5 style="margin: 0 0 0.5rem 0;">Lista de Productos</h5>
                        <div style="max-height: 300px; overflow-y: auto;">
                            <table style="width: 100%; border-collapse: collapse; font-size: 0.9em;">
                                <thead>
                                    <tr style="background: #e9ecef;">
                                        <th style="padding: 0.5rem; text-align: left; border: 1px solid #ddd;">Producto</th>
                                        <th style="padding: 0.5rem; text-align: center; border: 1px solid #ddd;">Cantidad</th>
                                        <th style="padding: 0.5rem; text-align: right; border: 1px solid #ddd;">Precio Unit.</th>
                                        <th style="padding: 0.5rem; text-align: right; border: 1px solid #ddd;">Descuento</th>
                                        <th style="padding: 0.5rem; text-align: right; border: 1px solid #ddd;">Precio Final</th>
                                        <th style="padding: 0.5rem; text-align: right; border: 1px solid #ddd;">Subtotal</th>
                                    </tr>
                                </thead>
                                <tbody>
                `;

                let totalProducts = 0;
                let totalDiscounts = 0;

                details.products.forEach(product => {
                    const quantity = product.quantity || 1;
                    const unitPrice = product.unitPrice || product.price || 0;
                    const discount = product.discount || 0; // Descuento por unidad
                    const discountPercentage = product.discountPercentage || 0;
                    const finalUnitPrice = product.finalUnitPrice || (unitPrice - discount);
                    const subtotal = quantity * finalUnitPrice;
                    const totalDiscountForProduct = discount * quantity;

                    totalProducts += subtotal;
                    totalDiscounts += totalDiscountForProduct;

                    html += `
                        <tr ${discount > 0 ? 'style="background: #fff3cd;"' : ''}>
                            <td style="padding: 0.5rem; border: 1px solid #ddd;">${product.name || product.description || '-'}</td>
                            <td style="padding: 0.5rem; text-align: center; border: 1px solid #ddd;">${quantity}</td>
                            <td style="padding: 0.5rem; text-align: right; border: 1px solid #ddd;">$${unitPrice.toFixed(2)}</td>
                            <td style="padding: 0.5rem; text-align: right; border: 1px solid #ddd; ${discount > 0 ? 'color: #dc3545; font-weight: bold;' : ''}">
                                ${discount > 0 ? `-$${discount.toFixed(2)}${discountPercentage > 0 ? ` (${discountPercentage}%)` : ''}` : '-'}
                            </td>
                            <td style="padding: 0.5rem; text-align: right; border: 1px solid #ddd; ${discount > 0 ? 'color: #28a745; font-weight: bold;' : ''}">
                                $${finalUnitPrice.toFixed(2)}
                            </td>
                            <td style="padding: 0.5rem; text-align: right; border: 1px solid #ddd; font-weight: bold;">$${subtotal.toFixed(2)}</td>
                        </tr>
                    `;
                });

                // Add totals row
                html += `
                                </tbody>
                                <tfoot style="background: #f8f9fa; font-weight: bold;">
                                    <tr>
                                        <td colspan="3" style="padding: 0.5rem; border: 1px solid #ddd; text-align: right;">Total Descuentos:</td>
                                        <td style="padding: 0.5rem; text-align: right; border: 1px solid #ddd; color: #dc3545;">-$${totalDiscounts.toFixed(2)}</td>
                                        <td style="padding: 0.5rem; text-align: right; border: 1px solid #ddd;">Total:</td>
                                        <td style="padding: 0.5rem; text-align: right; border: 1px solid #ddd;">$${totalProducts.toFixed(2)}</td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    </div>
                `;
            }

            // Discounts
            if (details.totalDiscount && details.totalDiscount > 0) {
                html += `
                    <div style="margin-bottom: 1rem; padding: 0.75rem; background: #fff3cd; border-radius: 4px;">
                        <strong>Descuento Total Aplicado:</strong> $${details.totalDiscount.toFixed(2)}
                    </div>
                `;
            }

            // Taxes
            if (details.taxes) {
                html += `
                    <div style="margin-bottom: 1rem;">
                        <h5 style="margin: 0 0 0.5rem 0;">Desglose de Impuestos</h5>
                        <div style="padding-left: 1rem;">
                            ${details.taxes.iva ? `<div><strong>IVA Contenido:</strong> $${details.taxes.iva.toFixed(2)}</div>` : ''}
                            ${details.taxes.otros ? `<div><strong>Otros Impuestos:</strong> $${details.taxes.otros.toFixed(2)}</div>` : ''}
                        </div>
                    </div>
                `;
            }

            // Receipt information
            if (details.receipt) {
                html += `
                    <div style="margin-top: 1rem; padding-top: 1rem; border-top: 1px solid #ddd;">
                        <h5 style="margin: 0 0 0.5rem 0;">Comprobante Electrónico</h5>
                        ${details.receipt.cae ? `<div><strong>C.A.E.:</strong> ${details.receipt.cae}</div>` : ''}
                        ${details.receipt.number ? `<div><strong>Número:</strong> ${details.receipt.number}</div>` : ''}
                        ${details.receipt.expiry ? `<div><strong>Vencimiento:</strong> ${details.receipt.expiry}</div>` : ''}
                    </div>
                `;
            }

            html += `</div>`;
        }

        content.innerHTML = html;
        modal.style.display = 'block';
    } catch (error) {
        console.error('Error loading transaction details:', error);
        showMessage('Error al cargar los detalles', 'error');
    }
}

// Close transaction details modal
function closeTransactionDetailsModal() {
    const modal = document.getElementById('transaction-details-modal');
    modal.style.display = 'none';
    currentTransactionDetails = null;
}

// Export transaction to Excel
function exportTransactionToExcel() {
    if (!currentTransactionDetails) return;

    if (!window.XLSX) {
        showMessage('La librería de Excel no está disponible', 'error');
        return;
    }

    try {
        const transaction = currentTransactionDetails;
        const wb = XLSX.utils.book_new();

        // Sheet 1: Resumen
        const summaryData = [
            ['DETALLES DE TRANSACCIÓN'],
            [''],
            ['ID', transaction.id],
            ['Fecha', formatDate(transaction.date)],
            ['Categoría', transaction.category],
            ['Descripción', transaction.description],
            ['Monto', transaction.amount],
            ['Descuento', transaction.discountPercentage + '%'],
            ['Total Final', transaction.finalAmount || transaction.amount],
        ];

        if (transaction.details) {
            const details = transaction.details;
            summaryData.push(['']);
            summaryData.push(['INFORMACIÓN DETALLADA']);
            if (details.client) summaryData.push(['Cliente', details.client]);
            if (details.dni) summaryData.push(['DNI', details.dni]);
            if (details.paymentMethod) summaryData.push(['Medio de Pago', details.paymentMethod]);
            if (details.paymentNumber) summaryData.push(['Número de Pago', details.paymentNumber]);
            if (details.itemsCount) summaryData.push(['Cantidad de Artículos', details.itemsCount]);
        }

        const ws1 = XLSX.utils.aoa_to_sheet(summaryData);
        XLSX.utils.book_append_sheet(wb, ws1, 'Resumen');

        // Sheet 2: Productos (si existen)
        if (transaction.details && transaction.details.products && Array.isArray(transaction.details.products)) {
            const productsData = [['Producto', 'Cantidad', 'Precio Unitario', 'Subtotal']];
            transaction.details.products.forEach(product => {
                const qty = product.quantity || 1;
                const price = product.unitPrice || product.price || 0;
                productsData.push([
                    product.name || product.description || '-',
                    qty,
                    price,
                    qty * price
                ]);
            });
            const ws2 = XLSX.utils.aoa_to_sheet(productsData);
            XLSX.utils.book_append_sheet(wb, ws2, 'Productos');
        }

        const filename = `transaccion-${transaction.id}-${formatDate(transaction.date).replace(/\//g, '-')}.xlsx`;
        XLSX.writeFile(wb, filename);
        showMessage('Archivo Excel exportado correctamente', 'success');
    } catch (error) {
        console.error('Error exporting to Excel:', error);
        showMessage('Error al exportar a Excel', 'error');
    }
}

// Export transaction to PDF (using browser print)
function exportTransactionToPDF() {
    if (!currentTransactionDetails) return;

    // Create a print-friendly version
    const printWindow = window.open('', '_blank');
    const transaction = currentTransactionDetails;

    let printContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>Transacción #${transaction.id}</title>
            <style>
                body { font-family: Arial, sans-serif; padding: 20px; }
                h1 { color: #667eea; }
                table { width: 100%; border-collapse: collapse; margin: 20px 0; }
                th, td { padding: 8px; text-align: left; border: 1px solid #ddd; }
                th { background-color: #f2f2f2; }
            </style>
        </head>
        <body>
            <h1>Detalles de Transacción #${transaction.id}</h1>
            <table>
                <tr><th>Fecha</th><td>${formatDate(transaction.date)}</td></tr>
                <tr><th>Categoría</th><td>${transaction.category}</td></tr>
                <tr><th>Descripción</th><td>${transaction.description}</td></tr>
                <tr><th>Monto</th><td>$${parseFloat(transaction.amount).toFixed(2)}</td></tr>
                <tr><th>Descuento</th><td>${transaction.discountPercentage}%</td></tr>
                <tr><th>Total Final</th><td>$${transaction.finalAmount?.toFixed(2) || parseFloat(transaction.amount).toFixed(2)}</td></tr>
            </table>
    `;

    if (transaction.details) {
        const details = transaction.details;
        printContent += '<h2>Información Detallada</h2>';
        if (details.client) printContent += `<p><strong>Cliente:</strong> ${details.client}</p>`;
        if (details.dni) printContent += `<p><strong>DNI:</strong> ${details.dni}</p>`;
        if (details.products && Array.isArray(details.products)) {
            printContent += '<h3>Productos</h3><table><tr><th>Producto</th><th>Cantidad</th><th>Precio</th><th>Subtotal</th></tr>';
            details.products.forEach(p => {
                const qty = p.quantity || 1;
                const price = p.unitPrice || p.price || 0;
                printContent += `<tr><td>${p.name || p.description}</td><td>${qty}</td><td>$${price.toFixed(2)}</td><td>$${(qty * price).toFixed(2)}</td></tr>`;
            });
            printContent += '</table>';
        }
    }

    printContent += '</body></html>';

    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.print();
}

// Print transaction details
function printTransactionDetails() {
    exportTransactionToPDF(); // Reuse PDF function for printing
}

// Make functions available globally
window.viewTransactionDetails = viewTransactionDetails;
window.closeTransactionDetailsModal = closeTransactionDetailsModal;
window.exportTransactionToExcel = exportTransactionToExcel;
window.exportTransactionToPDF = exportTransactionToPDF;
window.printTransactionDetails = printTransactionDetails;

// ============================================
// Import Functions
// ============================================

// Open import modal
function openImportModal() {
    const modal = document.getElementById('import-modal');
    modal.style.display = 'block';
}

// Close import modal
function closeImportModal() {
    const modal = document.getElementById('import-modal');
    modal.style.display = 'none';
    document.getElementById('import-file').value = '';
    document.getElementById('import-text').value = '';
    document.getElementById('import-preview').style.display = 'none';
}

// Handle file input
document.addEventListener('DOMContentLoaded', () => {
    const importFile = document.getElementById('import-file');
    if (importFile) {
        importFile.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file && file.type === 'application/json') {
                const reader = new FileReader();
                reader.onload = (event) => {
                    document.getElementById('import-text').value = event.target.result;
                    previewImport(event.target.result);
                };
                reader.readAsText(file);
            } else {
                showMessage('Por favor selecciona un archivo JSON válido', 'error');
            }
        });
    }

    const importText = document.getElementById('import-text');
    if (importText) {
        importText.addEventListener('input', (e) => {
            if (e.target.value.trim()) {
                previewImport(e.target.value);
            } else {
                document.getElementById('import-preview').style.display = 'none';
            }
        });
    }
});

// Preview import data
function previewImport(jsonText) {
    try {
        const data = JSON.parse(jsonText);
        if (!Array.isArray(data)) {
            showMessage('El JSON debe ser un array de transacciones', 'error');
            return;
        }

        const preview = document.getElementById('import-preview');
        const previewContent = document.getElementById('import-preview-content');

        preview.style.display = 'block';
        previewContent.innerHTML = `
            <p><strong>Se encontraron ${data.length} transacción(es) para importar:</strong></p>
            <ul style="margin: 0.5rem 0; padding-left: 1.5rem;">
                ${data.slice(0, 5).map(t => `<li>${t.description || 'Sin descripción'} - $${t.amount || 0}</li>`).join('')}
                ${data.length > 5 ? `<li>... y ${data.length - 5} más</li>` : ''}
            </ul>
        `;
    } catch (error) {
        document.getElementById('import-preview').style.display = 'none';
    }
}

// Process import
async function processImport() {
    const importText = document.getElementById('import-text').value.trim();

    if (!importText) {
        showMessage('Por favor ingresa o selecciona un archivo JSON', 'error');
        return;
    }

    try {
        const transactions = JSON.parse(importText);
        if (!Array.isArray(transactions)) {
            showMessage('El JSON debe ser un array de transacciones', 'error');
            return;
        }

        if (transactions.length === 0) {
            showMessage('No hay transacciones para importar', 'error');
            return;
        }

        let successCount = 0;
        let errorCount = 0;

        showMessage(`Importando ${transactions.length} transacción(es)...`, 'info');

        for (const transactionData of transactions) {
            try {
                const response = await fetch(`${API_BASE_URL}/transactions`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(transactionData)
                });

                if (response.ok) {
                    successCount++;
                } else {
                    errorCount++;
                    console.error('Error importing transaction:', await response.json());
                }
            } catch (error) {
                errorCount++;
                console.error('Error importing transaction:', error);
            }
        }

        showMessage(`Importación completada: ${successCount} exitosas, ${errorCount} con errores`,
            errorCount === 0 ? 'success' : 'warning');

        closeImportModal();
        loadTransactions();
        updateCategorySelect();
    } catch (error) {
        console.error('Error parsing JSON:', error);
        showMessage('Error al procesar el JSON. Verifica el formato.', 'error');
    }
}

// Make import functions available globally
window.openImportModal = openImportModal;
window.closeImportModal = closeImportModal;
window.processImport = processImport;

// Add import button to navigation (you can add this manually or via code)
// For now, we'll add it programmatically
document.addEventListener('DOMContentLoaded', () => {
    // Add import button to the "Inicio" section if it doesn't exist
    setTimeout(() => {
        const inicioSection = document.getElementById('section-inicio');
        if (inicioSection) {
            const exportButtons = inicioSection.querySelector('.export-buttons');
            if (exportButtons && !document.getElementById('btn-import-transactions')) {
                const importBtn = document.createElement('button');
                importBtn.id = 'btn-import-transactions';
                importBtn.className = 'btn-export';
                importBtn.innerHTML = '📥 Importar';
                importBtn.onclick = openImportModal;
                importBtn.style.marginLeft = '0.5rem';
                exportButtons.appendChild(importBtn);
            }
        }
    }, 1000);
});

// ============================================
// Smart Summary Parser Functions
// ============================================

let parsedSummaryData = null;

// Open paste summary modal
function openPasteSummaryModal() {
    const modal = document.getElementById('paste-summary-modal');
    modal.style.display = 'block';
    document.getElementById('paste-summary-text').value = '';
    document.getElementById('parsed-summary-preview').style.display = 'none';
    document.getElementById('btn-process-summary').disabled = true;
    parsedSummaryData = null;

    // Focus on textarea
    setTimeout(() => {
        document.getElementById('paste-summary-text').focus();
    }, 100);
}

// Close paste summary modal
function closePasteSummaryModal() {
    const modal = document.getElementById('paste-summary-modal');
    modal.style.display = 'none';
    document.getElementById('paste-summary-text').value = '';
    document.getElementById('parsed-summary-preview').style.display = 'none';
    parsedSummaryData = null;
}

// Parse amount from format "$107.796,17" to 107796.17
function parseAmountFromText(amountText) {
    if (!amountText) return 0;
    // Remove $ sign and spaces
    let cleaned = amountText.replace(/\$/g, '').replace(/\s/g, '').trim();

    // Find the comma (decimal separator)
    const commaIndex = cleaned.lastIndexOf(',');

    if (commaIndex !== -1) {
        // Split into integer and decimal parts
        const integerPart = cleaned.substring(0, commaIndex).replace(/\./g, ''); // Remove thousands separators
        const decimalPart = cleaned.substring(commaIndex + 1);
        // Combine: integerPart.decimalPart
        cleaned = integerPart + '.' + decimalPart;
    } else {
        // No comma found, just remove dots (thousands separators)
        cleaned = cleaned.replace(/\./g, '');
    }

    return parseFloat(cleaned) || 0;
}

// Parse date from text (various formats)
function parseDateFromText(dateText) {
    if (!dateText) return null;

    // Try DD/MM/YYYY format
    const ddmmyyyy = dateText.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (ddmmyyyy) {
        const day = ddmmyyyy[1].padStart(2, '0');
        const month = ddmmyyyy[2].padStart(2, '0');
        const year = ddmmyyyy[3];
        return `${year}-${month}-${day}`;
    }

    // Try YYYY-MM-DD format
    const yyyymmdd = dateText.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (yyyymmdd) {
        return dateText;
    }

    return null;
}

// Parse summary text and extract all information
function parseSummaryText(text) {
    if (!text || text.trim().length === 0) {
        return null;
    }

    const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    const data = {
        date: null,
        client: null,
        dni: null,
        total: null,
        paymentMethod: null,
        paymentNumber: null,
        itemsCount: null,
        products: [],
        totalDiscount: 0,
        taxes: {
            iva: 0,
            otros: 0
        },
        receipt: {
            cae: null,
            number: null,
            expiry: null
        }
    };

    // Parse date
    for (const line of lines) {
        const dateMatch = line.match(/Fecha:\s*(.+)/i);
        if (dateMatch) {
            data.date = parseDateFromText(dateMatch[1]);
            break;
        }
    }

    // Parse client and DNI
    for (const line of lines) {
        const clientMatch = line.match(/Cliente:\s*(.+?)(?:\s*\(DNI\s*(\d+)\))?/i);
        if (clientMatch) {
            data.client = clientMatch[1].trim();
            if (clientMatch[2]) {
                data.dni = clientMatch[2];
            }
            break;
        }
    }

    // Parse total
    for (const line of lines) {
        const totalMatch = line.match(/Total\s+a\s+Pagar:\s*\$?([\d.,\s]+)/i);
        if (totalMatch) {
            data.total = parseAmountFromText(totalMatch[1]);
            break;
        }
    }

    // Parse payment method
    for (const line of lines) {
        const paymentMatch = line.match(/Medio\s+de\s+Pago:\s*(.+?)(?:\s*\(Nro:\s*(\d+)\))?/i);
        if (paymentMatch) {
            data.paymentMethod = paymentMatch[1].trim();
            if (paymentMatch[2]) {
                data.paymentNumber = paymentMatch[2];
            }
            break;
        }
    }

    // Parse items count
    for (const line of lines) {
        const itemsMatch = line.match(/Cantidad\s+de\s+Artículos:\s*(\d+)/i);
        if (itemsMatch) {
            data.itemsCount = parseInt(itemsMatch[1]);
            break;
        }
    }

    // Parse products - try multiple strategies
    // Strategy 1: Look for "Lista de Productos:" section
    let inProductsSection = false;
    let productsStartIndex = -1;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        if (line.match(/Lista\s+de\s+Productos:/i)) {
            inProductsSection = true;
            productsStartIndex = i + 1;
            continue;
        }

        if (inProductsSection) {
            // Stop at sections like "Descuento Total", "Desglose de Impuestos", etc.
            if (line.match(/Descuento\s+Total|Desglose\s+de\s+Impuestos|Comprobante\s+Electrónico|Resumen\s+de\s+Compra/i)) {
                inProductsSection = false;
                break;
            }
        }
    }

    // Strategy 2: If no section found, try to detect products anywhere in the text
    // Look for lines that match product patterns
    const startIndex = productsStartIndex >= 0 ? productsStartIndex : 0;

    for (let i = startIndex; i < lines.length; i++) {
        const line = lines[i];

        // Skip header lines
        if (line.match(/Fecha:|Cliente:|Total|Medio\s+de\s+Pago|Cantidad\s+de\s+Artículos|Lista\s+de\s+Productos|Descuento\s+Total|Desglose\s+de\s+Impuestos|Comprobante\s+Electrónico|Resumen\s+de\s+Compra/i)) {
            continue;
        }

        // Parse product line: "Product Name (x2) – $8.199,00 c/u" or "Product Name (x1) – $8.199,00"
        // Also handle: "Product Name (x2) – $8.199,00 c/u"
        // Try with dash or hyphen
        let productMatch = line.match(/^(.+?)\s*\(x(\d+)\)\s*[–\-]\s*\$?([\d.,\s]+)(?:\s*c\/u)?/);

        if (!productMatch) {
            // Try without "c/u" at the end
            productMatch = line.match(/^(.+?)\s*\(x(\d+)\)\s*[–\-]\s*\$?([\d.,\s]+)/);
        }

        if (productMatch) {
            const productName = productMatch[1].trim();
            const quantity = parseInt(productMatch[2]);
            const unitPrice = parseAmountFromText(productMatch[3]);

            // Check for discount - can be in next line, previous line, or same line
            let discount = 0;
            let discountPercentage = 0;

            // Strategy 1: Check next line for discount info
            if (i + 1 < lines.length) {
                const nextLine = lines[i + 1].trim();

                // Pattern 1: "Descuento aplicado: 30% sobre cada unidad (-$2.459,70 c/u)"
                const discountMatch = nextLine.match(/Descuento\s+aplicado:\s*(\d+)%\s+sobre\s+cada\s+unidad\s+\(-\$?([\d.,\s]+)\s*c\/u\)/i);
                if (discountMatch) {
                    discountPercentage = parseInt(discountMatch[1]);
                    discount = parseAmountFromText(discountMatch[2]);
                    i++; // Skip the discount line
                } else {
                    // Pattern 2: Just "(-$2.459,70 c/u)" or "(-$2.459,70)" - standalone discount line
                    const simpleDiscountMatch = nextLine.match(/^\(-\$?([\d.,\s]+)\s*c\/u\)|^-\$?([\d.,\s]+)\s*c\/u$/i);
                    if (simpleDiscountMatch) {
                        discount = parseAmountFromText(simpleDiscountMatch[1] || simpleDiscountMatch[2]);
                        // Calculate percentage if we have the discount amount
                        if (discount > 0 && unitPrice > 0) {
                            discountPercentage = Math.round((discount / unitPrice) * 100);
                        }
                        i++; // Skip the discount line
                    } else {
                        // Pattern 3: "Descuento: -$2.459,70" or "Descuento: 30%"
                        const textDiscountMatch = nextLine.match(/Descuento[^:]*:\s*-\$?([\d.,\s]+)|Descuento[^:]*:\s*(\d+)%/i);
                        if (textDiscountMatch) {
                            if (textDiscountMatch[1]) {
                                discount = parseAmountFromText(textDiscountMatch[1]);
                                if (discount > 0 && unitPrice > 0) {
                                    discountPercentage = Math.round((discount / unitPrice) * 100);
                                }
                            } else if (textDiscountMatch[2]) {
                                discountPercentage = parseInt(textDiscountMatch[2]);
                                discount = (unitPrice * discountPercentage) / 100;
                            }
                            i++; // Skip the discount line
                        }
                    }
                }
            }

            // Strategy 2: Check previous line (in case discount comes before product)
            if (discount === 0 && i > 0) {
                const prevLine = lines[i - 1].trim();
                const prevDiscountMatch = prevLine.match(/\(-\$?([\d.,\s]+)\s*c\/u\)|Descuento[^:]*:\s*-\$?([\d.,\s]+)/i);
                if (prevDiscountMatch && !prevLine.match(/Producto|Lista/i)) {
                    discount = parseAmountFromText(prevDiscountMatch[1] || prevDiscountMatch[2]);
                    if (discount > 0 && unitPrice > 0) {
                        discountPercentage = Math.round((discount / unitPrice) * 100);
                    }
                }
            }

            // Strategy 3: Check if discount is mentioned in the product name or same line
            if (discount === 0 && line.match(/descuento|discount/i)) {
                const inlineDiscountMatch = line.match(/\(-\$?([\d.,\s]+)\s*c\/u\)|Descuento[^:]*:\s*(\d+)%/i);
                if (inlineDiscountMatch) {
                    if (inlineDiscountMatch[1]) {
                        discount = parseAmountFromText(inlineDiscountMatch[1]);
                        if (discount > 0 && unitPrice > 0) {
                            discountPercentage = Math.round((discount / unitPrice) * 100);
                        }
                    } else if (inlineDiscountMatch[2]) {
                        discountPercentage = parseInt(inlineDiscountMatch[2]);
                        discount = (unitPrice * discountPercentage) / 100;
                    }
                }
            }

            // Only add if it looks like a real product (has a price > 0)
            if (unitPrice > 0) {
                data.products.push({
                    name: productName,
                    quantity: quantity,
                    unitPrice: unitPrice,
                    discount: discount, // Descuento por unidad
                    discountPercentage: discountPercentage, // Porcentaje de descuento
                    finalUnitPrice: unitPrice - discount // Precio final por unidad después del descuento
                });
            }
        } else {
            // Try format without quantity: "Product Name – $8.199,00"
            const simpleMatch = line.match(/^(.+?)\s*[–\-]\s*\$?([\d.,\s]+)(?:\s*c\/u)?$/);
            if (simpleMatch && !line.match(/Descuento|Impuesto|Comprobante|Resumen/i)) {
                const productName = simpleMatch[1].trim();
                const price = parseAmountFromText(simpleMatch[2]);

                // Only add if it looks like a real product
                if (price > 0 && productName.length > 2) {
                    data.products.push({
                        name: productName,
                        quantity: 1,
                        unitPrice: price
                    });
                }
            }
        }
    }

    // If we found products but no total, calculate it from products (with discounts)
    if (data.products.length > 0 && !data.total) {
        data.total = data.products.reduce((sum, p) => {
            const finalUnitPrice = p.finalUnitPrice || (p.unitPrice - (p.discount || 0));
            const subtotal = finalUnitPrice * (p.quantity || 1);
            return sum + subtotal;
        }, 0);

        // Also calculate total discount from products if not already set
        if (data.totalDiscount === 0) {
            data.totalDiscount = data.products.reduce((sum, p) => {
                const discount = p.discount || 0;
                return sum + (discount * (p.quantity || 1));
            }, 0);
        }
    }

    // Debug: Log parsed data to help troubleshoot
    console.log('🔍 Parsed summary data:', {
        productsCount: data.products.length,
        products: data.products.map(p => ({
            name: p.name,
            quantity: p.quantity,
            unitPrice: p.unitPrice,
            discount: p.discount,
            discountPercentage: p.discountPercentage,
            finalUnitPrice: p.finalUnitPrice
        })),
        totalDiscount: data.totalDiscount,
        total: data.total
    });

    // Parse discount
    for (const line of lines) {
        const discountMatch = line.match(/Descuento\s+Total\s+Aplicado:\s*\$?([\d.,\s]+)/i);
        if (discountMatch) {
            data.totalDiscount = parseAmountFromText(discountMatch[1]);
            break;
        }

        // Also check for discount in product lines
        const productDiscountMatch = line.match(/Descuento\s+aplicado:\s*(\d+)%\s+sobre\s+cada\s+unidad\s+\(-\$?([\d.,\s]+)\s+c\/u\)/i);
        if (productDiscountMatch) {
            // This will be handled per product
        }
    }

    // Parse taxes
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.match(/Desglose\s+de\s+Impuestos:/i)) {
            // Look for IVA in next few lines
            for (let j = i + 1; j < Math.min(i + 5, lines.length); j++) {
                const ivaMatch = lines[j].match(/IVA\s+Contenido:\s*\$?([\d.,\s]+)/i);
                if (ivaMatch) {
                    data.taxes.iva = parseAmountFromText(ivaMatch[1]);
                }

                const otrosMatch = lines[j].match(/Otros\s+Impuestos[^:]*:\s*\$?([\d.,\s]+)/i);
                if (otrosMatch) {
                    data.taxes.otros = parseAmountFromText(otrosMatch[1]);
                }
            }
            break;
        }
    }

    // Parse receipt information
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.match(/Comprobante\s+Electrónico:/i)) {
            // Look for C.A.E., Número, Vencimiento in next few lines
            for (let j = i + 1; j < Math.min(i + 10, lines.length); j++) {
                const caeMatch = lines[j].match(/C\.A\.E\.:\s*(\d+)/i);
                if (caeMatch) {
                    data.receipt.cae = caeMatch[1];
                }

                const numberMatch = lines[j].match(/Número\s+de\s+Comprobante:\s*(\d+)/i);
                if (numberMatch) {
                    data.receipt.number = numberMatch[1];
                }

                const expiryMatch = lines[j].match(/Vencimiento:\s*(.+)/i);
                if (expiryMatch) {
                    data.receipt.expiry = expiryMatch[1].trim();
                }
            }
            break;
        }
    }

    return data;
}

// Preview parsed summary
function previewParsedSummary() {
    const text = document.getElementById('paste-summary-text').value.trim();
    const preview = document.getElementById('parsed-summary-preview');
    const previewContent = document.getElementById('parsed-summary-content');
    const processBtn = document.getElementById('btn-process-summary');

    if (!text) {
        preview.style.display = 'none';
        processBtn.disabled = true;
        parsedSummaryData = null;
        return;
    }

    const parsed = parseSummaryText(text);

    // Validate: need at least products or total
    if (!parsed || (parsed.products.length === 0 && !parsed.total)) {
        preview.style.display = 'block';
        previewContent.innerHTML = `
            <p style="color: #dc3545; margin-bottom: 1rem;">⚠️ No se pudo extraer información válida.</p>
            <div style="background: #fff3cd; padding: 1rem; border-radius: 8px; font-size: 0.9em;">
                <strong>Formato esperado:</strong>
                <ul style="margin: 0.5rem 0; padding-left: 1.5rem;">
                    <li>Fecha: 24/12/2025</li>
                    <li>Cliente: Nombre (DNI 12345678)</li>
                    <li>Total a Pagar: $107.796,17</li>
                    <li>Medio de Pago: Mercado Pago (Nro: 123456)</li>
                    <li>Cantidad de Artículos: 46 unidades</li>
                    <li>Lista de Productos:</li>
                    <li style="list-style: none; margin-left: -1.5rem;">&nbsp;&nbsp;Producto (x2) – $8.199,00 c/u</li>
                    <li style="list-style: none; margin-left: -1.5rem;">&nbsp;&nbsp;Otro Producto (x1) – $5.000,00</li>
                </ul>
                <p style="margin: 0.5rem 0 0 0;"><strong>Nota:</strong> Puedes pegar solo la lista de productos y el sistema intentará extraerlos automáticamente.</p>
            </div>
        `;
        processBtn.disabled = true;
        parsedSummaryData = null;
        return;
    }

    parsedSummaryData = parsed;

    let html = '<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">';
    html += `<div><strong>Fecha:</strong> ${parsed.date || 'No detectada'}</div>`;
    html += `<div><strong>Cliente:</strong> ${parsed.client || 'No detectado'}</div>`;
    html += `<div><strong>DNI:</strong> ${parsed.dni || 'No detectado'}</div>`;
    html += `<div><strong>Total:</strong> $${parsed.total.toFixed(2)}</div>`;
    html += `<div><strong>Medio de Pago:</strong> ${parsed.paymentMethod || 'No detectado'}</div>`;
    html += `<div><strong>Número de Pago:</strong> ${parsed.paymentNumber || 'No detectado'}</div>`;
    html += `<div><strong>Artículos:</strong> ${parsed.itemsCount || parsed.products.length || 0}</div>`;
    html += `<div><strong>Productos detectados:</strong> ${parsed.products.length}</div>`;
    html += `<div><strong>Descuento Total:</strong> $${parsed.totalDiscount.toFixed(2)}</div>`;
    html += `<div><strong>IVA:</strong> $${parsed.taxes.iva.toFixed(2)}</div>`;
    html += '</div>';

    if (parsed.products.length > 0) {
        html += '<div style="margin-top: 1rem;"><strong>Productos:</strong><ul style="margin: 0.5rem 0; padding-left: 1.5rem; max-height: 150px; overflow-y: auto;">';
        parsed.products.slice(0, 10).forEach(p => {
            html += `<li>${p.name} (x${p.quantity}) - $${p.unitPrice.toFixed(2)} c/u</li>`;
        });
        if (parsed.products.length > 10) {
            html += `<li>... y ${parsed.products.length - 10} más</li>`;
        }
        html += '</ul></div>';
    }

    previewContent.innerHTML = html;
    preview.style.display = 'block';
    processBtn.disabled = false;
}

// Process pasted summary and fill form
function processPastedSummary() {
    if (!parsedSummaryData) {
        showMessage('No hay datos para procesar', 'error');
        return;
    }

    const parsed = parsedSummaryData;

    // Fill form fields
    if (parsed.date) {
        document.getElementById('date').value = parsed.date;
    }

    if (parsed.total) {
        document.getElementById('amount').value = parsed.total.toFixed(2);
    }

    // Create description
    let description = 'Compra';
    if (parsed.client) {
        description += ` - ${parsed.client}`;
        if (parsed.dni) {
            description += ` (DNI ${parsed.dni})`;
        }
    }
    if (parsed.itemsCount || parsed.products.length > 0) {
        description += ` - ${parsed.itemsCount || parsed.products.length} artículos`;
    }
    if (parsed.paymentMethod) {
        description += ` - ${parsed.paymentMethod}`;
        if (parsed.paymentNumber) {
            description += ` ${parsed.paymentNumber}`;
        }
    }

    document.getElementById('description').value = description;

    // Try to detect or set category (default to first custom category or "Alimentos")
    const categorySelect = document.getElementById('category');
    const allCategories = getAllCategories();
    const diarcoCategory = allCategories.find(c => c.toLowerCase() === 'diarco');
    if (diarcoCategory) {
        categorySelect.value = diarcoCategory;
    } else {
        // Create diarco category if it doesn't exist
        if (!allCategories.some(c => c.toLowerCase() === 'diarco')) {
            addCategory('diarco');
            setTimeout(() => {
                categorySelect.value = 'diarco';
            }, 100);
        }
    }

    // Store parsed details for when creating transaction
    window.parsedSummaryDetails = {
        client: parsed.client,
        dni: parsed.dni,
        paymentMethod: parsed.paymentMethod,
        paymentNumber: parsed.paymentNumber,
        itemsCount: parsed.itemsCount || parsed.products.length,
        products: parsed.products,
        totalDiscount: parsed.totalDiscount,
        taxes: parsed.taxes,
        receipt: parsed.receipt
    };

    // Close modal
    closePasteSummaryModal();

    showMessage('Formulario rellenado automáticamente. Revisa los datos y guarda la transacción.', 'success');
}


// Make functions available globally
window.openPasteSummaryModal = openPasteSummaryModal;
window.closePasteSummaryModal = closePasteSummaryModal;
window.processPastedSummary = processPastedSummary;

// Add event listener for paste summary textarea
document.addEventListener('DOMContentLoaded', () => {
    const pasteSummaryText = document.getElementById('paste-summary-text');
    if (pasteSummaryText) {
        pasteSummaryText.addEventListener('input', previewParsedSummary);
        pasteSummaryText.addEventListener('paste', () => {
            setTimeout(previewParsedSummary, 100);
        });
    }
});

// Config functions are initialized in the main DOMContentLoaded

// =============================================
// LIQUIDACIONES MODULE
// =============================================

let allLiquidaciones = [];
let editingLiquidacionId = null;

// Reason labels
const reasonLabels = {
    'renuncia': 'Renuncia',
    'despido': 'Despido',
    'terminacion_contrato': 'Terminación',
    'mutuo_acuerdo': 'Mutuo Acuerdo'
};

// Status badge classes
const statusClasses = {
    'pendiente': 'status-pendiente',
    'aprobada': 'status-aprobada',
    'rechazada': 'status-rechazada',
    'pagada': 'status-pagada'
};

// Load liquidaciones
async function loadLiquidacionesData() {
    try {
        const statusFilter = document.getElementById('liquidaciones-status-filter')?.value || '';
        let url = `${API_BASE_URL}/liquidaciones`;
        if (statusFilter) {
            url += `?status=${statusFilter}`;
        }

        const response = await fetch(url);
        allLiquidaciones = await response.json();
        displayLiquidacionesTable(allLiquidaciones);
    } catch (error) {
        console.error('Error loading liquidaciones:', error);
        showMessage('Error al cargar las liquidaciones', 'error');
    }
}

// Display liquidaciones in table
function displayLiquidacionesTable(liquidaciones) {
    const tbody = document.getElementById('liquidaciones-table-body');
    if (!tbody) return;

    if (liquidaciones.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-state">
                    <p>No hay liquidaciones registradas</p>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = liquidaciones.map(liq => {
        const totalNeto = liq.calculations?.totalNeto || 0;
        const statusClass = statusClasses[liq.status] || '';
        const statusLabel = liq.status.charAt(0).toUpperCase() + liq.status.slice(1);
        const reasonLabel = reasonLabels[liq.reason] || liq.reason;

        return `
        <tr>
            <td><strong>${liq.employeeName}</strong></td>
            <td>${liq.employeeDni}</td>
            <td>${formatDate(liq.endDate)}</td>
            <td>${reasonLabel}</td>
            <td><strong>$${totalNeto.toFixed(2)}</strong></td>
            <td><span class="liquidacion-status ${statusClass}">${statusLabel}</span></td>
            <td>
                <div class="actions-container">
                    <button class="btn-action-icon btn-details" onclick="viewLiquidacionDetails(${liq.id})" title="Ver detalles">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                            <circle cx="12" cy="12" r="3"></circle>
                        </svg>
                    </button>
                    ${liq.status === 'pendiente' ? `
                    <button class="btn-action-icon btn-edit" onclick="approveLiquidacion(${liq.id})" title="Aprobar" style="color: #28a745;">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                    </button>
                    ` : ''}
                    ${liq.status === 'aprobada' ? `
                    <button class="btn-action-icon btn-edit" onclick="markLiquidacionPaid(${liq.id})" title="Marcar pagada" style="color: #17a2b8;">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <line x1="12" y1="1" x2="12" y2="23"></line>
                            <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                        </svg>
                    </button>
                    ` : ''}
                    <button class="btn-action-icon btn-delete" onclick="deleteLiquidacion(${liq.id})" title="Eliminar">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                        </svg>
                    </button>
                </div>
            </td>
        </tr>
    `;
    }).join('');
}

// Open liquidacion modal
function openLiquidacionModal() {
    editingLiquidacionId = null;
    document.getElementById('liquidacion-modal-title').textContent = 'Nueva Liquidación';
    document.getElementById('liquidacion-form').reset();
    resetLiquidacionCalculations();
    document.getElementById('liquidacion-modal').style.display = 'block';
}

// Close liquidacion modal
function closeLiquidacionModal() {
    document.getElementById('liquidacion-modal').style.display = 'none';
    editingLiquidacionId = null;
}

// Close liquidacion details modal
function closeLiquidacionDetailsModal() {
    document.getElementById('liquidacion-details-modal').style.display = 'none';
}

// Reset calculations display
function resetLiquidacionCalculations() {
    document.getElementById('calc-dias').textContent = '0';
    document.getElementById('calc-vacaciones').textContent = '$0.00';
    document.getElementById('calc-aguinaldo').textContent = '$0.00';
    document.getElementById('calc-indemnizacion').textContent = '$0.00';
    document.getElementById('calc-bruto').textContent = '$0.00';
    document.getElementById('calc-deducciones').textContent = '-$0.00';
    document.getElementById('calc-neto').textContent = '$0.00';
}

// Calculate liquidacion (client-side preview)
function calculateLiquidacionPreview() {
    const salary = parseFloat(document.getElementById('liq-salary').value) || 0;
    const startDate = new Date(document.getElementById('liq-start-date').value);
    const endDate = new Date(document.getElementById('liq-end-date').value);
    const reason = document.getElementById('liq-reason').value;

    if (!salary || isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
        resetLiquidacionCalculations();
        return;
    }

    // Days worked
    const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
    const diasTrabajados = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    const aniosTrabajados = diasTrabajados / 365;

    // Vacaciones proporcionales (14 días base por año)
    const diasVacaciones = (diasTrabajados / 365) * 14;
    const salarioDiario = salary / 30;
    const vacaciones = diasVacaciones * salarioDiario;

    // Aguinaldo proporcional
    const aguinaldo = aniosTrabajados * salary;

    // Indemnización (solo por despido)
    let indemnizacion = 0;
    if (reason === 'despido') {
        const meses = Math.max(aniosTrabajados, 3);
        indemnizacion = meses * salary;
    }

    const totalBruto = vacaciones + aguinaldo + indemnizacion;
    const deducciones = totalBruto * 0.10;
    const totalNeto = totalBruto - deducciones;

    // Update display
    document.getElementById('calc-dias').textContent = diasTrabajados;
    document.getElementById('calc-vacaciones').textContent = `$${vacaciones.toFixed(2)}`;
    document.getElementById('calc-aguinaldo').textContent = `$${aguinaldo.toFixed(2)}`;
    document.getElementById('calc-indemnizacion').textContent = `$${indemnizacion.toFixed(2)}`;
    document.getElementById('calc-bruto').textContent = `$${totalBruto.toFixed(2)}`;
    document.getElementById('calc-deducciones').textContent = `-$${deducciones.toFixed(2)}`;
    document.getElementById('calc-neto').textContent = `$${totalNeto.toFixed(2)}`;
}

// Create or update liquidacion
async function saveLiquidacion() {
    const formData = {
        employeeName: document.getElementById('liq-employee-name').value,
        employeeDni: document.getElementById('liq-employee-dni').value,
        salary: parseFloat(document.getElementById('liq-salary').value),
        startDate: document.getElementById('liq-start-date').value,
        endDate: document.getElementById('liq-end-date').value,
        reason: document.getElementById('liq-reason').value,
        details: document.getElementById('liq-details').value
    };

    try {
        let response;
        if (editingLiquidacionId) {
            response = await fetch(`${API_BASE_URL}/liquidaciones/${editingLiquidacionId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
        } else {
            response = await fetch(`${API_BASE_URL}/liquidaciones`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
        }

        if (response.ok) {
            showMessage(editingLiquidacionId ? 'Liquidación actualizada' : 'Liquidación creada', 'success');
            closeLiquidacionModal();
            loadLiquidacionesData();
        } else {
            const error = await response.json();
            showMessage(error.error || 'Error al guardar', 'error');
        }
    } catch (error) {
        showMessage('Error de conexión', 'error');
    }
}

// View liquidacion details
async function viewLiquidacionDetails(id) {
    try {
        const response = await fetch(`${API_BASE_URL}/liquidaciones/${id}`);
        if (!response.ok) throw new Error('No encontrada');

        const liq = await response.json();
        const calc = liq.calculations || {};
        const reasonLabel = reasonLabels[liq.reason] || liq.reason;

        document.getElementById('liquidacion-details-content').innerHTML = `
            <div style="display: grid; gap: 1rem;">
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem;">
                    <div><strong>Empleado:</strong></div>
                    <div>${liq.employeeName}</div>
                    <div><strong>DNI:</strong></div>
                    <div>${liq.employeeDni}</div>
                    <div><strong>Salario:</strong></div>
                    <div>$${liq.salary.toFixed(2)}</div>
                    <div><strong>Fecha Ingreso:</strong></div>
                    <div>${formatDate(liq.startDate)}</div>
                    <div><strong>Fecha Retiro:</strong></div>
                    <div>${formatDate(liq.endDate)}</div>
                    <div><strong>Motivo:</strong></div>
                    <div>${reasonLabel}</div>
                    <div><strong>Estado:</strong></div>
                    <div><span class="liquidacion-status ${statusClasses[liq.status]}">${liq.status}</span></div>
                </div>
                ${liq.details ? `<div><strong>Detalles:</strong><br>${liq.details}</div>` : ''}
                <div style="background: #f8f9fa; padding: 1rem; border-radius: 8px;">
                    <h4 style="margin-bottom: 0.5rem;">Cálculos</h4>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; font-size: 0.9em;">
                        <div>Días trabajados:</div>
                        <div style="text-align: right;">${calc.diasTrabajados || 0}</div>
                        <div>Vacaciones:</div>
                        <div style="text-align: right;">$${(calc.vacacionesProporcionales || 0).toFixed(2)}</div>
                        <div>Aguinaldo:</div>
                        <div style="text-align: right;">$${(calc.aguinaldoProporcional || 0).toFixed(2)}</div>
                        <div>Indemnización:</div>
                        <div style="text-align: right;">$${(calc.indemnizacion || 0).toFixed(2)}</div>
                        <div style="border-top: 1px solid #ddd; padding-top: 0.5rem;"><strong>Total Bruto:</strong></div>
                        <div style="text-align: right; border-top: 1px solid #ddd; padding-top: 0.5rem;">$${(calc.totalBruto || 0).toFixed(2)}</div>
                        <div>Deducciones:</div>
                        <div style="text-align: right; color: #dc3545;">-$${(calc.deducciones || 0).toFixed(2)}</div>
                        <div style="font-weight: 700;"><strong>Total Neto:</strong></div>
                        <div style="text-align: right; font-weight: 700; color: #28a745; font-size: 1.2em;">$${(calc.totalNeto || 0).toFixed(2)}</div>
                    </div>
                </div>
            </div>
        `;

        document.getElementById('liquidacion-details-modal').style.display = 'block';
    } catch (error) {
        showMessage('Error al cargar detalles', 'error');
    }
}

// Approve liquidacion
async function approveLiquidacion(id) {
    if (!confirm('¿Aprobar esta liquidación?')) return;

    try {
        const response = await fetch(`${API_BASE_URL}/liquidaciones/${id}/approve`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        });

        if (response.ok) {
            showMessage('Liquidación aprobada', 'success');
            loadLiquidacionesData();
        } else {
            showMessage('Error al aprobar', 'error');
        }
    } catch (error) {
        showMessage('Error de conexión', 'error');
    }
}

// Mark liquidacion as paid
async function markLiquidacionPaid(id) {
    if (!confirm('¿Marcar como pagada?')) return;

    try {
        const response = await fetch(`${API_BASE_URL}/liquidaciones/${id}/pay`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        });

        if (response.ok) {
            showMessage('Liquidación marcada como pagada', 'success');
            loadLiquidacionesData();
        } else {
            showMessage('Error al procesar', 'error');
        }
    } catch (error) {
        showMessage('Error de conexión', 'error');
    }
}

// Delete liquidacion
async function deleteLiquidacion(id) {
    if (!confirm('¿Eliminar esta liquidación?')) return;

    try {
        const response = await fetch(`${API_BASE_URL}/liquidaciones/${id}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            showMessage('Liquidación eliminada', 'success');
            loadLiquidacionesData();
        } else {
            showMessage('Error al eliminar', 'error');
        }
    } catch (error) {
        showMessage('Error de conexión', 'error');
    }
}

// Setup liquidaciones event listeners
function setupLiquidacionesListeners() {
    // New liquidacion button
    const newLiqBtn = document.getElementById('new-liquidacion-btn');
    if (newLiqBtn) {
        newLiqBtn.addEventListener('click', openLiquidacionModal);
    }

    // Status filter
    const statusFilter = document.getElementById('liquidaciones-status-filter');
    if (statusFilter) {
        statusFilter.addEventListener('change', loadLiquidacionesData);
    }

    // Form submission
    const form = document.getElementById('liquidacion-form');
    if (form) {
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            saveLiquidacion();
        });
    }

    // Auto-calculate on input change
    ['liq-salary', 'liq-start-date', 'liq-end-date', 'liq-reason'].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('change', calculateLiquidacionPreview);
            el.addEventListener('input', calculateLiquidacionPreview);
        }
    });

    // Search filter
    const searchLiq = document.getElementById('search-liquidaciones');
    if (searchLiq) {
        searchLiq.addEventListener('input', (e) => {
            const term = e.target.value.toLowerCase();
            const filtered = allLiquidaciones.filter(l =>
                l.employeeName.toLowerCase().includes(term) ||
                l.employeeDni.toLowerCase().includes(term)
            );
            displayLiquidacionesTable(filtered);
        });
    }
}

// Override switchSection to load liquidaciones data
const originalSwitchSection = window.switchSection || switchSection;
window.switchSection = function (sectionName) {
    originalSwitchSection(sectionName);
    if (sectionName === 'liquidaciones') {
        loadLiquidacionesData();
    }
};

// Make functions global
window.openLiquidacionModal = openLiquidacionModal;
window.closeLiquidacionModal = closeLiquidacionModal;
window.closeLiquidacionDetailsModal = closeLiquidacionDetailsModal;
window.viewLiquidacionDetails = viewLiquidacionDetails;
window.approveLiquidacion = approveLiquidacion;
window.markLiquidacionPaid = markLiquidacionPaid;
window.deleteLiquidacion = deleteLiquidacion;
window.loadLiquidacionesData = loadLiquidacionesData;

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', setupLiquidacionesListeners);
