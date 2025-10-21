/* global checkAuth, generateId, getParkingSlots, saveParkingSlots, showToast, bootstrap, getStatusBadge, formatCurrency */

document.addEventListener('DOMContentLoaded', async function() {
    // Check authentication
    const currentUser = checkAuth('admin');
    if (!currentUser) return;
    
    // Initialize dashboard
    initializeDashboard(currentUser);
    
    // Set up event listeners
    setupEventListeners();
    
    // Load data
    await loadSlots();
    await updateStats();
});

function initializeDashboard(user) {
    document.getElementById('adminName').textContent = user.name;
}

function setupEventListeners() {
    const addSlotForm = document.getElementById('addSlotForm');
    if (addSlotForm) {
        addSlotForm.addEventListener('submit', handleAddSlot);
    }
}

async function handleAddSlot(e) {
    e.preventDefault();
    
    const formData = {
        slotNumber: document.getElementById('slotName').value.trim(),
        location: document.getElementById('slotLocation').value.trim(),
        vehicleType: document.getElementById('vehicleType').value,
        pricePerHour: parseFloat(document.getElementById('pricePerHour').value),
        status: document.getElementById('slotStatus').value
    };
    
    // Validation
    if (!validateSlotForm(formData)) {
        return;
    }
    
    try {
        // Add slot via API
        await apiCall('/parking-slots', {
            method: 'POST',
            body: JSON.stringify({
                slotNumber: formData.slotNumber,
                row: 1, // Default row, can be made configurable
                column: 1, // Default column, can be made configurable
                type: formData.vehicleType,
                isOccupied: formData.status === 'occupied'
            })
        });
        
        showToast('Parking slot added successfully!');
        
        // Reset form and close modal
        document.getElementById('addSlotForm').reset();
        const modal = bootstrap.Modal.getInstance(document.getElementById('addSlotModal'));
        modal.hide();
        
        // Reload data
        await loadSlots();
        await updateStats();
        
    } catch (error) {
        showToast(error.message || 'Failed to add parking slot. Please try again.', 'error');
    }
}

async function loadSlots() {
    const container = document.getElementById('slotsContainer');
    const noSlotsMessage = document.getElementById('noSlotsMessage');
    
    try {
        const slots = await getParkingSlots();
        
        if (slots.length === 0) {
            container.innerHTML = '';
            noSlotsMessage.style.display = 'block';
            return;
        }
        
        noSlotsMessage.style.display = 'none';
        container.innerHTML = slots.map(slot => createSlotCard(slot)).join('');
        
    } catch (error) {
        console.error('Error loading slots:', error);
        container.innerHTML = '';
        noSlotsMessage.style.display = 'block';
    }
}

function createSlotCard(slot) {
    const statusClass = slot.status === 'available' ? 'available' : 
                       slot.status === 'occupied' ? 'occupied' : 'reserved';
    
    return `
        <div class="col-md-6 col-lg-4">
            <div class="card slot-card ${statusClass}">
                <div class="card-body">
                    <div class="d-flex justify-content-between align-items-start mb-3">
                        <div>
                            <h5 class="card-title mb-1">${slot.name}</h5>
                            <p class="text-muted small mb-0">${slot.location}</p>
                        </div>
                        <button class="btn btn-sm btn-outline-danger" onclick="deleteSlot('${slot.id}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                    
                    <div class="row g-2 small">
                        <div class="col-6">
                            <strong>Status:</strong>
                        </div>
                        <div class="col-6">
                            ${getStatusBadge(slot.status)}
                        </div>
                        <div class="col-6">
                            <strong>Vehicle Type:</strong>
                        </div>
                        <div class="col-6">
                            ${slot.vehicleType}
                        </div>
                        <div class="col-6">
                            <strong>Price/Hour:</strong>
                        </div>
                        <div class="col-6">
                            ${formatCurrency(slot.pricePerHour)}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

// Global function for onclick handler in HTML
window.showMyQRCode = async function() {
    const currentUser = getCurrentUser();
    if (!currentUser) {
        showToast('Please log in first', 'error');
        return;
    }
    
    try {
        const qrCodeData = await generateUserQRCode(currentUser);
        if (qrCodeData) {
            showQRCodeModal(qrCodeData);
        } else {
            showToast('Failed to generate QR code', 'error');
        }
    } catch (error) {
        console.error('Error generating QR code:', error);
        showToast('Error generating QR code', 'error');
    }
};

// Global function for onclick handler in HTML
window.deleteSlot = async function(slotId) {
    if (!confirm('Are you sure you want to delete this parking slot?')) {
        return;
    }
    
    try {
        // Delete slot via API
        await apiCall(`/parking-slots/${slotId}`, {
            method: 'DELETE'
        });
        
        showToast('Parking slot deleted successfully!');
        
        await loadSlots();
        await updateStats();
        
    } catch (error) {
        showToast(error.message || 'Failed to delete parking slot. Please try again.', 'error');
    }
}

async function updateStats() {
    try {
        const slots = await getParkingSlots();
        
        const totalSlots = slots.length;
        const availableSlots = slots.filter(slot => slot.status === 'available').length;
        const occupiedSlots = slots.filter(slot => slot.status === 'occupied').length;
        const reservedSlots = slots.filter(slot => slot.status === 'reserved').length;
        
        document.getElementById('totalSlots').textContent = totalSlots;
        document.getElementById('availableSlots').textContent = availableSlots;
        document.getElementById('occupiedSlots').textContent = occupiedSlots;
        document.getElementById('reservedSlots').textContent = reservedSlots;
        
    } catch (error) {
        console.error('Error updating stats:', error);
    }
}

function validateSlotForm(data) {
    if (!data.slotNumber || !data.location || !data.vehicleType || !data.pricePerHour || !data.status) {
        showToast('Please fill in all required fields.', 'error');
        return false;
    }
    
    if (data.pricePerHour <= 0) {
        showToast('Price per hour must be greater than 0.', 'error');
        return false;
    }
    
    return true;
}