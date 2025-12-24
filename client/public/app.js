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
let editingSwapId = null; // Para editar swaps
let previousSwapData = null; // Para guardar datos de swap antes de editar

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

    // Category change - mostrar/ocultar campos de construcción
    const categorySelect = document.getElementById('category');
    if (categorySelect) {
        categorySelect.addEventListener('change', (e) => {
            toggleConstructionFields(e.target.value === 'Construcción');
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
    switch(section) {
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

// Swap functions - Storage
function getSwaps() {
    const swaps = localStorage.getItem('swaps');
    return swaps ? JSON.parse(swaps) : [];
}

function saveSwaps(swaps) {
    localStorage.setItem('swaps', JSON.stringify(swaps));
}

function saveSwapToStorage(swap) {
    const swaps = getSwaps();
    swaps.unshift(swap); // Agregar al inicio
    saveSwaps(swaps);
}

function updateSwapInStorage(id, updatedSwap) {
    const swaps = getSwaps();
    const index = swaps.findIndex(s => s.id === id);
    if (index !== -1) {
        swaps[index] = updatedSwap;
        saveSwaps(swaps);
    }
}

function deleteSwapFromStorage(id) {
    const swaps = getSwaps();
    const filtered = swaps.filter(s => s.id !== id);
    saveSwaps(filtered);
}

// Load Swap
function loadSwap() {
    let swaps = getSwaps();
    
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
                <button class="btn-action btn-edit" onclick="editSwap(${swap.id})">
                    Editar
                </button>
                <button class="btn-action" onclick="deleteSwap(${swap.id})">
                    Eliminar
                </button>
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
            // Actualizar swap existente
            const swaps = getSwaps();
            const existingSwap = swaps.find(s => s.id === editingSwapId);
            
            if (existingSwap) {
                const updatedSwap = {
                    ...existingSwap,
                    ...formData,
                    updatedAt: new Date().toISOString()
                };
                
                updateSwapInStorage(editingSwapId, updatedSwap);
                
                // Registrar en historial
                registerAction('editar', previousSwapData, updatedSwap);
                
                showSwapMessage('Swap actualizado correctamente', 'success');
            }
        } else {
            // Crear nuevo swap
            const newSwap = {
                id: Date.now(),
                ...formData,
                createdAt: new Date().toISOString()
            };
            
            saveSwapToStorage(newSwap);
            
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
function deleteSwap(id) {
    if (!confirm('¿Está seguro de eliminar este swap?')) {
        return;
    }
    
    const swaps = getSwaps();
    const swap = swaps.find(s => s.id === id);
    
    if (swap) {
        // Registrar eliminación en historial
        registerAction('eliminar', { ...swap, type: 'swap' }, null);
        
        deleteSwapFromStorage(id);
        showSwapMessage('Swap eliminado correctamente', 'success');
        loadSwap();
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
                            callback: function(value) {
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
                            label: function(context) {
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
                            callback: function(value) {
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
                            callback: function(value) {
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

// Config functions are initialized in the main DOMContentLoaded
