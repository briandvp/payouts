// Statistics Page JavaScript
// Detecta automáticamente si está en localhost o en producción
const getApiUrl = () => {
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    return 'http://localhost:3000/api';
  }
  // En producción Vercel, el API está en el mismo dominio con /api
  return '/api';
};

const API_BASE_URL = getApiUrl();

let allTransactions = [];
let statsCharts = {
    monthlyExpenses: null,
    categoryPie: null,
    trendLine: null,
    topCategories: null
};

// Verificar autenticación
function checkAuth() {
    const isAuthenticated = localStorage.getItem('isAuthenticated') === 'true';
    const authExpiry = localStorage.getItem('authExpiry');
    
    if (!isAuthenticated) {
        window.location.href = '/lg';
        return false;
    }
    
    if (authExpiry) {
        const now = new Date().getTime();
        if (now >= parseInt(authExpiry)) {
            localStorage.removeItem('isAuthenticated');
            localStorage.removeItem('authExpiry');
            localStorage.removeItem('userEmail');
            window.location.href = '/lg';
            return false;
        }
    }
    
    return true;
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    // Verificar autenticación primero
    if (!checkAuth()) {
        return;
    }
    
    loadTransactions();
    setupEventListeners();
    updateLastUpdateTime();
});

function updateLastUpdateTime() {
    const now = new Date();
    const timeString = now.toLocaleString('es-AR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
    const lastUpdateEl = document.getElementById('last-update');
    if (lastUpdateEl) {
        lastUpdateEl.textContent = timeString;
    }
}

function setupEventListeners() {
    // Year filter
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

    // Export buttons
    const exportStatsExcel = document.getElementById('export-stats-excel');
    const exportStatsPdf = document.getElementById('export-stats-pdf');
    if (exportStatsExcel) {
        exportStatsExcel.addEventListener('click', exportStatisticsExcel);
    }
    if (exportStatsPdf) {
        exportStatsPdf.addEventListener('click', exportStatisticsPDF);
    }
}

async function loadTransactions() {
    try {
        const response = await fetch(`${API_BASE_URL}/transactions`);
        if (!response.ok) throw new Error('Error al cargar transacciones');
        
        allTransactions = await response.json();
        loadStatistics();
    } catch (error) {
        console.error('Error loading transactions:', error);
        showMessage('Error al cargar las transacciones', 'error');
    }
}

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
    const amounts = transactionsWithFinal.map(t => t.finalAmount).sort((a, b) => a - b);
    const median = amounts.length > 0 
        ? amounts.length % 2 === 0
            ? (amounts[amounts.length / 2 - 1] + amounts[amounts.length / 2]) / 2
            : amounts[Math.floor(amounts.length / 2)]
        : 0;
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
    const totalChangeIndicator = totalChangeEl.querySelector('.kpi-change-indicator');
    if (stats.monthChange > 0) {
        totalChangeIndicator.textContent = `↑ ${stats.monthChange.toFixed(1)}% vs mes anterior`;
        totalChangeIndicator.className = 'kpi-change-indicator positive';
    } else if (stats.monthChange < 0) {
        totalChangeIndicator.textContent = `↓ ${Math.abs(stats.monthChange).toFixed(1)}% vs mes anterior`;
        totalChangeIndicator.className = 'kpi-change-indicator negative';
    } else {
        totalChangeIndicator.textContent = 'Sin cambios';
        totalChangeIndicator.className = 'kpi-change-indicator';
    }
    
    // Category amount
    const categoryAmountEl = document.getElementById('metric-category-amount');
    const categoryAmountIndicator = categoryAmountEl.querySelector('.kpi-change-indicator');
    if (stats.topCategoryAmount > 0) {
        categoryAmountIndicator.textContent = `$${stats.topCategoryAmount.toFixed(2)}`;
        categoryAmountIndicator.className = 'kpi-change-indicator';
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

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('es-AR');
}

function showMessage(message, type = 'info') {
    // Simple message display - you can enhance this
    const messageEl = document.createElement('div');
    messageEl.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        background: ${type === 'success' ? '#28a745' : type === 'error' ? '#dc3545' : '#17a2b8'};
        color: white;
        border-radius: 6px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.2);
        z-index: 10000;
        font-weight: 500;
    `;
    messageEl.textContent = message;
    document.body.appendChild(messageEl);
    
    setTimeout(() => {
        messageEl.remove();
    }, 3000);
}

